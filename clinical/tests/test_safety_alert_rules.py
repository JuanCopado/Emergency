"""V4 alert registry: review-only, never active, three-way data state, no emitted alerts."""
from pathlib import Path
import hashlib
import json
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import safety_alert_rules as alerts

ROOT=Path(__file__).resolve().parents[1]


class SafetyAlertRegistryTests(unittest.TestCase):
    def test_registry_is_review_only_with_fourteen_rules_and_none_active(self):
        self.assertEqual(alerts.validate(),[])
        status=alerts.status()
        self.assertEqual(len(status["review_only_rules"]),14);self.assertEqual(status["active_rules"],0)
        self.assertFalse(status["alerts_emitted"])
        self.assertTrue(all(not r["runtime_allowed"] and r["activation_blockers"]==list(alerts.GATE) for r in status["review_only_rules"]))

    def test_validation_catches_an_activation_or_a_missing_behaviour(self):
        reg=alerts.registry();reg["rules"][0]["runtime_allowed_in_pr152"]=True
        self.assertTrue(any("runtime activation" in p for p in alerts.validate(reg)))
        reg=alerts.registry();reg["new_rule_activations_authorized"]=1
        self.assertTrue(alerts.validate(reg))
        reg=alerts.registry();del reg["rules"][1]["missing_fact_behavior"]
        self.assertTrue(any("missing-fact" in p for p in alerts.validate(reg)))

    def test_an_empty_list_without_attestation_is_unknown_not_absence(self):
        self.assertEqual(alerts.data_state(None),"unknown")
        self.assertEqual(alerts.data_state({"items":[]}),"unknown")
        self.assertEqual(alerts.data_state({"items":[],"reviewed":True}),"unknown","attested but without provenance")
        self.assertEqual(alerts.data_state({"items":[],"reviewed":True,"provenance":"clinician interview"}),"confirmed_absent_with_provenance")
        self.assertEqual(alerts.data_state({"items":["penicillin"],"reviewed":True}),"reviewed_list")
        self.assertEqual(alerts.data_state({"items":["penicillin"]}),"unknown")

    def test_safety_status_is_not_evaluable_without_both_and_never_global_safety(self):
        self.assertEqual(alerts.safety_check_status({"items":[]},{"items":[]})["safety_check_status"],"not_evaluable")
        known=alerts.safety_check_status({"items":[],"reviewed":True,"provenance":"p"},{"items":["x"],"reviewed":True})
        self.assertEqual(known["safety_check_status"],"reviewed_data_available");self.assertTrue(known["absence_of_conflict_is_not_global_safety"])

    def test_known_corrections_are_preserved(self):
        rules={r["rule_id"]:r for r in alerts.registry()["rules"]}
        self.assertIn("RETIRADA",rules["ALR-ALLERGY-GENTAMICIN-METALYSE-ONLY"]["rule_es"])
        self.assertIn("INCLUSO POR VÍAS DISTINTAS",rules["INTER-CEFTRIAXONE-CALCIUM-IV"]["rule_es"])
        self.assertIn("NO fusionar",rules["DUP-01-SAME-ACTIVE-SUBSTANCE"]["rule_es"].replace("SIN fusionar","NO fusionar"))

    def test_status_does_not_touch_the_canon(self):
        files=[ROOT/"references/evidence-registry.json",ROOT/"calculators/registry.json",ROOT/"references/coexistence-rules.json"]
        before=[hashlib.sha256(f.read_bytes()).hexdigest() for f in files];alerts.status()
        self.assertEqual([hashlib.sha256(f.read_bytes()).hexdigest() for f in files],before)

    def test_the_api_route_returns_the_status(self):
        import clinical_note_api
        code,body=clinical_note_api.dispatch("/api/clinical-note/alerts/registry",{})
        self.assertEqual(int(code),200);self.assertEqual(body["active_rules"],0)


if __name__=="__main__":unittest.main()
