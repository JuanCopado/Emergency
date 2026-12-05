#!/usr/bin/env python3
"""Deterministic DOCX/PDF exporter for privacy-screened clinical notes."""

import html
import io
import json
import math
import re
import unicodedata
import zipfile
from collections import Counter
from itertools import groupby
from pathlib import Path
from functools import lru_cache, partial
from datetime import datetime, timezone

from clinical_note_support import validate_for_export
from clinical_note_export_labels import export_label

LABELS = {
 "pt-PT":{
  "title":"Nota Clínica de Apoio ao Diagnóstico","encounter":"Contexto clínico",
  "history":"História clínica","pmh":"Antecedentes pessoais","meds":"Medicação habitual",
  "allergies":"Alergias","hpi":"História da doença atual","timeline":"Evolução / linha temporal",
  "exam":"Exame objetivo","tests":"Meios complementares de diagnóstico",
  "problems":"Problemas ativos","synthesis":"Síntese clínica","likely":"Diagnósticos prováveis",
  "differential":"Diagnóstico diferencial","must":"Diagnósticos a não perder",
  "more_tests":"Exames complementares sugeridos","treatment":"Tratamento sugerido",
  "disposition":"Destino / reavaliação","clarify":"Dados a esclarecer / contradições",
  "limitations":"Limitações","privacy":"Privacidade e validação",
  "uncertain_weight":"Classificação inclui menções não confirmadas",
  "dependent":"nível dependente de confirmação", "mixed":"inclui menções por confirmar",
  "points":"Pontos da regra: {unconfirmed_points} de menções por confirmar e {remaining_points} dos restantes achados."
 },
 "es-ES":{
  "title":"Nota clínica de apoyo al diagnóstico","encounter":"Contexto clínico",
  "history":"Historia clínica","pmh":"Antecedentes personales","meds":"Medicación habitual",
  "allergies":"Alergias","hpi":"Historia de la enfermedad actual","timeline":"Evolución / línea temporal",
  "exam":"Exploración","tests":"Pruebas complementarias","problems":"Problemas activos",
  "synthesis":"Síntesis clínica","likely":"Diagnósticos probables","differential":"Diagnóstico diferencial",
  "must":"Diagnósticos que no se deben omitir","more_tests":"Pruebas complementarias sugeridas",
  "treatment":"Tratamiento sugerido","disposition":"Destino / reevaluación",
  "clarify":"Datos a aclarar / contradicciones","limitations":"Limitaciones","privacy":"Privacidad y validación",
  "uncertain_weight":"La clasificación incluye menciones sin confirmar",
  "dependent":"nivel dependiente de confirmación", "mixed":"incluye menciones por confirmar",
  "points":"Puntos de la regla: {unconfirmed_points} de menciones por confirmar y {remaining_points} de los demás hallazgos."
 }
}

def _labels(note):
    language = note.get("language")
    labels = LABELS.get(language, LABELS["pt-PT"])
    translated = {key: export_label(language, value) for key, value in labels.items()}
    translated.update({key: export_label(language, value) for key, value in (
        ("evidence_for", "a favor"), ("evidence_against", "contra"), ("missing", "falta discriminar"),
    )})
    return translated

def _txt(value):
    if value is None: return ""
    if isinstance(value, (list, tuple)): return "; ".join(_txt(x) for x in value)
    if isinstance(value, dict): return ", ".join(f"{k}: {_txt(v)}" for k,v in value.items() if v not in (None,"",[],{}))
    return str(value)

_CODE_TEXT = {
    "female": {"es": "femenino", "pt": "feminino", "en": "female", "zh": "女"},
    "male": {"es": "masculino", "pt": "masculino", "en": "male", "zh": "男"},
    "intersex": {"es": "intersexual", "pt": "intersexo", "en": "intersex", "zh": "间性"},
    "unknown": {"es": "no registrado", "pt": "não registado", "en": "not recorded", "zh": "未记录"},
    "treating_clinician": {"es": "médico responsable", "pt": "médico responsável", "en": "treating clinician", "zh": "主管医生"},
    "clinical_pseudonymized": {"es": "seudonimización clínica", "pt": "pseudonimização clínica", "en": "clinical pseudonymization", "zh": "临床假名化"},
    "external_anonymized": {"es": "anonimización externa", "pt": "anonimização externa", "en": "external anonymization", "zh": "外部匿名化"},
    "clinical_note_text": {"es": "Pruebas de la nota", "pt": "Exames da nota clínica", "en": "Investigations from the note", "zh": "病历中的检查"},
    "clinician_entry": {"es": "Anotado por el médico", "pt": "Registado pelo médico", "en": "Entered by the clinician", "zh": "医生录入"},
    "texto-libre": {"es": "Propuesta de texto libre", "pt": "Proposta de texto livre", "en": "Free-text proposal", "zh": "自由文本建议"},
    "texto-libre:evolution": {"es": "Evolución de la propuesta de texto libre", "pt": "Evolução da proposta de texto livre", "en": "Course from the free-text proposal", "zh": "自由文本建议中的病程"},
    "texto-final-revisado:tests": {"es": "Pruebas del texto final revisado", "pt": "Exames do texto final revisto", "en": "Investigations from the reviewed final text", "zh": "已审核最终文本中的检查"},
    "texto-final-revisado:evolution": {"es": "Evolución del texto final revisado", "pt": "Evolução do texto final revisto", "en": "Course from the reviewed final text", "zh": "已审核最终文本中的病程"},
    "course_in_plan": {"es": "Evolución incluida en la sección elegida de la pauta.", "pt": "Evolução incluída na secção escolhida do plano.", "en": "Course included in the selected treatment plan section.", "zh": "病程已包含在所选治疗计划部分中。"},
}


def _code_txt(language, value):
    """Internal enumeration codes are shown in the document language; unknown values stay verbatim."""
    entry = _CODE_TEXT.get(value) if isinstance(value, str) else None
    if not entry:
        return value
    key = language if language in {"en", "zh"} else ("es" if str(language).lower().startswith("es") else "pt")
    return entry[key]



def _allergy_txt(value):
    """Allergy entry as readable text: the internal field names (substance, class...) are not shown in the export."""
    if isinstance(value, dict) and value.get("confirmed") is None and value.get("substance"):
        extras = [_txt(value[k]) for k in ("class", "reaction", "severity") if value.get(k)]
        return _txt(value["substance"]) + (f" ({', '.join(extras)})" if extras else "")
    return _txt(value)

def _candidate_lines(items, labels):
    out=[]
    for i,x in enumerate(items or [],1):
        evf="; ".join(x.get("evidence_for",[]))
        eva="; ".join(x.get("evidence_against",[]))
        miss="; ".join(x.get("missing_discriminating_data",[]))
        level = x.get('confidence','')
        basis = x.get("score_basis") or {}
        if x.get("weighted_uncertainty"):
            level += " · " + labels["dependent" if basis.get("category_depends_on_unconfirmed") else "mixed"]
        line=f"{i}. {x.get('diagnosis','')} [{level}]"
        if basis:
            line += " | " + labels["points"].format(**basis)
        if x.get("weighted_uncertainty"):
            line += f" | {labels['uncertain_weight']}: " + "; ".join(x["weighted_uncertainty"])
        if evf: line += f" | {labels.get('evidence_for', 'a favor')}: {evf}"
        if eva: line += f" | {labels.get('evidence_against', 'contra')}: {eva}"
        if miss: line += f" | {labels.get('missing', 'falta discriminar')}: {miss}"
        out.append(line)
    return out

def _suggestion_lines(items):
    out=[]
    for i,x in enumerate(items or [],1):
        line=f"{i}. {x.get('action','')} [{x.get('priority','')}]"
        if x.get("rationale"): line += f" - {x['rationale']}"
        out.append(line)
    return out

def _report_lines(reports, language):
    es = language == "es-ES"
    labels = {
        "provenance": "Procedencia" if es else "Proveniência",
        "official": "Informe oficial / dados extraídos" if not es else "Informe oficial / datos extraídos",
        "ai": "Interpretação IA" if not es else "Interpretación IA",
        "findings": "Achados" if not es else "Hallazgos",
        "impression": "Impressão" if not es else "Impresión",
        "limitations": "Limitações" if not es else "Limitaciones",
        "modules": "Módulos fonte" if not es else "Módulos fuente",
    }
    labels = {key: export_label(language, value) for key, value in labels.items()}
    out = []
    for index, report in enumerate(reports or [], 1):
        kind = _code_txt(language, report.get("kind") or "MCDT")
        when = report.get("time_label")
        heading = f"{index}. {kind}" + (f" · {when}" if when else "")
        out.append(heading)
        provenance = report.get("provenance")
        source_ref = report.get("source_reference")
        if provenance:
            suffix = f" · {_code_txt(language, source_ref)}" if source_ref else ""
            out.append(f"   {labels['provenance']}: {_code_txt(language, provenance)}{suffix}")
        if report.get("official_report"):
            out.append(f"   {labels['official']}: {report['official_report']}")
        if report.get("findings"):
            out.append(f"   {labels['findings']}: {report['findings']}")
        if report.get("impression"):
            out.append(f"   {labels['impression']}: {report['impression']}")
        if report.get("ai_interpretation"):
            out.append(f"   {labels['ai']}: {report['ai_interpretation']}")
        if report.get("limitations"):
            out.append(f"   {labels['limitations']}: {'; '.join(report['limitations'])}")
        if report.get("routed_modules"):
            out.append(f"   {labels['modules']}: {'; '.join(report['routed_modules'])}")
    return out


DISCHARGE_DOCUMENTS = ("full", "professional", "patient")
PROFESSIONAL_REPORT_PDF = "professional-report"
PATIENT_INSTRUCTIONS_TITLE = "Instrucciones para el paciente"
PATIENT_DOCUMENT_TITLES = (PATIENT_INSTRUCTIONS_TITLE, "Tratamiento al alta", "Seguimiento", "Signos de alarma")
_TRANSFER_COURSE_HEADERS = {"Evolución", "Evolução", "Course", "病程"}
_TRANSFER_HEADER = re.compile(r"^(Plan|Plano|计划|Evolución|Evolução|Course|病程):[ \t]*\r?$", re.MULTILINE)


def _presentation_timeline(note, transfer):
    """Avoid an exact repeated workspace course only in a readable document.

    The validated note, signed review context and canonical JSON stay intact.
    A stale or incomplete transfer cannot hide an event; timed and independent
    events are always retained, even if they contain the same words.
    """
    timeline = note.get("timeline") or []
    if transfer is None:
        return timeline
    if not isinstance(transfer, dict):
        raise ValueError("plan_course_transfer must be an object")
    field, source, course = (transfer.get(key) for key in ("field", "source_text", "evolution"))
    sections = (note.get("therapeutic_plan") or {}).get("sections") or {}
    if not isinstance(field, str) or field not in sections or not isinstance(source, str) or not source:
        raise ValueError("plan_course_transfer requires a current plan section and its exact text")
    if sections[field] != source:
        raise ValueError("plan_course_transfer does not match the current plan section")
    if not isinstance(course, list) or not course or not all(isinstance(item, str) and item.strip() for item in course):
        raise ValueError("plan_course_transfer requires literal course blocks")
    headings = list(_TRANSFER_HEADER.finditer(source))
    actual = [source[heading.end():headings[index + 1].start() if index + 1 < len(headings) else len(source)].strip()
              for index, heading in enumerate(headings) if heading.group(1) in _TRANSFER_COURSE_HEADERS]
    if course != actual:
        raise ValueError("transferred course must match the complete labelled blocks in their original order")
    workspace_sources = {"texto-libre:evolution", "texto-final-revisado:evolution"}
    eligible = lambda event: event.get("source") in workspace_sources and not event.get("time_label")
    counts = Counter(event.get("event") for event in timeline if eligible(event))
    blocks = Counter(course)
    reference = _code_txt(note.get("language"), "course_in_plan")
    # Each complete event must map unambiguously to one complete course block.
    # A merged A+B event is not the same as two separate A and B blocks.
    return [{**event, "event": reference} if eligible(event) and counts[event.get("event")] == 1
            and blocks[event.get("event")] == 1 else event for event in timeline]


def _validation_section(note):
    language = note.get("language")
    es = language == "es-ES"
    title = export_label(language, "Validación médica y privacidad" if es else "Validação médica e privacidade")
    p = note["privacy"]
    cv = note.get("clinician_validation", {})
    validation_lines = [
        ("Modo de privacidad: " if es else "Modo de privacidade: ") + str(_code_txt(language, p.get("mode"))),
        ("Revisión clínica: " if es else "Revisão clínica: ") + ("sí" if es and cv.get("reviewed") else "sim" if cv.get("reviewed") else "no" if es else "não"),
        ("Rol del revisor: " if es else "Função do revisor: ") + str(_code_txt(language, cv.get("reviewer_role")) or ("no registrado" if es else "não registado")),
        ("Validado en: " if es else "Validado em: ") + str(cv.get("reviewed_at") or ("no registrado" if es else "não registado")),
        (
            "Los archivos clínicos originales no se incorporan al documento exportado por defecto."
            if es else
            "Os ficheiros clínicos originais não são incorporados no documento exportado por defeito."
        ),
    ]
    if language in {"en", "zh"}:
        validation_lines = [
            export_label(language, "Modo de privacidade") + ": " + str(_code_txt(language, p.get("mode"))),
            export_label(language, "Revisão clínica") + ": " + export_label(language, "sim" if cv.get("reviewed") else "não"),
            export_label(language, "Função do revisor") + ": " + str(_code_txt(language, cv.get("reviewer_role")) or export_label(language, "não registado")),
            export_label(language, "Validado em") + ": " + str(cv.get("reviewed_at") or export_label(language, "não registado")),
            export_label(language, "Os ficheiros clínicos originais não são incorporados no documento exportado por defeito."),
        ]
    return title, validation_lines


def _encounter_context(encounter, language):
    es = language == "es-ES"
    age = encounter.get("age", {})
    if age.get("years") is not None:
        age_text = f"{age['years']} años" if es else f"{age['years']} anos"
    elif age.get("months") is not None:
        age_text = f"{age['months']} meses"
    else:
        age_text = "no documentada" if es else "não documentada"

    if language in {"en", "zh"}:
        if age.get("years") is not None:
            age_text = f"{age['years']} {export_label(language, 'anos')}"
        elif age.get("months") is not None:
            age_text = f"{age['months']} {export_label(language, 'meses')}"
        else:
            age_text = export_label(language, "não documentada")

    context = [
        f"ID seudónimo del episodio: {encounter.get('encounter_id','')}" if es else f"ID pseudónimo do episódio: {encounter.get('encounter_id','')}",
        f"Edad: {age_text}" if es else f"Idade: {age_text}",
        f"Sexo: {_code_txt(language, encounter.get('sex',''))}",
    ]
    if language in {"en", "zh"}:
        context = [
            f"{export_label(language, 'ID pseudónimo do episódio')}: {encounter.get('encounter_id', '')}",
            f"{export_label(language, 'Idade')}: {age_text}",
            f"{export_label(language, 'Sexo')}: {_code_txt(language, encounter.get('sex', ''))}",
        ]
    context_fields = (
        ("origin", "Origen" if es else "Origem"),
        ("transfer_status", "Transferencia" if es else "Transferência"),
        ("functional_status", "Estado funcional"),
        ("cognitive_status", "Estado cognitivo"),
        ("living_context", "Contexto domiciliario" if es else "Contexto domiciliário"),
    )
    for key, label in context_fields:
        if encounter.get(key):
            context.append(f"{export_label(language, label)}: {encounter[key]}")
    return context


def _history_and_timeline_sections(note, L, X, document, plan_course_transfer):
    h = note["history"]
    language = note.get("language")
    es = language == "es-ES"
    sections = []
    if h.get("chief_complaint"):
        sections.append((X["chief"], [h["chief_complaint"]]))
    if h.get("baseline_status"):
        sections.append((X["baseline"], [h["baseline_status"]]))
    if h.get("past_medical_history"):
        sections.append((L["pmh"], [f"- {x}" for x in h["past_medical_history"]]))
    if h.get("past_surgical_history"):
        sections.append((X["surgery"], [f"- {x}" for x in h["past_surgical_history"]]))
    if h.get("chronic_medications"):
        sections.append((L["meds"], [
            f"- {m.get('name','')} {m.get('dose') or ''} {m.get('schedule') or ''}".strip()
            for m in h["chronic_medications"]
        ]))
    if h.get("medication_discrepancies"):
        sections.append((X["reconciliation"], [f"- {x}" for x in h["medication_discrepancies"]]))

    allergy_lines = [f"- {_allergy_txt(x)}" for x in h.get("allergies", [])]
    if not allergy_lines:
        allergy_lines = [
            "Alergias no documentadas; confirmar revisión." if es
            else export_label(language, "Alergias não documentadas; confirmar revisão.")
        ]
    sections.append((L["allergies"], allergy_lines))

    if h.get("present_illness"):
        sections.append((L["hpi"], [h["present_illness"]]))
    social_lines = [x for x in [h.get("social_history"), h.get("source_reliability")] if x]
    if social_lines:
        sections.append((X["social"], social_lines))

    timeline = _presentation_timeline(note, plan_course_transfer) if document != "patient" else note.get("timeline")
    if timeline:
        sections.append((L["timeline"], [
            "- " + (f"{x['time_label']}: " if x.get("time_label") else "") + str(x.get("event", ""))
            + (f" [{_code_txt(language, x.get('source'))}]" if x.get("source") else "")
            for x in timeline
        ]))
    return sections


def _exam_sections(ex, L, X, language):
    es = language == "es-ES"
    sections = []
    vital_lines = ["- " + _txt(v) for v in ex.get("vitals", [])]
    if vital_lines:
        sections.append((X["vitals"], vital_lines))

    exam_lines = []
    exam_labels = {
        "general": "General",
        "neurologic": "Neurológico",
        "respiratory": "Respiratorio" if es else "Respiratório",
        "cardiovascular": "Cardiovascular",
        "abdominal": "Abdomen" if es else "Abdómen",
        "skin_wounds": "Piel/heridas" if es else "Pele/feridas",
        "extremities": "Extremidades",
        "other": "Otros" if es else "Outros",
    }
    for key, label in exam_labels.items():
        if ex.get(key):
            exam_lines.append(f"{export_label(language, label)}: {ex[key]}")
    if exam_lines:
        sections.append((L["exam"], exam_lines))
    return sections


def _complementary_test_sections(tests, X, language):
    sections = []
    if tests.get("laboratory"):
        sections.append((X["laboratory"], _report_lines(tests["laboratory"], language)))
    if tests.get("blood_gas"):
        sections.append((X["blood_gas"], _report_lines(tests["blood_gas"], language)))
    if tests.get("ecg"):
        sections.append((X["ecg"], _report_lines(tests["ecg"], language)))

    imaging_groups = {"xray": [], "ct_mri": [], "pocus": [], "image_other": []}
    for report in tests.get("imaging", []):
        kind = str(report.get("kind") or "").lower()
        if kind in {"xray", "xray_chest", "chest_xray", "musculoskeletal_xray"}:
            imaging_groups["xray"].append(report)
        elif kind in {"ct", "ct_head", "ct_body", "mri"}:
            imaging_groups["ct_mri"].append(report)
        elif kind in {"pocus", "ultrasound"}:
            imaging_groups["pocus"].append(report)
        else:
            imaging_groups["image_other"].append(report)
    for key in ("xray", "ct_mri", "pocus", "image_other"):
        if imaging_groups[key]:
            sections.append((X[key], _report_lines(imaging_groups[key], language)))

    if tests.get("microbiology"):
        sections.append((X["microbiology"], _report_lines(tests["microbiology"], language)))
    if tests.get("other"):
        sections.append((X["other_mcdt"], _report_lines(tests["other"], language)))
    return sections


def _assessment_and_discharge_sections(note, L):
    a = note["assessment"]
    sections = []
    if a.get("active_problems"):
        sections.append((L["problems"], [f"- {x}" for x in a["active_problems"]]))
    if a.get("problem_representation"):
        sections.append((L["synthesis"], [a["problem_representation"]]))
    if a.get("likely_diagnoses"):
        sections.append((L["likely"], _candidate_lines(a["likely_diagnoses"], L)))
    if a.get("differential_diagnoses"):
        sections.append((L["differential"], _candidate_lines(a["differential_diagnoses"], L)))
    if a.get("must_not_miss"):
        sections.append((L["must"], _candidate_lines(a["must_not_miss"], L)))
    if a.get("suggested_tests"):
        sections.append((L["more_tests"], _suggestion_lines(a["suggested_tests"])))
    if note.get("therapeutic_plan"):
        from therapeutic_plan_workflow import export_sections
        sections.extend(export_sections(note))
    elif a.get("treatment_suggestions"):
        sections.append((L["treatment"], _suggestion_lines(a["treatment_suggestions"])))

    disposition = [] if note.get("therapeutic_plan") else _suggestion_lines(a.get("disposition")) + _suggestion_lines(a.get("reassessment"))
    if disposition:
        sections.append((L["disposition"], disposition))
    discharge = note.get("discharge")
    if discharge:
        for key, title in (
            ("report", "Informe de alta"),
            ("instructions", "Instrucciones para el paciente"),
            ("treatment", "Tratamiento al alta"),
            ("follow_up", "Seguimiento"),
            ("warning_signs", "Signos de alarma"),
        ):
            if discharge[key].strip():
                sections.append((title, [discharge[key]]))
    if a.get("contradictions_to_clarify"):
        sections.append((L["clarify"], [f"- {x}" for x in a["contradictions_to_clarify"]]))
    if a.get("limitations"):
        sections.append((L["limitations"], [f"- {x}" for x in a["limitations"]]))
    return sections


def note_to_sections(note, document="full", plan_course_transfer=None):
    """document: full (default, unchanged), professional (no patient instructions) or patient (physician-authored discharge text only)."""
    if document not in DISCHARGE_DOCUMENTS:
        raise ValueError("document must be one of: " + ", ".join(DISCHARGE_DOCUMENTS))
    L = _labels(note)
    language = note.get("language")
    es = language == "es-ES"

    X = {
        "chief": "Motivo de consulta" if es else "Motivo de admissão / queixa principal",
        "baseline": "Situación basal" if es else "Estado basal",
        "surgery": "Antecedentes quirúrgicos" if es else "Antecedentes cirúrgicos",
        "reconciliation": "Conciliación / discrepancias de medicación" if es else "Conciliação / discrepâncias de medicação",
        "social": "Contexto social / fonte",
        "vitals": "Constantes seriadas" if es else "Sinais vitais seriados",
        "laboratory": "Analítica",
        "blood_gas": "Gasometría" if es else "Gasometria",
        "ecg": "ECG",
        "xray": "Radiografía (Rx)" if es else "Radiografia (Rx)",
        "ct_mri": "TC / RM",
        "pocus": "Ecografía / POCUS" if es else "Ecografia / POCUS",
        "microbiology": "Microbiología" if es else "Microbiologia",
        "other_mcdt": "Otras pruebas complementarias" if es else "Outros exames complementares",
        "image_other": "Otra imagen" if es else "Outra imagem",
    }

    X = {key: export_label(language, value) for key, value in X.items()}

    sections = [(L["title"], []), (L["encounter"], _encounter_context(note["encounter"], language))]
    sections.extend(_history_and_timeline_sections(note, L, X, document, plan_course_transfer))
    sections.extend(_exam_sections(note["exam"], L, X, language))
    sections.extend(_complementary_test_sections(note["complementary_tests"], X, language))
    sections.extend(_assessment_and_discharge_sections(note, L))
    sections.append(_validation_section(note))

    sections = [(heading, [p for p in paragraphs if p]) for heading, paragraphs in sections if heading and (paragraphs or heading == L["title"])]
    if document == "professional":
        return [(heading, lines) for heading, lines in sections if heading != PATIENT_INSTRUCTIONS_TITLE]
    if document == "patient":
        selected = [(heading, lines) for heading, lines in sections if heading in PATIENT_DOCUMENT_TITLES]
        if not any(heading == PATIENT_INSTRUCTIONS_TITLE for heading, _ in selected):
            raise ValueError("patient document requires physician-authored instructions")
        patient_title = {"es": "Documento para el paciente", "pt": "Documento para o doente", "en": "Patient document", "zh": "患者文件"}[
            language if language in {"en", "zh"} else ("es" if es else "pt")]
        return [(patient_title, [])] + selected
    return sections


def _xml_escape(s): return html.escape(str(s), quote=False)

def export_docx(note, out_path, document="full", plan_course_transfer=None):
    gate=validate_for_export(note)
    if gate["blocked"]: raise ValueError("export blocked: "+" | ".join(x["message"] for x in gate["findings"] if x["severity"]=="STOP"))
    if document == PROFESSIONAL_REPORT_PDF:
        report = (note.get("discharge") or {}).get("report", "")
        if not report.strip():
            raise ValueError("professional report DOCX requires report text")
        language = note.get("language")
        title = "Informe profesional" if language == "es-ES" else export_label(language, "Relatório profissional")
        return export_sections_docx([(title, []), (title, [report]), _validation_section(note)], out_path)
    return export_sections_docx(note_to_sections(note, document, plan_course_transfer), out_path)


def export_sections_docx(sections, out_path):
    paras=[]
    for idx,(heading,lines) in enumerate(sections):
        if idx==0:
            paras.append(("Title",heading))
        else:
            paras.append(("Heading1",heading))
            for line in lines: paras.append(("Normal",line))
    def pxml(style,text):
        # OOXML requires explicit breaks; raw newlines inside w:t are not a
        # reliable line break in Word, especially for a complete regimen block.
        parts = str(text).replace('\r\n', '\n').replace('\r', '\n').split('\n')
        runs = '<w:br/>'.join(f'<w:t xml:space="preserve">{_xml_escape(part)}</w:t>' for part in parts)
        return f'<w:p><w:pPr><w:pStyle w:val="{style}"/></w:pPr><w:r>{runs}</w:r></w:p>'
    body="".join(pxml(st,tx) for st,tx in paras)
    document=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>'''
    styles='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style></w:styles>'''
    content_types='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'''
    rels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'''
    wrels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'''
    now=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    core=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>{_xml_escape(sections[0][0])}</dc:title><dc:creator>Emergency</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">{now}</dcterms:created></cp:coreProperties>'''
    app='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Emergency Clinical Note Module</Application></Properties>'''
    out=Path(out_path); out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml",content_types); z.writestr("_rels/.rels",rels)
        z.writestr("word/document.xml",document); z.writestr("word/styles.xml",styles); z.writestr("word/_rels/document.xml.rels",wrels)
        z.writestr("docProps/core.xml",core); z.writestr("docProps/app.xml",app)
    return str(out)

@lru_cache(maxsize=2)
def _pdf_fonts(cjk=False):
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    root = Path(__file__).parents[1] / "assets" / "fonts"
    fonts = {}
    entries = (("EmergencySans", "DejaVuSans.ttf"),
               ("EmergencySansBold", "DejaVuSans-Bold.ttf"))
    if cjk:
        entries = (("EmergencyCJK", "EmergencyCJK-Regular.ttf"),
                   ("EmergencyCJKBold", "EmergencyCJK-Bold.ttf"))
    for name, filename in entries:
        font = TTFont(name, str(root / filename))
        pdfmetrics.registerFont(font)
        fonts[name] = font
    return fonts


def export_pdf(note, out_path, document="full", plan_course_transfer=None):
    gate = validate_for_export(note)
    if gate["blocked"]:
        raise ValueError("export blocked: " + " | ".join(
            x["message"] for x in gate["findings"] if x["severity"] == "STOP"))
    if document == PROFESSIONAL_REPORT_PDF:
        report = (note.get("discharge") or {}).get("report", "")
        if not report.strip():
            raise ValueError("professional report PDF requires report text")
        language = note.get("language")
        title = "Informe profesional" if language == "es-ES" else export_label(language, "Relatório profissional")
        sections = [(title, [report]), _validation_section(note)]
        return export_sections_pdf(sections, out_path, report_body=True)
    return export_sections_pdf(note_to_sections(note, document, plan_course_transfer), out_path)



def _pdf_mixed_text(text, primary_glyphs, fallback):
    runs = []
    for supported, characters in groupby(text, key=lambda ch: bool(primary_glyphs.get(ord(ch)))):
        escaped = html.escape("".join(characters))
        if supported:
            runs.append(escaped)
        else:
            runs.append(f'<font name="{fallback}">{escaped}</font>')
    return "".join(runs)


def _pdf_report_markup(line, sans_glyphs, font_size):
    from reportlab.pdfbase.pdfmetrics import stringWidth

    cell = stringWidth(" ", "Courier", font_size)
    tab = 8 * cell

    def font_for(char):
        code = ord(char)
        if code >= 32 and code != 127 and char.encode("cp1252", errors="ignore"):
            return None
        if sans_glyphs.get(code):
            return "EmergencySans"
        if _pdf_fonts(cjk=True)["EmergencyCJK"].face.charToGlyph.get(code):
            return "EmergencyCJK"
        raise ValueError(f"PDF font does not support Unicode code point: U+{code:04X}")

    runs, offset, column = [], 0.0, 0
    for token in re.finditer(r"\t| +|[^ \t]+", line):
        value = token[0]
        if value == "\t" or value.startswith(" "):
            if value == "\t":
                # Tab stops are physical positions, independent of preceding fonts.
                column = 8 * (max(column // 8, math.floor((offset + 1e-6) / tab)) + 1)
                width = column * cell - offset
                count = max(1, math.ceil((width - 1e-6) / cell))
            else:
                count = len(value)
                column += count
                # Fixed-column source text pads wide characters as two cells.
                width = max(cell, column * cell - offset)
            # An interior single space stays a normal word-wrap opportunity.
            single_space = value == " " and token.start() > 0 and token.end() < len(line)
            padding = " " if single_space else "\xa0" * count
            size = font_size * width / (count * cell)
            runs.append(padding if abs(size - font_size) < 1e-6 else
                        f'<font name="Courier" size="{size:.8f}">{padding}</font>')
            offset += width
            continue
        for font, characters in groupby(value, key=font_for):
            word = "".join(characters)
            escaped = html.escape(word)
            runs.append(f'<font name="{font}">{escaped}</font>' if font else escaped)
            offset += stringWidth(word, font or "Courier", font_size)
        column += sum(0 if unicodedata.combining(ch) else 2 if unicodedata.east_asian_width(ch) in "WF" else 1
                      for ch in value)
    return "".join(runs)


def export_sections_pdf(sections, out_path, *, report_body=False):
    # Lazy imports keep DOCX/JSON independent of the PDF runtime dependency.
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    fonts = _pdf_fonts()
    styles = {
        "title": ParagraphStyle("title", fontName="EmergencySansBold", fontSize=16, leading=22, spaceAfter=4, keepWithNext=True),
        "heading": ParagraphStyle("heading", fontName="EmergencySansBold", fontSize=12, leading=18, spaceAfter=4, keepWithNext=True),
        "normal": ParagraphStyle("normal", fontName="EmergencySans", fontSize=10, leading=14, spaceAfter=4),
    }
    if report_body:
        styles["report"] = ParagraphStyle("report", parent=styles["normal"], fontName="Courier")
    story = []
    for index, (heading, paragraphs) in enumerate(sections):
        entries = [("title" if index == 0 else "heading", heading)]
        body_kind = "report" if report_body and index == 0 else "normal"
        entries.extend((body_kind, str(p)) for p in paragraphs)
        for kind, text in entries:
            style = styles[kind]
            if kind == "report":
                sans_glyphs = fonts["EmergencySans"].face.charToGlyph
                for line in text.splitlines():
                    story.append(Paragraph(_pdf_report_markup(line, sans_glyphs, style.fontSize), style) if line else Spacer(1, style.leading))
                continue
            glyphs = fonts[style.fontName].face.charToGlyph
            missing = sorted({ord(ch) for ch in text if ch not in "\n\r\t" and not glyphs.get(ord(ch))})
            fallback = None
            primary_glyphs = glyphs
            if missing:
                fallback = "EmergencyCJKBold" if kind in {"title", "heading"} else "EmergencyCJK"
                glyphs = _pdf_fonts(cjk=True)[fallback].face.charToGlyph
                missing = [code for code in missing if not glyphs.get(code)]
                if missing:
                    codes = ", ".join(f"U+{cp:04X}" for cp in missing)
                    raise ValueError("PDF font does not support Unicode code points: " + codes)
                style = ParagraphStyle(style.name + "CJK", parent=style, wordWrap="CJK")
            # Escape user text before ReportLab's paragraph markup; never reinterpret it.
            for line in text.splitlines() or [""]:
                if line:
                    line = line.replace("\t", "    ")
                    markup = html.escape(line)
                    if fallback:
                        markup = _pdf_mixed_text(line, primary_glyphs, fallback)
                    story.append(Paragraph(markup, style))
                else:
                    story.append(Spacer(1, style.leading))
    buffer = io.BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=(595, 842), leftMargin=50,
                                 rightMargin=50, topMargin=42, bottomMargin=45,
                                 title=sections[0][0], author="Emergency")
    document.build(story, canvasmaker=partial(Canvas, pdfVersion=(1, 4)))
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(buffer.getvalue())
    return str(out)

def export_json(note,out_path):
    gate=validate_for_export(note)
    if gate["blocked"]: raise ValueError("export blocked")
    from therapeutic_plan_workflow import export_payload
    Path(out_path).write_text(json.dumps(export_payload(note),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return str(out_path)
