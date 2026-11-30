"""Alerts say what kind of finding they are: contraindication, precaution, interaction or insufficient data."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import therapeutic_flow as flow


class AlertKinds(unittest.TestCase):
    def test_missing_coverage_is_insufficient_data_not_a_finding(self):
        for code in ("ALLERGY_COVERAGE", "INTERACTION_COVERAGE", "COEXISTING_RECONCILIATION_REQUIRED", "CONTRA-ANYTHING"):
            self.assertEqual(flow._alert_kind(code, "not_evaluable"), "insufficient_data", code)

    def test_clear_result_has_no_kind(self):
        self.assertEqual(flow._alert_kind("EXACT_MEDICATION_DUPLICATE", "clear_within_coverage"), "none")

    def test_detected_findings_are_classified(self):
        self.assertEqual(flow._alert_kind("CONTRA-ASTHMA-SEDATIVES-AND-NONSELECTIVE-BB", "detected"), "contraindication")
        self.assertEqual(flow._alert_kind("INTER-QT-PROLONGING-STACK", "detected"), "interaction")
        self.assertEqual(flow._alert_kind("EXACT_MEDICATION_DUPLICATE", "detected"), "interaction")
        self.assertEqual(flow._alert_kind("ALLERGIES_DOCUMENTED", "detected"), "precaution")

    def test_every_alert_the_flow_builds_carries_a_kind_consistent_with_its_state(self):
        alerts = [flow._alert("ALLERGIES_DOCUMENTED", "detected", "m", "a"), flow._alert("ALLERGY_COVERAGE", "not_evaluable", "m", "a")]
        self.assertEqual([a["kind"] for a in alerts], ["precaution", "insufficient_data"])


if __name__ == "__main__":
    unittest.main()
