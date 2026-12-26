"""Regression gates for source versions, emergency triage and dose-unit boundaries."""
import re
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from pediatric_hypertension_calculator import labetalol_ml_h,hydralazine_ml_h,hydralazine_above_50_kg_ml_h,labetalol_bolus_minutes

def body(mid):
    for p in (ROOT/'modules').glob('*.md'):
        m=re.search(r'^## '+mid+r'\n(.*?)(?=^## |\Z)',p.read_text(),re.M|re.S)
        if m:return m[1]
    raise AssertionError(mid)

class NextTenSafetyTests(unittest.TestCase):
    def test_abdominal_emergencies_do_not_use_negative_bedside_scan_for_clearance(self):
        s=body('pediatric-abdominal-surgical-emergencies')
        self.assertIn('negative bedside POCUS does not exclude',s)
        self.assertIn('surgical backup',s)
        self.assertIn('not automatic after technical success',s)
    def test_trauma_loading_cap_is_not_whole_course_cap(self):
        s=body('pediatric-major-trauma')
        self.assertIn('do not extend the loading-dose cap to the whole treatment course',s)
        self.assertIn('rather than repeating crystalloid',s)
    def test_pump_examples_have_independent_mg_microgram_and_minute_conversion(self):
        self.assertEqual(labetalol_ml_h(10,0.25,1)['ml_h'],2.5)
        self.assertEqual(labetalol_ml_h(10,0.25,5)['ml_h'],0.5)
        self.assertEqual(hydralazine_ml_h(10,4,400)['ml_h'],6)
    def test_pediatric_antihypertensive_daily_caps_and_product_limits_remain_visible(self):
        s=body('pediatric-hypertensive-emergency')
        for a in ['capped 60 mg/day','initial-rate ceiling','6 h room-temperature','no faster than 10 mg/min','prepared immediately before use']:
            self.assertIn(a,s)
    def test_battery_mitigation_never_delays_removal_and_ct_is_selected(self):
        s=body('pediatric-foreign-body-emergencies')
        self.assertIn('selected low-dose CT',s)
        self.assertIn('not delay bronchoscopy when clinical suspicion is high',s)
        self.assertNotIn('CT is not routinely recommended',s)
        self.assertIn('swallowing is safe',s)
        self.assertIn('not a permissible wait',s)
    def test_hypothermic_pediatric_schedule_is_not_adult_schedule(self):
        s=body('pediatric-drowning-hypothermia')
        self.assertIn('Do not import the different adult hypothermia',s)
        self.assertIn('not an instruction to induce hypothermia in every drowning child',s)
    def test_oncology_does_not_mandate_fluid_boluses_or_replace_missing_g6pd(self):
        s=body('pediatric-hematology-oncology-emergencies')
        self.assertIn('not a mandatory bolus sequence',s)
        self.assertIn('do not treat unknown G6PD status as a negative test',s)
        self.assertIn('asymptomatic hypocalcaemia is not an automatic',s)
    def test_upper_gi_reconciles_new_variceal_and_clot_reference_without_fixed_restart_day(self):
        s=body('upper-gi-bleeding')
        for a in ['Baveno VIII2026','ESGE2026 suggests clot removal','no universal restart day','Monitor sodium with terlipressin']:
            self.assertIn(a,s)
    def test_aki_draft_is_not_presented_as_final_and_creatinine_is_not_sole_dialysis_gate(self):
        s=body('aki-nephrology')
        self.assertIn('public-review draft',s)
        self.assertIn('published KDIGO 2012 baseline',s)
        self.assertIn('without a creatinine-only threshold',s)
        self.assertIn('do not use low-dose dopamine',s)
    def test_dermatology_and_device_require_syndrome_and_device_specific_rescue(self):
        s=body('dermatology-severe')
        self.assertIn('not transfer adult regimens automatically to children',s)
        self.assertIn('Do not delay emergency antibiotics/surgery',s)
        s=body('device-complications')
        self.assertIn('ensure therapies are restored',s)
        self.assertIn('without changing pacing',s)
        self.assertIn('do not attempt bedside lead removal',s)

if __name__=='__main__':unittest.main()


class PediatricHypertensionCalculatorBounds(unittest.TestCase):
    """Owner decision #209/8081874041 (D3): the module's printed ranges bound every input."""

    def test_rates_match_the_module_worked_examples(self):
        self.assertEqual(labetalol_ml_h(10, 0.25, 1)['ml_h'], 2.5)
        self.assertEqual(labetalol_ml_h(10, 0.25, 5)['ml_h'], 0.5)
        self.assertEqual(hydralazine_ml_h(10, 4)['ml_h'], 6)
        self.assertEqual(hydralazine_ml_h(10, 4)['mcg_min'], 40)

    def test_weight_dose_and_concentration_stay_inside_the_printed_ranges(self):
        for call, message in (
                (lambda: labetalol_ml_h(0.5, 1, 1), 'between 1 and 180 kg'),
                (lambda: labetalol_ml_h(1000, 1, 1), 'between 1 and 180 kg'),
                (lambda: labetalol_ml_h(20, 0.2, 1), 'between 0.25 and 3.0 mg/kg/h'),
                (lambda: labetalol_ml_h(20, 3.5, 1), 'between 0.25 and 3.0 mg/kg/h'),
                (lambda: labetalol_ml_h(20, 1, 0.001), 'must be one of 1.0, 5.0'),
                (lambda: labetalol_ml_h(20, 1, 2), 'must be one of 1.0, 5.0'),
                (lambda: hydralazine_ml_h(20, 0.5), 'between 1.0 and 6.0'),
                (lambda: hydralazine_ml_h(20, 7), 'between 1.0 and 6.0'),
                (lambda: hydralazine_ml_h(20, 4, 20), 'must be one of 400.0'),
                (lambda: hydralazine_ml_h(70, 6), 'only for children up to 50 kg')):
            with self.subTest(message=message), self.assertRaisesRegex(ValueError, message):
                call()

    def test_the_initial_ceiling_is_a_warning_and_the_maximum_is_a_block(self):
        # 70 kg at 3 mg/kg/h = 210 mg/h, above the PCH initial-rate ceiling of 120 mg/h.
        high = labetalol_ml_h(70, 3, 1)
        self.assertEqual(high['mg_h'], 210)
        self.assertIn('above the PCH initial-rate ceiling of 120 mg/h', high['warnings'][0])
        self.assertEqual(labetalol_ml_h(40, 3, 1)['warnings'], [])
        # At or below 50 kg the total is still checked: 50 kg at 6 micrograms/kg/min is exactly the printed maximum.
        self.assertEqual(hydralazine_ml_h(50, 6)['mcg_min'], 300)

    def test_bolus_duration_never_exceeds_ten_milligrams_per_minute(self):
        for dose, minutes in ((2, 2.0), (20, 2.0), (21, 2.1), (40, 4.0)):
            with self.subTest(dose=dose):
                self.assertAlmostEqual(labetalol_bolus_minutes(dose), minutes)
        with self.assertRaises(ValueError):
            labetalol_bolus_minutes(0)

    def test_a_bolus_above_the_printed_maximum_is_refused_not_timed(self):
        # A misplaced decimal point used to come back as a plausible infusion time.
        for dose in (40.1, 400, 4000):
            with self.subTest(dose=dose), self.assertRaisesRegex(ValueError, 'above the printed maximum of 40 mg per bolus'):
                labetalol_bolus_minutes(dose)

    def test_the_hydralazine_infusion_stops_at_the_weight_the_module_prints(self):
        # The module prints this infusion only for children up to 50 kg; above that PCH prints micrograms/min.
        self.assertEqual(hydralazine_ml_h(50, 6)['mcg_min'], 300)
        for weight, dose in ((50.1, 4), (60, 4), (75, 4), (180, 1)):
            with self.subTest(weight=weight), self.assertRaisesRegex(ValueError, 'only for children up to 50 kg'):
                hydralazine_ml_h(weight, dose)

    def test_hydralazine_above_50_kg_is_a_flat_rate(self):
        # PCH monograph, October 2025, p. 2: 50-300 micrograms/min above 50 kg.
        for dose, ml_h in ((50, 7.5), (200, 30), (300, 45)):
            with self.subTest(dose=dose):
                self.assertAlmostEqual(hydralazine_above_50_kg_ml_h(70, dose)['ml_h'], ml_h)
        self.assertEqual(hydralazine_above_50_kg_ml_h(50.1, 200)['ml_h'], hydralazine_above_50_kg_ml_h(120, 200)['ml_h'])
        for weight, dose, message in ((50, 200, 'only above 50 kg'), (70, 301, 'between 50.0 and 300.0'), (70, 6, 'between 50.0 and 300.0')):
            with self.subTest(weight=weight, dose=dose), self.assertRaisesRegex(ValueError, message):
                hydralazine_above_50_kg_ml_h(weight, dose)

    def test_error_messages_say_what_to_do_next(self):
        for call in (lambda: labetalol_ml_h(20, 5, 1), lambda: hydralazine_ml_h(20, 9)):
            with self.subTest(call=call), self.assertRaisesRegex(ValueError, 'PICU or retrieval team'):
                call()
        with self.assertRaisesRegex(ValueError, 'confirm the dispensed concentration'):
            labetalol_ml_h(20, 1, 2)
