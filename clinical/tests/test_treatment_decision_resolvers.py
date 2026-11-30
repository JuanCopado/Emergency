"""CAP duration and croup dexamethasone: owner-confirmed rules, boundaries, and the not-wired guarantee."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import treatment_decision_resolvers as rules

RECORD = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))
BY_ID = {d["decision_id"]: d for d in RECORD["decisions"]}


class Croup(unittest.TestCase):
    def test_isolated_barking_cough_without_stridor_gets_no_dexamethasone(self):
        out = rules.croup_dexamethasone("mild", False, 14)
        self.assertEqual(out["status"], "NOT_INDICATED_ISOLATED_BARKING_COUGH")
        self.assertIsNone(out["dose_mg"])

    def test_missing_assessment_never_yields_a_dose(self):
        self.assertEqual(rules.croup_dexamethasone("mild", None, 14)["status"], "MISSING_STRIDOR_ASSESSMENT")
        self.assertEqual(rules.croup_dexamethasone(None, True, 14)["status"], "MISSING_SEVERITY")
        self.assertEqual(rules.croup_dexamethasone("moderate", False, 14)["status"], "INCONSISTENT_SEVERITY_AND_STRIDOR")

    def test_mild_with_stridor_and_moderate_use_015(self):
        for severity in ("mild", "moderate"):
            out = rules.croup_dexamethasone(severity, True, 14)
            self.assertEqual(out["status"], "INDICATED_MILD_MODERATE")
            self.assertAlmostEqual(out["dose_mg"], 2.1)
            self.assertEqual(out["routes"], ["PO"])

    def test_severe_uses_06_with_12_mg_ceiling_boundary(self):
        self.assertAlmostEqual(rules.croup_dexamethasone("severe", True, 19.9)["dose_mg"], 11.94)
        self.assertEqual(rules.croup_dexamethasone("severe", True, 20)["dose_mg"], 12.0)
        self.assertEqual(rules.croup_dexamethasone("severe", True, 25)["dose_mg"], 12.0)
        self.assertEqual(rules.croup_dexamethasone("severe", True, 14)["routes"], ["PO", "IM", "IV"])

    def test_weight_guard(self):
        for weight in (None, 0, -3, "14", True, float("nan"), 181):
            self.assertEqual(rules.croup_dexamethasone("severe", True, weight)["status"], "WEIGHT_MISSING_OR_OUT_OF_APPROVED_RANGE")


class Cap(unittest.TestCase):
    def test_non_severe_with_documented_stability_is_3_to_5(self):
        self.assertEqual(rules.cap_duration(False, True)["days"], {"min": 3, "max": 5})

    def test_no_shortening_without_documented_stability(self):
        for stable in (False, None, "yes"):
            self.assertIsNone(rules.cap_duration(False, stable)["days"])

    def test_severe_keeps_at_least_5(self):
        for stable in (True, False, None):
            self.assertEqual(rules.cap_duration(True, stable)["days"], {"min": 5, "max": None})

    def test_missing_severity(self):
        self.assertEqual(rules.cap_duration(None, True)["status"], "MISSING_SEVERITY")


class Record(unittest.TestCase):
    def test_not_wired_and_prepared(self):
        for key in ("DEC-CAP-DURATION-ATS2025-01", "DEC-PED-CROUP-DEXA-01"):
            self.assertIs(BY_ID[key]["runtime_enabled"], False)
            self.assertEqual(BY_ID[key]["implementation_status"], "RESOLVER_PREPARED_PROFILE_NOT_ADMITTED")

    def test_croup_record_states_the_indicated_only_rule(self):
        self.assertIn("estridor", BY_ID["DEC-PED-CROUP-DEXA-01"]["indication_rule"])

    def test_no_route_imports_the_resolvers(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("treatment_decision_resolvers.py", "enoxaparin_stemi_stratum.py", "care_pathway_review.py"):
                text = path.read_text(encoding="utf-8")
                self.assertNotIn("treatment_decision_resolvers", text, path.name)
                self.assertNotIn("enoxaparin_stemi_stratum", text, path.name)


if __name__ == "__main__":
    unittest.main()


class ExtraGuards(unittest.TestCase):
    def test_past_stridor_makes_mild_croup_indicated(self):
        out = rules.croup_dexamethasone("mild", False, 14, stridor_history=True)
        self.assertEqual(out["status"], "INDICATED_MILD_MODERATE")
        self.assertEqual(rules.croup_dexamethasone("mild", False, 14, stridor_history=False)["status"],
                         "NOT_INDICATED_ISOLATED_BARKING_COUGH")
        self.assertEqual(rules.croup_dexamethasone("mild", False, 14, stridor_history=None)["status"], "MISSING_STRIDOR_HISTORY")

    def test_cap_exclusions_block_shortening(self):
        for flag in (True, None):
            self.assertEqual(rules.cap_duration(False, True, flag)["status"], "EXCLUDED_IMMUNOCOMPROMISED_OR_COMPLICATED")
        self.assertEqual(rules.cap_duration(False, True, False)["days"], {"min": 3, "max": 5})
