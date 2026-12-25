"""The four owner decisions confirmed on 2026-11-30 (option A): registry, resolvers with boundaries, v6 candidates, closure v5. Nothing activates."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure
import owner_decision_resolvers_20261130 as r
import profile_integration_readiness as readiness

LOCKED = json.loads((closure.PACK / "owner_11_decisions_locked_7bb4924a_20261130_v2.json").read_text(encoding="utf-8"))
PREP6 = json.loads(readiness.PREP_V6.read_text(encoding="utf-8"))
REPORT6 = {item["profile_id"]: item for item in readiness.assess_v6()}
NEW_FOUR = {"DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01"}


def case(profile_file, case_id):
    data = json.loads((readiness.CANDIDATES_V5 / profile_file).read_text(encoding="utf-8"))
    return next(c["input"] for c in data["test_cases"] if c["case_id"] == case_id)


class Registry(unittest.TestCase):
    def test_eleven_locked_decisions_none_open_and_runtime_still_false(self):
        self.assertEqual(len(LOCKED["do_not_reask_decision_ids"]), 11)
        self.assertEqual(LOCKED["remaining_open_owner_decisions"], [])
        self.assertIs(LOCKED["runtime_allowed_in_pr152"], False)
        self.assertEqual({d["decision_id"] for d in LOCKED["newly_confirmed_4_decisions_20261130"]}, NEW_FOUR)
        for decision in LOCKED["newly_confirmed_4_decisions_20261130"]:
            self.assertEqual(decision["approved_option"], "OPTION_A_RECOMMENDED")
            self.assertIs(decision["runtime_allowed_in_pr152"], False)

    def test_the_session_records_the_provenance_it_actually_has(self):
        for entry in PREP6["owner_decisions_confirmed_20261130"]:
            self.assertIn("no vio el mensaje literal", entry["provenance_note"])
        self.assertTrue(all(row["status"] == "CONFIRMED_BY_OWNER_LOCKED" for row in PREP6["owner_questions_proposed"]))

    def test_the_seven_previous_decisions_are_preserved_unchanged(self):
        old = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))
        self.assertEqual({d["decision_id"] for d in old["decisions"]}, set(LOCKED["do_not_reask_decision_ids"]) - NEW_FOUR)


class SyncopeBradycardia(unittest.TestCase):
    def test_boundaries_39_9_40_49_9_50(self):
        self.assertEqual(r.syncope_bradycardia(39.9)["tier"], "major_high_risk")
        self.assertEqual(r.syncope_bradycardia(40)["tier"], "minor_high_risk")
        self.assertEqual(r.syncope_bradycardia(49.9)["tier"], "minor_high_risk")
        self.assertIsNone(r.syncope_bradycardia(50)["tier"])
        self.assertEqual(r.syncope_bradycardia(None)["tier"], "not_evaluable")

    def test_major_tier_has_no_exemption_even_for_an_athlete(self):
        out = r.syncope_bradycardia(38, athlete_trained=True, unequivocal_vasovagal=True, ecg_conduction_normal=True)
        self.assertTrue(out["direct_discharge_blocked"] and out["telemetry_required"] and out["admission_required"])
        self.assertNotIn("clinician_exemption_available", out)

    def test_pauses_or_high_grade_block_are_major_at_any_rate(self):
        self.assertEqual(r.syncope_bradycardia(70, pauses_gt_3s=True)["tier"], "major_high_risk")
        self.assertEqual(r.syncope_bradycardia(70, av_block_mobitz2_or_3=True)["tier"], "major_high_risk")

    def test_minor_tier_blocks_direct_discharge_and_the_exemption_needs_all_three_conditions_and_is_never_applied(self):
        for kwargs in ({}, {"athlete_trained": True}, {"athlete_trained": True, "unequivocal_vasovagal": True}):
            out = r.syncope_bradycardia(45, **kwargs)
            self.assertTrue(out["direct_discharge_blocked"])
            self.assertIs(out["clinician_exemption_available"], False)
        full = r.syncope_bradycardia(45, athlete_trained=True, unequivocal_vasovagal=True, ecg_conduction_normal=True)
        self.assertIs(full["clinician_exemption_available"], True)
        self.assertTrue(full["direct_discharge_blocked"])
        self.assertIn("MOTIVATED_CLINICIAN_EXEMPTION_AVAILABLE_NOT_APPLIED", full["codes"])

    def test_telemetry_follows_arrhythmic_history_age_or_av_blockers(self):
        self.assertFalse(r.syncope_bradycardia(45)["telemetry_required"])
        for flag in ("arrhythmic_history_suggestive", "advanced_age", "av_nodal_blocker"):
            self.assertTrue(r.syncope_bradycardia(45, **{flag: True})["telemetry_required"], flag)

    def test_asleep_readings_are_not_this_rule(self):
        self.assertIsNone(r.syncope_bradycardia(35, awake=False)["tier"])


class AsthmaMagnesium(unittest.TestCase):
    SAFE = dict(crcl_ml_min=60, av_block_or_severe_arrhythmia=False, myasthenia_gravis=False)

    def test_es_volume_is_13_33_ml_of_the_15_percent_ampoule(self):
        out = r.asthma_magnesium(True, False, "ES", **self.SAFE)
        self.assertEqual((out["volume_ml"], out["dose_g"], out["infusion_minutes"], out["proposed"]), (13.33, 2, 20, True))
        self.assertIs(out["off_label_label_required"], True)

    def test_pt_volume_follows_the_selected_concentration_and_never_assumes_one(self):
        self.assertEqual([r.asthma_magnesium(True, False, "PT", concentration_percent=c, **self.SAFE)["volume_ml"] for c in (10, 20, 25, 50)], [20.0, 10.0, 8.0, 4.0])
        for missing in (None, 15, 30):
            out = r.asthma_magnesium(True, False, "PT", concentration_percent=missing, **self.SAFE)
            self.assertEqual(out["volume_ml"], "not_evaluable")
            self.assertIs(out["proposed"], False)
        us = r.asthma_magnesium(True, False, "US", **self.SAFE)
        self.assertEqual(us["volume_ml"], "not_evaluable")
        self.assertIs(us["proposed"], False)

    def test_hard_blocks_and_the_crcl_boundary(self):
        self.assertIn("CRCL_LT_30", r.asthma_magnesium(True, False, "ES", **{**self.SAFE, "crcl_ml_min": 29.9})["blocks"])
        self.assertEqual(r.asthma_magnesium(True, False, "ES", **{**self.SAFE, "crcl_ml_min": 30})["blocks"], [])
        self.assertIn("MYASTHENIA_GRAVIS", r.asthma_magnesium(True, False, "ES", **{**self.SAFE, "myasthenia_gravis": True})["blocks"])
        self.assertIn("AV_BLOCK_OR_SEVERE_ARRHYTHMIA", r.asthma_magnesium(True, False, "ES", **{**self.SAFE, "av_block_or_severe_arrhythmia": True})["blocks"])

    def test_missing_safety_data_is_not_a_proposal_and_mild_asthma_is_not_proposed(self):
        out = r.asthma_magnesium(True, False, "ES")
        self.assertIs(out["proposed"], False)
        self.assertTrue(any(c.startswith("SAFETY_DATA_MISSING") for c in out["codes"]))
        self.assertIs(r.asthma_magnesium(False, False, "ES", **self.SAFE)["proposed"], False)
        self.assertIs(r.asthma_magnesium(False, True, "ES", **self.SAFE)["proposed"], True)  # no response after 1 h also qualifies

    def test_profile_case_myasthenia_is_blocked(self):
        inp = case("profile_admission_ready_tx_acute_asthma_adult_v3.json", "ASTHMA-DEC-01")
        out = r.asthma_magnesium(True, False, inp["selected_jurisdiction"], crcl_ml_min=60, av_block_or_severe_arrhythmia=False, myasthenia_gravis=inp["myasthenia_gravis"])
        self.assertIn("MYASTHENIA_GRAVIS", out["blocks"])
        self.assertIs(out["proposed"], False)


class RenalTamsulosin(unittest.TestCase):
    BASE = dict(stone_location="distal_ureter", imaging_confirmed=True, red_flags_conf10=False, pregnant=False, severe_orthostatic_hypotension=False, sex="male")

    def test_size_boundaries_5_is_excluded_and_10_is_included(self):
        for size, expected in ((4.9, False), (5, False), (5.1, True), (10, True), (10.1, False)):
            self.assertIs(r.renal_tamsulosin(stone_size_mm=size, **self.BASE)["proposed"], expected, size)
        boundary = r.renal_tamsulosin(stone_size_mm=5, **self.BASE)
        self.assertEqual(boundary["status"], "not_evaluable")
        self.assertIn("EXACT_5_MM_BOUNDARY_REQUIRES_CLINICIAN_REVIEW", boundary["codes"])

    def test_no_imaging_or_proximal_stone_is_not_proposed(self):
        self.assertIs(r.renal_tamsulosin(stone_size_mm=7, **{**self.BASE, "imaging_confirmed": False})["proposed"], False)
        self.assertIs(r.renal_tamsulosin(stone_size_mm=None, **self.BASE)["proposed"], False)
        self.assertIs(r.renal_tamsulosin(stone_size_mm=7, **{**self.BASE, "stone_location": "proximal_ureter"})["proposed"], False)

    def test_red_flags_pregnancy_hypotension_and_dutasteride(self):
        for change in ({"red_flags_conf10": True}, {"pregnant": True}, {"severe_orthostatic_hypotension": True}):
            self.assertIs(r.renal_tamsulosin(stone_size_mm=7, **{**self.BASE, **change})["proposed"], False)
        out = r.renal_tamsulosin(stone_size_mm=7, on_dutasteride=True, **self.BASE)
        self.assertIn("DUTASTERIDE_COMBINATION", out["blocks"])

    def test_label_warnings_ifis_always_and_female_or_unknown_sex(self):
        out = r.renal_tamsulosin(stone_size_mm=7, **{**self.BASE, "sex": "female"})
        self.assertTrue(out["proposed"] and out["off_label_label_required"])
        self.assertIn("IFIS_WARNING_BEFORE_EYE_SURGERY", out["codes"])
        self.assertIn("FEMALE_NOT_AUTHORISED_BY_CIMA_67217_LABEL_WARNING", out["codes"])
        self.assertIn("SEX_MISSING_LABEL_WARNING_FOR_WOMEN_UNEVALUATED", r.renal_tamsulosin(stone_size_mm=7, **{**self.BASE, "sex": None})["codes"])

    def test_profile_cases_dec_01_and_dec_02(self):
        file = "profile_admission_ready_tx_renal_colic_uti_adult_v5.json"
        first = case(file, "RENAL-DEC-01")
        self.assertIs(r.renal_tamsulosin(first["stone_location"], first["stone_size_mm"], True, False, False, False)["proposed"], False)
        second = case(file, "RENAL-DEC-02")
        self.assertIn("DUTASTERIDE_COMBINATION", r.renal_tamsulosin(second["stone_location"], second["stone_size_mm"], True, False, False, False, sex=second["sex"], on_dutasteride=True)["blocks"])


class SstiAbscess(unittest.TestCase):
    NONE = dict(surrounding_cellulitis=False, comorbidity=False, relevant_size=False, high_local_camrsa=False, informed_patient_preference=False,
                systemic_signs=False, immunosuppressed=False, multiple_or_failure=False)

    def test_drainage_is_always_mandatory_and_no_automatic_routine_antibiotic(self):
        for drained in (True, False):
            out = r.ssti_abscess_antibiotic(drained=drained, **self.NONE)
            self.assertTrue(out["incision_and_drainage_mandatory"])
            self.assertIs(out["routine_automatic_antibiotic"], False)
        self.assertEqual(r.ssti_abscess_antibiotic(drained=False, **self.NONE)["antibiotic_decision"], "not_applicable_until_drained")

    def test_no_trigger_omits_by_default_and_each_trigger_opens_the_shared_decision(self):
        self.assertEqual(r.ssti_abscess_antibiotic(drained=True, **self.NONE)["antibiotic_decision"], "omit_by_default")
        for trigger in self.NONE:
            out = r.ssti_abscess_antibiotic(drained=True, **{**self.NONE, trigger: True})
            self.assertEqual(out["antibiotic_decision"], "conditional_shared_decision", trigger)
            self.assertEqual(out["triggers_active"], [trigger])

    def test_unknown_triggers_are_not_evaluable_because_size_and_prevalence_have_no_threshold(self):
        out = r.ssti_abscess_antibiotic(drained=True, **{**self.NONE, "relevant_size": None, "high_local_camrsa": None})
        self.assertEqual(out["antibiotic_decision"], "not_evaluable")
        self.assertTrue(any(c.startswith("TRIGGER_DATA_MISSING:high_local_camrsa,relevant_size") for c in out["codes"]))

    def test_cephalosporins_are_never_offered_and_tmp_smx_follows_the_label_limits(self):
        self.assertIn("CEPHALOSPORIN_NEVER", r.ssti_abscess_antibiotic(drained=True, proposed_drug="cephalexin", **self.NONE)["blocks"])
        def tmp(crcl, allergy=False):
            return r.ssti_abscess_antibiotic(drained=True, **{**self.NONE, "surrounding_cellulitis": True}, crcl_ml_min=crcl, sulfonamide_allergy=allergy, pregnant=False,
                                             lactating=False, age_years=30, on_retinoids=False)["preferred"]["flags"]
        self.assertEqual(tmp(14.9), ["TMP_SMX_AVOID_CRCL_LT_15"])
        self.assertEqual(tmp(15), ["TMP_SMX_HALF_DOSE_CRCL_15_30"])
        self.assertEqual(tmp(30), ["TMP_SMX_HALF_DOSE_CRCL_15_30"])
        self.assertEqual(tmp(30.1), [])
        self.assertIn("TMP_SMX_CONTRAINDICATED_SULFONAMIDE_ALLERGY", tmp(60, allergy=True))
        self.assertIn("TMP_SMX_RENAL_FUNCTION_MISSING", tmp(None))

    def test_doxycycline_contraindications_and_the_source_caveat_are_kept_visible(self):
        base = {**self.NONE, "surrounding_cellulitis": True}
        out = r.ssti_abscess_antibiotic(drained=True, **base, crcl_ml_min=60, sulfonamide_allergy=False, pregnant=True, lactating=False, age_years=30, on_retinoids=False)
        self.assertEqual(out["alternatives"][0]["flags"], ["DOXYCYCLINE_CONTRAINDICATED"])
        self.assertIn("doxycycline is in the approved option A but not in that recommendation text", out["source_note"])


class LatestCandidatesV6(unittest.TestCase):
    def test_eleven_consistent_candidates_none_ready_and_the_pending_blockers_are_gone(self):
        self.assertEqual(len(REPORT6), 11)
        for item in REPORT6.values():
            self.assertEqual(item["structural_problems"], [], item["profile_id"])
            self.assertEqual(item["decision_field_issues"], [], item["profile_id"])
            self.assertFalse([b for b in item["material_blockers"] if b.startswith("OWNER_DECISION_PENDING")], item["profile_id"])
            self.assertIs(item["ready_for_activation"], False)
            self.assertIn(readiness.UNIVERSAL_BLOCKER, item["material_blockers"])

    def test_the_four_updated_profiles_incorporate_their_decision_and_empty_the_pending_fields(self):
        for profile_id, decision in {e["profile_id"]: e["owner_decisions_confirmed_incorporated"] for e in PREP6["profiles"] if e["owner_decisions_confirmed_incorporated"]}.items():
            data = json.loads((readiness.CANDIDATES_V5 / dict(readiness.CANDIDATE_FILES_V6)[profile_id]).read_text(encoding="utf-8"))
            self.assertEqual(data["pending_owner_medical_decisions"], [])
            self.assertEqual([d["decision_id"] for d in data["owner_decisions_incorporated_locked"]], decision)

    def test_single_current_candidate_directory_and_intl06_index_matches_checker(self):
        self.assertFalse((ROOT / "references/profile-candidates-v6").exists())
        for entry in PREP6["profiles"]:
            report = REPORT6[entry["profile_id"]]
            findings = report["intl_conformance_findings"]["INTL-06"]
            self.assertEqual(entry["intl06_remaining_findings"], findings)
            self.assertIs(entry["intl06_national_adapters_closed"], not bool(findings))

    def test_corrected_defects_are_gone_and_the_remaining_unverified_claims_stay_reported(self):
        blockers = {pid: " | ".join(item["material_blockers"]) for pid, item in REPORT6.items()}
        for blocker in blockers.values():
            self.assertNotIn("EMERGENCY_NUMBER_HARDCODED_112", blocker)
        self.assertNotIn("WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS", blockers["tx-stemi-acute-phase-adult"])
        self.assertNotIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", blockers["tx-pulmonary-embolism-dvt-adult"])
        self.assertNotIn("PE_AHA_ACC_SUBCATEGORY_CLAIM_UNVERIFIED", blockers["tx-pulmonary-embolism-dvt-adult"])  # removed in the Gemini closure
        self.assertNotIn("CAP_ORAL_INTAKE_CRITERION_UNVERIFIED", blockers["tx-cap-adult"])  # structural fix in the Claude Code revision v6
        self.assertEqual(REPORT6["tx-renal-colic-and-uti-adult"]["material_blockers"], [readiness.UNIVERSAL_BLOCKER])
        self.assertEqual(REPORT6["tx-ssti-cellulitis-abscess-adult"]["material_blockers"], [readiness.UNIVERSAL_BLOCKER])

    def test_checker_flags_a_confirmed_decision_that_the_profile_does_not_incorporate_or_still_lists_open(self):
        issues = readiness.decision_field_issues({"profile_id": "x", "pending_owner_medical_decisions": ["DEC-SYNCOPE-BRADY-THRESHOLD-01"]}, [],
                                                  {"DEC-SYNCOPE-BRADY-THRESHOLD-01"}, ["DEC-SYNCOPE-BRADY-THRESHOLD-01"])
        self.assertIn("CONFIRMED_DECISION_NOT_INCORPORATED:DEC-SYNCOPE-BRADY-THRESHOLD-01", issues)
        self.assertIn("LOCKED_DECISION_LISTED_AS_OPEN:DEC-SYNCOPE-BRADY-THRESHOLD-01", issues)

    def test_older_directories_are_untouched(self):
        self.assertEqual(len(list(readiness.CANDIDATES.glob("*.json"))), 6)
        self.assertEqual(len(list(readiness.CANDIDATES_V4.glob("profile_admission_ready_*.json"))), 11)
        self.assertEqual(len(list(readiness.CANDIDATES_V5.glob("profile_admission_ready_*.json"))), 28)  # three number-format revisions of OP-06 (STEMI, AF, PE) + 15 + five P0 versions reissued in registry v9 + the Claude Code cap v6 + cap v6, asthma v4 and COPD v4 of registry v12; earlier versions stay; + renal-colic v7_claude


class ClosureV5AndMatrix(unittest.TestCase):
    def test_closure_v5_changes_only_conf_15_and_stays_review_only(self):
        v4 = json.loads((closure.PACK / "coexistence_and_alerts_primary_evidence_closure_v4.json").read_text(encoding="utf-8"))
        v5 = json.loads((closure.PACK / "coexistence_and_alerts_primary_evidence_closure_v5.json").read_text(encoding="utf-8"))
        changed = [k for k in v5["references"] if v4["references"].get(k) != v5["references"][k]]
        self.assertEqual(changed, ["CONF-15-SYNCOPE-PLUS-BRADYCARDIA-AF-LONG-QT"])
        report = closure.alerts_closure_report("coexistence_and_alerts_primary_evidence_closure_v5.json")
        self.assertEqual((report["problems"], report["references"], len(report["new_candidates"])), ([], 29, 20))

    def test_the_discharge_matrix_points_to_the_current_versions_of_the_eleven_profiles(self):
        report = closure.discharge_matrix_report(readiness.CANDIDATES_V5, readiness.CANDIDATE_FILES_V6)
        self.assertEqual(report["problems"], [])
        self.assertEqual(closure.unexpected_matrix_problems(report), [])  # only the documented v9 pointer gap is tolerated


class Isolation(unittest.TestCase):
    def test_no_runtime_script_imports_the_resolvers(self):
        allowed = {"owner_decision_resolvers_20261130.py", "intl_profile_case_resolvers.py", "care_pathway_review.py"}  # review-only pathway
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in allowed:
                self.assertNotIn("owner_decision_resolvers_20261130", path.read_text(encoding="utf-8"), path.name)
        for path in (ROOT.parent / "tools").rglob("*.py"):
            self.assertNotIn("owner_decision_resolvers_20261130", path.read_text(encoding="utf-8"), str(path))


if __name__ == "__main__":
    unittest.main()
