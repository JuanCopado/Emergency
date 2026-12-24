"""The received owner dossier advances review candidates without admitting them to runtime."""
import hashlib
import json
import re
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from closure_review import alerts_closure_report
from profile_integration_readiness import CANDIDATE_FILES_V6, PREP_V6, assess_v6
from intl03_layers import conformance


class OwnerDecisionsPackV2Tests(unittest.TestCase):
    def test_six_residual_adapters_are_present_without_runtime_admission(self):
        reference = ROOT / "references"
        closure = json.loads((reference / "closure-pack-20261130/intl06_6_residual_adapters_closure_e1cd4d8a.json").read_text())
        prep = json.loads(PREP_V6.read_text())
        self.assertEqual(len(closure["items"]), 6)
        self.assertEqual({item["id"] for item in closure["items"]}, {f"INTL06-RES-{n:02d}" for n in range(1, 7)})
        self.assertIs(closure["runtime_allowed"], False)
        files = dict(CANDIDATE_FILES_V6)
        for item in closure["items"]:
            profile = json.loads((reference / "profile-candidates-v5" / files[item["profile_id"]]).read_text())
            adapter = profile["national_pharmacological_and_regulatory_adapters"][item["jurisdiction"]]
            self.assertEqual(adapter["contract_status"], item["contract_status"])
            # The historical closure pack keeps "1.000 UI/mL"; the current profile writes it without thousands separator (OP-06).
            self.assertEqual(adapter["extrapolation_guard"], re.sub(r"(?<=\d)\.(?=000 UI)", "", item["extrapolation_guard"]))
        self.assertTrue(all(row["intl06_national_adapters_closed"] for row in prep["profiles"]))

    def test_admission_dossiers_are_review_material_and_do_not_clear_content_blockers(self):
        pack = ROOT / "references/closure-pack-20261130"
        dossiers = json.loads((pack / "individual_admission_dossiers_11_profiles_e1cd4d8a.json").read_text())
        self.assertIs(dossiers["runtime_allowed"], False)
        self.assertEqual(len(dossiers["dossiers_prioritized_by_least_blockers"]), 11)
        self.assertIn("autorrevisión", dossiers["self_review_disclosure"].lower())
        report = {row["profile_id"]: row for row in assess_v6()}
        self.assertTrue(all(not row["ready_for_activation"] for row in report.values()))
        self.assertFalse(any("CAP_ORAL_INTAKE" in blocker for blocker in report["tx-cap-adult"]["material_blockers"]))  # structural fix in the Claude Code revision v6
        self.assertIn("INDEPENDENT_HUMAN_CLINICAL_VALIDATION", report["tx-cap-adult"]["material_blockers"])
        self.assertNotIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", report["tx-pulmonary-embolism-dvt-adult"]["material_blockers"])
        self.assertFalse(any("PE_AHA_ACC_SUBCATEGORY" in blocker for blocker in report["tx-pulmonary-embolism-dvt-adult"]["material_blockers"]))

    def test_intl06_closure_contract_matches_the_review_candidates(self):
        reference = ROOT / "references"
        closure = json.loads((reference / "closure-pack-20261130/intl06_21_national_adapters_closure_25c6fa52.json").read_text())
        self.assertEqual(len(closure["items"]), 21)
        self.assertEqual({row["id"] for row in closure["items"]}, {f"INTL06-{n:02d}" for n in range(1, 22)})
        files = dict(CANDIDATE_FILES_V6)
        for item in closure["items"]:
            profile = json.loads((reference / "profile-candidates-v5" / files[item["profile_id"]]).read_text())
            adapter = profile["national_pharmacological_and_regulatory_adapters"][item["jurisdiction"]]
            self.assertEqual(adapter.get("contract_status"), item["resulting_contractual_status"], item["id"])
            self.assertTrue(adapter.get("extrapolation_guard"), item["id"])
            self.assertIs(profile["cross_country_smpc_extrapolation_allowed"], False)
        residuals = {row["id"] for row in closure["items"] if row.get("residual_blocker")}
        self.assertEqual(residuals, {"INTL06-03", "INTL06-05", "INTL06-08", "INTL06-12"})

    def test_manifest_and_owner_decisions_match_received_bytes(self):
        pack = ROOT / "references/closure-pack-20261130"
        manifest = json.loads((pack / "MANIFEST_11_DECISIONS_LOCKED_7bb4924a_20261130_v2.json").read_text())
        self.assertEqual(manifest["confirmed_owner_decisions_total"], 11)
        self.assertFalse(manifest["runtime_allowed_in_pr152"])
        for item in manifest["files"]:
            directory = ROOT / "references/profile-candidates-v5" if item["filename"].startswith("profile_") else pack
            raw = (directory / item["filename"]).read_bytes()
            if item["filename"].startswith("profile_"):
                # The received INTL-06 pack supersedes these profile bytes; the
                # historical manifest remains an immutable receipt of PR153.
                self.assertNotEqual(hashlib.sha256(raw).hexdigest(), item["sha256"])
            else:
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
        self.assertEqual(sum(len(row["intl_conformance_findings"]["INTL-06"]) for row in report), 0)
        intl = [conformance(json.loads((ROOT / "references/profile-candidates-v5" / name).read_text()))
                for _, name in CANDIDATE_FILES_V6]
        self.assertTrue(all(not result["findings"][rule]
                            for result in intl for rule in ("INTL-01", "INTL-02", "INTL-03", "INTL-04", "INTL-05", "INTL-07")))
        self.assertEqual(sum(len(result["findings"]["INTL-06"]) for result in intl), 0)

    def test_new_alert_closure_cannot_activate_registry(self):
        report = alerts_closure_report("coexistence_and_alerts_primary_evidence_closure_v5.json")
        self.assertFalse(report["problems"])


if __name__ == "__main__":
    unittest.main()
