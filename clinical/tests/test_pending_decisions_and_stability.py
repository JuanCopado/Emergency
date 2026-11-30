"""Seven confirmed owner decisions (three of them confirmed at 22:01 UTC) stay unwired; ATS 2025 stability boundaries; candidate packs review-only."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pending_decision_resolvers as pend
from pediatric_numbers import MAX_PATIENT_WEIGHT_KG as MAX_W, MIN_PATIENT_WEIGHT_KG as MIN_W
import treatment_decision_resolvers as rules

RECORD = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))
CANDIDATES = json.loads((ROOT / "references/profile-admission-candidates-20261129.json").read_text(encoding="utf-8"))


class ConfirmedDecisions(unittest.TestCase):
    NEW = {pend.ADR_ID, pend.LEVO_ID, pend.TNK_ID}

    def test_the_three_are_confirmed_closed_and_not_runtime(self):
        self.assertEqual(RECORD["open_decisions"], [])
        by_id = {d["decision_id"]: d for d in RECORD["decisions"]}
        for decision_id in self.NEW:
            decision = by_id[decision_id]
            self.assertEqual(decision["approval_status"], "CONFIRMED_BY_OWNER")
            self.assertEqual(decision["response"], "S\u00cd (expl\u00edcito)")
            self.assertEqual(decision["confirmed_at_utc"], "2026-11-29T22:01:00Z")
            self.assertIs(decision["runtime_enabled"], False)
            self.assertIn(decision_id, RECORD["do_not_ask_again"])
            self.assertTrue(pend.decision_confirmed(decision_id))
        self.assertEqual(len(RECORD["do_not_ask_again"]), 7)
        self.assertEqual(RECORD["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(RECORD["release_status"], "NO_GO_CLINICAL_RELEASE")
        self.assertIn("aviso visible", by_id[pend.TNK_ID]["confirmed_scope"])
        self.assertIn("ficha EMA", by_id[pend.TNK_ID]["mandatory_notice"])

    def test_resolvers_stay_unwired(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("pending_decision_resolvers.py", "care_pathway_review.py"):  # review-only pathway, never called by a route
                self.assertNotIn("pending_decision_resolvers", path.read_text(encoding="utf-8"), path.name)

    def test_without_confirmation_nothing_is_returned(self):
        self.assertEqual(pend.croup_adrenaline_nebulized("severe", 6, confirmed=False)["status"], "PENDING_OWNER_CONFIRMATION")
        self.assertIsNone(pend.cap_levofloxacin("ES_PT_500MG", 80, confirmed=False)["regimen"])
        self.assertIsNone(pend.tenecteplase_stemi_elderly(80, 70, confirmed=False)["dose_mg"])

    def test_the_seven_decisions_are_the_full_set(self):
        ids = {d["decision_id"] for d in RECORD["decisions"]}
        self.assertEqual(ids, set(RECORD["do_not_ask_again"]))
        self.assertEqual(RECORD["not_decided"], [])


class TenecteplaseHalfDoseContract(unittest.TestCase):
    def dose(self, age, weight, product="metalyse"):
        return pend.tenecteplase_stemi_elderly(age, weight, product)

    def test_half_of_each_weight_band_with_label_dose_alongside(self):
        for weight, full in ((59.9, 30), (60, 35), (69.9, 35), (70, 40), (79.9, 40), (80, 45), (89.9, 45), (90, 50), (150, 50)):
            out = self.dose(75, weight)
            self.assertEqual(out["status"], "OWNER_CONFIRMED_STRATUM")
            self.assertEqual(out["reference_full_dose_mg"], full)
            self.assertEqual(out["dose_mg"], full / 2)
            self.assertEqual(out["volume_ml"], full / 10)

    def test_age_boundary_is_75_inclusive(self):
        self.assertEqual(self.dose(74.9, 80)["status"], "OUT_OF_CONFIRMED_STRATUM")
        self.assertIsNone(self.dose(74.9, 80)["dose_mg"])
        self.assertEqual(self.dose(75, 80)["status"], "OWNER_CONFIRMED_STRATUM")

    def test_discrepancy_notice_and_window_are_always_present(self):
        out = self.dose(80, 72)
        codes = {a["code"]: a["kind"] for a in out["alerts"]}
        self.assertEqual(codes["DISCREPANCY_SMPC_EMA_METALYSE_4_2"], "discrepancy")
        self.assertEqual(out["smpc_onset_window_hours"], 6)

    def test_scope_limits(self):
        self.assertEqual(self.dose(80, 72, "alteplase")["status"], "PRODUCT_NOT_COVERED")
        self.assertEqual(self.dose(80, MIN_W - 0.1)["status"], "WEIGHT_OUT_OF_APPROVED_RANGE")
        self.assertEqual(self.dose(80, MAX_W + 0.1)["status"], "WEIGHT_OUT_OF_APPROVED_RANGE")
        for args in ((None, 70), (80, None), (80, 0), (True, 70), (80, float("nan")), ("80", 70)):
            self.assertEqual(pend.tenecteplase_stemi_elderly(*args)["status"], "MISSING_OR_INVALID_INPUT")


class CroupAdrenalineContract(unittest.TestCase):
    """The contract of option SI, exercised with an explicit confirmation override."""
    def dose(self, severity, weight):
        return pend.croup_adrenaline_nebulized(severity, weight, confirmed=True)

    def test_weight_based_dose_and_ceiling(self):
        self.assertEqual(self.dose("severe", 6)["dose_ml"], 3.0)
        self.assertAlmostEqual(self.dose("severe", 9.99)["dose_ml"], 4.995)
        self.assertEqual(self.dose("severe", 10)["dose_ml"], 5.0)
        self.assertEqual(self.dose("severe", 14)["dose_ml"], 5.0)

    def test_guards(self):
        out = self.dose("severe", 6)
        self.assertEqual(out["observation_hours_min"], 3)
        self.assertEqual(out["route"], "nebulized")
        self.assertEqual({a["code"] for a in out["alerts"]}, {"ALERT_SULFITES", "BLOCK_IV_ROUTE"})
        self.assertEqual(self.dose("moderate", 12)["status"], "NOT_APPLICABLE_NOT_SEVERE")
        for weight in (None, 0, "6", True, 181):
            self.assertEqual(self.dose("severe", weight)["status"], "BLOCKED_WEIGHT_MISSING_OR_OUT_OF_RANGE")


class LevofloxacinContract(unittest.TestCase):
    def regimen(self, presentation, crcl):
        return pend.cap_levofloxacin(presentation, crcl, confirmed=True)

    def test_spain_portugal_500_mg(self):
        out = self.regimen("ES_PT_500MG", 80)
        self.assertEqual(out["regimen"], {"dose_mg": 500, "interval_h_options": [12, 24]})
        self.assertEqual(out["label_duration_days"], "7-14")
        self.assertNotIn("renal_adjustment", out)

    def test_renal_boundaries_follow_the_label_table(self):
        self.assertNotIn("renal_adjustment", self.regimen("ES_PT_500MG", 50))
        self.assertEqual(self.regimen("ES_PT_500MG", 49.9)["renal_adjustment"], {"initial": "500 mg", "q24": "250 mg/24 h", "q12": "250 mg/12 h"})
        self.assertEqual(self.regimen("ES_PT_500MG", 20)["renal_adjustment"]["q24"], "250 mg/24 h")
        self.assertEqual(self.regimen("ES_PT_500MG", 19.9)["renal_adjustment"], {"initial": "500 mg", "q24": "125 mg/24 h", "q12": "125 mg/12 h"})
        self.assertEqual(self.regimen("ES_PT_500MG", 9.9)["renal_adjustment"]["q12"], "125 mg/24 h")

    def test_750_mg_and_missing_data(self):
        self.assertEqual(self.regimen("750MG", 80)["regimen"], {"dose_mg": 750, "interval_h_options": [24]})
        self.assertEqual(self.regimen("750MG", 49)["status"], "NOT_EVALUABLE_RENAL_ADJUSTMENT_750")
        self.assertEqual(self.regimen("ES_PT_500MG", None)["status"], "NOT_EVALUABLE_MISSING_CRCL")
        self.assertEqual(self.regimen("OTHER", 80)["status"], "NOT_EVALUABLE_PRESENTATION")


class Ats2025Stability(unittest.TestCase):
    def stable(self, **kw):
        base = dict(temperature_c=37.0, heart_rate=80, respiratory_rate=18, systolic_bp=120, mental_normal=True, spo2_room_air=96)
        base.update(kw)
        return rules.cap_clinical_stability(**base)

    def test_all_boundaries(self):
        self.assertEqual(self.stable(temperature_c=37.8)["status"], "STABLE")
        self.assertEqual(self.stable(temperature_c=37.9)["failed"], ["temperature"])
        self.assertEqual(self.stable(heart_rate=99)["status"], "STABLE")
        self.assertEqual(self.stable(heart_rate=100)["failed"], ["heart_rate"])
        self.assertEqual(self.stable(respiratory_rate=23)["status"], "STABLE")
        self.assertEqual(self.stable(respiratory_rate=24)["failed"], ["respiratory_rate"])
        self.assertEqual(self.stable(systolic_bp=90)["status"], "STABLE")
        self.assertEqual(self.stable(systolic_bp=89)["failed"], ["systolic_bp"])
        self.assertEqual(self.stable(spo2_room_air=90)["status"], "STABLE")
        self.assertEqual(self.stable(spo2_room_air=89.9)["failed"], ["oxygenation"])
        self.assertEqual(self.stable(mental_normal=False)["failed"], ["mental_status"])

    def test_exact_hr_100_or_rr_24_is_borderline_for_the_clinician_not_stable(self):
        for kw in ({"heart_rate": 100}, {"respiratory_rate": 24}, {"heart_rate": 100, "respiratory_rate": 24}):
            out = self.stable(**kw)
            self.assertIs(out["stable"], False)
            self.assertIs(out["borderline_stability_verify_clinician"], True)
        for kw in ({"heart_rate": 101}, {"respiratory_rate": 25}, {"heart_rate": 100, "temperature_c": 38.0}, {"heart_rate": 100, "systolic_bp": 89}):
            self.assertIs(self.stable(**kw)["borderline_stability_verify_clinician"], False)
        self.assertIs(self.stable()["borderline_stability_verify_clinician"], False)

    def test_pao2_alternative_and_baseline_oxygen(self):
        self.assertEqual(self.stable(spo2_room_air=85, pao2_room_air=60)["status"], "STABLE")
        self.assertEqual(self.stable(spo2_room_air=85, baseline_oxygen_requirement=True)["status"], "STABLE")

    def test_no_oral_intake_criterion_and_missing_data_is_not_stability(self):
        self.assertNotIn("oral_intake", json.dumps(self.stable()))
        self.assertEqual(self.stable(heart_rate=None)["status"], "NOT_EVALUABLE_MISSING_DATA")
        self.assertEqual(self.stable(spo2_room_air=None)["status"], "NOT_EVALUABLE_MISSING_DATA")
        self.assertIsNone(self.stable(mental_normal=None)["stable"])


class Candidates(unittest.TestCase):
    def test_review_only_and_stability_corrected(self):
        self.assertEqual(CANDIDATES["runtime_activations"], 0)
        cap = CANDIDATES["profiles"]["tx-cap-adult"]
        croup = CANDIDATES["profiles"]["tx-pediatric-croup"]
        self.assertIs(cap["runtime_allowed_in_pr152"], False)
        self.assertIs(croup["runtime_allowed_in_pr152"], False)
        rule = cap["treatment_and_pharmacological_preparation"]["duration_and_clinical_stability_rule"]
        self.assertEqual(rule["stability_thresholds_ats2025"]["heart_rate_bpm"], "< 100")
        self.assertEqual(rule["stability_thresholds_ats2025"]["respiratory_rate_min"], "< 24")
        self.assertNotIn("oral_intake", rule["stability_thresholds_ats2025"])
        self.assertIn("baseline oxygen requirement", rule["stability_thresholds_ats2025"]["oxygenation"])
        cases = {c["case_id"]: c for c in cap["test_cases"]}
        self.assertIn("repository_correction", cases["CAP-BND-01"])
        self.assertIn("FC 100", cases["CAP-BND-02"]["expected"])


class AdmissionReadyIndex(unittest.TestCase):
    INDEX = json.loads((ROOT / "references/profile-admission-ready-index-20261129.json").read_text(encoding="utf-8"))

    def test_six_profiles_review_only(self):
        self.assertIs(self.INDEX["runtime_enabled"], False)
        self.assertEqual(self.INDEX["status"], "REVIEW_ONLY_NOT_ADMITTED")
        self.assertEqual(len(self.INDEX["profiles_candidate_for_independent_adjudication"]), 6)
        for profile in self.INDEX["profiles_candidate_for_independent_adjudication"]:
            self.assertIs(profile["runtime_enabled"], False)
            self.assertEqual(len(profile["sha256"]), 64)

    def test_boundary_matches_the_seven_confirmed_decisions(self):
        boundary = self.INDEX["owner_decisions_boundary"]
        self.assertEqual(boundary["open_not_answered"], [])
        self.assertEqual(set(boundary["confirmed_do_not_reask"]), set(RECORD["do_not_ask_again"]))

    def test_stability_contradiction_is_recorded_not_adopted(self):
        self.assertEqual(self.INDEX["contradictions_not_adopted"][0]["profile_id"], "tx-cap-adult")
        self.assertEqual(rules.cap_clinical_stability(37.8, 100, 20, 120, True, spo2_room_air=95)["stable"], False)

    def test_wellens_is_not_a_fibrinolysis_trigger_and_windows_stay_separate(self):
        topics = {c.get("topic") for c in self.INDEX["contradictions_not_adopted"]}
        self.assertIn("wellens_not_a_fibrinolysis_trigger", topics)
        windows = self.INDEX["stemi_time_windows"]
        self.assertIn("6 horas", windows["metalyse_smpc_ema_verified_2026_11_29"]["onset_window"])
        self.assertEqual(len(windows["differences_to_keep_separate"]), 3)


if __name__ == "__main__":
    unittest.main()
