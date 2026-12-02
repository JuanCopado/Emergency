import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_exporter import _allergy_txt, _code_txt


class AllergyTextTests(unittest.TestCase):
    def test_internal_field_names_are_not_exported(self):
        self.assertEqual(_allergy_txt({"substance": "penicilina (rash)", "class": None, "reaction": None, "severity": None, "confirmed": None}), "penicilina (rash)")

    def test_extra_fields_are_plain_values(self):
        self.assertEqual(_allergy_txt({"substance": "penicilina", "class": "betalactámico", "reaction": "rash", "severity": None, "confirmed": None}), "penicilina (betalactámico, rash)")

    def test_a_confirmation_value_keeps_the_complete_rendering(self):
        self.assertIn("confirmed", _allergy_txt({"substance": "synthetic", "confirmed": False}))

    def test_plain_strings_are_unchanged(self):
        self.assertEqual(_allergy_txt("polen"), "polen")

    def test_internal_codes_are_shown_in_the_document_language(self):
        self.assertEqual(_code_txt("es-ES", "unknown"), "no registrado")
        self.assertEqual(_code_txt("pt-PT", "treating_clinician"), "médico responsável")
        self.assertEqual(_code_txt("en", "clinical_pseudonymized"), "clinical pseudonymization")
        self.assertEqual(_code_txt("es-ES", "valor libre"), "valor libre")


if __name__ == "__main__":
    unittest.main()
