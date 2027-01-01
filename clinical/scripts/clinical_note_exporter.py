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
from clinical_note_numeric import numeric_trace
from clinical_note_export_labels import DOCUMENT_COPY, DRAFT_LANGUAGES, export_label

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
    if language in DRAFT_LANGUAGES:
        for key in ("title", "encounter", "pmh", "meds", "allergies", "hpi", "exam", "problems"):
            translated[key] = DOCUMENT_COPY[language][key]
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
    "external_record": {"es": "Registro externo aportado", "pt": "Registo externo fornecido", "en": "Supplied external record", "zh": "提供的外部记录"},
    "official_report": {"es": "Declarado informe oficial (no verificado)", "pt": "Declarado informe oficial (não verificado)", "en": "Declared official report (not verified)", "zh": "声明为正式报告（未核实）"},
    "laboratory_system": {"es": "Sistema de laboratorio", "pt": "Sistema laboratorial", "en": "Laboratory system", "zh": "实验室系统"},
    "device_measurement": {"es": "Medición de dispositivo", "pt": "Medição de dispositivo", "en": "Device measurement", "zh": "设备测量"},
    "patient_or_family_report": {"es": "Referido por paciente o familia", "pt": "Referido por doente ou família", "en": "Patient or family report", "zh": "患者或家属陈述"},
    "ai_document_extraction": {"es": "Extracción automática de documento", "pt": "Extração automática de documento", "en": "Automatic document extraction", "zh": "文件自动提取"},
    "ai_image_interpretation": {"es": "Interpretación automática de imagen", "pt": "Interpretação automática de imagem", "en": "Automatic image interpretation", "zh": "图像自动解读"},
    "course_in_plan": {"es": "Evolución incluida en la sección elegida de la pauta.", "pt": "Evolução incluída na secção escolhida do plano.", "en": "Course included in the selected treatment plan section.", "zh": "病程已包含在所选治疗计划部分中。"},
}


def _code_txt(language, value):
    """Internal enumeration codes are shown in the document language; unknown values stay verbatim."""
    entry = _CODE_TEXT.get(value) if isinstance(value, str) else None
    if not entry:
        return value
    key = _lang_key(language)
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

def _lang_key(language):
    # Only unlocalized legacy fragments use this key. The document itself keeps its language.
    if language in DRAFT_LANGUAGES:
        return "en"
    return language if language in {"en", "zh"} else ("es" if str(language).lower().startswith("es") else "pt")


# HC-EXPORT-02: the label of a report text follows its recorded provenance. No text is presented as an official
# report (see _report_text_label); text supplied in the note or an unverified external record keeps its literal
# content and locator but is never called official.
_REPORT_TEXT_LABEL = {
    "laboratory_system": {"es": "Resultado del sistema de laboratorio", "pt": "Resultado do sistema laboratorial", "en": "Laboratory system result", "zh": "实验室系统结果"},
    "external_record": {"es": "Documento externo aportado (procedencia oficial no verificada)", "pt": "Documento externo fornecido (proveniência oficial não verificada)", "en": "Supplied external document (official origin not verified)", "zh": "提供的外部文件（官方来源未核实）"},
    "device_measurement": {"es": "Lectura del dispositivo", "pt": "Leitura do dispositivo", "en": "Device reading", "zh": "设备读数"},
    "patient_or_family_report": {"es": "Referido por el paciente o la familia", "pt": "Referido pelo doente ou pela família", "en": "Reported by the patient or family", "zh": "患者或家属陈述"},
    "ai_document_extraction": {"es": "Texto extraído automáticamente del documento (requiere revisión)", "pt": "Texto extraído automaticamente do documento (requer revisão)", "en": "Text extracted automatically from the document (requires review)", "zh": "从文件自动提取的文本（需复核）"},
    "ai_image_interpretation": {"es": "Texto asociado a interpretación automática (requiere revisión)", "pt": "Texto associado a interpretação automática (requer revisão)", "en": "Text linked to an automatic interpretation (requires review)", "zh": "与自动解读相关的文本（需复核）"},
}
_SUPPLIED_TEXT_LABEL = {"es": "Texto aportado en la nota (no es un informe oficial)", "pt": "Texto fornecido na nota (não é um informe oficial)", "en": "Text supplied in the note (not an official report)", "zh": "病历中提供的文本（非正式报告）"}
_PENDING_TEXT = re.compile(r"(?<!\w)(pendientes?|pendentes?|pending|a la espera|em espera|awaiting|solicitad[oa]s?|requested)(?!\w)", re.IGNORECASE)
_PENDING_STATUS = {"es": "Estado: pendiente; no consta realización ni resultado", "pt": "Estado: pendente; não consta realização nem resultado", "en": "Status: pending; no performed study or result recorded", "zh": "状态：待完成；未记录检查实施或结果"}
# PR217 negatives (Antigravity 05/12 and A01 06/12): «pendiente» is read in context, never as a bare word.
_REPORT_STATUS_TEXT = {
    "pending": _PENDING_STATUS,
    "done_followup_pending": {"es": "Estado: realizada, con informe o resultado aportado; control, seguimiento o repetición posterior pendiente", "pt": "Estado: realizado, com relatório ou resultado fornecido; controlo, seguimento ou repetição posterior pendente", "en": "Status: performed, report or result supplied; later check, follow-up or repeat pending", "zh": "状态：已完成并提供报告或结果；后续检查、随访或重复待完成"},
    "not_performed_pending": {"es": "Estado: no realizada; pendiente de realización; no consta resultado", "pt": "Estado: não realizado; pendente de realização; não consta resultado", "en": "Status: not performed; pending; no result recorded", "zh": "状态：未实施；待实施；未记录结果"},
    "performed_reported": {"es": "Estado: realizada, con informe o resultado aportado; no figura como pendiente", "pt": "Estado: realizado, com relatório ou resultado fornecido; não consta como pendente", "en": "Status: performed, report or result supplied; not listed as pending", "zh": "状态：已完成并提供报告或结果；未列为待完成"},
    "performed_no_result": {"es": "Estado: realizada; resultado no aportado en este texto; no figura como pendiente", "pt": "Estado: realizado; resultado não fornecido neste texto; não consta como pendente", "en": "Status: performed; no result supplied in this text; not listed as pending", "zh": "状态：已完成；本文本未提供结果；未列为待完成"},
    "not_performed": {"es": "Estado: no realizada; no consta resultado", "pt": "Estado: não realizado; não consta resultado", "en": "Status: not performed; no result recorded", "zh": "状态：未实施；未记录结果"},
    "done_report_pending": {"es": "Estado: realizada; informe o resultado pendiente", "pt": "Estado: realizado; relatório ou resultado pendente", "en": "Status: performed; report or result pending", "zh": "状态：已完成；报告或结果待出"},
    "no_longer_pending": {"es": "Estado: no determinado; ya no figura como pendiente y no consta realización ni resultado", "pt": "Estado: não determinado; já não consta como pendente e não consta realização nem resultado", "en": "Status: undetermined; no longer listed as pending and no performed study or result is recorded", "zh": "状态：无法确定；不再列为待完成，且未记录实施或结果"},
    "performed_followup_pending": {"es": "Estado: realizada; resultado no aportado en este texto; control o repetición posterior pendiente", "pt": "Estado: realizado; resultado não fornecido neste texto; controlo ou repetição posterior pendente", "en": "Status: performed; no result supplied in this text; later follow-up or repeat pending", "zh": "状态：已完成；本文本未提供结果；后续复查或重复待完成"},
    "unresolved": {"es": "Estado: no determinado; el texto mezcla elementos realizados, no realizados o pendientes que no se pueden atribuir; revisar el original. No se infiere realización ni resultado", "pt": "Estado: não determinado; o texto mistura elementos realizados, não realizados ou pendentes que não é possível atribuir; rever o original. Não se infere realização nem resultado", "en": "Status: undetermined; the text mixes performed, not performed or pending items that cannot be attributed; check the original. No performed study or result is inferred", "zh": "状态：无法确定；文本混合了已完成、未完成或待完成且无法归属的项目；请核对原件。不推断已实施或结果"},
}
_NOT_PENDING = re.compile(r"(?<!\w)(?:ya no|no|não|nao|já não|ja nao|no longer|not)\s+(?:está\s+|esta\s+|está\s+ya\s+|é\s+|e\s+|is\s+)?(?:pendientes?|pendentes?|pending)(?!\w)", re.IGNORECASE)
_FOLLOWUP_PENDING = re.compile(r"(?<!\w)(?:control|controlo|seguimiento|seguimento|repetici[oó]n|repeti[cç][aã]o|repetir|repeat|reevaluaci[oó]n|follow-?up|revisi[oó]n)\s+(?:posterior\s+)?(?:pendientes?|pendentes?|pending)|(?:pendientes?|pendentes?|pending)\s+(?:de\s+|a\s+)?(?:control|controlo|seguimiento|seguimento|repetici[oó]n|repeti[cç][aã]o|repetir|repeat|reevaluaci[oó]n|follow-?up|revisi[oó]n)", re.IGNORECASE)
_REPORT_WORD = r"(?:informe|informar|relat[oó]rio|resultado|result|report|lectura|leitura)"
_REPORT_PENDING = re.compile(r"(?:pendientes?|pendentes?|pending)\s+(?:de\s+|do\s+|the\s+)?" + _REPORT_WORD + r"|(?<!\w)" + _REPORT_WORD + r"\s+(?:a[uú]n\s+|ainda\s+|still\s+)?(?:pendientes?|pendentes?|pending)(?!\w)", re.IGNORECASE)
# HC-EXPORT-STATUS-NEG (Work 06/12): a negated participle («no realizada», «não foi realizada», «not performed»)
# is never evidence of performance; it is removed before looking for performance or result.
_NEGATED_DONE = re.compile(r"(?<!\w)(?:no|não|nao|not|sin|sem|por|never|nunca)\s+(?:(?:yet|a[uú]n|ainda|se|foi|fue|ha|han|has|have|had|been|was|were|sido|is|é)\s+){0,3}(?:realiz\w*|efectu\w*|efetu\w*|hech[oa]s?|feit[oa]s?|performed|done|informad[oa]s?|reported)(?!\w)", re.IGNORECASE)
_PERFORMED = re.compile(r"(?<!\w)(?:realizad[oa]s?|realizou-se|efectuad[oa]s?|efetuad[oa]s?|hech[oa]s?|feit[oa]s?|performed|done)(?!\w)", re.IGNORECASE)
_RESULT_EVIDENCE = re.compile(r"(?<!\w)(?:informad[oa]s?|sin hallazgos|sem achados|no findings|hallazgos?\s*:|achados?\s*:|resultado\s*:|result\s*:|muestra|mostra|se observa|observa-se|shows)(?!\w)|\d+(?:[.,]\d+)?(?:\s*/\s*\d+(?:[.,]\d+)?)?\s*(?:mmol/l|mg/dl|g/dl|meq/l|ng/l|ng/ml|µg/l|ug/l|u/l|ui/l|%|mmhg)(?!\w)", re.IGNORECASE)


def _report_status(text):
    """Status of a written test text: None when it says nothing about pending work.

    Performance and result are read only from affirmative wording; when the text cannot be attributed
    (a negated study next to a performed one, or a pending item that is neither report nor follow-up)
    the status stays undetermined instead of inferring a performed study or a result.
    """
    if not text:
        return None
    negated = bool(_NEGATED_DONE.search(text))
    affirmative = _NEGATED_DONE.sub(" ", text)
    result = bool(_RESULT_EVIDENCE.search(affirmative))
    performed = result or bool(_PERFORMED.search(affirmative))
    if _NOT_PENDING.search(text) and not _PENDING_TEXT.search(_NOT_PENDING.sub(" ", text)):
        if negated:
            return "unresolved" if performed else "not_performed"
        if performed:
            return "performed_reported" if result else "performed_no_result"
        return "no_longer_pending"
    if not _PENDING_TEXT.search(text):
        return "not_performed" if negated and not performed else None
    if not performed:
        return "not_performed_pending" if negated else "pending"
    if negated:
        return "unresolved"
    if _FOLLOWUP_PENDING.search(affirmative):
        return "done_followup_pending" if result else "performed_followup_pending"
    if _REPORT_PENDING.search(affirmative):
        return "done_report_pending"
    return "unresolved"


# HC-EXPORT-02 (Antigravity 05/12; Work 06/12): «official_report» declared by the producer is not accreditation, and
# a SHA-256 string is only a format: it proves neither the original bytes nor their origin (64 zeros pass a format
# check). No route of this app collates an official original (uploads are recorded as «external_record»), so a
# declared official report is always exported as declared, with its provenance not accredited.
_DECLARED_OFFICIAL_LABEL = {"es": "Informe declarado oficial (procedencia no acreditada)", "pt": "Informe declarado oficial (proveniência não acreditada)", "en": "Report declared official (provenance not accredited)", "zh": "声明为正式的报告（来源未经认证）"}


def _report_text_label(language, provenance):
    if provenance == "official_report":
        return _DECLARED_OFFICIAL_LABEL[_lang_key(language)]
    return (_REPORT_TEXT_LABEL.get(provenance) or _SUPPLIED_TEXT_LABEL)[_lang_key(language)]


_TRACE_TEXT = {
    "es": ("Trazabilidad de procedencia (localizadores técnicos)", "sección"),
    "pt": ("Rastreabilidade da proveniência (localizadores técnicos)", "secção"),
    "en": ("Provenance traceability (technical locators)", "section"),
    "zh": ("来源可追溯性（技术定位符）", "部分"),
}
# HC-EXPORT-03: a written report with no structured modality is grouped by its own leading words only.
_TEXT_MODALITY = (
    ("xray", re.compile(r"^\s*(?:rx\b|radiograf|radiograph|x-?ray|chest x)", re.I)),
    ("ct_mri", re.compile(r"^\s*(?:angio-?\s*tc\b|angio-?\s*tac\b|tc\b|tac\b|ct\b|ctpa\b|rm\b|rmn\b|mri\b|tomograf|resonancia|resson)", re.I)),
    ("pocus", re.compile(r"^\s*(?:pocus\b|eco(?:grafía|grafia|cardiograma|cardio)?\b|ecograf|ultrasound|us\b)", re.I)),
)


def _text_modality(report):
    text = report.get("official_report") or report.get("findings") or ""
    for key, pattern in _TEXT_MODALITY:
        if pattern.search(text):
            return key
    return None


def _report_lines(reports, language, trace=None, section=None):
    es = language == "es-ES"
    labels = {
        "provenance": "Procedencia" if es else "Proveniência",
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
            if trace is not None and source_ref:
                trace.append(f"{section} {index}: {source_ref}")
                suffix = ""
            else:
                suffix = f" · {_code_txt(language, source_ref)}" if source_ref else ""
            out.append(f"   {labels['provenance']}: {_code_txt(language, provenance)}{suffix}")
        if report.get("official_report"):
            out.append(f"   {_report_text_label(language, report.get('provenance'))}: {report['official_report']}")
            status = _report_status(report["official_report"])
            if status in ("pending", "not_performed_pending", "not_performed") and (report.get("findings") or report.get("impression")):
                # Structured findings next to a text that still reads pending: the pending item is not attributable.
                status = "unresolved"
            if status:
                out.append(f"   {_REPORT_STATUS_TEXT[status][_lang_key(language)]}")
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
DISCHARGE_FIELDS = ("report", "instructions", "treatment", "follow_up", "warning_signs")


def _discharge_sections(note, document, labels):
    values = note.get("discharge") or {}
    fields = DISCHARGE_FIELDS
    if document == "patient":
        if not values.get("instructions", "").strip():
            raise ValueError("patient document requires physician-authored instructions")
        fields = tuple(key for key in fields if key != "report")
    elif document == "professional":
        fields = tuple(key for key in fields if key != "instructions")
    return [(labels[key], [values[key]]) for key in fields if values.get(key, "").strip()]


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


# HC-EXPORT-01: this build is NO_GO. A recorded content review is shown as such and is never presented as a real
# clinical authorization, signature or approval. The review flag, role, time and existing export gate are unchanged.
RELEASE_STATUS = "CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE"
_SIMULATION_BANNER = {
    "es": "DOCUMENTO CANDIDATO EN SIMULACIÓN — sin autorización médica asistencial · " + RELEASE_STATUS,
    "pt": "DOCUMENTO CANDIDATO EM SIMULAÇÃO — sem autorização médica assistencial · " + RELEASE_STATUS,
    "en": "CANDIDATE DOCUMENT IN SIMULATION — no real clinical authorization · " + RELEASE_STATUS,
    "zh": "模拟候选文件 —— 无真实临床授权 · " + RELEASE_STATUS,
}
_STATUS_TEXT = {
    "es": ("Estado de revisión y privacidad", "Modo de privacidad", "Estado del documento: candidato en simulación · " + RELEASE_STATUS,
           "Revisión de contenido registrada en simulación", ("sí", "no"), "Rol declarado (no verificado)", "Revisión registrada en", "no registrado",
           "Autorización médica asistencial: no existe; el documento no lleva firma ni autorización médica.",
           "Los archivos clínicos originales no se incorporan al documento exportado por defecto."),
    "pt": ("Estado de revisão e privacidade", "Modo de privacidade", "Estado do documento: candidato em simulação · " + RELEASE_STATUS,
           "Revisão de conteúdo registada em simulação", ("sim", "não"), "Função declarada (não verificada)", "Revisão registada em", "não registado",
           "Autorização médica assistencial: não existe; o documento não tem assinatura nem autorização médica.",
           "Os ficheiros clínicos originais não são incorporados no documento exportado por defeito."),
    "en": ("Review status and privacy", "Privacy mode", "Document status: candidate in simulation · " + RELEASE_STATUS,
           "Content review recorded in simulation", ("yes", "no"), "Declared role (not verified)", "Review recorded at", "not recorded",
           "Real clinical authorization: none; the document carries no clinical signature or authorization.",
           "Original clinical files are not included in the exported document by default."),
    "zh": ("复核状态与隐私", "隐私模式", "文件状态：模拟候选 · " + RELEASE_STATUS,
           "模拟中记录的内容复核", ("是", "否"), "声明的角色（未核实）", "复核记录时间", "未记录",
           "真实临床授权：无；本文件不含临床签名或授权。",
           "默认情况下，导出的文档不包含原始临床文件。"),
}


def simulation_banner(language):
    if language in DRAFT_LANGUAGES:
        return DOCUMENT_COPY[language]["warning"] + " · " + RELEASE_STATUS
    return _SIMULATION_BANNER[_lang_key(language)]


def _validation_section(note):
    language = note.get("language")
    title, privacy, status, review, yes_no, role, at, missing, authorization, originals = _STATUS_TEXT[_lang_key(language)]
    p = note["privacy"]
    cv = note.get("clinician_validation", {})
    return title, [
        status,
        f"{privacy}: {_code_txt(language, p.get('mode'))}",
        f"{review}: {yes_no[0] if cv.get('reviewed') else yes_no[1]}",
        f"{role}: {_code_txt(language, cv.get('reviewer_role')) or missing}",
        f"{at}: {cv.get('reviewed_at') or missing}",
        authorization,
        originals,
    ]


def _display_scalar(value, separator):
    # Only typed numeric values. Original clinical prose and source quotes are immutable.
    return str(value).replace(".", separator) if isinstance(value, float) else value


def _encounter_context(encounter, language, report=False, display_decimal="."):
    es = language == "es-ES"
    # With a professional report attached, an empty structured field is not stated as undocumented: the report may document it.
    unstructured = ("sin registrar en los campos estructurados; consultar el informe" if es
                    else export_label(language, "sem registo nos campos estruturados; consultar o relatório")) if report else None
    age = encounter.get("age", {})
    if age.get("years") is not None:
        age_text = f"{_display_scalar(age['years'], display_decimal)} años" if es else f"{_display_scalar(age['years'], display_decimal)} anos"
    elif age.get("months") is not None:
        age_text = f"{_display_scalar(age['months'], display_decimal)} meses"
    else:
        age_text = "no documentada" if es else "não documentada"

    if _lang_key(language) in {"en", "zh"}:
        if age.get("years") is not None:
            age_text = f"{_display_scalar(age['years'], display_decimal)} {export_label(language, 'anos')}"
        elif age.get("months") is not None:
            age_text = f"{_display_scalar(age['months'], display_decimal)} {export_label(language, 'meses')}"
        else:
            age_text = export_label(language, "não documentada")
    if unstructured and age.get("years") is None and age.get("months") is None:
        age_text = unstructured
    sex_text = unstructured if unstructured and encounter.get("sex") in (None, "", "unknown") else _code_txt(language, encounter.get("sex", ""))

    context = [
        f"ID seudónimo del episodio: {encounter.get('encounter_id','')}" if es else f"ID pseudónimo do episódio: {encounter.get('encounter_id','')}",
        f"Edad: {age_text}" if es else f"Idade: {age_text}",
        f"Sexo: {sex_text}",
    ]
    if _lang_key(language) in {"en", "zh"}:
        context = [
            f"{export_label(language, 'ID pseudónimo do episódio')}: {encounter.get('encounter_id', '')}",
            f"{export_label(language, 'Idade')}: {age_text}",
            f"{export_label(language, 'Sexo')}: {sex_text}",
        ]
    # F4: an age/sex completed from explicit text keeps its literal quote and source visible in every export.
    provenance = encounter.get("demographics_provenance") or {}
    taken = "Tomado del texto del episodio (cita literal)" if es else export_label(language, "Tomado do texto do episódio (citação literal)")
    for key, label in (("age", "Edad" if es else export_label(language, "Idade")), ("sex", "Sexo" if es else export_label(language, "Sexo"))):
        entry = provenance.get(key) if isinstance(provenance, dict) else None
        if isinstance(entry, dict) and entry.get("quote"):
            context.append(f"{label} · {taken}: «{entry['quote']}» ({entry.get('source', '')})")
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
    context.extend(numeric_trace(encounter,age,{'years':'years','months':'months'},language))
    return context


def _has_report(note):
    return bool(str((note.get("discharge") or {}).get("report") or "").strip())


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
    # C47 A1: an uncertainty literal («No consta», «Alergias desconocidas») is shown as such, never as a substance or an absence.
    uncertain = _txt(h.get("allergy_statement") or "") if h.get("allergy_status") in {"not_recorded", "documented"} else ""
    if uncertain and allergy_lines:
        allergy_lines.append(f"- Estado de alergias incierto en la fuente (texto literal: «{uncertain}»)." if es
                             else "- " + export_label(language, "Estado de alergias incerto na fonte (texto literal: «{statement}»).").format(statement=uncertain))
    elif uncertain:
        allergy_lines = [f"Alergias desconocidas o no registradas en la fuente (texto literal: «{uncertain}»); confirmar antes de prescribir." if es
                         else export_label(language, "Alergias desconhecidas ou não registadas na fonte (texto literal: «{statement}»); confirmar antes de prescrever.").format(statement=uncertain)]
    elif not allergy_lines and h.get("allergy_status") == "none_known":
        # C47: a general written negation, shown as such with its literal text (never a substance, never «not documented»).
        statement = _txt(h.get("allergy_statement") or "")
        allergy_lines = [(f"Sin alergias conocidas (texto literal: «{statement}»)." if es
                          else export_label(language, "Sem alergias conhecidas (texto literal: «{statement}»).").format(statement=statement))]
    elif not allergy_lines and _has_report(note):
        allergy_lines = [
            "Alergias sin registrar en los campos estructurados; comprobar las alergias del informe antes de prescribir." if es
            else export_label(language, "Alergias sem registo nos campos estruturados; verificar as alergias do relatório antes de prescrever.")
        ]
    elif not allergy_lines:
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


def _exam_sections(ex, L, X, language, display_decimal="."):
    es = language == "es-ES"
    sections = []
    vital_lines=[]
    for vital in ex.get("vitals",[]):
        displayed={key:_display_scalar(value, display_decimal) for key,value in vital.items() if key not in {'numeric_provenance','numeric_review_pending'}}
        vital_lines.append("- "+_txt(displayed))
        vital_lines.extend(numeric_trace(vital,vital,{'hr':'bpm','rr':'breaths/min','spo2':'%','temperature_c':'°C','gcs':''},language))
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
    trace = []

    def add(key, reports):
        sections.append((X[key], _report_lines(reports, language, trace, X[key])))

    if tests.get("laboratory"):
        add("laboratory", tests["laboratory"])
    if tests.get("blood_gas"):
        add("blood_gas", tests["blood_gas"])
    if tests.get("ecg"):
        add("ecg", tests["ecg"])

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
            imaging_groups[_text_modality(report) or "image_other"].append(report)
    for key in ("xray", "ct_mri", "pocus", "image_other"):
        if imaging_groups[key]:
            add(key, imaging_groups[key])

    if tests.get("microbiology"):
        add("microbiology", tests["microbiology"])
    if tests.get("other"):
        add("other_mcdt", tests["other"])
    if trace:
        sections.append((_TRACE_TEXT[_lang_key(language)][0], trace))
    return sections


def _assessment_and_discharge_sections(note, L, discharge_sections):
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
    sections.extend(discharge_sections)
    if a.get("contradictions_to_clarify"):
        sections.append((L["clarify"], [f"- {x}" for x in a["contradictions_to_clarify"]]))
    if a.get("limitations"):
        sections.append((L["limitations"], [f"- {x}" for x in a["limitations"]]))
    return sections


from canonical_references import reference_section


def note_to_sections(note, document="full", plan_course_transfer=None, display_decimal="."):
    """document: full (default, unchanged), professional (no patient instructions) or patient (physician-authored discharge text only)."""
    if display_decimal not in (".", ","):
        raise ValueError("Unsupported decimal separator")
    if document not in DISCHARGE_DOCUMENTS:
        raise ValueError("document must be one of: " + ", ".join(DISCHARGE_DOCUMENTS))
    language = note.get("language")
    if not isinstance(language, str) or language in ("es", "pt"):
        raise ValueError("unsupported document language")
    code = {"es-ES": "es", "pt-PT": "pt"}.get(language, language)
    if code not in DOCUMENT_COPY:
        raise ValueError("unsupported document language")
    L = _labels(note)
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

    sections = [(L["title"], [simulation_banner(language)]), (L["encounter"], _encounter_context(note["encounter"], language, _has_report(note), display_decimal))]
    sections.extend(_history_and_timeline_sections(note, L, X, document, plan_course_transfer))
    sections.extend(_exam_sections(note["exam"], L, X, language, display_decimal))
    sections.extend(_complementary_test_sections(note["complementary_tests"], X, language))
    discharge = _discharge_sections(note, document, DOCUMENT_COPY[code]["discharge"])
    sections.extend(_assessment_and_discharge_sections(note, L, discharge))
    # F2: canonical references resolved and rendered by the server from structured identifiers, after the privacy scan.
    references = reference_section(note)
    if references:
        sections.append(references)
    sections.append(_validation_section(note))

    sections = [(heading, [p for p in paragraphs if p]) for heading, paragraphs in sections if heading and (paragraphs or heading == L["title"])]
    if document == "patient":
        return [(DOCUMENT_COPY[code]["patient"], [simulation_banner(language)])] + discharge
    return sections


def _xml_escape(s): return html.escape(str(s), quote=False)

def professional_report_sections(note):
    """Professional report alone (PDF and DOCX share it): one title, the simulation warning first, the reviewed report
    text unchanged, then the review/privacy status. No signature; the export gate is applied by the callers."""
    report = (note.get("discharge") or {}).get("report", "")
    if not report.strip():
        raise ValueError("professional report requires report text")
    language = note.get("language")
    title = "Informe profesional" if language == "es-ES" else export_label(language, "Relatório profissional")
    references = reference_section(note)
    return [(title, [simulation_banner(language), report]), *([references] if references else []), _validation_section(note)]


def export_docx(note, out_path, document="full", plan_course_transfer=None, display_decimal="."):
    if display_decimal not in (".", ","):
        raise ValueError("Unsupported decimal separator")
    gate=validate_for_export(note)
    if gate["blocked"]: raise ValueError("export blocked: "+" | ".join(x["message"] for x in gate["findings"] if x["severity"]=="STOP"))
    if document == PROFESSIONAL_REPORT_PDF:
        return export_sections_docx(professional_report_sections(note), out_path)
    return export_sections_docx(note_to_sections(note, document, plan_course_transfer, display_decimal), out_path)


def _arabic_word_runs(text):
    """Emit logical text in source order. Let Word place runs, never reverse digits."""
    result = []
    for line_index, line in enumerate(text.split("\n")):
        if line_index:
            result.append("<w:r><w:br/></w:r>")
        # Keep marks bound to the preceding letter. Explicitly mark only Arabic
        # letters and their spacing, leaving Latin units and numeric runs LTR.
        arabic = False
        start = 0
        for i, char in enumerate(line):
            direction = unicodedata.bidirectional(char)
            use_rtl = direction == "AL" or (arabic and direction in {"NSM", "WS"})
            if arabic != use_rtl:
                if i > start:
                    result.append(_word_run(line[start:i], arabic))
                start = i
                arabic = use_rtl
        if line:
            result.append(_word_run(line[start:], arabic))
    return "".join(result)


def _word_run(text, rtl):
    direction = '<w:rtl/><w:lang w:bidi="ar-SA"/>' if rtl else '<w:rtl w:val="0"/>'
    return f'<w:r><w:rPr>{direction}</w:rPr><w:t xml:space="preserve">{_xml_escape(text)}</w:t></w:r>'


def export_sections_docx(sections, out_path, running_header=None):
    paras=[]
    for idx,(heading,lines) in enumerate(sections):
        if idx==0:
            paras.append(("Title",heading))
            for line in lines: paras.append(("Normal",line))
        else:
            paras.append(("Heading1",heading))
            for line in lines: paras.append(("Normal",line))
    def pxml(style,text,keep_next=False):
        keep='<w:keepNext/><w:keepLines/>' if keep_next else '<w:keepLines/>'
        runs = '<w:br/>'.join(f'<w:t xml:space="preserve">{_xml_escape(line)}</w:t>' for line in text.split('\n'))
        if any(unicodedata.bidirectional(c) == "AL" for c in text):
            # Let Word resolve neutral punctuation in context. Never reverse numbers or Latin units.
            rtl = next((unicodedata.bidirectional(c) for c in text
                        if unicodedata.bidirectional(c) in {"L", "R", "AL"}), "L") in {"AL", "R"}
            if rtl:
                keep += '<w:bidi/>'
            content = _arabic_word_runs(text)
        else:
            content = f"<w:r>{runs}</w:r>"
        return f'<w:p><w:pPr><w:pStyle w:val="{style}"/>{keep}</w:pPr>{content}</w:p>'
    def block_xml(style,text):
        # A01 (06/12/2026): a multi-line text keeps its paragraph structure; the lines of one block (no blank line
        # between them) stay together when they fit. Word/LibreOffice may still paginate differently; no data is hidden.
        lines=str(text).replace("\r\n", "\n").replace("\r", "\n").split("\n")
        if all(line.strip() for line in lines):
            # A single logical paragraph keeps its explicit line breaks and can be copied as one regimen.
            return pxml(style, "\n".join(lines))
        return "".join(pxml(style,line,keep_next=index+1<len(lines) and bool(line.strip()) and bool(lines[index+1].strip()))
                       for index,line in enumerate(lines))
    body="".join(pxml(st,tx,keep_next=True) if st in ("Title","Heading1") else block_xml(st,tx) for st,tx in paras)
    # Optional running header (e.g. draft status), repeated by Word/LibreOffice on every page; absent by default.
    header_ref='<w:headerReference w:type="default" r:id="rId2"/>' if running_header else ''
    document=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>{body}<w:sectPr>{header_ref}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>'''
    styles='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style></w:styles>'''
    content_types='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'''
    rels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'''
    header_rel='<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' if running_header else ''
    wrels=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>{header_rel}</Relationships>'''
    if running_header:
        content_types=content_types.replace('</Types>','<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>')
    now=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    core=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>{_xml_escape(sections[0][0])}</dc:title><dc:creator>Emergency</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">{now}</dcterms:created></cp:coreProperties>'''
    app='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Emergency Clinical Note Module</Application></Properties>'''
    out=Path(out_path); out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml",content_types); z.writestr("_rels/.rels",rels)
        z.writestr("word/document.xml",document); z.writestr("word/styles.xml",styles); z.writestr("word/_rels/document.xml.rels",wrels)
        z.writestr("docProps/core.xml",core); z.writestr("docProps/app.xml",app)
        if running_header:
            z.writestr("word/header1.xml",f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="000000"/></w:pBdr></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">{_xml_escape(running_header)}</w:t></w:r></w:p></w:hdr>')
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


def export_pdf(note, out_path, document="full", plan_course_transfer=None, display_decimal="."):
    if display_decimal not in (".", ","):
        raise ValueError("Unsupported decimal separator")
    gate = validate_for_export(note)
    if gate["blocked"]:
        raise ValueError("export blocked: " + " | ".join(
            x["message"] for x in gate["findings"] if x["severity"] == "STOP"))
    if document == PROFESSIONAL_REPORT_PDF:
        return export_sections_pdf(professional_report_sections(note), out_path, report_body=True, language=note.get("language"))
    return export_sections_pdf(note_to_sections(note, document, plan_course_transfer, display_decimal), out_path, language=note.get("language"))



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
            # Distribute wide-character padding across cells. An oversized space
            # would grow the font ascent into the preceding line.
            count = max(count, math.ceil((width - 1e-6) / cell))
            padding = "\xa0" * (count - 1) + (" " if single_space else "\xa0")
            size = min(font_size, font_size * width / (count * cell))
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


_DISCREPANCY_HEADER = re.compile(r"discrepan|discrepân|discrepancy|conflict|conflito|conflicto|不一致", re.IGNORECASE)
_CONTINUATION = {"es": " (continuación)", "pt": " (continuação)", "en": " (continued)", "zh": "（续）"}


def _pdf_block(paragraphs, frame_height, continuation_style, language_key="es"):
    """A01: lines of one block stay on one page when they fit; a block longer than a page continues on the next
    page with its discrepancy heading repeated, so the context of the values is never lost. Nothing is hidden."""
    from reportlab.platypus import Flowable, Paragraph

    class Block(Flowable):
        def __init__(self, items, repeat_header):
            super().__init__()
            self.items, self.repeat_header = items, repeat_header
            self._sizes = []

        def wrap(self, aW, aH):
            self._sizes = [item.wrap(aW, aH) for item in self.items]
            self.width = aW
            self.height = sum(h + item.getSpaceAfter() for item, (_, h) in zip(self.items, self._sizes, strict=True))
            return self.width, self.height

        def split(self, aW, aH):
            self.wrap(aW, aH)
            if self.height <= frame_height:
                return []  # fits on a fresh page: move whole
            used, head, tail = 0, [], []
            for index, (item, (_, h)) in enumerate(zip(self.items, self._sizes, strict=True)):
                step = h + item.getSpaceAfter()
                if used + step <= aH:
                    head.append(item)
                    used += step
                    continue
                # A line longer than the remaining space (or than a page) is split by ReportLab itself.
                pieces = item.split(aW, aH - used - item.getSpaceAfter())
                if len(pieces) > 1:
                    head.append(pieces[0])
                    tail = list(pieces[1:]) + self.items[index + 1:]
                else:
                    tail = self.items[index:]
                break
            if not head:
                return []  # nothing fits in this frame: continue on the next page
            if self.repeat_header is not None:
                tail = [Paragraph(self.repeat_header, continuation_style)] + tail
            return [Block(head, None), Block(tail, self.repeat_header)]

        def draw(self):
            y = self.height
            for item, (_, h) in zip(self.items, self._sizes, strict=True):
                y -= h
                item.drawOn(self.canv, 0, y)
                y -= item.getSpaceAfter()

    first = paragraphs[0]
    header_text = getattr(first, "text", "") or ""
    # `text` is the already escaped markup of the first line: append the escaped suffix only.
    suffix = html.escape(_CONTINUATION.get(language_key, _CONTINUATION["es"]))
    if language_key == "zh" and _DISCREPANCY_HEADER.search(header_text):
        _pdf_fonts(cjk=True)  # An ASCII body may still require a Chinese continuation.
        suffix = f'<font name="EmergencyCJK">{suffix}</font>'
    repeat = header_text + suffix if _DISCREPANCY_HEADER.search(header_text) else None
    return Block(list(paragraphs), repeat)


def _pdf_plain_markup(line, primary_glyphs, fallback):
    line = line.replace("\t", "    ")
    return _pdf_mixed_text(line, primary_glyphs, fallback) if fallback else html.escape(line)


def _complex_line(line):
    return bool(re.search(r"[\u0600-\u06ff\u0900-\u097f\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]", line))


def _pdf_line_flowables(lines, markup, style, frame_height, language_key, group, *, arabic_document=False):
    """One Paragraph per non-empty line, a Spacer per blank line; consecutive lines form an A01 block when `group`."""
    from reportlab.platypus import Paragraph, Spacer

    out, block = [], []

    def flush():
        if group and len(block) > 1:
            out.append(_pdf_block(block[:], frame_height, style, language_key))
        else:
            out.extend(block)
        block.clear()

    for line in lines:
        if line:
            if _complex_line(line):
                from clinical_note_shaping import shaped_lines
                block.extend(shaped_lines(line, style, _pdf_fonts, arabic_document=arabic_document))
            else:
                block.append(Paragraph(markup(line), style))
        else:
            flush()
            out.append(Spacer(1, style.leading))
    flush()
    return out


def export_sections_pdf(sections, out_path, *, report_body=False, language=None, running_header=None):
    # Lazy imports keep DOCX/JSON independent of the PDF runtime dependency.
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.platypus import KeepTogether, SimpleDocTemplate

    fonts = _pdf_fonts()
    styles = {
        "title": ParagraphStyle("title", fontName="EmergencySansBold", fontSize=16, leading=22, spaceAfter=4, keepWithNext=True),
        "heading": ParagraphStyle("heading", fontName="EmergencySansBold", fontSize=12, leading=18, spaceAfter=4, keepWithNext=True),
        "normal": ParagraphStyle("normal", fontName="EmergencySans", fontSize=10, leading=14, spaceAfter=4),
    }
    if report_body:
        styles["report"] = ParagraphStyle("report", parent=styles["normal"], fontName="Courier")
    story = []
    frame_height = 842 - 42 - 45 - 12  # page minus margins and default frame padding
    keep_together = {texts[0] for texts in _STATUS_TEXT.values()}
    for index, (heading, paragraphs) in enumerate(sections):
        if story and isinstance(story[-1], list):
            group = story.pop()
            story.append(KeepTogether(group))
        if heading in keep_together:
            outer, story = story, []
        else:
            outer = None
        entries = [("title" if index == 0 else "heading", heading)]
        body_kind = "report" if report_body and index == 0 else "normal"
        for position, paragraph in enumerate(paragraphs):
            banner = body_kind == "report" and position == 0 and paragraph == simulation_banner(language)
            entries.append(("normal" if banner else body_kind, str(paragraph)))
        for kind, text in entries:
            style = styles[kind]
            if kind == "report":
                markup = partial(_pdf_report_markup, sans_glyphs=fonts["EmergencySans"].face.charToGlyph, font_size=style.fontSize)
                story.extend(_pdf_line_flowables(text.splitlines(), markup, style, frame_height, _lang_key(language), True, arabic_document=language == "ar"))
                continue
            glyphs = fonts[style.fontName].face.charToGlyph
            missing = sorted({ord(ch) for ch in text if ch not in "\n\r\t" and not glyphs.get(ord(ch))})
            fallback = None
            primary_glyphs = glyphs
            if missing and _complex_line(text):
                # Each complex line checks every input glyph in its own font run.
                missing = sorted({ord(ch) for line in text.splitlines() if not _complex_line(line)
                                  for ch in line if ch != "\t" and not glyphs.get(ord(ch))})
            if missing:
                fallback = "EmergencyCJKBold" if kind in {"title", "heading"} else "EmergencyCJK"
                glyphs = _pdf_fonts(cjk=True)[fallback].face.charToGlyph
                missing = [code for code in missing if not glyphs.get(code)]
                if missing:
                    codes = ", ".join(f"U+{cp:04X}" for cp in missing)
                    raise ValueError("PDF font does not support Unicode code points: " + codes)
                style = ParagraphStyle(style.name + "CJK", parent=style, wordWrap="CJK")
            # Escape user text before ReportLab's paragraph markup; never reinterpret it.
            markup = partial(_pdf_plain_markup, primary_glyphs=primary_glyphs, fallback=fallback)
            story.extend(_pdf_line_flowables(text.splitlines() or [""], markup, style, frame_height, _lang_key(language),
                                             kind not in {"title", "heading"}, arabic_document=language == "ar"))
        if outer is not None:
            # HC-EXPORT-03: the review/status block is never split across pages.
            outer.append(story)
            story = outer
    if story and isinstance(story[-1], list):
        story.append(KeepTogether(story.pop()))
    buffer = io.BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=(595, 842), leftMargin=50,
                                 rightMargin=50, topMargin=42, bottomMargin=45,
                                 title=sections[0][0], author="Emergency")
    def page_header(canvas, doc):
        # Optional running header (draft status) and page number on every page; absent by default.
        canvas.saveState()
        canvas.setFont("EmergencySansBold", 7.5)
        canvas.drawString(50, 842 - 26, running_header)
        canvas.setLineWidth(0.5)
        canvas.line(50, 842 - 30, 595 - 50, 842 - 30)
        canvas.setFont("EmergencySans", 7.5)
        canvas.drawRightString(595 - 50, 24, f"{doc.page}")
        canvas.restoreState()
    if running_header:
        document.topMargin = 48
        document.build(story, onFirstPage=page_header, onLaterPages=page_header, canvasmaker=partial(Canvas, pdfVersion=(1, 4)))
    else:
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
