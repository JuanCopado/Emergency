"""Source-update lifecycle: allowed transitions, honest monitoring status, no mutation of the canon."""
from pathlib import Path
import hashlib
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import guideline_update_lifecycle as life

ROOT=Path(__file__).resolve().parents[1]
GUARDED=[ROOT/"references/evidence-registry.json",ROOT/"references/coexistence-rules.json",ROOT/"calculators/registry.json"]


def digests():return [hashlib.sha256(p.read_bytes()).hexdigest() for p in GUARDED]


class GuidelineLifecycleTests(unittest.TestCase):
    def test_status_never_claims_monitoring_and_does_not_touch_the_canon(self):
        before=digests();status=life.status()
        self.assertEqual(digests(),before)
        self.assertFalse(status["monitoring"]["automatic_monitor_active"])
        self.assertEqual(status["monitoring"]["state"],"monitoring_unavailable_or_not_run")
        self.assertIsNone(status["monitoring"]["last_automatic_run"])
        self.assertFalse(status["clinical_content_mutated"]);self.assertFalse(status["last_checked_mutated"])
        self.assertEqual(status["events"],[]);self.assertEqual(status["clinical_status"],"CLINICALLY_PENDING")

    def test_documented_checks_are_copied_from_the_evidence_registry(self):
        import json
        registry=json.loads((ROOT/"references/evidence-registry.json").read_text())
        checks=life.status()["monitoring"]["documented_checks"]
        self.assertEqual(checks["last_global_review"],registry["last_global_review"])
        self.assertEqual(checks["latest_module_check"],max(m["last_checked"] for m in registry["modules"].values() if m.get("last_checked")))

    def test_transitions_follow_the_declared_graph_and_required_metadata(self):
        detected={"state":"publication_detected","source_id":"S","detected_publication_title":"t","publication_date":"2026-11-01","persistent_id_or_url":"doi:x","detection_method":"manual","affected_modules":["m"]}
        self.assertTrue(life.validate_transition(detected,"update_incorporated"),"detection cannot jump to incorporated")
        self.assertTrue(life.validate_transition(detected,"pertinent_change_under_review"),"review metadata is required")
        review={**detected,"state":"pertinent_change_under_review","reviewer_role":"clinician","verified_locator":"p.3","delta_summary_es":"d","affected_rules":["R"],"requires_owner_clinical_decision":True}
        self.assertEqual(life.validate_transition(review,"no_change_required_archived"),["missing metadata: reviewed_utc","missing metadata: rationale_es"])
        incorporated=life.validate_transition(review,"update_incorporated")
        self.assertIn("missing owner clinical decision for a material clinical change",incorporated)
        full={**review,"new_version":"2","incorporated_utc":"2026-11-29T00:00:00Z","owner_decision_ref":"decision-1","previous_version_id":"1","diff_summary_es":"x"}
        self.assertEqual(life.validate_transition(full,"update_incorporated"),[])
        self.assertTrue(life.validate_transition({"state":"unknown"},"update_incorporated"))

    def test_drafts_and_quarantines_keep_their_status_and_no_event_flags_a_module_by_default(self):
        by_id={row["source_id"]:row for row in life.status()["dependencies"]}
        self.assertEqual(by_id["ESC-HF-2021-2023"]["current_status"],"DRAFT_SELF_REVIEW_NOT_ADMITTED")
        self.assertEqual(by_id["QUARANTINED-CDC-TETANUS-WSES-SSTI"]["current_status"],"DOCUMENTED_EDITORIAL_QUARANTINE")
        self.assertEqual(life.modules_flagged("pocus"),[])


if __name__=="__main__":unittest.main()
