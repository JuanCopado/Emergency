"""Burn calculator: time cap, prior fluid, maintenance ceiling and neonates (owner decision #209/8078323096)."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from pediatric_burn_calculator import burn_plan, _maintenance_ml_day  # noqa: E402


def plan(weight=10, tbsa=20, hours=0, prior=0, age=24):
    return burn_plan(weight, tbsa, hours_since_burn=hours, prior_iv_fluid_ml=prior, age_months=age)


class BurnCalculatorSafety(unittest.TestCase):
    def test_rate_never_spikes_or_drops_to_zero_around_hour_eight(self):
        # 10 kg, 20 %: first half 300 mL. Before: 3000 mL/h at 7.9 h and 0 mL/h from 8 h.
        expected = {0: 37.5, 4: 75.0, 6: 150.0, 7: 300.0, 7.9: 300.0, 7.99: 300.0, 8: 300.0, 9: 300.0, 23.9: 300.0}
        for hours, rate in expected.items():
            with self.subTest(hours=hours):
                self.assertAlmostEqual(plan(hours=hours)['first_phase_rate_ml_h'], rate)
                self.assertEqual(plan(hours=hours)['elapsed_time_capped'], hours > 7)

    def test_formula_is_unchanged(self):
        result = plan()
        self.assertEqual((result['resuscitation_24h_ml'], result['first_half_ml'], result['second_half_ml']), (600, 300, 300))
        self.assertEqual(result['second_phase_rate_ml_h'], 18.75)

    def test_prior_fluid_is_discounted_from_the_first_half(self):
        result = plan(hours=2, prior=120)
        self.assertEqual(result['first_phase_remaining_ml'], 180)
        self.assertEqual(result['first_phase_rate_ml_h'], 30)

    def test_no_rate_when_prior_fluid_reaches_the_first_half(self):
        self.assertAlmostEqual(plan(prior=299)['first_phase_rate_ml_h'], 0.125)
        for prior in (300, 301, 5000):
            with self.subTest(prior=prior), self.assertRaisesRegex(ValueError, 'consult the burns service'):
                plan(prior=prior)

    def test_no_rate_from_24_hours(self):
        for hours in (24, 30):
            with self.subTest(hours=hours), self.assertRaisesRegex(ValueError, 'first 24 h'):
                plan(hours=hours)

    def test_time_prior_fluid_and_age_are_never_assumed(self):
        complete = {'hours_since_burn': 0, 'prior_iv_fluid_ml': 0, 'age_months': 24}
        for missing in complete:
            given = {k: v for k, v in complete.items() if k != missing}
            with self.subTest(missing=missing), self.assertRaises(TypeError):
                burn_plan(10, 20, **given)
        with self.assertRaises(TypeError):
            burn_plan(10, 20, 4)

    def test_maintenance_ceiling(self):
        self.assertEqual([_maintenance_ml_day(w) for w in (10, 20, 25, 65, 70, 100)], [1000, 1500, 1600, 2400, 2400, 2400])
        self.assertEqual(plan(weight=70, age=180)['maintenance_ml_h'], 100)

    def test_maintenance_is_not_calculated_under_one_month(self):
        for age in (0, 0.5, 0.99):
            result = plan(weight=4, age=age)
            self.assertIsNone(result['maintenance_ml_day'])
            self.assertIsNone(result['maintenance_ml_h'])
            self.assertAlmostEqual(result['first_phase_rate_ml_h'], 15)
        self.assertEqual(plan(weight=4, age=1)['maintenance_ml_day'], 400)

    def test_block_at_first_half_survives_decimal_rounding(self):
        for weight, tbsa, prior in ((2.7, 20, 81.0), (2.1, 10, 31.5), (9.9, 30, 445.5)):
            with self.subTest(weight=weight), self.assertRaisesRegex(ValueError, 'not an instruction to stop'):
                plan(weight=weight, tbsa=tbsa, hours=2, prior=prior)

    def test_warnings_say_what_the_rate_does_not(self):
        self.assertEqual(plan(hours=2)['warnings'], [])
        self.assertIn('30.0 mL/kg/h', plan(hours=7)['warnings'][0])
        late = ' '.join(plan(hours=20, prior=290)['warnings'])
        self.assertIn('not adjusted to the time left until 24 h', late)
        self.assertIn('below the second-phase rate', late)
        self.assertIn('still needed', plan(age=0.5)['warnings'][0])
        self.assertIn('under 3 kg', plan(weight=2.5, age=2)['warnings'][0])
        self.assertEqual(plan(weight=3, age=2)['warnings'], [])
        with self.assertRaisesRegex(ValueError, 'not an instruction to stop'):
            plan(hours=24)

    def test_reported_inputs_match_what_was_used(self):
        result = plan(hours=12, prior=120)
        self.assertEqual((result['prior_iv_fluid_ml'], result['hours_since_burn_used'], result['first_phase_hours_used']), (120, 7, 1))

    def test_tbsa_under_10_percent_warns(self):
        self.assertIn('TBSA under 10%', plan(tbsa=9.9)['warnings'][0])
        self.assertEqual(plan(tbsa=10)['warnings'], [])

    def test_blocked_result_does_not_delay_bolus_or_maintenance(self):
        with self.assertRaisesRegex(ValueError, 'do not delay a bolus'):
            plan(prior=300)

    def test_tbsa_over_100_is_rejected(self):
        with self.assertRaisesRegex(ValueError, '<=100'):
            plan(tbsa=101)


if __name__ == '__main__':
    unittest.main()
