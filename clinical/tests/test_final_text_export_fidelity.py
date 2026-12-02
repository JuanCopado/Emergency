"""Final-text payload fidelity in real files and version-bound review gates."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "qa"))
from final_text_export_fidelity import FIXTURE, expect_rejected, review_transferred_plan, run_case, synthetic_mapped_note


class FinalTextExportFidelityTests(unittest.TestCase):
    def test_unicode_and_independent_records_survive_actual_exports_in_each_language(self):
        for language in FIXTURE["languages"]:
            with self.subTest(language=language):
                result = run_case(language)
                self.assertTrue(result["obsolete_review_rejected_all_formats"])
                self.assertEqual(len(result["mapped"]) + len(result["reviewed_plan"]), 6)

    def test_changed_tests_or_evolution_invalidate_the_reviewed_context(self):
        note = synthetic_mapped_note("es-ES")
        review_transferred_plan(note)
        for field in ("tests", "evolution"):
            changed = deepcopy(note)
            if field == "tests":
                changed["complementary_tests"]["other"][-1]["official_report"] += " Cambio posterior sintético."
            else:
                changed["timeline"][-1]["event"] += " Cambio posterior sintético."
            with self.subTest(field=field):
                expect_rejected(changed)

    def test_mapping_does_not_bypass_note_review_or_privacy(self):
        for section, key in (("clinician_validation", "reviewed"), ("privacy", "free_text_screened")):
            note = synthetic_mapped_note("es-ES")
            note[section][key] = False
            with self.subTest(gate=key):
                expect_rejected(note)


if __name__ == "__main__":
    unittest.main()
