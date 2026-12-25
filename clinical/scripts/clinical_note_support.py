#!/usr/bin/env python3
"""Structured clinical-note support, privacy preflight and attachment routing."""

import hashlib
import hmac
import json
import math
from clinical_note_numeric import numeric_note_issues
import os
import re
import secrets
import unicodedata
import uuid
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).parents[1]
POLICY_PATH = ROOT / "qa" / "clinical-note-privacy-policy.json"
SCHEMA_PATH = ROOT / "qa" / "clinical-note-schema.json"

ATTACHMENT_ROUTES = {
    "ecg": ["ecg-image"],
    "chest_xray": ["chest-xray"],
    "xray_chest": ["chest-xray"],
    "musculoskeletal_xray": ["musculoskeletal-xray"],
    "ct": ["ct-mri-screenshot"],
    "ct_head": ["ct-mri-screenshot"],
    "ct_body": ["ct-mri-screenshot"],
    "mri": ["ct-mri-screenshot"],
    "ultrasound": ["pocus-image"],
    "pocus": ["pocus-image"],
    "blood_gas_image": ["blood-gas-image"],
    "blood_gas": ["blood-gas-image", "acid-base-emergencies"],
    "xray": ["clinical-image-interpretation", "chest-xray", "musculoskeletal-xray"],
    "microbiology": ["emergency-infectious-diseases", "empiric-antibiotics"],
    "pdf_document": ["clinical-note-diagnostic-support"],
    "skin_wound": ["skin-wound-image"],
    "ophthalmology": ["ophthalmology-image"],
    "laboratory_report": ["clinical-note-diagnostic-support", "clinical-scores-calculators"],
    "calculated_result": ["clinical-scores-calculators"],
    "other_image": ["other-clinical-image"],
}

REPORT_SECTIONS = {
    "ecg": "ecg",
    "chest_xray": "imaging",
    "xray_chest": "imaging",
    "musculoskeletal_xray": "imaging",
    "ct": "imaging",
    "ct_head": "imaging",
    "ct_body": "imaging",
    "mri": "imaging",
    "ultrasound": "imaging",
    "pocus": "imaging",
    "blood_gas_image": "blood_gas",
    "blood_gas": "blood_gas",
    "xray": "imaging",
    "microbiology": "microbiology",
    "pdf_document": "other",
    "skin_wound": "imaging",
    "ophthalmology": "imaging",
    "laboratory_report": "laboratory",
    "calculated_result": "other",
    "other_image": "other",
}

def load_policy():
    return json.loads(POLICY_PATH.read_text(encoding="utf-8"))

def require_boolean(value, name):
    if type(value) is not bool:
        raise ValueError(f"{name} must be a boolean")
    return value

# F2/F4 (C47): the structured fields added for canonical references and demographic provenance also enforce
# maxLength, maxItems and pattern. Every other field keeps the approved, unchanged checks.
STRICT_CONTRACT_PATHS = frozenset({"$.evidence_refs", "$.encounter.demographics_provenance"})


def _strict_scope(path, inherited):
    return inherited or path in STRICT_CONTRACT_PATHS


def _strict_errors(item, spec, path, strict):
    """maxItems / maxLength / pattern violations of `item`, only inside the strict F2/F4 fields."""
    if not strict:
        return []
    messages = []
    if isinstance(item, list) and len(item) > spec.get("maxItems", len(item)):
        messages.append(f"maximum number of items is {spec['maxItems']}")
    if isinstance(item, str) and len(item) > spec.get("maxLength", len(item)):
        messages.append(f"maximum length is {spec['maxLength']}")
    if isinstance(item, str) and "pattern" in spec and not re.fullmatch(spec["pattern"], item):
        messages.append("value does not match the allowed format")
    return [{"severity": "STOP", "code": "INVALID_CONTRACT", "path": path, "message": f"{path}: {message}"}
            for message in messages]

def validate_contract(value, definition=None):
    """Validate the keywords used by the local note schema without coercion.

    This is deliberately a validator for this project's schema, not a general
    JSON Schema implementation. It also rejects non-JSON/nonfinite values in
    extension fields that the root schema permits.
    """
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    errors = []

    def fail(path, message):
        errors.append({"severity": "STOP", "code": "INVALID_CONTRACT", "path": path,
                       "message": f"{path}: {message}"})

    def matches(item, kind):
        return {
            "object": isinstance(item, dict), "array": isinstance(item, list),
            "string": isinstance(item, str), "boolean": type(item) is bool,
            "number": type(item) in (int, float), "integer": type(item) is int, "null": item is None,
        }.get(kind, False)

    def visit(item, spec, path, strict=False):
        strict = _strict_scope(path, strict)
        if "$ref" in spec:
            spec = schema["$defs"][spec["$ref"].removeprefix("#/$defs/")]
        types = spec.get("type", [])
        if isinstance(types, str):
            types = [types]
        if types and not any(matches(item, kind) for kind in types):
            fail(path, "expected " + " or ".join(types))
            return
        errors.extend(_strict_errors(item, spec, path, strict))
        if "const" in spec and item != spec["const"]:
            fail(path, "unsupported value")
        if "enum" in spec and item not in spec["enum"]:
            fail(path, "value is not in the allowed set")
        if isinstance(item, dict):
            for key in spec.get("required", []):
                if key not in item:
                    fail(f"{path}.{key}", "required field is missing")
            properties = spec.get("properties", {})
            for key, child in item.items():
                if key in properties:
                    visit(child, properties[key], f"{path}.{key}", strict)
                elif spec.get("additionalProperties") is False:
                    fail(f"{path}.{key}", "unknown field")
        elif isinstance(item, list):
            for index, child in enumerate(item):
                visit(child, spec.get("items", {}), f"{path}[{index}]", strict)
        elif isinstance(item, str) and len(item) < spec.get("minLength", 0):
            fail(path, f"minimum length is {spec['minLength']}")
        elif type(item) in (int, float):
            if "minimum" in spec and item < spec["minimum"]:
                fail(path, f"must be >= {spec['minimum']}")
            if "maximum" in spec and item > spec["maximum"]:
                fail(path, f"must be <= {spec['maximum']}")

    visit(value, definition if definition is not None else schema, "$")
    for path, key, item in _walk(value):
        if isinstance(item, float) and not math.isfinite(item):
            fail(path, "number must be finite")
        elif not isinstance(item, (dict, list, str, int, float, bool, type(None))):
            fail(path, "value must be JSON-compatible")
        if isinstance(item, dict) and any(not isinstance(k, str) for k in item):
            fail(path, "object keys must be strings")
    return errors

def require_contract(value, definition=None):
    errors = validate_contract(value, definition)
    if errors:
        raise ValueError("invalid clinical-note contract: " + " | ".join(x["message"] for x in errors))

def new_note(age_years=None, age_months=None, sex="unknown", language="pt-PT", privacy_mode="clinical_pseudonymized"):
    note = {
        "schema_version": "1.0",
        "language": language,
        "encounter": {
            "encounter_id": str(uuid.uuid4()),
            "age": {"years": age_years, "months": age_months},
            "sex": sex,
            "origin": None,
            "transfer_status": None,
            "functional_status": None,
            "cognitive_status": None,
            "living_context": None,
        },
        "history": {
            "chief_complaint": None,
            "present_illness": None,
            "past_medical_history": [],
            "past_surgical_history": [],
            "chronic_medications": [],
            "medication_discrepancies": [],
            "allergies": [],
            "social_history": None,
            "baseline_status": None,
            "source_reliability": None,
        },
        "timeline": [],
        "exam": {
            "vitals": [],
            "general": None,
            "neurologic": None,
            "respiratory": None,
            "cardiovascular": None,
            "abdominal": None,
            "skin_wounds": None,
            "extremities": None,
            "other": None,
        },
        "complementary_tests": {
            "laboratory": [], "blood_gas": [], "ecg": [],
            "imaging": [], "microbiology": [], "other": []
        },
        "assessment": {
            "problem_representation": None,
            "active_problems": [],
            "likely_diagnoses": [],
            "differential_diagnoses": [],
            "must_not_miss": [],
            "suggested_tests": [],
            "treatment_suggestions": [],
            "disposition": [],
            "reassessment": [],
            "contradictions_to_clarify": [],
            "limitations": [],
        },
        "clinician_validation": {
            "reviewed": False, "reviewer_role": None,
            "reviewed_at": None, "changes_made": None,
        },
        "privacy": {
            "mode": privacy_mode,
            "direct_identifiers_removed": False,
            "free_text_screened": False,
            "source_metadata_checked": False,
            "burned_in_identifiers_checked": False,
            "export_allowed": False,
            "privacy_notes": [],
        },
    }
    require_contract(note)
    return note

def route_attachment(kind):
    key = str(kind or "").strip().lower()
    return {
        "kind": key,
        "target_section": REPORT_SECTIONS.get(key, "other"),
        "modules": ATTACHMENT_ROUTES.get(key, ["other-clinical-image"]),
    }

def add_report(note, kind, provenance, official_report=None, ai_interpretation=None,
               findings=None, impression=None, limitations=None, source_reference=None,
               time_label=None, privacy_checked=False, burned_in_identifiers_checked=False):
    require_contract(note)
    require_boolean(privacy_checked, "privacy_checked")
    require_boolean(burned_in_identifiers_checked, "burned_in_identifiers_checked")
    route = route_attachment(kind)
    item = {
        "kind": kind,
        "time_label": time_label,
        "provenance": provenance,
        "source_reference": source_reference,
        "official_report": official_report,
        "ai_interpretation": ai_interpretation,
        "findings": findings,
        "impression": impression,
        "limitations": [] if limitations is None else limitations,
        "privacy_checked": privacy_checked,
        "burned_in_identifiers_checked": burned_in_identifiers_checked,
        "routed_modules": route["modules"],
    }
    require_contract(item, {"$ref": "#/$defs/report_item"})
    note["complementary_tests"].setdefault(route["target_section"], []).append(item)
    return item

def _walk(obj, path="$", key=None):
    """Visit each node once, including scalar list items and root values."""
    yield path, key, obj
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from _walk(v, f"{path}.{k}", k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from _walk(v, f"{path}[{i}]")

def _all_text(value, path="$", components=()):
    """Keep exact structural locations separate from human-readable JSONPath.

    A literal key containing dots/brackets must not impersonate an exempt
    canonical-source field when extension properties are present.
    """
    if isinstance(value, str) and value.strip():
        yield path, components, value
    elif isinstance(value, dict):
        for key, child in value.items():
            yield from _all_text(child, f"{path}.{key}", (*components, key))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from _all_text(child, f"{path}[{index}]", (*components, index))


# Keep the legacy ASCII/case-insensitive email shape, including Python re.I's
# four additional case-folding letters. This is a privacy screen, not an RFC
# validator. Each segment is scanned by find and one forward domain pass.
_EMAIL_LETTERS = frozenset("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZİıſK")
_EMAIL_LOCAL = _EMAIL_LETTERS | frozenset("0123456789._%+-")
_EMAIL_DOMAIN = _EMAIL_LETTERS | frozenset("0123456789.-")


def _email_domain_matches(text, start):
    letters_after_dot = 0
    eligible_dot = False
    for index in range(start, len(text)):
        char = text[index]
        if char not in _EMAIL_DOMAIN:
            return False
        if char == ".":
            eligible_dot = index > start
            letters_after_dot = 0
        elif eligible_dot and char in _EMAIL_LETTERS:
            letters_after_dot += 1
            if letters_after_dot >= 2:
                return True
        else:
            eligible_dot = False
    return False


def contains_email_shape(text):
    cursor = 0
    while True:
        at = text.find("@", cursor)
        if at < 0:
            return False
        cursor = at + 1
        if at > 0 and text[at - 1] in _EMAIL_LOCAL and _email_domain_matches(text, cursor):
            return True


def scan_privacy(note, policy=None):
    policy = policy or load_policy()
    forbidden = {x.lower() for x in policy["forbidden_direct_identifier_fields"]}
    findings = []
    for path, key, value in _walk(note):
        if str(key).lower() in forbidden and value not in (None, "", [], {}):
            findings.append({"severity": "STOP", "code": "DIRECT_IDENTIFIER_FIELD", "path": path,
                             "message": f"Direct identifier field is not allowed: {key}"})
    compiled = []
    for rule in policy.get("free_text_flag_patterns", []):
        if rule.get("detector") == "email_shape_linear":
            compiled.append((rule["id"], contains_email_shape))
            continue
        if rule.get("detector") is not None:
            raise ValueError("unknown privacy detector")
        flags = re.I if "i" in rule.get("flags", "").lower() else 0
        compiled.append((rule["id"], re.compile(rule["pattern"], flags).search))
    trusted_paths = set()
    if note.get("therapeutic_plan"):
        from therapeutic_plan_workflow import trusted_source_paths
        trusted_paths = trusted_source_paths(note)
    for path, components, text in _all_text(note):
        if components in trusted_paths:
            continue
        for rid, matches in compiled:
            if matches(text):
                findings.append({"severity": "STOP", "code": "POSSIBLE_IDENTIFIER_IN_TEXT",
                                 "path": path, "pattern_id": rid,
                                 "message": f"Possible direct identifier detected in free text ({rid})."})
    return findings

_ALLERGY_NEGATION = json.loads((Path(__file__).resolve().parents[1] / "qa" / "allergy-general-negation.json").read_text(encoding="utf-8"))
_ALLERGY_PREFIX = re.compile(r"^(?:%s)\s*[:\-]\s*" % "|".join(map(re.escape, _ALLERGY_NEGATION["label_prefixes"])))
_ALLERGY_PHRASES = frozenset(_ALLERGY_NEGATION["phrases"])
_ALLERGY_UNCERTAIN = frozenset(_ALLERGY_NEGATION["uncertain_phrases"])

def _allergy_fold(line):
    """C47 A2 (contract v2), same as app/src/clinical-note/allergyStatus.ts: NFD, drop combining marks only (letters of every
    script are kept, so «青霉素» or «Пенициллин» never vanish), lower case, single spaces."""
    decomposed = unicodedata.normalize("NFD", str(line))
    return " ".join("".join(ch for ch in decomposed if not unicodedata.category(ch).startswith("M")).lower().split())

def _allergy_core(line):
    return re.sub(r"[\s.;,!]+$", "", _ALLERGY_PREFIX.sub("", re.sub(r"^[-•*]\s*", "", _allergy_fold(line))))

def is_general_allergy_negation(line):
    """C47: same strict reading as app/src/clinical-note/allergyStatus.ts (shared contract)."""
    return _allergy_core(line) in _ALLERGY_PHRASES

def is_allergy_status_uncertainty(line):
    """C47 A1: «No consta», «Alergias desconocidas»…: unknown or not recorded in the source; never an absence, never a substance."""
    return _allergy_core(line) in _ALLERGY_UNCERTAIN

def detect_data_quality_issues(note):
    issues = []
    encounter = note.get("encounter", {})
    provenance = encounter.get("demographics_provenance") or {}
    age = encounter.get("age", {})
    if (provenance.get("age") and (provenance["age"]["value"] != age.get("years") or age.get("months") is not None)
            or provenance.get("sex") and provenance["sex"]["value"] != encounter.get("sex")):
        issues.append({"severity": "STOP", "code": "DEMOGRAPHICS_PROVENANCE_MISMATCH",
                       "message": "Demographic provenance does not match the current encounter values."})
    h = note.get("history", {})
    if h.get("medication_discrepancies"):
        issues.append({"severity": "ALERT", "code": "MEDICATION_RECONCILIATION_DISCREPANCY",
                       "message": "Medication sources disagree; reconcile before treatment decisions."})
    if not isinstance(h.get("allergies"), list):
        issues.append({"severity": "ALERT", "code": "ALLERGY_STATUS_UNCLEAR",
                       "message": "Allergy status is not represented as a reviewed list."})
    # C47: the additive allergy_status must agree with the list it qualifies, and «none_known» needs a literal
    # statement whose every line is a general negation under the contract shared with the app.
    status = h.get("allergy_status")
    statement = [line for line in str(h.get("allergy_statement") or "").splitlines() if line.strip()]
    # A1/A4: with not_recorded or documented, the statement may only carry uncertainty literals; a positive literal there
    # (e.g. not_recorded + «Penicilina» + empty list) would be hidden by the human-readable documents, so it stops.
    if status is not None and isinstance(h.get("allergies"), list) and (
            (status in {"none_known", "not_recorded"} and h["allergies"]) or (status == "documented" and not h["allergies"])
            or (status == "none_known" and (not statement or not all(is_general_allergy_negation(line) for line in statement)))
            or (status in {"not_recorded", "documented"} and not all(is_allergy_status_uncertainty(line) for line in statement))):
        issues.append({"severity": "STOP", "code": "ALLERGY_STATUS_INCONSISTENT",
                       "message": "allergy_status contradicts the allergy list or its literal statement (none_known needs general negations; not_recorded/documented only allow uncertainty literals)."})
    for section, reports in note.get("complementary_tests", {}).items():
        for i, report in enumerate(reports):
            if report.get("ai_interpretation") and not report.get("provenance"):
                issues.append({"severity": "STOP", "code": "MISSING_PROVENANCE",
                               "message": f"{section}[{i}] AI interpretation has no provenance."})
            if report.get("ai_interpretation") and report.get("official_report") and report["ai_interpretation"] == report["official_report"]:
                issues.append({"severity": "CAUTION", "code": "AI_OFFICIAL_REPORT_COLLISION",
                               "message": f"{section}[{i}] AI interpretation duplicates official report; preserve provenance."})
    return issues

def validate_for_analysis(note):
    errors = validate_contract(note)
    if errors:
        return errors
    for key in ("schema_version", "encounter", "history", "exam", "complementary_tests", "assessment", "privacy"):
        if key not in note:
            errors.append({"severity": "STOP", "code": "MISSING_SECTION", "message": f"Missing note section: {key}"})
    if note.get("schema_version") != "1.0":
        errors.append({"severity": "STOP", "code": "SCHEMA_VERSION", "message": "Unsupported clinical-note schema version."})
    enc = note.get("encounter", {})
    if not enc.get("encounter_id"):
        errors.append({"severity": "STOP", "code": "ENCOUNTER_ID_REQUIRED", "message": "Pseudonymous encounter_id is required."})
    if enc.get("sex") not in {"female", "male", "intersex", "unknown"}:
        errors.append({"severity": "STOP", "code": "SEX_INVALID", "message": "Invalid sex value."})
    errors.extend(numeric_note_issues(note))
    errors.extend(scan_privacy(note))
    errors.extend(detect_data_quality_issues(note))
    return errors

# HC-EXPORT-SERVER (PR222): the first heading of a structured history generated by the app (es, pt, en). A report that
# carries it is a generated clinical history and is exported only with the linked review state of that history.
HC_REPORT_SIGNATURE = re.compile(
    r"^[ \t]*1\.[ \t]*(?:DATOS IDENTIFICATIVOS Y DEMOGRÁFICOS|DADOS DE IDENTIFICAÇÃO E DEMOGRÁFICOS|IDENTIFICATION AND DEMOGRAPHICS)[ \t]*$",
    re.M | re.I)
# Work retest C1 (07/12, case C): the signature alone is not enough. The ten numbered section headings the app writes
# (historyDocument.ts, es/pt/en); two of them on their own lines also mark a generated history.
_HC_SECTION_TITLES = (
    "datos identificativos y demograficos", "motivo de consulta", "antecedentes personales, quirurgicos, familiares y habitos",
    "alergias y medicacion habitual", "enfermedad actual", "exploracion fisica y constantes", "pruebas complementarias",
    "evolucion y tratamientos realizados", "valoracion clinica y problemas activos", "plan, interconsultas y destino documentado",
    "dados de identificacao e demograficos", "antecedentes pessoais, cirurgicos, familiares e habitos", "alergias e medicacao habitual",
    "historia da doenca atual", "exame objetivo e sinais vitais", "exames complementares", "evolucao e tratamentos efetuados",
    "avaliacao clinica e problemas ativos", "plano, interconsultas e destino documentado", "identification and demographics",
    "presenting complaint", "past medical, surgical and family history; habits", "allergies and usual medication",
    "history of present illness", "physical examination and vital signs", "investigations", "course and treatments given",
    "clinical assessment and active problems", "plan, consultations and documented disposition",
)
_HC_HEADING = re.compile(r"^\s*(?:10|[1-9])\.\s*(.+?)\s*$", re.M)
_HC_REVIEW_KEY = (os.environ.get("CLINICAL_NOTE_HC_REVIEW_HMAC_KEY") or "").encode("utf-8") or secrets.token_bytes(32)
HC_REVIEW_TEXT_MAX = 200_000


def normalize_report_text(text):
    """Line endings (CRLF/CR → LF), a leading BOM and Unicode composition do not change what the clinician reviewed."""
    return unicodedata.normalize("NFC", text.replace("\r\n", "\n").replace("\r", "\n")).lstrip("﻿")


def _fold(text):
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).casefold()


def is_generated_history(report):
    report = normalize_report_text(report)
    if HC_REPORT_SIGNATURE.search(report):
        return True
    titles = {_fold(match.group(1)) for match in _HC_HEADING.finditer(report)}
    return len(titles.intersection(_HC_SECTION_TITLES)) >= 2


def _hc_review_addendum(report, reviewed_text):
    """Text after the reviewed history, or None when the report does not start with it (both normalized)."""
    report, reviewed_text = normalize_report_text(report), normalize_report_text(reviewed_text)
    return report[len(reviewed_text):].strip() if report.startswith(reviewed_text) else None


# Work retest C2 (07/12): the server cannot see the clinician's reconciliation, but the reviewed history it attests says
# which values were reconciled away: the app renders them with a "not used for calculations" / "replaced by" label
# (historyDocument.ts, es/pt/en). Text added after the history that restates one of those values, without a label that
# it is not current, is the conflict the interface blocks (addendumReview.ts); the server refuses it from the text alone.
_HC_FIELD_WORDS = {
    "weight": re.compile(r"\bpeso\b|\bweight\b|\bkg\b"),
    "crcl": re.compile(r"clcr|crcl|aclaramiento|clearance|depuracion|depuracao|filtrado glomerular|\btfg\b|\bfge\b|\begfr\b"),
    "creatinine": re.compile(r"creatinin"),
    "glucose": re.compile(r"gluc|glic|glyc"),
    "bp": re.compile(r"\bta\b|\bpa\b|tension arterial|presion arterial|pressao arterial|blood pressure|\bbp\b"),
    "age": re.compile(r"\bedad\b|\banos\b|\bidade\b|\bage\b|\byears\b"),
}
_HC_STALE_MARK = re.compile(r"\((?:[^()]*?)(?:no se usa en calculos|nao e usado em calculos|not used for calculations"
                            r"|sustituido por|substituido por|replaced by)")
_HC_LABEL_WORD = (r"(?:no vigente|nao vigente|not current|no longer current|no actual|nao atual|histori\w*|previ[oa]s?(?!\s+(?:a|al)\b)"
                  r"|previous|former|anterior(?:es)?(?!\s+(?:a|al)\b)|sustituid\w*|substituid\w*|superseded|corregid\w*|corrigid\w*"
                  r"|corrected|descartad\w*|discarded|erroneo\w*|erroneous|outdated|desactualizad\w*|desatualizad\w*)")
_HC_LABEL = re.compile(_HC_LABEL_WORD)
_HC_LABEL_FILLER = re.compile(r"\b(?:dato|dado|valor|value|data|el|la|lo|los|las|o|os|a|as|um|uma|un|una|the|an|de|do|da|del|dos"
                              r"|das|of|y|e|and|ya|ja|already)\b")
_HC_CURRENT = re.compile(r"\b(?:vigente|actual|atual|current|presente|confirmad\w*)\b")
_HC_NUMBER = r"\d+(?:[.,]\d+)?(?:/\d+(?:[.,]\d+)?)?"
# Work C8 (PR224 issuecomment-7509514584): «mL / min», «mL/ min» and «mL /min» are the recognised unit mL/min written with spaces;
# the spaces around «/» of a recognised unit are ignored only to compare units, the text is never rewritten.
_HC_UNIT = re.compile(r"\s*(?:ml\s*/\s*min(?:\s*/\s*1[.,]73\s*m2)?|mg\s*/\s*dl|mmol\s*/\s*l|[µu]mol\s*/\s*l|kg|mmhg|anos|years)(?![^\W\d_])")
# Units a value of each field may carry (FIELD_UNIT, addendumReview.ts); a label naming another unit resolves nothing.
_HC_FIELD_UNIT = {"weight": re.compile(r"kg"), "crcl": re.compile(r"ml/min(?:/1[.,]73m2)?"), "creatinine": re.compile(r"mg/dl|[µu]mol/l"),
                  "glucose": re.compile(r"mg/dl|mmol/l"), "bp": re.compile(r"mmhg"), "age": re.compile(r"anos|years")}


def _hc_unit_key(unit):
    """A recognised unit for comparison only: spaces removed («ml / min» = «ml/min»); different units stay different."""
    return re.sub(r"\s+", "", unit or "")
# Work retest C4: «mL/min/1,73 m²» is one unit (the superscript is not folded by NFD) and «aclaramiento de creatinina» is one
# analyte (terms.ts HC-CLS-03), so neither «1,73» nor the word «creatinina» may stand for the value or the field.
_HC_INDEXED_UNIT = re.compile(r"\s*/\s*1[.,]73\s*m2")
_HC_CLEARANCE_OF = re.compile(r"\b(aclaramiento|clearance|depuracion|depuracao|filtrado glomerular)\s+(?:de|da|do|of)\s+"
                              r"(?:la\s+|a\s+)?creatinin\w*")
# A value belongs to the nearest field word of its own clause: «ClCr 45 mL/min; edad 28 años» binds 28 to the age.
_HC_CLAUSE_END = re.compile(r";|(?<!\d)[.,]|[.,](?!\d)")


def _hc_text(text):
    return _HC_CLEARANCE_OF.sub(r"\1", _HC_INDEXED_UNIT.sub("", _fold(normalize_report_text(text)).replace("\u00b2", "2")))


def _hc_keywords(line):
    return sorted((m.start(), m.end(), field) for field, words in _HC_FIELD_WORDS.items() for m in words.finditer(line))


def _hc_bound_keyword(line, keywords, start, end):
    """The field word a value belongs to: nearest before it in its clause, else after it in its clause, else before it."""
    ends = list(_HC_CLAUSE_END.finditer(line))
    low = max((m.end() for m in ends if m.end() <= start), default=0)
    high = min((m.start() for m in ends if m.start() >= end), default=len(line))
    before = [k for k in keywords if k[1] <= start]
    in_clause = [k for k in before if k[0] >= low]
    after = [k for k in keywords if k[0] >= end and k[1] <= high]
    return (in_clause or [None])[-1] or (after or [None])[0] or (before or [None])[-1]


def _hc_number(value):
    """Same figure however written: «78», «78,0» and «78.0» are one value (as num() in factReconciliation.ts)."""
    return "/".join(format(float(part.replace(",", ".")), "g") for part in value.split("/"))


# Work 08/12: the app names the field (and the value as written) of each reconciliation mark, one parenthesis per field:
# «Peso 80 kg. ClCr vigente: 45 mL/min. (peso 80 kg: sustituido por una corrección posterior; ...)» marks the weight 80 only.
_HC_FIELD_MARK = re.compile(rf"\(\s*([^():;\d]+?)(?:\s+({_HC_NUMBER})[^():;]*)?\s*:\s*(?:sustituido por|substituido por|replaced by)")


def _hc_stale_values(reviewed_text):
    """Values the reviewed history labels as reconciled away, per critical field (folded text)."""
    stale = {}
    for line in _hc_text(reviewed_text).split("\n"):
        named = [m for m in _HC_FIELD_MARK.finditer(line) if len({k[2] for k in _hc_keywords(m.group(1))}) == 1]
        if named:
            text = line[:named[0].start()]
            for m in named:
                field = _hc_keywords(m.group(1))[0][2]
                if m.group(2):
                    stale.setdefault(field, set()).add(_hc_number(m.group(2)))
                    continue
                # No single value written (the fragment states several for the field): every value of that field in the fragment.
                keywords = _hc_keywords(text)
                for value in re.finditer(_HC_NUMBER, text):
                    bound = _hc_bound_keyword(text, keywords, value.start(), value.end())
                    if bound and bound[2] == field:
                        stale.setdefault(field, set()).add(_hc_number(value.group()))
            continue
        # Work C7: a laboratory row lists several values, each with its own mark («28 (no vigente…) · 30 mL/min (no vigente…) · 45 mL/min
        # (valor vigente…)»): every marked value is read, not only the first.
        for mark in _HC_STALE_MARK.finditer(line):
            before = re.sub(r"\[[^\]]*\]", " ", line[:mark.start()]).rstrip()
            # Work C9: a recognised unit is read with its inner spaces («28 mL / min»); any other unit is one token, as before.
            value = re.search(rf"({_HC_NUMBER})(?:{_HC_UNIT.pattern}|\s*[^\d\s]*)\s*$", before)
            keywords = _hc_keywords(before[:value.start()]) if value else []
            if keywords:
                stale.setdefault(keywords[-1][2], set()).add(_hc_number(value.group(1)))
    return stale


def _hc_only_label(text):
    """Label words and filler only («dato no vigente», «valor anterior»): no number, no other word (onlyLabel, addendumReview.ts)."""
    return bool(_HC_LABEL.search(text)) and not re.search(r"\d", text) and not re.search(
        r"[^\W\d_]", _HC_LABEL_FILLER.sub(" ", _HC_LABEL.sub(" ", text)))


# Gemini SRV-09..11 (08/12, on fae82e32): only the exact label the interface inserts, for THIS field and THIS stale value,
# resolves an occurrence; a bracket naming another field, swapped values or «previo desconocido, vigente» resolves nothing.
_HC_EXACT_LABEL = re.compile(rf"\[\s*([^:\]\[]+?)\s*:\s*(?:dato no vigente|dado nao vigente|not current)\s+({_HC_NUMBER})([^;\]\[]*);"
                             rf"\s*(?:valor vigente confirmado|confirmed current value)\s*:\s*({_HC_NUMBER})([^;\]\[]*)\]")
_HC_MARK = "\x00"


def _hc_mask_labels(line, stale, labels):
    """Hides each exact generated label from the scan as \\x00 plus its index in `labels` (its field and stale value)."""
    def mask(match):
        fields = {k[2] for k in _hc_keywords(match.group(1))}
        value, current = _hc_number(match.group(2)), _hc_number(match.group(4))
        unit, current_unit = match.group(3).strip(), match.group(5).strip()
        field = next(iter(fields)) if len(fields) == 1 else None
        if (field is None or value not in stale.get(field, ()) or current in stale.get(field, ()) or _hc_unit_key(unit) != _hc_unit_key(current_unit)
                or (unit and not (_HC_UNIT.fullmatch(" " + unit) and _HC_FIELD_UNIT[field].fullmatch(_hc_unit_key(unit))))):
            return match.group()
        labels.append((field, value, _hc_unit_key(unit)))
        return _HC_MARK + chr(0xE000 + len(labels) - 1)
    return _HC_EXACT_LABEL.sub(mask, line)


def _hc_occurrence_labelled(line, keyword_end, start, end, field, value, labels):
    """A label right after the value (and unit), or between the field word and the value, resolves that occurrence."""
    after = line[end:]
    written = _HC_UNIT.match(after)
    unit = _hc_unit_key(written.group()) if written else ""
    after = after[written.end():] if written else after
    exact = re.match(r"\s*[)\]]?\s*\x00(.)", after)
    if exact:
        # The exact label names this field, this value and the unit written with it (none written: the field's unit).
        label_field, label_value, label_unit = labels[ord(exact.group(1)) - 0xE000]
        return (label_field, label_value) == (field, value) and (not unit or not label_unit or unit == label_unit)
    bracket = re.match(r"\s*[(\[]([^()\[\]]*)[)\]]", after)  # «(dato no vigente)»: only label and filler words
    if bracket:
        if _hc_only_label(bracket.group(1)):
            return True
    else:
        # «28 mL/min no vigente», not «28 mL/min previo desconocido» nor «28 mL/min previo, vigente» (same proposition).
        clause = re.split(r";|[.!?](?=\s|$)", after, maxsplit=1)[0]
        phrase = re.split(r"[,;]", clause)[0]
        if (re.match(rf"\s*[\-–:]?\s*{_HC_LABEL_WORD}", phrase) and _hc_only_label(phrase)
                and not _HC_CURRENT.search(_HC_LABEL.sub(" ", clause[len(phrase):]))):
            return True
    between = line[keyword_end:start]
    if re.search(r"[\d,;()\[\]]", between):
        return False
    return _hc_only_label(between)  # «ClCr previo 28», not «ClCr previo desconocido 28» nor «ClCr previo vigente 28»


def hc_addendum_conflicts(reviewed_text, addendum):
    """Lines added after the reviewed history that restate a reconciled-away value without labelling it not current."""
    stale = _hc_stale_values(reviewed_text)
    if not stale or not addendum:
        return []
    last = _hc_text(reviewed_text).rstrip().split("\n")[-1]
    conflicts, previous = [], last
    for raw in _hc_text(addendum).split("\n"):
        if not raw.strip():
            continue
        # The exact bracket label the interface inserts ("[ClCr: dato no vigente 28 mL/min; ...]") is hidden from the scan
        # and marks the occurrence of that field and value right before it as labelled.
        labels = []
        line = _hc_mask_labels(raw, stale, labels)
        # A field named alone on the previous line gives its context to a bare value on this one.
        context = {k[2] for k in _hc_keywords(previous)} if not re.search(r"\d", previous) else set()
        keywords = _hc_keywords(line)
        for match in re.finditer(rf"(?<![\d.,/]){_HC_NUMBER}(?![\d/]|[.,]\d)", line):
            value = _hc_number(match.group())
            bound = _hc_bound_keyword(line, keywords, match.start(), match.end())
            keyword_end = bound[1] if bound and bound[1] <= match.start() else 0
            for field in sorted({bound[2]} if bound else context):
                if value in stale.get(field, ()) and not _hc_occurrence_labelled(line, keyword_end, match.start(),
                                                                                 match.end(), field, value, labels):
                    conflicts.append({"field": field, "value": value})
        previous = raw
    return conflicts


def history_review_attestation(reviewed_text, version, history_hash, addendum):
    payload = json.dumps({"text": normalize_report_text(reviewed_text), "version": version, "hash": history_hash,
                          "addendum": normalize_report_text(addendum).strip()},
                         ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hmac.new(_HC_REVIEW_KEY, b"hc-review-attestation-v1\0" + payload, hashlib.sha256).hexdigest()


def _valid_hc_attestation(token, *fields):
    return (isinstance(token, str) and re.fullmatch(r"[0-9a-f]{64}", token) is not None
            and hmac.compare_digest(token, history_review_attestation(*fields)))


def attest_history_review(payload):
    """Server attestation of the clinician's review of a report taken from the clinical history (Work retest C1).

    Called by the interface once the history version is reviewed and the report has no pending or conflicting addendum.
    It binds the reviewed text, the history version/hash and the exact text appended after it; export refuses any other
    text. Text appended after the history that restates a value the reviewed history labels as reconciled away is refused.

    Trust boundary (Work retest C2): the history, its reconciliation and the version/hash are built in the browser from
    the source documents; the server never receives them, so it cannot recompute the hash or prove the reconciliation.
    The attestation proves integrity of what was attested and that the review step was taken in this session (local
    token, loopback origin); it does not prove professional identity, nor that a client holding the session token sent
    the history the clinician actually reviewed. Server-side verification of the reconciliation itself would require
    the server to build the history from the documents (HC→PLAN contract, a draft that stays inactive).
    """
    text, version, history_hash, report = (payload.get(key) for key in ("reviewed_text", "version", "hash", "report"))
    if not all(isinstance(value, str) and value.strip() for value in (text, version, history_hash, report)):
        raise ValueError("history review attestation requires reviewed_text, version, hash and report")
    if len(text) > HC_REVIEW_TEXT_MAX or len(report) > HC_REVIEW_TEXT_MAX or len(version) > 64 or len(history_hash) > 128:
        raise ValueError("history review attestation input is too large")
    addendum = _hc_review_addendum(report, text)
    if addendum is None:
        raise ValueError("the report does not start with the reviewed clinical-history text")
    if hc_addendum_conflicts(text, addendum):
        raise ValueError("the text added after the reviewed history restates a value that is no longer current")
    return {"attestation": history_review_attestation(text, version, history_hash, addendum)}


def history_review_findings(note):
    """Server-side check of the clinical-history review (HC-LIBRE) before any export.

    The browser blocks export while a critical value is unreconciled, the report is not the reviewed version, or an
    addendum is unreviewed or contradicts a reconciled value. This repeats that gate on the server, so a request that
    skips the interface cannot export an unreviewed history: the report must start with exactly the reviewed text, and
    that text, the history version/hash and anything appended after it must carry the server attestation issued at
    review time. A request that edits the reviewed text, or appends text after the review, is refused.
    It does not replace the clinician's review; it only refuses inconsistent, unattested or missing review states.
    """
    discharge = note.get("discharge") if isinstance(note.get("discharge"), dict) else {}
    report = discharge.get("report") if isinstance(discharge.get("report"), str) else ""
    review = note.get("history_review")

    def stop(code, message):
        return {"severity": "STOP", "code": code, "message": message}

    missing = stop("HC_REVIEW_MISSING", "The report contains a generated clinical history without its linked review state.")
    if review is None:
        return [missing] if is_generated_history(report) else []
    invalid = [stop("HC_REVIEW_INVALID", "The clinical-history review state is malformed.")]
    if not isinstance(review, dict) or review.get("schema") != "hc-review/1":
        return invalid
    open_fields, linked, conflicts = review.get("reconciliation_open"), review.get("linked"), review.get("addendum_conflicts")
    if type(open_fields) is not int or open_fields < 0 or type(linked) is not bool:
        return invalid
    findings = []
    if open_fields:
        findings.append(stop("HC_RECONCILIATION_OPEN", "A critical value of the clinical history is not reconciled."))
    if not linked:
        if is_generated_history(report):
            findings.append(missing)
        return findings
    if review.get("reviewed") is not True:
        findings.append(stop("HC_REPORT_NOT_REVIEWED", "The report is not the reviewed version of the clinical history."))
    text = review.get("reviewed_text")
    addendum = _hc_review_addendum(report, text) if isinstance(text, str) and text.strip() else None
    if addendum is None:
        findings.append(stop("HC_REPORT_MODIFIED", "The report does not start with the reviewed clinical-history text."))
    else:
        version, history_hash, token = review.get("version"), review.get("hash"), review.get("attestation")
        bound = isinstance(version, str) and version.strip() and isinstance(history_hash, str) and history_hash.strip()
        if not bound or not _valid_hc_attestation(token, text, version, history_hash, addendum):
            if bound and addendum and _valid_hc_attestation(token, text, version, history_hash, ""):
                findings.append(stop("HC_ADDENDUM_UNREVIEWED", "Text added to the clinical history has not been reviewed."))
            else:
                findings.append(stop("HC_REVIEW_NOT_ATTESTED",
                                     "The reviewed clinical-history text, its version or the text added after it was not attested by the server at review time."))
    if review.get("addendum_pending") is not False:
        findings.append(stop("HC_ADDENDUM_UNREVIEWED", "Text added to the clinical history has not been reviewed."))
    if type(conflicts) is not int or conflicts != 0 or (addendum and hc_addendum_conflicts(text, addendum)):
        findings.append(stop("HC_ADDENDUM_CONFLICT", "Added text states a value that is no longer current."))
    return findings


def validate_for_export(note):
    findings = validate_for_analysis(note)
    if any(x["code"] == "INVALID_CONTRACT" for x in findings):
        return {"blocked": True, "findings": findings, "export_allowed": False}
    p = note.get("privacy", {})
    if p.get("direct_identifiers_removed") is not True:
        findings.append({"severity": "STOP", "code": "DIRECT_IDENTIFIERS_NOT_CLEARED", "message": "Direct identifiers have not been cleared."})
    if p.get("free_text_screened") is not True:
        findings.append({"severity": "STOP", "code": "FREE_TEXT_NOT_SCREENED", "message": "Free text has not been screened for identifiers."})
    if note.get("clinician_validation", {}).get("reviewed") is not True:
        findings.append({"severity": "STOP", "code": "CLINICIAN_REVIEW_REQUIRED", "message": "Clinician review is required before export."})
    if p.get("mode") == "external_anonymized" and p.get("source_metadata_checked") is not True:
        findings.append({"severity": "STOP", "code": "SOURCE_METADATA_NOT_CHECKED", "message": "Source metadata must be checked for external anonymized export."})
    has_embedded_image_interpretation = any(
        r.get("ai_interpretation")
        for reports in note.get("complementary_tests", {}).values()
        for r in reports
        if isinstance(r, dict)
    )
    if p.get("mode") == "external_anonymized" and has_embedded_image_interpretation and p.get("burned_in_identifiers_checked") is not True:
        findings.append({"severity": "STOP", "code": "BURNED_IN_IDENTIFIERS_NOT_CHECKED",
                         "message": "Burned-in identifiers must be checked for external export of image-derived content."})
    # Shared by HTTP, PDF, DOCX and JSON exporters; omitting the plan cannot turn
    # old treatment suggestions into a reviewed prescription via a boolean.
    findings.extend(history_review_findings(note))
    from therapeutic_plan_workflow import export_findings
    findings.extend(export_findings(note))
    blocked = any(x["severity"] == "STOP" for x in findings)
    return {"blocked": blocked, "findings": findings, "export_allowed": not blocked}

def diagnostic_support_contract(note):
    """Return the privacy-safe structured context expected by the reasoning layer."""
    issues = validate_for_analysis(note)
    if any(x["severity"] == "STOP" for x in issues):
        return {"blocked": True, "issues": issues, "context": None}
    context = deepcopy(note)
    context.pop("privacy", None)
    context.pop("clinician_validation", None)
    return {
        "blocked": False,
        "issues": issues,
        "context": context,
        "required_output": {
            "problem_representation": "concise synthesis",
            "likely_diagnoses": "ranked qualitative confidence high/moderate/low",
            "differential_diagnoses": "alternatives with evidence for/against",
            "must_not_miss": "time-critical alternatives",
            "suggested_tests": "only tests that discriminate or change management",
            "treatment_suggestions": "stabilization then syndrome-specific treatment",
            "disposition": "admit/observe/discharge/escalate with rationale",
            "reassessment": "what to recheck and when",
            "limitations": "missing data and uncertainty",
        },
    }
