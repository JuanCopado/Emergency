"""Closure pack 2026-11-30: latest 11 candidates, blockers computed from content, discharge matrix and alerts closure. Nothing activates."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import alert_taxonomy as tax
import closure_review as closure
import profile_integration_readiness as readiness

REPORT = {item["profile_id"]: item for item in readiness.assess_v5()}
PREP = json.loads(readiness.PREP_V5.read_text(encoding="utf-8"))
MANIFEST = json.loads((closure.PACK / "MANIFEST_CIERRE_CIENTIFICO_OPERATIVO_7bb4924a_20261130.json").read_text(encoding="utf-8"))


class LatestCandidates(unittest.TestCase):
    def test_eleven_profiles_consistent_none_ready_and_hashes_match_the_pack_manifest(self):
        self.assertEqual(len(REPORT), 11)
        manifest_hashes = {f["filename"]: f["sha256"] for f in MANIFEST["files"]}
        for item in REPORT.values():
            self.assertEqual(item["structural_problems"], [], item["profile_id"])
            self.assertIs(item["ready_for_activation"], False)
            self.assertIn(readiness.UNIVERSAL_BLOCKER, item["material_blockers"])
            self.assertEqual(manifest_hashes[item["file"]], next(p["sha256"] for p in PREP["profiles"] if p["profile_id"] == item["profile_id"]))

    def test_every_profile_now_has_both_intl03_layers_with_core_matrix_and_consultation(self):
        for item in REPORT.values():
            self.assertEqual(item["intl03_core_pending"], [], item["profile_id"])

    def test_older_candidate_directories_are_untouched(self):
        self.assertEqual(len(list(readiness.CANDIDATES.glob("*.json"))), 6)
        self.assertEqual(len(list(readiness.CANDIDATES_V4.glob("profile_admission_ready_*.json"))), 11)

    def test_known_defects_stay_reported_until_the_text_stops_showing_them(self):
        blockers = {pid: " | ".join(item["material_blockers"]) for pid, item in REPORT.items()}
        for pid in ("tx-cap-adult", "tx-pediatric-croup", "tx-acute-asthma-exacerbation-adult", "tx-copd-exacerbation-adult",
                    "tx-atrial-fibrillation-rvr-adult", "tx-pulmonary-embolism-dvt-adult", "tx-syncope-ed-adult"):
            self.assertIn("EMERGENCY_NUMBER_HARDCODED_112", blockers[pid], pid)
        self.assertNotIn("EMERGENCY_NUMBER_HARDCODED_112", blockers["tx-ssti-cellulitis-abscess-adult"])
        self.assertIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", blockers["tx-pulmonary-embolism-dvt-adult"])
        self.assertIn("PE_AHA_ACC_SUBCATEGORY_CLAIM_UNVERIFIED", blockers["tx-pulmonary-embolism-dvt-adult"])
        self.assertNotIn("PE_AHA_ACC_C_AND_D_FUSED", blockers["tx-pulmonary-embolism-dvt-adult"])  # fixed in the new version
        self.assertIn("WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS", blockers["tx-stemi-acute-phase-adult"])
        self.assertIn("CAP_STABILITY", blockers["tx-cap-adult"])

    def test_detectors_fire_on_synthetic_text_and_stay_quiet_on_clean_text(self):
        pe = {"profile_id": "tx-pulmonary-embolism-dvt-adult", "discharge_patient_instructions": {"x": ["Llamar al 112. Si olvida una dosis tome la siguiente."]}}
        found = readiness.detect_defects(pe)
        self.assertIn("EMERGENCY_NUMBER_HARDCODED_112", found)
        self.assertNotIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", found)
        clean = {"profile_id": "tx-pulmonary-embolism-dvt-adult", "discharge_patient_instructions": {"x": ["Llame al número de emergencias local. Si olvida una dosis, consulte."]}}
        self.assertEqual(readiness.detect_defects(clean), [])
        stemi = {"profile_id": "tx-stemi-acute-phase-adult", "required_inputs": ["equivalentes OMI (Wellens, de Winter)"]}
        self.assertEqual(readiness.detect_defects(stemi), ["WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS"])

    def test_pe_file_named_v4_but_declaring_v3_is_reported(self):
        self.assertEqual(REPORT["tx-pulmonary-embolism-dvt-adult"]["file_name_version_vs_declared"], ("v4", "v3"))

    def test_hash_mismatch_and_declared_version_change_are_detected(self):
        prep = json.loads(json.dumps(PREP))
        by_id = {p["profile_id"]: p for p in prep["profiles"]}
        by_id["tx-cap-adult"]["sha256"] = "0" * 64
        by_id["tx-pediatric-croup"]["profile_version_declared"] = "v99"
        report = {item["profile_id"]: item for item in readiness.assess_v5(prep=prep)}
        self.assertIn("HASH_MISMATCH", report["tx-cap-adult"]["structural_problems"])
        self.assertIn("DECLARED_VERSION_CHANGED", report["tx-pediatric-croup"]["structural_problems"])

    def test_path_traversal_in_the_prep_file_name_is_ignored(self):
        prep = json.loads(json.dumps(PREP))
        for entry in prep["profiles"]:
            entry["file"] = "../../../etc/passwd"
        self.assertTrue(all(item["structural_problems"] == [] for item in readiness.assess_v5(prep=prep)))


class OwnerQuestions(unittest.TestCase):
    def test_the_four_decisions_stay_pending_and_the_seven_locked_ones_are_not_reasked(self):
        ids = {q["id"] for q in PREP["owner_questions_proposed"]}
        self.assertEqual(ids, {"DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01"})
        for question in PREP["owner_questions_proposed"]:
            self.assertEqual(question["status"], "PENDING_OWNER_EXPLICIT_DECISION")
            self.assertTrue(question["question_es"].rstrip().endswith("SÍ/NO"))
        locked = set(MANIFEST["preserved_7_owner_decisions_locked"])
        self.assertTrue(locked.isdisjoint(ids))
        for item in REPORT.values():
            pending = [b for b in item["material_blockers"] if b.startswith("OWNER_DECISION_PENDING")]
            self.assertLessEqual(len(pending), 1)

    def test_no_owner_response_is_recorded_for_the_four(self):
        owner = (ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8")
        for decision in ("DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01"):
            self.assertNotIn(decision, owner)


class DischargeMatrix(unittest.TestCase):
    def test_matrix_agrees_with_the_profiles_and_keeps_every_guard(self):
        report = closure.discharge_matrix_report()
        self.assertEqual(report["problems"], [])
        self.assertEqual((report["outpatient"], report["inpatient_only"]), (9, 2))
        for item in report["profiles"]:
            self.assertEqual(item["problems"], [], item["profile_id"])

    def test_template_ids_still_missing_in_the_repository_registry_are_reported_not_filled(self):
        missing = {pid for pid, item in REPORT.items() if item["discharge_templates_missing_in_repo"]}
        self.assertEqual(len(missing), 9)
        self.assertTrue(REPORT["tx-stemi-acute-phase-adult"]["discharge_not_applicable"])


class AlertsClosure(unittest.TestCase):
    def test_closure_is_review_only_and_every_rule_carries_sources_and_a_missing_data_policy(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["problems"], [])
        self.assertEqual(report["references"], 29)

    def test_new_candidates_are_counted_not_merged_into_the_registry(self):
        report = closure.alerts_closure_report()
        self.assertEqual(len(report["new_candidates"]), 20)
        self.assertEqual(len(report["already_in_alert_registry"]), 9)
        self.assertEqual(len(tax.classification()), 14)  # the registry did not grow
        self.assertEqual(len(report["additional_alerts"]), 5)

    def test_coexistence_is_its_own_kind_and_administration_safety_is_a_precaution(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["kinds"]["CONF-01-EAP-PLUS-STEMI-HEMODYNAMIC"], ["coexistence"])
        precautions = [rid for rid, kinds in report["kinds"].items() if kinds == ["precaution"]]
        self.assertEqual(len(precautions), 1)
        self.assertEqual(tax.kinds_for_category("duplication_and_interaction"), ("duplication", "interaction"))

    def test_closed_coexistence_ids_all_exist_in_the_repository_registry(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["coexistence_closed_not_in_repo"], [])
        self.assertEqual(len(report["coexistence_closed_ids"]), 4)


if __name__ == "__main__":
    unittest.main()
