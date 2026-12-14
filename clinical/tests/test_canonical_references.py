"""F2 (decisión del propietario 10/12/2026): referencias canónicas resueltas por el servidor desde identificadores;
detector de privacidad intacto. Datos ficticios."""
from pathlib import Path
import json
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from canonical_references import catalog, resolve
from clinical_note_exporter import export_docx, export_json, note_to_sections, professional_report_sections
from clinical_note_support import new_note, scan_privacy, validate_contract, validate_for_export

URL = "https://www.nhs.uk/medicines/paracetamol-for-adults/"


def reviewed(refs=None, report="Plan revisado del episodio. Fuente canónica: frequent/paracetamol."):
    note = new_note(age_years=52, language="es-ES")
    note["privacy"].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note["clinician_validation"].update(reviewed=True, reviewer_role="treating_clinician")
    note["discharge"] = {"report": report, "instructions": "", "treatment": "", "follow_up": "", "warning_signs": ""}
    if refs is not None:
        note["evidence_refs"] = refs
    return note


def text(sections):
    return json.dumps(sections, ensure_ascii=False)


class CanonicalReferences(unittest.TestCase):
    def test_catalog_is_the_existing_evidence_files_with_https_entries(self):
        data = catalog()
        self.assertEqual(set(data), {"frequent", "acute", "fourPlan", "guide"})
        self.assertEqual(data["frequent"]["entries"]["paracetamol"]["url"], URL)
        for source in data.values():
            self.assertTrue(source["revision"])
            self.assertEqual(len(source["file_sha256"]), 64)

    def test_present_reference_is_rendered_by_the_server_in_every_document(self):
        note = reviewed([{"catalog": "frequent", "id": "paracetamol"}])
        self.assertEqual(validate_contract(note), [])
        self.assertFalse(validate_for_export(note)["blocked"])
        for sections in (note_to_sections(note), note_to_sections(note, "professional"), professional_report_sections(note)):
            rendered = text(sections)
            self.assertIn("Referencias canónicas", rendered)
            self.assertIn("NHS · paracetamol adulto", rendered)
            self.assertIn(URL, rendered)
        with tempfile.TemporaryDirectory() as tmp:
            export_docx(note, Path(tmp) / "n.docx")
            with zipfile.ZipFile(Path(tmp) / "n.docx") as z:
                self.assertIn("paracetamol-for-adults", z.read("word/document.xml").decode("utf-8"))
            export_json(note, Path(tmp) / "n.json")
            data = json.loads((Path(tmp) / "n.json").read_text(encoding="utf-8"))
        self.assertEqual(data["evidence_references_resolved"][0]["status"], "verified")
        self.assertEqual(data["evidence_references_resolved"][0]["url"], URL)

    def test_absent_reference_adds_no_section(self):
        self.assertNotIn("Referencias canónicas", text(note_to_sections(reviewed())))

    def test_unknown_identifier_is_declared_not_verifiable_and_nothing_is_invented(self):
        note = reviewed([{"catalog": "frequent", "id": "inexistente"}, {"catalog": "acute", "id": "paracetamol"}])
        self.assertEqual([item["status"] for item in resolve(note["evidence_refs"])], ["not_verifiable", "not_verifiable"])
        rendered = text(note_to_sections(note))
        self.assertIn("[frequent/inexistente] no verificable", rendered)
        self.assertIn("[acute/paracetamol] no verificable", rendered)
        self.assertNotIn(URL, rendered)

    def test_client_title_url_or_hash_is_rejected_by_the_contract(self):
        for extra in ({"title": "x"}, {"url": URL}, {"sha256": "0" * 64}):
            self.assertTrue(validate_contract(reviewed([{"catalog": "frequent", "id": "paracetamol", **extra}])))
        self.assertTrue(validate_contract(reviewed([{"catalog": "otro", "id": "paracetamol"}])))

    def test_privacy_detector_unchanged(self):
        codes = lambda note: {f["code"] for f in scan_privacy(note)}
        # The canonical citation copied as free text is still blocked, as before.
        self.assertIn("POSSIBLE_IDENTIFIER_IN_TEXT", codes(reviewed(report="NHS · paracetamol adulto · " + URL)))
        # Synthetic identifiers in free text stay blocked even with valid identifiers attached.
        for leak in ("MRN: ABCDE", "passport: ABCDEF", "DNI: 00000000X", "NHS number: ABCDEFGHIJ"):
            self.assertIn("POSSIBLE_IDENTIFIER_IN_TEXT", codes(reviewed([{"catalog": "frequent", "id": "paracetamol"}], report=leak)), leak)
        # Clean clinical text with structured identifiers passes.
        self.assertEqual(codes(reviewed([{"catalog": "frequent", "id": "paracetamol"}])) & {"POSSIBLE_IDENTIFIER_IN_TEXT"}, set())


class C47ClientContentIsNeverPrintedAsReference(unittest.TestCase):
    """C47: identifiers follow the contract (catalog key format, length) and malformed client content never reaches
    the reference section. Datos ficticios."""

    def test_review_digest_accepts_rejected_and_valid_refs_together(self):
        # C47 cierre: the C46 source binding (Codex) sorts the resolved snapshot; a rejected ref (catalog/id None)
        # next to a valid one raised TypeError before the integration fix.
        from therapeutic_plan_workflow import context_digest
        note = new_note()
        note["evidence_refs"] = [{"catalog": "frequent", "id": "atsAbx"}, {"catalog": "frequent", "id": "https://evil.example/x"}]
        digest = context_digest(note)
        self.assertRegex(digest, r"^[0-9a-f]{64}$")
        self.assertEqual(digest, context_digest(json.loads(json.dumps(note))))

    def test_schema_pattern_is_the_resolver_pattern_and_admits_every_catalog_key(self):
        from canonical_references import ID_PATTERN
        from clinical_note_support import SCHEMA_PATH
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        spec = schema["properties"]["evidence_refs"]["items"]["properties"]["id"]
        self.assertEqual(spec["pattern"], ID_PATTERN.pattern)
        for source in catalog().values():
            for key in source["entries"]:
                self.assertRegex(key, ID_PATTERN)

    def test_url_or_free_text_identifier_is_rejected_and_not_printed(self):
        for bad in ("https://evil.example/x", "Falso título · https://evil.example/", "paracetamol x", "<b>x</b>"):
            note = reviewed([{"catalog": "frequent", "id": bad}])
            self.assertIn("$.evidence_refs[0].id", {e["path"] for e in validate_contract(note)}, bad)
            self.assertTrue(validate_for_export(note)["blocked"], bad)
            rendered = text(note_to_sections(note)) + text(professional_report_sections(note))
            self.assertNotIn("evil.example", rendered)
            self.assertNotIn(bad, rendered)
            self.assertIn("Identificador de referencia rechazado", rendered)
            self.assertEqual(resolve(note["evidence_refs"]), [{"catalog": None, "id": None, "status": "rejected"}])

    def test_identifier_length_and_item_count_follow_the_contract(self):
        self.assertEqual(validate_contract(reviewed([{"catalog": "frequent", "id": "a" * 80}])), [])
        too_long = validate_contract(reviewed([{"catalog": "frequent", "id": "a" * 81}]))
        self.assertTrue(any("maximum length is 80" in e["message"] for e in too_long))
        too_many = validate_contract(reviewed([{"catalog": "frequent", "id": "paracetamol"}] * 201))
        self.assertTrue(any("maximum number of items is 200" in e["message"] for e in too_many))

    def test_well_formed_unknown_key_is_still_declared_not_verifiable(self):
        note = reviewed([{"catalog": "frequent", "id": "inexistente"}])
        self.assertEqual(validate_contract(note), [])
        self.assertIn("[frequent/inexistente] no verificable", text(note_to_sections(note)))

    def test_other_fields_keep_the_approved_checks(self):
        # Outside the new F2/F4 fields, maxLength is still not enforced (approved contract unchanged).
        from clinical_note_support import SCHEMA_PATH
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        item = schema["$defs"]["report_item"]
        self.assertIn("maxLength", item["properties"]["calculation_provenance"]["properties"]["context_digest"])
        errors = validate_contract({"calculation_provenance": {"context_digest": "x" * 5000}}, item)
        self.assertFalse(any("maximum length" in e["message"] for e in errors))


if __name__ == "__main__":
    unittest.main()
