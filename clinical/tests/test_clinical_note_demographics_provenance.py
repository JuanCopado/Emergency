"""F4 (decisión del propietario 10/12/2026): la cita y procedencia de edad/sexo completados desde texto explícito
se conservan en el contrato y en las exportaciones. Datos ficticios."""
from pathlib import Path
import json
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from clinical_note_exporter import export_docx, export_json, export_pdf, note_to_sections
from clinical_note_support import new_note, validate_contract

PROV = {"age": {"value": 52, "quote": "52 años", "source": "Texto pegado"},
        "sex": {"value": "male", "quote": "Varón", "source": "Texto pegado"}}


def note_with(provenance=None, language="es-ES"):
    note = new_note(age_years=52, sex="male", language=language)
    note["privacy"].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note["clinician_validation"].update(reviewed=True, reviewer_role="treating_clinician")
    if provenance is not None:
        note["encounter"]["demographics_provenance"] = provenance
    return note


def section_text(note):
    return json.dumps(note_to_sections(note), ensure_ascii=False)


class DemographicsProvenance(unittest.TestCase):
    def test_contract_accepts_provenance_and_null_entries(self):
        self.assertEqual(validate_contract(note_with(PROV)), [])
        self.assertEqual(validate_contract(note_with({"age": PROV["age"], "sex": None})), [])

    def test_c47_quote_and_source_length_follow_the_contract(self):
        long_quote = {"age": dict(PROV["age"], quote="x" * 201), "sex": None}
        self.assertTrue(any("maximum length is 200" in e["message"] for e in validate_contract(note_with(long_quote))))
        long_source = {"age": None, "sex": dict(PROV["sex"], source="y" * 201)}
        self.assertTrue(any("maximum length is 200" in e["message"] for e in validate_contract(note_with(long_source))))
        self.assertEqual(validate_contract(note_with({"age": dict(PROV["age"], quote="x" * 200), "sex": None})), [])

    def test_contract_rejects_unknown_keys_and_inferred_sex_values(self):
        bad = {"age": dict(PROV["age"], guessed=True), "sex": None}
        self.assertTrue(validate_contract(note_with(bad)))
        self.assertTrue(validate_contract(note_with({"age": None, "sex": dict(PROV["sex"], value="unknown")})))

    def test_quote_and_source_visible_in_sections_pdf_docx_and_json(self):
        note = note_with(PROV)
        self.assertIn("«52 años» (Texto pegado)", section_text(note))
        self.assertIn("«Varón» (Texto pegado)", section_text(note))
        with tempfile.TemporaryDirectory() as tmp:
            export_docx(note, Path(tmp) / "n.docx")
            with zipfile.ZipFile(Path(tmp) / "n.docx") as z:
                self.assertIn("52 años", z.read("word/document.xml").decode("utf-8"))
            export_pdf(note, Path(tmp) / "n.pdf")
            self.assertGreater((Path(tmp) / "n.pdf").stat().st_size, 1000)
            export_json(note, Path(tmp) / "n.json")
            data = json.loads((Path(tmp) / "n.json").read_text(encoding="utf-8"))
            self.assertEqual(data["encounter"]["demographics_provenance"]["age"]["quote"], "52 años")

    def test_hand_entered_demographics_have_no_provenance_line(self):
        self.assertNotIn("cita literal", section_text(note_with()))

    def test_quote_is_scanned_by_the_unchanged_privacy_detector(self):
        from clinical_note_support import scan_privacy
        leak = {"age": dict(PROV["age"], quote="MRN: ABCDE 52 años"), "sex": None}
        self.assertIn(("POSSIBLE_IDENTIFIER_IN_TEXT", "$.encounter.demographics_provenance.age.quote"),
                      [(f["code"], f.get("path")) for f in scan_privacy(note_with(leak))])
        self.assertEqual([f for f in scan_privacy(note_with(PROV)) if "demographics_provenance" in f.get("path", "")], [])

    def test_portuguese_label(self):
        self.assertIn("citação literal", section_text(note_with(PROV, language="pt-PT")))


if __name__ == "__main__":
    unittest.main()
