#!/usr/bin/env python3
"""Trusted clinical-note API facade and local HTTP adapter.

Safety properties:
- pseudonymous note contract only;
- direct-identifier privacy checks run before diagnostic analysis/export;
- uploaded originals are never persisted by this adapter;
- text extraction is limited to plain-text-like files;
- binary image/PDF/DICOM uploads are routed but never autonomously interpreted here;
- only clinician-accepted upload results are persisted into the structured note;
- deterministic diagnostic support resets clinician sign-off;
- exports use the central privacy-gated exporter.
"""

import ssl
import io
import zipfile
from xml.parsers import expat
import html
import argparse
import base64
import binascii
import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import tempfile
import uuid
from copy import deepcopy
from http import HTTPStatus
from pathlib import Path
from http_transport import (
    BoundedHTTPServer, DeadlineRequestHandler, RequestRejection, json_request_size,
)
from clinical_http_boundary import configure_local_server, require_local_request
from pediatric_outpatient_calculator import ZERO_ROUNDED_VOLUME_ERROR
from pediatric_numbers import PATIENT_WEIGHT_RANGE_ERROR
from patient_weight_request import COCKCROFT_GAULT_PATHS, parse_medication_request

from clinical_note_diagnostic_engine import analyze
from clinical_note_exporter import DISCHARGE_DOCUMENTS, PROFESSIONAL_REPORT_PDF, export_docx, export_json, export_pdf
from clinical_note_vision_adapter import (
    VisionProviderConfigError, VisionProviderResponseError, VisionProviderUnavailable,
    invoke as invoke_clinical_vision, is_configured as clinical_vision_is_configured,
)
import image_upload_guard
from clinical_note_support import (
    add_report,
    attest_history_review,
    new_note,
    require_boolean,
    require_contract,
    route_attachment,
    scan_privacy,
    validate_for_analysis,
    validate_for_export,
)

try:
    from pediatric_outpatient_alert_engine import evaluate as pediatric_medication_alerts
except Exception:
    pediatric_medication_alerts = None

API_VERSION = "1.0"
MAX_UPLOAD_BYTES = image_upload_guard.MAX_TRANSFER_BYTES
MAX_TEXT_CHARS = 120_000
TEXT_UPLOAD_TOO_LARGE_ERROR = "clinical text upload exceeds character limit"
TEXT_EXTENSIONS = {".txt", ".csv", ".json", ".xml", ".md", ".log", ".tsv"}
PREPARED_HMAC_KEY = (os.environ.get("CLINICAL_NOTE_PREPARED_HMAC_KEY") or "").encode("utf-8") or secrets.token_bytes(32)
# M10: filename hints (es/pt/en) so skin/wound photos reach `skin-wound-image` guard-rails.
SKIN_WOUND_NAME_HINTS = (
    "piel", "pele", "skin", "wound", "herida", "ferida", "lesion", "lesao", "lesão",
    "ulcer", "úlcera", "quemadura", "queimadura", "burn", "dermat", "rash", "celulit",
    "cellulit", "absces", "abscess", "mordedura", "mordedur",
)
TEXT_MIME_TYPES = {
    "text/plain", "text/csv", "application/json", "application/xml",
    "text/xml", "text/markdown", "text/tab-separated-values",
}


# Static codes only: the interface explains them; the clinician's text is never echoed.
NARRATIVE_NUMBER_CODES = frozenset({"NARRATIVE_NUMBER_UNRESOLVED", "NARRATIVE_WEIGHT_RANGE"})


class TextUploadTooLarge(ValueError):
    """A text upload must be rejected whole rather than silently shortened."""


def _prepared_signature_payload(prepared):
    payload = deepcopy(prepared)
    payload.pop("integrity_token", None)
    return json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def _sign_prepared(prepared):
    signed = deepcopy(prepared)
    signed["integrity_token"] = hmac.new(
        PREPARED_HMAC_KEY, _prepared_signature_payload(signed), hashlib.sha256
    ).hexdigest()
    return signed


def _verify_prepared(prepared):
    if not isinstance(prepared, dict):
        raise ValueError("prepared upload is required")
    token = str(prepared.get("integrity_token") or "")
    if not token:
        raise ValueError("prepared upload integrity token is missing")
    expected = hmac.new(
        PREPARED_HMAC_KEY, _prepared_signature_payload(prepared), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(token, expected):
        raise ValueError("prepared upload integrity check failed")



# Ordered like the original chain of `if` tests: the first matching rule decides the routing.
NAME_HINT_RULES = (
    ("ecg", ("ecg", "ekg", "electrocard")),
    ("blood_gas", ("gasometr", "blood_gas", "abg", "vbg")),
    ("microbiology", ("microbi", "culture", "cultivo", "hemocult")),
    ("laboratory_report", ("laborat", "analit", "analyt", "hemogram", "bioq")),
    ("pocus", ("pocus", "ultrasound", "ecografia", "ultrasom")),
    ("ct", ("ct_", "ct-", "tac", "tc_", "tc-", "mri", "rm_")),
    ("xray", ("xray", "x-ray", "radiogr", "_rx", "rx_")),
    ("skin_wound", SKIN_WOUND_NAME_HINTS),
)


def _clean_name(filename):
    return image_upload_guard.clean_filename(filename).lower()


def name_hint_categories(filename):
    """Every category whose filename hint matches, in routing order (data only, never decides)."""
    name = _clean_name(filename)
    return [kind for kind, hints in NAME_HINT_RULES if any(x in name for x in hints)]


def infer_attachment_kind_with_source(filename, mime_type=None, explicit_kind=None):
    """Return (kind, source). Same routing as ever; `source` only reports where it came from.

    source: explicit | inferred_from_filename | inferred_from_container | default_unclassified.
    None of these verifies the real modality of the file content.
    """
    if explicit_kind:
        return str(explicit_kind).strip().lower(), "explicit"
    name = _clean_name(filename)
    mime = str(mime_type or "").lower()
    for kind, hints in NAME_HINT_RULES:
        if any(x in name for x in hints):
            return kind, "inferred_from_filename"
    if name.endswith(".dcm") or "dicom" in mime:
        return "other_image", "inferred_from_container"
    if name.endswith(".pdf") or mime == "application/pdf":
        return "pdf_document", "inferred_from_container"
    return "other_image", "default_unclassified"


def infer_attachment_kind(filename, mime_type=None, explicit_kind=None):
    return infer_attachment_kind_with_source(filename, mime_type, explicit_kind)[0]


def kind_assessment(filename, kind, kind_source, explicit_kind=None):
    """Technical, non-clinical record of how the category was reached.

    It never changes routing, confidence, abstention or the provider request. `suspected` is a
    heuristic from the filename only; `demonstrable` is reserved and is never emitted here because
    nothing in this module can contradict the declared category from the container alone.
    RGB, EXIF or a missing DICOM header are deliberately NOT used: a camera photo can legitimately
    show an ECG, a radiograph or a POCUS screen.
    """
    hints = name_hint_categories(filename)
    codes = []
    if "skin_wound" in hints and kind != "skin_wound":
        codes.append("skin_name_hint_not_effective")
    if len(hints) >= 2:
        codes.append("multiple_name_hints")
    if kind_source == "explicit" and hints and kind not in hints:
        codes.append("explicit_differs_from_name_hint")
    if codes:
        discordance = "suspected"
    elif kind_source == "default_unclassified":
        discordance = "unknown"
        codes.append("no_category_no_hint")
    else:
        discordance = "none"
    return {
        "kind_explicit": str(explicit_kind).strip().lower() if explicit_kind else None,
        "name_hints_matched": hints,
        "modality_verification": "not_verified",
        "kind_discordance": discordance,
        "suspicion_codes": codes,
    }


def _decode_upload(content_base64):
    if not isinstance(content_base64, str) or not content_base64:
        raise ValueError("content_base64 is required")
    try:
        raw = base64.b64decode(content_base64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("invalid base64 upload") from exc
    if not raw:
        raise ValueError("empty upload")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ValueError(f"upload exceeds {MAX_UPLOAD_BYTES} bytes")
    return raw


def _extract_text(raw, filename, mime_type):
    suffix = Path(filename).suffix.lower()
    mime = str(mime_type or "").split(";", 1)[0].strip().lower()
    if suffix not in TEXT_EXTENSIONS and mime not in TEXT_MIME_TYPES and not mime.startswith("text/"):
        return None
    if b"\x00" in raw[:4096]:
        return None
    text = None
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        return None
    if len(text) > MAX_TEXT_CHARS:
        raise TextUploadTooLarge(TEXT_UPLOAD_TOO_LARGE_ERROR)
    return text


def _privacy_for_text(text):
    probe = new_note()
    probe["history"]["present_illness"] = text
    findings = scan_privacy(probe)
    return findings


def prepare_upload(filename, mime_type, content_base64, explicit_kind=None):
    filename = image_upload_guard.clean_filename(filename)
    raw = _decode_upload(content_base64)
    kind, kind_source = infer_attachment_kind_with_source(filename, mime_type, explicit_kind)
    route = route_attachment(kind)
    is_media = image_upload_guard.sniff(raw) is not None or image_upload_guard.declares_media(filename, mime_type)
    extracted_text = None if is_media else _extract_text(raw, filename, mime_type)
    digest = hashlib.sha256(raw).hexdigest()
    privacy_probe_text = filename + ("\n" + extracted_text if extracted_text else "")
    privacy_findings = _privacy_for_text(privacy_probe_text)
    privacy_stop = any(x.get("severity") == "STOP" for x in privacy_findings)
    binary_requires_review = extracted_text is None
    media = None
    if binary_requires_review:
        # M10-F02/F03: content must match its declared type and be structurally sound.
        media = image_upload_guard.inspect_media(raw, filename, mime_type)
    # M10-F04: every binary (photos of skin/wounds, ophthalmology, blood-gas screens...)
    # may carry faces, tattoos, wristbands or screen identifiers.
    burned_in_required = binary_requires_review
    if privacy_stop:
        privacy_status = "STOP"
    elif binary_requires_review:
        privacy_status = "REVIEW_REQUIRED"
    else:
        privacy_status = "PASS"
    processing_status = "text_extracted" if extracted_text is not None else "routed_external"
    return _sign_prepared({
        "api_version": API_VERSION,
        "upload_id": str(uuid.uuid4()),
        "filename": filename,
        "mime_type": (media or {}).get("mime_type") or mime_type or mimetypes.guess_type(filename)[0] or "application/octet-stream",
        "media": media,
        "size_bytes": len(raw),
        "sha256": digest,
        "kind": kind,
        "kind_source": kind_source,
        "kind_assessment": kind_assessment(filename, kind, kind_source, explicit_kind),
        "route": route,
        "privacy": {
            "status": privacy_status,
            "findings": privacy_findings,
            "manual_file_privacy_review_required": binary_requires_review,
            "burned_in_identifier_review_required": burned_in_required,
        },
        "extracted": {
            "official_report": extracted_text,
            "ai_interpretation": None,
        },
        "processing": {
            "status": processing_status,
            "message": (
                "Text extracted for clinician review; no autonomous clinical interpretation performed."
                if extracted_text is not None
                else "Binary source routed to the central clinical module. Interpretation must be supplied by the trusted module and reviewed by a clinician."
            ),
            "modules": route["modules"],
        },
        "original_retained": False,
    })



def interpret_prepared_upload(prepared, content_base64, privacy_checked=False,
                              burned_in_identifiers_checked=False,
                              vision_transport=None, vision_env=None):
    """Invoke the configured binary interpreter without persisting its proposal."""
    require_boolean(privacy_checked, "privacy_checked")
    require_boolean(burned_in_identifiers_checked, "burned_in_identifiers_checked")
    _verify_prepared(prepared)
    raw = _decode_upload(content_base64)
    digest = hashlib.sha256(raw).hexdigest()
    if digest != str(prepared.get("sha256") or ""):
        raise ValueError("upload content no longer matches the prepared sha256")
    if int(prepared.get("size_bytes") or 0) != len(raw):
        raise ValueError("upload content size no longer matches the prepared upload")

    media = prepared.get("media") or {}
    if media.get("status") == "unsuitable":
        # M10-F07: fail closed with an explicit abstention; the provider is never called.
        return _abstained_upload(prepared, media)
    if media.get("format") not in image_upload_guard.IMAGE_FORMATS:
        return _abstained_upload(prepared, {"quality_flags": ["unsupported_external_format"]})
    result = invoke_clinical_vision(
        prepared,
        content_base64,
        privacy_checked=privacy_checked,
        burned_in_identifiers_checked=burned_in_identifiers_checked,
        env=vision_env,
        transport=vision_transport,
    )
    proposal = result.get("result") or {}
    privacy_findings = scan_privacy(proposal)
    if any(x.get("severity") == "STOP" for x in privacy_findings):
        raise ValueError("vision interpretation output contains possible direct identifiers")

    updated = deepcopy(prepared)
    if updated.get("media"):
        updated["media"]["metadata_stripped_for_provider"] = True
    updated["extracted"] = {
        "official_report": proposal.get("official_report"),
        "ai_interpretation": proposal.get("ai_interpretation"),
    }
    updated["processing"] = {
        **(updated.get("processing") or {}),
        "status": "vision_abstained" if proposal.get("abstained") else "vision_interpreted",
        "message": ("Provider abstained; no interpretation available." if proposal.get("abstained")
                    else "Provider interpretation requires clinician review and explicit acceptance."),
        "provider": proposal.get("provider"),
        "model": proposal.get("model"),
        "confidence": proposal.get("confidence"),
        "findings": proposal.get("findings"),
        "impression": proposal.get("impression"),
        "limitations": proposal.get("limitations") or [],
        "safety_flags": proposal.get("safety_flags") or [],
        "provider_confidence": proposal.get("provider_confidence"),
    }
    updated["privacy"] = {
        **(updated.get("privacy") or {}),
        "status": "PASS",
        "manual_file_privacy_review_required": False,
        "burned_in_identifier_review_required": False,
        "provider_output_findings": privacy_findings,
    }
    updated = _sign_prepared(updated)
    return {
        "prepared": updated,
        "review_required": True,
        "persisted": False,
        "routed_modules": result.get("routed_modules") or [],
    }


def _abstained_upload(prepared, media):
    updated = deepcopy(prepared)
    flags = list(media.get("quality_flags") or [])
    updated["processing"] = {
        **(updated.get("processing") or {}),
        "status": "vision_abstained",
        "message": "Image unsuitable for interpretation (" + ", ".join(flags) + "); no provider call was made. Obtain a new image or examine in person.",
        "provider": None, "model": None, "confidence": None,
        "findings": None, "impression": None,
        "limitations": ["abstained: " + ", ".join(flags)],
        "safety_flags": ["abstained_before_provider"],
    }
    updated["extracted"] = {"official_report": None, "ai_interpretation": None}
    return {"prepared": _sign_prepared(updated), "review_required": True,
            "persisted": False, "routed_modules": prepared.get("processing", {}).get("modules") or []}


def _accepted_provenance(prepared, ai_interpretation):
    if prepared.get("processing", {}).get("status") == "vision_abstained":
        # No automatic result exists: any accepted text was typed or edited by the clinician.
        # The attempt stays auditable via the report limitations and prepared_integrity_token.
        return "clinician_entry"
    if prepared.get("processing", {}).get("status") == "vision_interpreted":
        return "ai_document_extraction" if prepared.get("kind") == "pdf_document" else "ai_image_interpretation"
    if ai_interpretation:
        if prepared.get("processing", {}).get("status") == "text_extracted":
            return "ai_document_extraction"
        return "ai_image_interpretation"
    if prepared.get("processing", {}).get("status") == "text_extracted":
        return "external_record"
    return "device_measurement"


def accept_prepared_upload(note, prepared, clinician_edit=None,
                           privacy_checked=False, burned_in_identifiers_checked=False):
    require_boolean(privacy_checked, "privacy_checked")
    require_boolean(burned_in_identifiers_checked, "burned_in_identifiers_checked")
    require_contract(note)
    if not isinstance(note, dict) or not isinstance(prepared, dict):
        raise ValueError("note and prepared upload are required")
    _verify_prepared(prepared)
    privacy = prepared.get("privacy", {})
    if privacy.get("status") == "STOP":
        raise ValueError("upload privacy STOP must be resolved before acceptance")
    if privacy.get("manual_file_privacy_review_required") and not privacy_checked:
        raise ValueError("manual file privacy review is required before acceptance")
    if privacy.get("burned_in_identifier_review_required") and not burned_in_identifiers_checked:
        raise ValueError("burned-in identifier review is required before acceptance")

    edit = {} if clinician_edit is None else clinician_edit
    editable_text = ("official_report", "ai_interpretation", "findings", "impression", "time_label")
    require_contract(edit, {
        "type": "object",
        "properties": {
            **{key: {"type": ["string", "null"]} for key in editable_text},
            "limitations": {"type": "array", "items": {"type": "string"}},
        },
        "additionalProperties": False,
    })
    extracted = prepared.get("extracted", {})
    processing = prepared.get("processing", {})
    original = {
        "official_report": extracted.get("official_report"),
        "ai_interpretation": extracted.get("ai_interpretation"),
        "findings": processing.get("findings"),
        "impression": processing.get("impression"),
        "limitations": deepcopy(processing.get("limitations", [])),
    }
    require_contract(original, {"$ref": "#/$defs/interpretation_fields"})
    accepted_fields = {key: deepcopy(edit[key] if key in edit else value)
                       for key, value in original.items()}
    if not any(accepted_fields[key] and accepted_fields[key].strip()
               for key in ("official_report", "ai_interpretation", "findings", "impression")):
        raise ValueError("accepted upload must contain reviewed extracted/official or interpreted text")

    candidate = deepcopy(note)
    source_reference = "sha256:" + str(prepared.get("sha256", ""))
    report = add_report(
        candidate,
        prepared.get("kind") or "other_image",
        _accepted_provenance(prepared, accepted_fields["ai_interpretation"]),
        **accepted_fields,
        source_reference=source_reference,
        time_label=edit.get("time_label"),
        privacy_checked=privacy_checked or privacy.get("status") == "PASS",
        burned_in_identifiers_checked=burned_in_identifiers_checked,
    )
    # Server-derived history of acceptance, not a signature of the final note.
    # The prepared HMAC format and source SHA-256 remain unchanged.
    report["acceptance_provenance"] = {
        "contract_version": "1.0",
        "upload_id": prepared["upload_id"],
        "source_sha256": prepared["sha256"],
        "prepared_integrity_token": prepared["integrity_token"],
        "original": deepcopy(original),
        "accepted": deepcopy(accepted_fields),
        "edited_fields": [key for key in original if original[key] != accepted_fields[key]],
    }
    candidate.setdefault("timeline", []).append({
        "time_label": edit.get("time_label") or "MCDT",
        "event": f"Accepted {prepared.get('kind') or 'attachment'} result",
        "source": source_reference,
    })
    candidate.setdefault("clinician_validation", {})["reviewed"] = False
    candidate["clinician_validation"]["changes_made"] = "Accepted MCDT result added; clinician validation required again."

    findings = validate_for_analysis(candidate)
    stops = [x for x in findings if x.get("severity") == "STOP"]
    if stops:
        raise ValueError("accepted result fails note privacy/analysis gate: " + " | ".join(x["message"] for x in stops))
    return {"note": candidate, "report": report, "findings": findings}


def run_diagnostic_support(note):
    result = analyze(note, apply_to_note=True)
    assessment = result.get("assessment") or {}
    treatments = assessment.get("treatment_suggestions") or []
    medication_gate = {
        "status": "REVIEW_REQUIRED" if treatments else "NOT_APPLICABLE",
        "actionable": False if treatments else True,
        "required_module": "medication-selection-safety" if treatments else None,
        "message": (
            "Treatment suggestions are diagnostic-support output only. Medication choice/dose must pass the central medication-selection-safety pathway before being displayed as actionable."
            if treatments else "No treatment suggestion requires medication safety review."
        ),
    }
    result["medication_safety_gate"] = medication_gate
    return result


def medication_preflight(payload):
    mode = str(payload.get("mode") or "").strip().lower()
    if mode == "pediatric_outpatient_regimen":
        if pediatric_medication_alerts is None:
            raise ValueError("pediatric medication safety engine unavailable")
        return pediatric_medication_alerts(
            payload.get("regimen_id"),
            payload.get("patient") or {},
            active_medications=payload.get("active_medications"),
            product=payload.get("product"),
        )
    return {
        "blocked": False,
        "prescription_status": "REVIEW_REQUIRED",
        "highest_severity": "ALERT",
        "alerts": [{
            "severity": "ALERT",
            "code": "CENTRAL_MEDICATION_REVIEW_REQUIRED",
            "message": "No structured medication regimen was supplied for deterministic interaction/dose checking.",
            "action": "Route the proposed drug/regimen through medication-selection-safety and the relevant central dosing module before making it actionable.",
        }],
    }


def export_note_bytes(note, fmt, document="full", plan_course_transfer=None, display_decimal="."):
    if display_decimal not in (".", ","):
        raise ValueError("Unsupported decimal separator")
    fmt = str(fmt or "").lower()
    if document not in (*DISCHARGE_DOCUMENTS, PROFESSIONAL_REPORT_PDF):
        raise ValueError("document must be full, professional, patient or professional-report")
    if document != "full" and fmt not in ("docx", "pdf"):
        raise ValueError("separate discharge documents are exported as docx or pdf")
    gate = validate_for_export(note)
    if gate["blocked"]:
        raise ValueError("export blocked: " + " | ".join(
            x["message"] for x in gate["findings"] if x.get("severity") == "STOP"
        ))
    suffix = {"docx": ".docx", "pdf": ".pdf", "json": ".json"}.get(fmt)
    if not suffix:
        raise ValueError("format must be docx, pdf or json")
    if fmt == "json":
        from therapeutic_plan_workflow import export_payload
        return (json.dumps(export_payload(note), ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with tempfile.TemporaryDirectory() as directory:
        out = Path(directory) / {"docx": "clinical-note.docx", "pdf": "clinical-note.pdf"}[fmt]
        if fmt == "docx":
            export_docx(note, out, document, plan_course_transfer, display_decimal)
        elif fmt == "pdf":
            export_pdf(note, out, document, plan_course_transfer, display_decimal)
        return out.read_bytes()


# Routes that only pass the request payload to one function (kept out of dispatch's branch count).
_PAYLOAD_ROUTES = {
    "/api/clinical-note/history-review/attest": attest_history_review,
    "/api/clinical-note/medication/preflight": lambda payload: medication_preflight(payload),
}


def _check_word_xml(xml):
    """Check generated WordprocessingML without loading DTDs or expanding entities."""
    namespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main "
    path = []
    bodies = 0

    def reject(*_args):
        raise ValueError("invalid generated document")

    def start(tag, _attrs):
        nonlocal bodies
        path.append(tag)
        if path == [namespace + "document", namespace + "body"]:
            bodies += 1

    parser = expat.ParserCreate(namespace_separator=" ")
    parser.StartDoctypeDeclHandler = reject
    parser.EntityDeclHandler = reject
    parser.ExternalEntityRefHandler = reject
    parser.StartElementHandler = start
    parser.EndElementHandler = lambda _tag: path.pop()
    try:
        parser.Parse(xml, True)
    except expat.ExpatError as exc:
        raise ValueError("invalid generated document") from exc
    if bodies != 1:
        reject()


def _check_generated_word(content):
    # Only locally generated files. Validate the archive and the main document before binding it.
    with zipfile.ZipFile(io.BytesIO(base64.b64decode(content, validate=True))) as archive:
        if archive.testzip() is not None:
            raise ValueError("invalid generated document")
        _check_word_xml(archive.read("word/document.xml"))


def _bind_export(path, raw, status, body):
    """Bind the exact HTTP request to its file without modifying the document."""
    if status != HTTPStatus.OK or path not in ("/api/clinical-note/export", "/api/pediatric-outpatient/export"):
        return body
    # A transport acknowledgement contains no file and must not acquire a digest.
    if "filename" not in body and "content_base64" not in body:
        return body
    if not isinstance(body.get("filename"), str) or not isinstance(body.get("content_base64"), str):
        raise ValueError("incomplete generated file")
    if body["filename"].endswith(".docx"):
        _check_generated_word(body["content_base64"])
    digest = hashlib.sha256(raw)
    digest.update(b"\0")
    digest.update(body["content_base64"].encode("ascii"))
    return {**body, "export_sha256": digest.hexdigest()}


def dispatch(path, payload):
    if not isinstance(payload, dict):
        raise ValueError("request payload must be an object")
    if path == "/api/acute-medications/catalog":
        from acute_medication_api import catalog
        return HTTPStatus.OK, catalog()
    if path == "/api/acute-medications/calculate":
        from acute_medication_api import calculate_request
        return HTTPStatus.OK, calculate_request(payload)
    if path == "/api/acute-medications/export":
        from acute_medication_api import export_request
        return HTTPStatus.OK, export_request(payload)
    if path == "/api/clinical-scores/catalog":
        from clinical_scores_api import catalog
        return HTTPStatus.OK, catalog()
    if path == "/api/clinical-scores/calculate":
        from clinical_scores_api import calculate_request
        return HTTPStatus.OK, calculate_request(payload)
    if path == "/api/clinical-scores/formulas/catalog":
        from clinical_formulas_api import catalog as formulas_catalog
        return HTTPStatus.OK, formulas_catalog()
    if path == "/api/clinical-scores/formulas/calculate":
        from clinical_formulas_api import calculate_request as formulas_calculate
        return HTTPStatus.OK, formulas_calculate(payload)
    if path == "/api/pediatric-outpatient/export":
        from pediatric_result_exporter import export_request
        return HTTPStatus.OK, export_request(payload)
    if path == "/api/pediatric-outpatient/calculate":
        from pediatric_outpatient_api import calculate_request
        return HTTPStatus.OK, calculate_request(payload)
    if path == "/api/clinical-note/new":
        return HTTPStatus.OK, new_note(
            age_years=payload.get("age_years"),
            age_months=payload.get("age_months"),
            sex=payload.get("sex", "unknown"),
            language=payload.get("language", "pt-PT"),
            privacy_mode=payload.get("privacy_mode", "clinical_pseudonymized"),
        )
    if path == "/api/clinical-note/preflight":
        note = payload.get("note") or {}
        findings = validate_for_analysis(note)
        return HTTPStatus.OK, {
            "blocked": any(x.get("severity") == "STOP" for x in findings),
            "findings": findings,
        }
    if path == "/api/clinical-note/upload/prepare":
        try:
            prepared = prepare_upload(
                payload.get("filename"),
                payload.get("mime_type"),
                payload.get("content_base64"),
                payload.get("explicit_kind"),
            )
        except TextUploadTooLarge:
            # Fixed public metadata only: never echo filename or document text.
            return HTTPStatus.UNPROCESSABLE_ENTITY, {
                "error": TEXT_UPLOAD_TOO_LARGE_ERROR,
                "error_code": "text_upload_too_large",
                "max_text_chars": MAX_TEXT_CHARS,
            }
        return HTTPStatus.OK, prepared
    if path == "/api/clinical-note/upload/interpret":
        return HTTPStatus.OK, interpret_prepared_upload(
            payload.get("prepared") or {},
            payload.get("content_base64"),
            privacy_checked=payload.get("privacy_checked", False),
            burned_in_identifiers_checked=payload.get("burned_in_identifiers_checked", False),
        )
    if path == "/api/clinical-note/upload/accept":
        return HTTPStatus.OK, accept_prepared_upload(
            payload.get("note") or {},
            payload.get("prepared") or {},
            clinician_edit=payload.get("clinician_edit"),
            privacy_checked=payload.get("privacy_checked", False),
            burned_in_identifiers_checked=payload.get("burned_in_identifiers_checked", False),
        )
    if path == "/api/clinical-note/analyze":
        return HTTPStatus.OK, run_diagnostic_support(payload.get("note") or {})
    if path == "/api/clinical-note/discharge/templates":
        from discharge_templates import templates
        return HTTPStatus.OK, templates(payload.get("language", "es"), payload.get("module_id"))
    if path == "/api/clinical-note/alerts/registry":
        from safety_alert_rules import status
        return HTTPStatus.OK, status()
    if path == "/api/clinical-note/guidelines/lifecycle":
        from guideline_update_lifecycle import status
        return HTTPStatus.OK, status(payload.get("language", "es"))
    if path == "/api/clinical-note/therapy/catalog":
        from therapeutic_plan_sources import catalog
        return HTTPStatus.OK, catalog()
    if path == "/api/clinical-note/therapy/suggest":
        from therapeutic_plan_workflow import suggest
        return HTTPStatus.OK, suggest(payload)
    if path == "/api/clinical-note/therapy/flow":
        from therapeutic_flow import generate
        return HTTPStatus.OK, generate(payload)
    if path == "/api/clinical-note/therapy/preview":
        from therapeutic_flow import preview
        return HTTPStatus.OK, preview(payload)
    if path == "/api/clinical-note/therapy/tests/prepare":
        from therapeutic_test_calculations import prepare
        return HTTPStatus.OK, prepare(payload)
    if path == "/api/clinical-note/therapy/tests/calculate":
        from therapeutic_test_calculations import calculate
        return HTTPStatus.OK, calculate(payload)
    if path == "/api/clinical-note/therapy/validate":
        from therapeutic_plan_workflow import validate
        return HTTPStatus.OK, validate(payload)
    if path in _PAYLOAD_ROUTES:
        return HTTPStatus.OK, _PAYLOAD_ROUTES[path](payload)
    if path == "/api/clinical-note/export":
        fmt = payload.get("format")
        document = payload.get("document", "full")
        data = export_note_bytes(payload.get("note") or {}, fmt, document, payload.get("plan_course_transfer"), payload.get("display_decimal", "."))
        ext = {"docx": "docx", "pdf": "pdf", "json": "json"}[str(fmt).lower()]
        mime = {
            "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "pdf": "application/pdf",
            "json": "application/json",
        }[ext]
        return HTTPStatus.OK, {
            "filename": f"clinical-note.{ext}" if document == "full" else f"clinical-note-{document}.{ext}",
            "mime_type": mime,
            "content_base64": base64.b64encode(data).decode("ascii"),
        }
    return HTTPStatus.NOT_FOUND, {"error": "unknown endpoint"}


# Audited, static messages of known safety boundaries, by route. Arbitrary exception text could contain PHI and is never echoed.
_PUBLIC_ERRORS = {
    "no matching age/weight band for regimen": ("/api/pediatric-outpatient/calculate",),
    ZERO_ROUNDED_VOLUME_ERROR: ("/api/pediatric-outpatient/calculate", "/api/pediatric-outpatient/export"),
    PATIENT_WEIGHT_RANGE_ERROR: COCKCROFT_GAULT_PATHS,
}


def _public_error(path, exc):
    message = exc.args[0] if len(exc.args) == 1 and isinstance(exc.args[0], str) else None
    return message if path in _PUBLIC_ERRORS.get(message, ()) else "invalid clinical request"


class ClinicalNoteHandler(DeadlineRequestHandler):
    server_version = "EmergencyClinicalNoteAPI/1.0"

    def _send(self, status, body, *, head_only=False):
        # Neutralize markup, then encode those entities as JSON Unicode escapes.
        # Quotes stay JSON syntax; decoded strings retain their exact content.
        escaped = html.escape(json.dumps(body, ensure_ascii=False), quote=False)
        raw = (escaped.replace("&lt;", "\\u003c").replace("&gt;", "\\u003e")
               .replace("&amp;", "\\u0026").encode("utf-8"))
        self.send_response(int(status))
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Connection", "close")
        self.end_headers()
        if not head_only:
            self.wfile.write(raw)

    def send_error(self, code, message=None, explain=None):
        # BaseHTTPRequestHandler can otherwise reflect a private request-line in
        # an HTML parser error. Ignore both supplied messages and URL fragments.
        self.close_connection = True
        if self.request_version == "HTTP/0.9":
            # Python 3.12 retains this fallback on malformed request versions;
            # errors still need an HTTP status line and the security headers.
            self.request_version = "HTTP/1.0"
        self._send(code, {"error": "invalid HTTP request"}, head_only=self.command == "HEAD")

    def do_GET(self):
        try:
            require_local_request(self, credential=False)
        except RequestRejection as exc:
            self._send(exc.status, {"error": str(exc)})
            return
        if self.path == "/api/clinical-note/health":
            self._send(HTTPStatus.OK, {"status": "ok", "api_version": API_VERSION})
        else:
            self._send(HTTPStatus.NOT_FOUND, {"error": "not found"})

    def do_POST(self):
        self.close_connection = True
        try:
            require_local_request(self)
            size = json_request_size(self.headers, MAX_UPLOAD_BYTES * 2 + 1_000_000)
            raw = self.rfile.read(size)
            if len(raw) != size:
                self._send(HTTPStatus.BAD_REQUEST, {"error": "incomplete request body"})
                return
            self.connection.settimeout(self.timeout)
            payload = parse_medication_request(raw.decode("utf-8"), self.path)
            if not isinstance(payload, dict):
                raise ValueError("request body must be a JSON object")
            status, body = dispatch(self.path, payload)
            self._send(status, _bind_export(self.path, raw, status, body))
        except RequestRejection as exc:
            self._send(exc.status, {"error": str(exc)})
        except (TimeoutError, ConnectionError):
            return  # Close a timed-out/disconnected transport without dispatch.
        except (json.JSONDecodeError, UnicodeDecodeError):
            self._send(HTTPStatus.BAD_REQUEST, {"error": "invalid JSON"})
        except VisionProviderResponseError:
            self._send(HTTPStatus.BAD_GATEWAY, {"error": "clinical vision provider returned an invalid response"})
        except VisionProviderConfigError:
            self._send(HTTPStatus.SERVICE_UNAVAILABLE, {"error": "clinical vision provider is not configured"})
        except VisionProviderUnavailable:
            self._send(HTTPStatus.SERVICE_UNAVAILABLE, {"error": "clinical vision provider unavailable"})
        except image_upload_guard.MediaRejected:
            self._send(HTTPStatus.UNPROCESSABLE_ENTITY, {"error": "invalid or unsupported clinical image or filename"})
        except ValueError as exc:
            body = {"error": _public_error(self.path, exc)}
            if getattr(exc, "code", None) in NARRATIVE_NUMBER_CODES:
                body["error_code"] = exc.code
            self._send(HTTPStatus.UNPROCESSABLE_ENTITY, body)
        except Exception:
            # Preserve the HTTP contract without echoing exception text or PHI.
            self._send(HTTPStatus.INTERNAL_SERVER_ERROR, {
                "error": "clinical-note backend failure",
            })

    def log_message(self, fmt, *args):
        # BaseHTTPRequestHandler logs the request-line, including any query string.
        # Do not emit potentially identifying URLs or clinical input to stderr.
        return


def make_server(port=0, *, ui_port=None, session_token=None, host="127.0.0.1",
                tls_context=None):
    if host not in {"127.0.0.1", "localhost"}:
        raise ValueError("Direct network exposure is disabled; an authenticated deployment is required")
    server = BoundedHTTPServer((host, port), ClinicalNoteHandler, tls_context=tls_context)
    try:
        configure_local_server(server, ui_port=ui_port, session_token=session_token)
    except Exception:
        server.server_close()
        raise
    return server


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--ui-port", type=int, default=5173)
    parser.add_argument("--allow-network", action="store_true")
    parser.add_argument("--tls-cert")
    parser.add_argument("--tls-key")
    args = parser.parse_args()
    if args.allow_network or args.host not in {"127.0.0.1", "localhost"}:
        parser.error("Direct network exposure is disabled; an authenticated deployment is required")
    if bool(args.tls_cert) != bool(args.tls_key):
        raise SystemExit("TLS requires both --tls-cert and --tls-key")
    token = os.environ.get("EMERGENCY_LOCAL_API_TOKEN")
    if not token:
        parser.error("Start the local launcher to provision the private API session credential")
    context = None
    if args.tls_cert:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        context.load_cert_chain(args.tls_cert, args.tls_key)
    server = make_server(args.port, host=args.host, ui_port=args.ui_port,
                         session_token=token, tls_context=context)
    print(f"Clinical-note API listening on {'HTTPS' if context else 'loopback HTTP'} port {args.port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
