import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import protocol_coverage_catalog as catalog

STORED = json.loads(catalog.OUT.read_text(encoding="utf-8"))
BUILT = catalog.build()


class Catalog(unittest.TestCase):
    def test_the_stored_catalog_is_current(self):
        self.assertEqual(STORED, BUILT, "regenerate with: python3 scripts/protocol_coverage_catalog.py")

    def test_every_module_of_the_therapy_catalog_appears_once(self):
        import therapeutic_plan_sources
        ids = [m["id"] for m in therapeutic_plan_sources.catalog()["modules"]]
        self.assertEqual(sorted(ids), [m["module_id"] for m in STORED["modules"]])
        self.assertEqual(len(set(ids)), len(ids))

    def test_nothing_is_activated_and_the_status_is_unchanged(self):
        self.assertIs(STORED["runtime_enabled"], False)
        self.assertEqual((STORED["clinical_status"], STORED["release_status"]), ("CLINICALLY_PENDING", "NO_GO_CLINICAL_RELEASE"))

    def test_profile_module_mapping_points_at_existing_modules_and_covers_all_eleven_profiles(self):
        ids = {m["module_id"] for m in STORED["modules"]}
        self.assertEqual(len(catalog.PROFILE_MODULES), 48)  # 11 closed profiles + 37 Gemini P1 profiles that map to a canonical module (gout, cirrhosis decompensation and Guillain-Barre/myasthenic crisis have none)
        for profile, modules in catalog.PROFILE_MODULES.items():
            self.assertTrue(set(modules) <= ids, profile)

    def test_gaps_exclude_reference_only_procedures_and_modules_with_a_profile_layer(self):
        gaps = set(STORED["protocol_gap_module_ids"])
        for entry in STORED["modules"]:
            has_layer = entry["layers"]["flow_projection"] or entry["layers"]["review_only_candidate_profile"] or entry["layers"]["reference_only"] or entry["kind"] == "procedure"
            self.assertEqual(entry["protocol_gap"], not has_layer, entry["module_id"])
            self.assertEqual(entry["module_id"] in gaps, entry["protocol_gap"])
        self.assertEqual(STORED["totals"]["protocol_gaps"], len(gaps))

    def test_the_reachable_calculators_are_admitted_ones_only(self):
        import clinical_formulas_api
        import clinical_scores_api
        admitted = {s["id"] for s in clinical_scores_api.catalog()["scores"]} | set(clinical_formulas_api.FORMULA_IDS)
        for entry in STORED["modules"]:
            self.assertTrue(set(entry["reachable_by_fast"]) <= admitted, entry["module_id"])

    def test_known_gaps_that_matter_are_listed(self):
        gaps = set(STORED["protocol_gap_module_ids"])
        for module in ("cardiogenic-shock", "undifferentiated-shock", "acute-respiratory-failure", "adult-cardiac-arrest"):
            self.assertIn(module, gaps)
        for module in ("anaphylaxis", "diabetic-ketoacidosis-hhs", "upper-gi-bleeding", "sepsis-shock", "acute-ischemic-stroke", "status-epilepticus",
                       "headache-sah", "potassium-emergencies", "trauma-major-hemorrhage"):  # covered by a review-only candidate (Gemini P1 batches)
            self.assertNotIn(module, gaps)


if __name__ == "__main__":
    unittest.main()
