"""Readiness of the six V3 candidate profiles: structurally consistent, never ready, nothing wired."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import profile_integration_readiness as readiness

REPORT = {item["profile_id"]: item for item in readiness.assess()}


class Readiness(unittest.TestCase):
    def test_six_profiles_are_structurally_consistent_with_the_repository(self):
        self.assertEqual(set(REPORT), {"tx-cap-adult", "tx-pediatric-croup", "tx-acute-asthma-exacerbation-adult",
                                       "tx-copd-exacerbation-adult", "tx-stemi-acute-phase-adult", "tx-eap-acute-pulmonary-edema-adult"})
        for item in REPORT.values():
            self.assertEqual(item["structural_problems"], [], item["profile_id"])

    def test_none_is_ready_and_each_keeps_the_adjudication_gate(self):
        for item in REPORT.values():
            self.assertIs(item["ready_for_activation"], False)
            self.assertIn("CLINICAL_ADJUDICATION_PENDING", item["open_gates"])

    def test_recorded_findings_stay_as_gates(self):
        self.assertTrue(any("stability" in g for g in REPORT["tx-cap-adult"]["open_gates"]))
        stemi = REPORT["tx-stemi-acute-phase-adult"]["open_gates"]
        self.assertIn("FINDING:wellens_not_a_fibrinolysis_trigger", stemi)
        self.assertIn("FINDING:stemi_onset_window_not_declared_separately", stemi)

    def test_confirmed_decisions_are_linked_to_their_profiles(self):
        self.assertEqual(REPORT["tx-pediatric-croup"]["decisions_confirmed"], ["DEC-PED-CROUP-ADR-NEB-01"])
        self.assertEqual(REPORT["tx-cap-adult"]["decisions_confirmed"], ["DEC-CAP-LEVO-EU-US-01"])
        self.assertEqual(REPORT["tx-stemi-acute-phase-adult"]["decisions_confirmed"], ["DEC-STEMI-TNK-HALFDOSE-75-01"])

    def test_tampering_is_detected(self):
        index = json.loads(readiness.INDEX.read_text(encoding="utf-8"))
        index["profiles_candidate_for_independent_adjudication"][0]["sha256"] = "0" * 64
        self.assertIn("HASH_MISMATCH", readiness.assess(index=index)[0]["structural_problems"])
        decisions = json.loads(readiness.DECISIONS.read_text(encoding="utf-8"))
        for d in decisions["decisions"]:
            if d["decision_id"] == "DEC-CAP-LEVO-EU-US-01":
                d["approval_status"] = "OPEN_NOT_ANSWERED"
        self.assertTrue(any(p.startswith("DECISION_NOT_CONFIRMED") for p in readiness.assess(decisions=decisions)[0]["structural_problems"]))
        self.assertTrue(any(p.startswith("UNKNOWN_CALCULATOR_IDS") for item in readiness.assess(registry_ids=set()) for p in item["structural_problems"]))

    def test_file_names_are_fixed_in_code_and_a_missing_index_entry_is_reported(self):
        index = json.loads(readiness.INDEX.read_text(encoding="utf-8"))
        index["profiles_candidate_for_independent_adjudication"][0]["file"] = "../../../etc/passwd"
        self.assertEqual(readiness.assess(index=index)[0]["structural_problems"], [])
        index["profiles_candidate_for_independent_adjudication"] = index["profiles_candidate_for_independent_adjudication"][1:]
        self.assertEqual(readiness.assess(index=index)[0]["structural_problems"], ["MISSING_FROM_INDEX"])

    def test_the_module_is_not_imported_by_any_runtime_script(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("profile_integration_readiness.py", "closure_review.py", "care_pathway_review.py"):  # closure_review is itself review-only
                self.assertNotIn("profile_integration_readiness", path.read_text(encoding="utf-8"), path.name)
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("closure_review.py", "care_pathway_review.py"):  # review-only pathway
                self.assertNotIn("closure_review", path.read_text(encoding="utf-8"), path.name)
        for path in (ROOT.parent / "tools").rglob("*.py"):
            self.assertNotIn("closure_review", path.read_text(encoding="utf-8"), str(path))


if __name__ == "__main__":
    unittest.main()
