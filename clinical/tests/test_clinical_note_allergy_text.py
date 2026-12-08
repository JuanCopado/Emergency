import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_exporter import _allergy_txt, _code_txt, _encounter_context, _history_and_timeline_sections


class EmptyStructuredFieldsWithReportTests(unittest.TestCase):
    """Dictamen PR222 caso 06: with a report attached, empty note fields are not stated as undocumented."""

    def note(self, language, report):
        return {"language": language, "encounter": {"encounter_id": "ficticio-06", "age": {"years": None, "months": None}, "sex": "unknown"},
                "history": {"allergies": []}, "timeline": [], **({"discharge": {"report": report}} if report is not None else {})}

    def allergies(self, note):
        sections = _history_and_timeline_sections(note, {"allergies": "ALERGIAS", "timeline": "T"}, {}, "full", None)
        return dict(sections)["ALERGIAS"][0]

    def test_without_report_the_previous_wording_is_kept(self):
        note = self.note("es-ES", None)
        self.assertEqual(_encounter_context(note["encounter"], "es-ES")[1:], ["Edad: no documentada", "Sexo: no registrado"])
        self.assertEqual(self.allergies(note), "Alergias no documentadas; confirmar revisión.")
        self.assertEqual(self.allergies(self.note("es-ES", "   ")), "Alergias no documentadas; confirmar revisión.")

    def test_with_report_the_header_points_to_the_report(self):
        note = self.note("es-ES", "Mujer de 64 años. Alergia a penicilina.")
        context = _encounter_context(note["encounter"], "es-ES", report=True)
        self.assertEqual(context[1:], ["Edad: sin registrar en los campos estructurados; consultar el informe",
                                       "Sexo: sin registrar en los campos estructurados; consultar el informe"])
        self.assertTrue(self.allergies(note).startswith("Alergias sin registrar en los campos estructurados; comprobar las alergias del informe"))
        for language, text in (("pt-PT", "Alergias sem registo"), ("en", "Allergies not recorded in structured fields"), ("zh", "结构化字段未记录过敏史")):
            self.assertTrue(self.allergies(self.note(language, "x")).startswith(text), language)
            self.assertNotIn("documentad", " ".join(_encounter_context(self.note(language, "x")["encounter"], language, report=True)))

    def test_recorded_fields_are_unchanged_with_report(self):
        encounter = {"encounter_id": "e", "age": {"years": 64, "months": None}, "sex": "female"}
        self.assertEqual(_encounter_context(encounter, "es-ES", report=True)[1], "Edad: 64 años")
        self.assertNotIn("campos estructurados", _encounter_context(encounter, "es-ES", report=True)[2])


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
