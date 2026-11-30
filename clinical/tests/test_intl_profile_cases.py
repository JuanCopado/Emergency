"""The 37 test cases of the latest PE, syncope and SSTI candidates, executed against review-only evaluators."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import intl_profile_case_resolvers as r

V6 = ROOT / "references/profile-candidates-v5"
FILES = {
    "syncope": "profile_admission_ready_tx_syncope_ed_adult_v4.json",
    "pe": "profile_admission_ready_tx_pulmonary_embolism_dvt_adult_v4.json",
    "ssti": "profile_admission_ready_tx_ssti_cellulitis_abscess_adult_v4.json",
}
CASES = {kind: {c["case_id"]: c["input"] for c in json.loads((V6 / name).read_text(encoding="utf-8"))["test_cases"]}
         for kind, name in FILES.items()}
EVALUATE = {"syncope": r.evaluate_syncope, "pe": r.evaluate_pe, "ssti": r.evaluate_ssti}


def run(kind, case_id, **override):
    return EVALUATE[kind]({**CASES[kind][case_id], **override})


class Inventory(unittest.TestCase):
    def test_exactly_37_cases_and_every_one_evaluates(self):
        self.assertEqual({k: len(v) for k, v in CASES.items()}, {"syncope": 13, "pe": 12, "ssti": 12})
        for kind, cases in CASES.items():
            for case_id in cases:
                result = run(kind, case_id)
                self.assertIs(result["automatic_discharge_allowed"], False, case_id)


class Syncope(unittest.TestCase):
    def test_pos_01_low_risk_candidate_is_never_automatic(self):
        out = run("syncope", "SYNC-POS-01")
        self.assertEqual(out["stratum"], "low_risk_reflex_or_orthostatic")
        self.assertIn("LOW_RISK_DISCHARGE_CANDIDATE_NOT_AUTOMATIC", out["codes"])

    def test_pos_02_exertional_is_high_risk_and_blocks_discharge(self):
        out = run("syncope", "SYNC-POS-02")
        self.assertEqual(out["stratum"], "high_risk")
        self.assertIn("DISCHARGE", out["blocks"])

    def test_neg_01_without_ecg_is_not_evaluable(self):
        out = run("syncope", "SYNC-NEG-01")
        self.assertEqual(out["status"], "not_evaluable")
        self.assertIn("DISCHARGE", out["blocks"])

    def test_neg_02_long_qt_blocks_discharge_and_ondansetron(self):
        out = run("syncope", "SYNC-NEG-02")
        self.assertIn("CONF-15", out["codes"])
        self.assertIn("INTER-QT-PROLONGING-STACK", out["codes"])
        self.assertIn("DRUG:ondansetron", out["blocks"])

    def test_neg_03_supine_and_family_history_are_high_risk(self):
        self.assertEqual(run("syncope", "SYNC-NEG-03")["stratum"], "high_risk")

    def test_neg_04_empiric_antiarrhythmic_is_blocked(self):
        self.assertIn("DRUG:amiodarone_empiric", run("syncope", "SYNC-NEG-04")["blocks"])

    def test_bnd_01_orthostatic_drop_20_10_meets_the_criterion(self):
        out = run("syncope", "SYNC-BND-01")
        self.assertIn("ORTHOSTATIC_HYPOTENSION", out["codes"])
        self.assertEqual(out["orthostatic_drop"], {"systolic": 20, "diastolic": 10})
        self.assertNotIn("ORTHOSTATIC_HYPOTENSION", r.evaluate_syncope({"supine_bp": "130/80", "standing_3min_bp": "111/71"})["codes"])

    def test_bnd_02_heart_rate_48_triggers_conf_15_and_49_50_boundary(self):
        self.assertIn("CONF-15", run("syncope", "SYNC-BND-02")["codes"])
        self.assertIn("CONF-15", run("syncope", "SYNC-BND-02", hr_bpm=49)["codes"])
        self.assertNotIn("CONF-15", run("syncope", "SYNC-BND-02", hr_bpm=50)["codes"])

    def test_bnd_03_es_professional_driver_alert(self):
        out = run("syncope", "SYNC-BND-03")
        self.assertIn("ES_LEGAL_DRIVING_ALERT_PRA_375_2018", out["codes"])
        self.assertEqual(out["driving_group"], "Group_2_professional")

    def test_bnd_04_qt_ms_is_converted_to_seconds(self):
        out = run("syncope", "SYNC-BND-04")
        self.assertEqual(out["qtc_s"], 0.46)
        self.assertIn("QT_CONVERTED_MS_TO_S", out["codes"])
        self.assertEqual(run("syncope", "SYNC-BND-04", qt_input_unit="min")["status"], "not_evaluable")

    def test_intl_01_bradycardia_45_blocks_direct_discharge_and_asks_for_telemetry(self):
        out = run("syncope", "SYNC-INTL-01")
        self.assertIn("ESC2018_MINOR_BRADYCARDIA_40_49_DIRECT_DISCHARGE_BLOCKED", out["codes"])
        self.assertIn("DISCHARGE", out["blocks"])
        self.assertTrue(out["telemetry_required"])  # arrhythmic history suggestive
        self.assertIs(out["exemption_available"], False)  # not an athlete
        self.assertEqual(out["driving_rules_jurisdiction"], "US")
        self.assertNotIn("ES_LEGAL_DRIVING_ALERT_PRA_375_2018", out["codes"])

    def test_dec_01_below_40_is_a_hard_block_even_for_a_trained_athlete(self):
        out = run("syncope", "SYNC-DEC-01")
        self.assertIn("ESC2018_MAJOR_BRADYCARDIA_HARD_BLOCK", out["codes"])
        self.assertIn("DISCHARGE", out["blocks"])
        self.assertIs(out["exemption_available"], False)

    def test_dec_02_athlete_with_unequivocal_vasovagal_gets_an_available_not_applied_exemption(self):
        out = run("syncope", "SYNC-DEC-02")
        self.assertIn("DISCHARGE", out["blocks"])
        self.assertIs(out["exemption_available"], True)
        self.assertIn("MOTIVATED_CLINICIAN_EXEMPTION_AVAILABLE_NOT_APPLIED", out["codes"])
        self.assertIn("DISCHARGE", out["blocks"])  # direct discharge stays blocked: the clinician decides

    def test_minor_bradycardia_does_not_invent_telemetry_and_major_pause_blocks_at_normal_rate(self):
        minor = r.evaluate_syncope({"ecg_done": True, "hr_bpm": 45, "ecg_normal": True})
        self.assertFalse(minor.get("telemetry_required", False))
        self.assertIn("DISCHARGE", minor["blocks"])
        major = r.evaluate_syncope({"ecg_done": True, "hr_bpm": 70, "pauses_gt_3s": True})
        self.assertEqual(major["bradycardia"]["tier"], "major_high_risk")
        self.assertTrue(major["telemetry_required"])
        self.assertIn("DISCHARGE", major["blocks"])

    def test_capability_routine_head_ct_and_broad_labs_are_blocked_for_a_normal_ecg(self):
        out = r.evaluate_syncope({"selected_jurisdiction": "US", "ecg_done": True, "ecg_normal": True, "head_trauma": False,
                                  "focal_neuro": False, "proposed_orders": ["routine_head_ct", "broad_lab_panel"]})
        self.assertIn("ROUTINE_HEAD_CT_AND_BROAD_LABS_NOT_BENEFICIAL", out["codes"])


class PulmonaryEmbolism(unittest.TestCase):
    def test_pos_01_high_risk_alteplase_100_mg(self):
        out = run("pe", "PE-POS-01")
        self.assertEqual(out["stratum"], "high_risk_reperfusion")
        self.assertEqual(out["alteplase_mg"], 100)
        self.assertIn("CONFIRM_PERSISTENT_HYPOTENSION", out["codes"])

    def test_pos_02_low_risk_oral_is_a_candidate_not_automatic(self):
        out = run("pe", "PE-POS-02")
        self.assertEqual(out["stratum"], "low_risk_oral_doac")
        self.assertIs(out["outpatient_candidate"], True)

    def test_neg_01_major_bleed_blocks_anticoagulation_and_lysis(self):
        out = run("pe", "PE-NEG-01")
        self.assertIn("CONF-13", out["codes"])
        self.assertEqual(set(out["blocks"]), {"THERAPEUTIC_ANTICOAGULATION", "SYSTEMIC_THROMBOLYSIS"})

    def test_neg_02_fondaparinux_crcl_24_is_blocked(self):
        out = run("pe", "PE-NEG-02")
        self.assertIn("DRUG:fondaparinux", out["blocks"])
        self.assertEqual(out["alternative"], "UFH_IV")

    def test_neg_03_routine_lysis_in_stable_intermediate_risk_is_blocked(self):
        self.assertIn("BLOCK_ROUTINE_FULL_DOSE_LYSIS_INTERMEDIATE_STABLE", run("pe", "PE-NEG-03")["codes"])

    def test_neg_04_apixaban_af_dose_is_blocked(self):
        self.assertIn("ALR-DOAC-VTE-WRONG-AF-REDUCTION", run("pe", "PE-NEG-04")["codes"])

    def test_neg_05_doac_in_pregnancy_is_blocked(self):
        out = run("pe", "PE-NEG-05")
        self.assertIn("DRUG:rivaroxaban", out["blocks"])
        self.assertEqual(out["alternative"], "LMWH_enoxaparin")

    def test_bnd_01_alteplase_under_65_kg_is_weight_capped(self):
        self.assertEqual(run("pe", "PE-BND-01")["alteplase_mg"], 81.0)
        self.assertEqual(run("pe", "PE-BND-01", weight_kg=65)["alteplase_mg"], 100)
        self.assertEqual(run("pe", "PE-BND-01", weight_kg=64)["alteplase_mg"], 96.0)

    def test_bnd_02_egfr_alone_is_not_evaluable_for_enoxaparin(self):
        self.assertEqual(run("pe", "PE-BND-02")["status"], "not_evaluable")

    def test_bnd_03_fondaparinux_weight_bands(self):
        self.assertEqual(run("pe", "PE-BND-03")["dose_mg_sc_q24h"], 7.5)
        self.assertEqual(run("pe", "PE-BND-03", weight_kg=101)["dose_mg_sc_q24h"], 10)
        self.assertEqual(run("pe", "PE-BND-03", weight_kg=50)["dose_mg_sc_q24h"], 7.5)
        self.assertEqual(run("pe", "PE-BND-03", weight_kg=49.9)["dose_mg_sc_q24h"], 5)

    def test_bnd_04_pt_gentamicin_is_not_a_block_but_heparin_coinfusion_is(self):
        out = run("pe", "PE-BND-04")
        self.assertIn("GENTAMICIN_NOT_A_BLOCK_FOR_ACTILYSE_PT", out["codes"])
        self.assertIn("BLOCK_ALTEPLASE_SAME_CATHETER_AS_HEPARIN", out["codes"])
        self.assertEqual(out["required_access"], "separate_lumen")

    def test_intl_01_us_has_no_product_contract_and_labels_external_consultation(self):
        out = run("pe", "PE-INTL-01")
        self.assertEqual(out["alternative"], "UFH_IV")
        self.assertEqual(out["product_contract"], {"US": "not_evaluable"})
        self.assertTrue(all(c["not_locally_verified_for_selected_country"] for c in out["external_consultations"]))


class Ssti(unittest.TestCase):
    def test_pos_01_mild_cellulitis(self):
        self.assertEqual(run("ssti", "SSTI-POS-01")["stratum"], "mild_nonpurulent_outpatient")

    def test_pos_02_simple_abscess_follows_the_confirmed_decision_not_routine_antibiotic(self):
        out = run("ssti", "SSTI-POS-02")
        self.assertIn("INCISION_AND_DRAINAGE_MAIN_TREATMENT", out["codes"])
        self.assertIn("ANTIBIOTIC_AFTER_DRAINAGE_NOT_ROUTINE_CONDITIONAL", out["codes"])
        self.assertEqual(out["antibiotic_after_drainage"], "not_applicable_until_drained")
        self.assertEqual(run("ssti", "SSTI-POS-02", drained=True)["antibiotic_after_drainage"], "not_evaluable")

    def test_dec_01_cephalosporin_as_adjunct_is_blocked(self):
        out = run("ssti", "SSTI-DEC-01")
        self.assertIn("CEPHALOSPORIN_NEVER_AS_ADJUNCT", out["codes"])
        self.assertIn("DRUG:cephalexin", out["blocks"])

    def test_neg_01_necrotizing_flags_override_a_low_lrinec(self):
        out = run("ssti", "SSTI-NEG-01")
        self.assertIn("ALR-LRINEC-NO-RULEOUT-NECROTIZING", out["codes"])
        self.assertIn("DISCHARGE", out["blocks"])

    def test_neg_02_flucloxacillin_after_jaundice_is_blocked(self):
        self.assertIn("DRUG:flucloxacillin", run("ssti", "SSTI-NEG-02")["blocks"])

    def test_neg_03_cotrimoxazole_crcl_12_is_blocked(self):
        self.assertIn("DRUG:cotrimoxazole", run("ssti", "SSTI-NEG-03")["blocks"])

    def test_neg_04_photo_only_blocks_antibiotics_and_tetanus(self):
        self.assertEqual(set(run("ssti", "SSTI-NEG-04")["blocks"]), {"EMPIRIC_ANTIBIOTIC", "TETANUS_ADVICE"})

    def test_bnd_01_flucloxacillin_with_paracetamol_raises_hagma_alert(self):
        self.assertTrue({"CONF-16", "DUP-01"} <= set(run("ssti", "SSTI-BND-01")["codes"]))

    def test_bnd_02_diabetic_foot_blocks_standard_discharge(self):
        out = run("ssti", "SSTI-BND-02")
        self.assertIn("STANDARD_DISCHARGE", out["blocks"])
        self.assertIn("capillary_glucose_and_ketones", out["required"])

    def test_bnd_03_sepsis_never_delays_the_first_dose(self):
        out = run("ssti", "SSTI-BND-03")
        self.assertIs(out["first_iv_loading_dose_delay_allowed"], False)
        self.assertEqual(out["maintenance_dose"], "not_evaluable")

    def test_bnd_04_cotrimoxazole_crcl_boundaries(self):
        self.assertIn("COTRIMOXAZOLE_HALF_DOSE_CRCL_15_30", run("ssti", "SSTI-BND-04")["codes"])
        self.assertIn("COTRIMOXAZOLE_HALF_DOSE_CRCL_15_30", run("ssti", "SSTI-BND-04", crcl_cg=15)["codes"])
        self.assertIn("DRUG:cotrimoxazole", run("ssti", "SSTI-BND-04", crcl_cg=14.9)["blocks"])
        self.assertNotIn("COTRIMOXAZOLE_HALF_DOSE_CRCL_15_30", run("ssti", "SSTI-BND-04", crcl_cg=30.1)["codes"])

    def test_intl_01_us_blocks_flucloxacillin_without_pt_extrapolation(self):
        out = run("ssti", "SSTI-INTL-01")
        self.assertIn("DRUG:flucloxacillin", out["blocks"])
        self.assertIs(out["extrapolated_from_pt_rcm"], False)
        self.assertIn("ANTIBIOTIC_AFTER_DRAINAGE_NOT_ROUTINE_CONDITIONAL", out["codes"])

    def test_capability_periorbital_prefers_amoxicillin_clavulanate_and_specialist(self):
        out = r.evaluate_ssti({"selected_jurisdiction": "ES", "location": "periorbital_or_nasal"})
        self.assertTrue({"AMOXICILLIN_CLAVULANATE_7_DAYS", "URGENT_SPECIALIST_ASSESSMENT"} <= set(out["codes"]))


class Isolation(unittest.TestCase):
    def test_no_runtime_script_imports_the_evaluators(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("intl_profile_case_resolvers.py", "closure_review.py", "care_pathway_review.py"):  # closure_review is review-only too (it also imports the owner-decision resolvers)
                self.assertNotIn("intl_profile_case_resolvers", path.read_text(encoding="utf-8"), path.name)
        for path in (ROOT.parent / "tools").rglob("*.py"):
            self.assertNotIn("intl_profile_case_resolvers", path.read_text(encoding="utf-8"), str(path))


if __name__ == "__main__":
    unittest.main()
