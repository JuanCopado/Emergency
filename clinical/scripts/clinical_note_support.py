#!/usr/bin/env python3
"""Structured clinical-note support, privacy preflight and attachment routing."""

import json
import math
import re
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

    def visit(item, spec, path):
        if "$ref" in spec:
            spec = schema["$defs"][spec["$ref"].removeprefix("#/$defs/")]
        types = spec.get("type", [])
        if isinstance(types, str):
            types = [types]
        if types and not any(matches(item, kind) for kind in types):
            fail(path, "expected " + " or ".join(types))
            return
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
                    visit(child, properties[key], f"{path}.{key}")
                elif spec.get("additionalProperties") is False:
                    fail(f"{path}.{key}", "unknown field")
        elif isinstance(item, list):
            for index, child in enumerate(item):
                visit(child, spec.get("items", {}), f"{path}[{index}]")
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

def detect_data_quality_issues(note):
    issues = []
    h = note.get("history", {})
    if h.get("medication_discrepancies"):
        issues.append({"severity": "ALERT", "code": "MEDICATION_RECONCILIATION_DISCREPANCY",
                       "message": "Medication sources disagree; reconcile before treatment decisions."})
    if not isinstance(h.get("allergies"), list):
        issues.append({"severity": "ALERT", "code": "ALLERGY_STATUS_UNCLEAR",
                       "message": "Allergy status is not represented as a reviewed list."})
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
    errors.extend(scan_privacy(note))
    errors.extend(detect_data_quality_issues(note))
    return errors

# HC-EXPORT-SERVER (PR222): the first heading of a structured history generated by the app (es, pt, en). A report that
# carries it is a generated clinical history and is exported only with the linked review state of that history.
HC_REPORT_SIGNATURE = re.compile(
    r"^1\. (?:DATOS IDENTIFICATIVOS Y DEMOGRÁFICOS|DADOS DE IDENTIFICAÇÃO E DEMOGRÁFICOS|IDENTIFICATION AND DEMOGRAPHICS)[ \t]*$",
    re.M)


def history_review_findings(note):
    """Server-side check of the clinical-history review (HC-LIBRE) before any export.

    The browser blocks export while a critical value is unreconciled, the report is not the reviewed version, or an
    addendum is unreviewed or contradicts a reconciled value. This repeats that gate on the server, so a request that
    skips the interface cannot export an unreviewed history: the report must start with exactly the reviewed text.
    It does not replace the clinician's review; it only refuses inconsistent or missing review states.
    """
    discharge = note.get("discharge") if isinstance(note.get("discharge"), dict) else {}
    report = discharge.get("report") if isinstance(discharge.get("report"), str) else ""
    review = note.get("history_review")

    def stop(code, message):
        return {"severity": "STOP", "code": code, "message": message}

    missing = stop("HC_REVIEW_MISSING", "The report contains a generated clinical history without its linked review state.")
    if review is None:
        return [missing] if HC_REPORT_SIGNATURE.search(report) else []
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
        if HC_REPORT_SIGNATURE.search(report):
            findings.append(missing)
        return findings
    if review.get("reviewed") is not True:
        findings.append(stop("HC_REPORT_NOT_REVIEWED", "The report is not the reviewed version of the clinical history."))
    text = review.get("reviewed_text")
    if not isinstance(text, str) or not text.strip() or not report.startswith(text):
        findings.append(stop("HC_REPORT_MODIFIED", "The report does not start with the reviewed clinical-history text."))
    if review.get("addendum_pending") is not False:
        findings.append(stop("HC_ADDENDUM_UNREVIEWED", "Text added to the clinical history has not been reviewed."))
    if type(conflicts) is not int or conflicts != 0:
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
