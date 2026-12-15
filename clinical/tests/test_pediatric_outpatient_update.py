"""Boundary cases independent of the generated browser input bank."""
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from pediatric_outpatient_calculator import calculate, MedicationSafetyStop
from pediatric_catalog import build_catalog
from pediatric_outpatient_api import calculate_request


def calc(name, age, weight, **flags):
    return calculate(name, dict(age_months=age, actual_weight_kg=weight,
                                allergies=[], active_medications=[], **flags))


class PediatricOutpatientUpdate(unittest.TestCase):
    def test_cap_eligibility_dose_duration_and_ambiguous_weights(self):
        name = "clarithromycin-cap-penicillin-allergy"
        criteria = dict(nice_uncomplicated_cap_age_confirmed=True, cap_outpatient_criteria_met=True)
        for age, weight, dose, days in [(2, 5, 37.5, 5), (3, 5, 37.5, 3),
                                        (18, 11, 62.5, 3), (48, 12, 125, 3),
                                        (72, 20, 187.5, 3), (143, 40, 250, 3)]:
            result = calc(name, age, weight, **criteria)
            self.assertEqual((result["dose_mg"], result["duration_days"], result["total_doses"]),
                             (dose, days, 2 * days))
        for age, weight in [(2, 8), (18, 11.5), (72, 19.5), (80, 29.5), (143, 41), (144, 35)]:
            with self.assertRaises(ValueError):
                calc(name, age, weight, **criteria)
        for flag in (None, False, 1, "yes"):
            with self.assertRaises(MedicationSafetyStop):
                calc(name, 60, 20, cap_outpatient_criteria_met=True,
                     nice_uncomplicated_cap_age_confirmed=flag)
        with self.assertRaises(ValueError):
            calculate(name, dict(age_months=60, actual_weight_kg=20, **criteria), selected_duration_days=5)

    def test_cystitis_separate_courses_and_age_bands(self):
        flags = dict(uncomplicated_lower_uti_confirmed=True, low_resistance_risk_or_susceptible=True,
                     urine_sample_obtained_before_antibiotic=True, egfr_mL_min=90)
        for name, child, adolescent in [("nitrofurantoin-cystitis-nice-3d", 30, 50),
                                        ("trimethoprim-cystitis-low-resistance", 160, 200)]:
            self.assertEqual(calc(name, 143, 40, **flags)["dose_mg"], child)
            for age in [144, 191]:
                r = calc(name, age, 40, **flags)
                self.assertEqual((r["dose_mg"], r["duration_days"]), (adolescent, 3))
            for age in [2, 192]:
                with self.assertRaises(MedicationSafetyStop):
                    calc(name, age, 40, **flags)
            with self.assertRaises(MedicationSafetyStop):
                calc(name, 60, 20, suspected_pyelonephritis=True, **flags)
        with self.assertRaises(MedicationSafetyStop):
            calc("nitrofurantoin-cystitis-smpc-7d", 3, 6, **flags)
        self.assertEqual(calc("nitrofurantoin-cystitis-smpc-7d", 60, 20, **flags)["duration_days"], 7)

    def test_prior_intravenous_days_are_never_added_again(self):
        flags = dict(orbital_cellulitis_stepdown_after_iv_confirmed=True,
                     rch_pyelo_high_dose_stepdown_confirmed=True, urine_sample_obtained_before_antibiotic=True)
        for name, age, weight in [("amox-clav-preseptal-stepdown", 60, 20),
                                  ("cefalexin-pyelonephritis-lt12mo", 8, 8),
                                  ("cefalexin-pyelonephritis-ge12mo", 60, 20)]:
            result = calc(name, age, weight, **flags)
            self.assertTrue(result["oral_course_reconciliation_required"])
            self.assertEqual(result["prescription_status"], "REVIEW_REQUIRED")
            response = calculate_request(dict(regimen_id=name, source_revision=build_catalog()["source_revision"],
                patient=dict(age_months=age, actual_weight_kg=weight, allergies=[], active_medications=[], **flags)))
            safety = response["export_report"]["snapshot"]["safety"]
            self.assertEqual(safety["prescription_status"], "REVIEW_REQUIRED")
            self.assertIn("ORAL_COURSE_RECONCILIATION_REQUIRED", [a["code"] for a in safety["alerts"]])
            self.assertIsNone(result["duration_days"])
            self.assertNotIn("total_doses", result)
            self.assertNotIn("estimated_total_course_ml", result)
            with self.assertRaises(ValueError):
                calculate(name, dict(age_months=age, actual_weight_kg=weight, **flags), selected_duration_days=10)

    def test_clindamycin_and_api_snapshot(self):
        request = dict(regimen_id="clindamycin-mrsa-skin", patient=dict(
            age_months=120, actual_weight_kg=50, allergies=[], active_medications=[]),
            product={"concentration_mg_per_ml": 15}, source_revision=build_catalog()["source_revision"])
        response = calculate_request(request)
        r = response["result"]
        self.assertEqual((r["dose_mg"], r["doses_per_day"], r["total_doses"]), (450, 3, 15))
        self.assertEqual(response["export_report"]["snapshot"]["result"], r)
        limits = dict(response["export_report"]["sections"])["Estado y límites"]
        self.assertTrue(any("PED-AMB-20261214" in line and "pendientes" in line for line in limits))
        with self.assertRaises(ValueError):
            calculate_request(dict(request, source_revision="stale"))

    def test_product_and_age_specific_schedules(self):
        for age, start, maximum in [(12, 1, 2), (23, 1, 2), (24, 1, 4), (83, 1, 4), (84, 2, 4), (143, 2, 4)]:
            r = calc("macrogol3350-electrolytes-constipation-maintenance-1to11", age, 20)
            self.assertEqual((r["sachets_per_day"], r["matched_band"]["max_sachets_per_day"]), (start, maximum))
        name = "loratadine-allergic-rhinitis-urticaria"
        self.assertEqual(calc(name, 144, 30)["dose_mg"], 5)
        self.assertEqual(calc(name, 145, 30)["dose_mg"], 10)
        with self.assertRaises(MedicationSafetyStop):
            calc(name, 145, 30, known_hepatic_impairment=True, hepatic_severity="severe")

    def test_hepatic_severity_cannot_be_missing_or_contradictory(self):
        name = "loratadine-allergic-rhinitis-urticaria"
        for status, severity, code in [
            (True, None, "HEPATIC_SEVERITY_REQUIRED"), (True, "", "HEPATIC_SEVERITY_REQUIRED"),
            (True, ["mild"], "HEPATIC_SEVERITY_REQUIRED"), (True, "unknown", "HEPATIC_SEVERITY_REQUIRED"),
            (True, "severe", "HEPATIC_SEVERE_BLOCK"), (False, "severe", "HEPATIC_STATUS_CONFLICT"),
            ("true", "", "HEPATIC_STATUS_CONFLICT"),
        ]:
            patient = dict(age_months=145, actual_weight_kg=25, allergies=[], active_medications=[],
                           known_hepatic_impairment=status)
            if severity is not None:
                patient["hepatic_severity"] = severity
            response = calculate_request(dict(regimen_id=name, patient=patient, product={"concentration_mg_per_ml": 1},
                                               source_revision=build_catalog()["source_revision"]))
            self.assertTrue(response["blocked"])
            self.assertNotIn("result", response)
            self.assertNotIn("export_report", response)
            self.assertIn(code, [a["code"] for a in response["safety"]["alerts"]])
        for grade in ["mild", "moderate"]:
            r = calc(name, 145, 25, known_hepatic_impairment=True, hepatic_severity=grade)
            self.assertEqual(r["dose_mg"], 10)

    def test_prematurity_cannot_be_overridden_by_incompatible_confirmation(self):
        name = "oseltamivir-influenza-lt1y"
        flags = dict(influenza_antiviral_indication_confirmed=True)
        with self.assertRaises(MedicationSafetyStop):
            calc(name, 9, 8, **flags)
        flags["term_infant_cdc_treatment_confirmed"] = True
        with self.assertRaises(MedicationSafetyStop):
            calc(name, 1, 3, preterm_birth=True, **flags)
        self.assertEqual(calc(name, 9, 8, **flags)["dose_mg"], 24)

    def test_standard_regimens_block_drug_interactions(self):
        for name, drug, flag in [
            ("mebendazole-pinworm-ge2y", "metronidazol", {}),
            ("praziquantel-schisto-mansoni-haematobium-ge4y", "rifampicina",
             dict(praziquantel_exclusions_reviewed=True)),
            ("rizatriptan-migraine-rch", "propranolol", dict(secondary_headache_red_flags_excluded=True)),
        ]:
            with self.assertRaises(MedicationSafetyStop) as caught:
                calculate(name, dict(age_months=120, actual_weight_kg=35, active_medications=[drug], **flag))
            self.assertTrue(any(a["code"].startswith("DRUG_INTERACTION:") for a in caught.exception.alert_result["alerts"]))

    def test_otitis_externa_standard_ampoule_requires_age_and_intact_tm_without_wick(self):
        name = "ciprofloxacin-aoe-ge1y-intact-tm"
        for age, flag in [(11, True), (12, True), (13, False), (13, None)]:
            with self.assertRaises(MedicationSafetyStop):
                calc(name, age, 10, intact_tm_without_wick_confirmed=flag)
        result = calc(name, 13, 10, intact_tm_without_wick_confirmed=True)
        self.assertEqual((result["volume_per_administration_ml"], result["doses_per_day"], result["duration_days"]),
                         (0.25, 2, 7))

    def test_synchronised_condition_plans(self):
        plans = json.loads((ROOT.parent / "app/src/pediatrics/conditionPlans.json").read_text(encoding="utf-8"))
        self.assertEqual(plans["source_revision"], build_catalog()["source_revision"])
        self.assertFalse(plans["runtime_allowed"])
        self.assertEqual(len(plans["plans"]), 40)
