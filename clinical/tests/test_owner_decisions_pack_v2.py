"""The received owner dossier advances review candidates without admitting them to runtime."""
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from closure_review import alerts_closure_report
from profile_integration_readiness import CANDIDATE_FILES_V6, PREP_V6, assess_v6
from intl03_layers import conformance


class OwnerDecisionsPackV2Tests(unittest.TestCase):
    def test_manifest_and_owner_decisions_match_received_bytes(self):
        pack = ROOT / "references/closure-pack-20261130"
        manifest = json.loads((pack / "MANIFEST_11_DECISIONS_LOCKED_7bb4924a_20261130_v2.json").read_text())
        self.assertEqual(manifest["confirmed_owner_decisions_total"], 11)
        self.assertFalse(manifest["runtime_allowed_in_pr152"])
        for item in manifest["files"]:
            directory = ROOT / "references/profile-candidates-v5" if item["filename"].startswith("profile_") else pack
            raw = (directory / item["filename"]).read_bytes()
            self.assertEqual(len(raw), item["bytes"])
            self.assertEqual(hashlib.sha256(raw).hexdigest(), item["sha256"])
            self.assertFalse(json.loads(raw)["runtime_allowed_in_pr152"])
        owner = json.loads((pack / "owner_11_decisions_locked_7bb4924a_20261130_v2.json").read_text())
        self.assertEqual(len(owner["preserved_7_previous_decisions"]), 7)
        self.assertEqual(len(owner["newly_confirmed_4_decisions_20261130"]), 4)
        self.assertEqual(len(set(owner["do_not_reask_decision_ids"])), 11)

    def test_eleven_latest_profiles_stay_review_only(self):
        prep = json.loads(PREP_V6.read_text())
        self.assertEqual(len(prep["profiles"]), 11)
        self.assertEqual(len(CANDIDATE_FILES_V6), 11)
        self.assertTrue(all(not row["owner_questions_pending"] for row in prep["profiles"]))
        report = assess_v6()
        self.assertTrue(all(not row["structural_problems"] and not row["decision_field_issues"] for row in report))
        self.assertTrue(all("INDEPENDENT_HUMAN_CLINICAL_VALIDATION" in row["material_blockers"] for row in report))
        self.assertTrue(all(not row["ready_for_activation"] for row in report))
        intl = [conformance(json.loads((ROOT / "references/profile-candidates-v5" / name).read_text()))
                for _, name in CANDIDATE_FILES_V6]
        self.assertTrue(all(not result["findings"][rule]
                            for result in intl for rule in ("INTL-01", "INTL-02", "INTL-03", "INTL-04", "INTL-05", "INTL-07")))
        self.assertEqual(sum(len(result["findings"]["INTL-06"]) for result in intl), 21)

    def test_new_alert_closure_cannot_activate_registry(self):
        report = alerts_closure_report("coexistence_and_alerts_primary_evidence_closure_v5.json")
        self.assertFalse(report["problems"])


if __name__ == "__main__":
    unittest.main()
