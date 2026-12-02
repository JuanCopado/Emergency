"""Read actual canonical exports for the final-text contract, using synthetic text.

The frontend has its own mapping/interaction tests. This harness verifies the
existing API/export boundary and version-bound review; it is not a browser test
or a clinical acceptance. No diagnostic engine or medication calculation runs.
"""
import argparse
from copy import deepcopy
import hashlib
from html import unescape
import io
import json
from pathlib import Path
import re
import sys
import zipfile

QA = Path(__file__).resolve().parent
sys.path.insert(0, str(QA.parent / "scripts"))
from cli_paths import input_file, output_directory
from clinical_note_api import dispatch, export_note_bytes
from clinical_note_support import new_note, validate_for_export
from synthetic_therapy_review import review_synthetic_plan


FIXTURE = json.loads((QA / "final-text-export-cases.json").read_text(encoding="utf-8"))
FORMATS = ("json", "pdf", "docx")
TEST_SOURCE = "texto-final-revisado:tests"
EVOLUTION_SOURCE = "texto-final-revisado:evolution"


def _report(text, source):
    return {
        "kind": "clinical_note_text", "time_label": None,
        "provenance": "clinician_entry", "source_reference": source,
        "official_report": text, "ai_interpretation": None,
        "findings": None, "impression": None, "limitations": [],
        "privacy_checked": True, "burned_in_identifiers_checked": True,
        "routed_modules": [],
    }


def synthetic_mapped_note(language):
    """Payload contract after mapping, including independent entries to preserve."""
    note = new_note(age_years=40)
    note["language"] = language
    note["history"]["chief_complaint"] = "F09 caso sintético, sin paciente real."
    note["complementary_tests"]["other"] = [
        _report(FIXTURE["unrelated_tests"], "synthetic-independent-report"),
        _report(FIXTURE["tests"], TEST_SOURCE),
    ]
    note["timeline"] = [
        {"time_label": "08:30", "event": FIXTURE["unrelated_evolution"], "source": "synthetic-independent-event"},
        {"time_label": "", "event": FIXTURE["evolution"], "source": EVOLUTION_SOURCE},
    ]
    note["privacy"].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note["clinician_validation"].update(reviewed=True, reviewer_role="treating_clinician")
    return note


def _document_text(data, fmt):
    if fmt == "pdf":
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(data))
        return "\n".join(page.extract_text() for page in reader.pages)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        xml = archive.read("word/document.xml").decode("utf-8")
    # The canonical writer emits w:t nodes with escaped literal text. Extract
    # these nodes without an XML parser or any DTD/entity expansion capability.
    return "\n".join(unescape(text) for text in re.findall(r"<w:t(?:\s[^>]*)?>(.*?)</w:t>", xml, re.DOTALL))


def _normalize(text):
    # Paragraph wrapping changes whitespace; punctuation, numbers, units and
    # Unicode must survive exactly. No accent folding or character replacement.
    return " ".join(text.split())


def verify_exports(note, expected, output=None, label="note", forbidden=()):
    """Generate/read all three formats and check every expected literal once."""
    original = deepcopy(note)
    results = []
    for fmt in FORMATS:
        data = export_note_bytes(note, fmt)
        if fmt == "json":
            actual = json.loads(data)
            own_reports = [r for r in actual["complementary_tests"]["other"] if r.get("source_reference") == TEST_SOURCE]
            own_events = [r for r in actual["timeline"] if r.get("source") == EVOLUTION_SOURCE]
            assert len(own_reports) == len(own_events) == 1, "missing or duplicated final-text entry"
            assert own_reports[0]["official_report"] == FIXTURE["tests"]
            assert own_events[0]["event"] == FIXTURE["evolution"]
            assert own_events[0]["time_label"] == "", "invented timeline timestamp"
            assert actual["complementary_tests"] == note["complementary_tests"]
            assert actual["timeline"] == note["timeline"]
            if note.get("therapeutic_plan"):
                assert actual["therapeutic_plan"] == note["therapeutic_plan"]
            text = json.dumps(actual, ensure_ascii=False)
        else:
            text = _document_text(data, fmt)
        for value in forbidden:
            assert value not in text, (label, fmt, "replaced text leaked into export")
        if fmt == "json":
            # Exact field equality above includes line breaks; the full JSON
            # carries escaped newlines, so count the individual sentinel lines.
            for value in expected:
                for line in value.splitlines():
                    assert text.count(line) == 1, (label, fmt, line)
        else:
            normalized = _normalize(text)
            for value in expected:
                assert normalized.count(_normalize(value)) == 1, (label, fmt, value)
        if output:
            (output / f"{label}.{fmt}").write_bytes(data)
        results.append({"format": fmt, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "literal_fidelity": "PASS"})
    assert note == original, "export mutated source payload"
    return results


def expect_rejected(note):
    """A stale review or privacy failure must block every actual exporter."""
    assert validate_for_export(note)["blocked"], "invalid note is exportable"
    for fmt in FORMATS:
        try:
            export_note_bytes(note, fmt)
        except ValueError:
            continue
        raise AssertionError(f"{fmt} accepted a note with an invalid review")


def review_transferred_plan(note):
    """Exercise the same canonical edit/review contract, with synthetic operator confirmations."""
    review_synthetic_plan(note)
    before_sections = deepcopy(note["therapeutic_plan"]["sections"])
    old_text = before_sections["medications"]
    old_review = deepcopy(note["therapeutic_review"])
    note["therapeutic_plan"]["sections"]["medications"] = FIXTURE["plan"]
    note["clinician_validation"]["reviewed"] = False
    expect_rejected(note)
    # An unchanged checkbox or retained old receipt is insufficient, even when
    # a caller tries to set the note-wide review flag again.
    note["clinician_validation"]["reviewed"] = True
    expect_rejected(note)
    status, validated = dispatch("/api/clinical-note/therapy/validate", {
        "note": note,
        "confirmations": {"individualized": True, "medication_safety_reviewed": True},
    })
    assert status == 200 and not validated["blocked"], validated
    note["therapeutic_review"] = validated["review"]
    assert note["therapeutic_review"]["plan_digest"] != old_review["plan_digest"]
    assert not validate_for_export(note)["blocked"]
    for key, value in before_sections.items():
        assert note["therapeutic_plan"]["sections"][key] == (FIXTURE["plan"] if key == "medications" else value)
    return old_text


def run_case(language, output=None):
    note = synthetic_mapped_note(language)
    expected = [FIXTURE[key] for key in ("tests", "evolution", "unrelated_tests", "unrelated_evolution")]
    plain = verify_exports(note, expected, output, language + "-mapped")
    old_text = review_transferred_plan(note)
    reviewed = verify_exports(note, [*expected, FIXTURE["plan"]], output, language + "-reviewed-plan", forbidden=(old_text,))
    return {"language": language, "mapped": plain, "reviewed_plan": reviewed,
            "obsolete_review_rejected_all_formats": True, "other_sections_preserved": True}


def run(output=None):
    if output:
        output.mkdir(parents=True, exist_ok=True)
    return {
        "synthetic_only": True, "scope": "canonical API and actual export file contents",
        "browser_test": False, "physical_arm64_test": False,
        "clinical_acceptance": False, "source_payload": "synthetic contract fixture; frontend mapping is tested separately",
        "cases": [run_case(language, output) for language in FIXTURE["languages"]],
    }


def run_captured_payload(path, output=None):
    """Use the unmodified payload captured from App by the opt-in JSDOM test."""
    raw = path.read_bytes()
    capture = json.loads(raw)
    if capture.get("synthetic_only") is not True or capture.get("fixture") != "final-text-export-cases.json":
        raise ValueError("only the explicit synthetic App fixture capture is accepted")
    note = capture["note"]
    expected = [FIXTURE[key] for key in ("tests", "evolution", "unrelated_tests", "unrelated_evolution")]
    if output:
        output.mkdir(parents=True, exist_ok=True)
    mapped = verify_exports(note, expected, output, "app-capture-mapped")
    # Preserve the raw captured payload: the further plan workflow operates on
    # a copy and uses real backend draft/review endpoints with synthetic input.
    plan_note = deepcopy(note)
    old_text = review_transferred_plan(plan_note)
    reviewed = verify_exports(plan_note, [*expected, FIXTURE["plan"]], output,
                              "app-capture-reviewed-plan", forbidden=(old_text,))
    return {
        "synthetic_only": True, "source_payload_sha256": hashlib.sha256(raw).hexdigest(),
        "source_payload": "Actual App buildNote captured at HTTP export boundary in JSDOM",
        "http_transport_in_app_test": "mocked", "backend_generation_and_review": "real canonical functions",
        "browser_test": False, "physical_arm64_test": False, "clinical_acceptance": False,
        "captured_fields_exported_without_reconstruction": True,
        "mapped": mapped, "reviewed_plan": reviewed,
        "obsolete_review_rejected_all_formats": True,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=output_directory)
    parser.add_argument("--captured-payload", type=input_file)
    args = parser.parse_args()
    report = run_captured_payload(args.captured_payload, args.output_dir) if args.captured_payload else run(args.output_dir)
    serialized = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output_dir:
        (args.output_dir / "RESULTADOS.json").write_text(serialized, encoding="utf-8")
    print(serialized)
