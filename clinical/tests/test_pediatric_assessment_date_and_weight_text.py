"""Assessment-date recency (OP-07), entered weight domain and weight text of the pediatric dose calculators.

Synthetic cases only. Owner decisions: issue #209, comment 8018631813.
"""

import argparse
from contextlib import redirect_stderr, redirect_stdout
from datetime import date, datetime, timedelta
import io
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pediatric_antibiotic_calculator as antibiotics
import pediatric_bolus_calculator as boluses
from ceftriaxone_sepsis_safety import TARGET_ENTRY_ID, assessment_date_problem
from pediatric_antibiotic_guards import GUARDS
from pediatric_bolus_guards import BOLUS_GUARDS
from pediatric_dose_cli import run, weight_argument

TODAY = date(2026, 12, 23)
UNGUARDED_BOLUS = "opioid-toxicity-naloxone-initial"
MENINGITIS = "meningitis-ceftriaxone-ge2mo"
IBUPROFEN = "pain-ibuprofen-po"


def dates(birth, assessed):
    return {"birth_date": birth.isoformat(), "assessment_date": assessed.isoformat()}


def child(assessed=TODAY, years=8):
    return dates(assessed - timedelta(days=365 * years), assessed)


class AssessmentDateRule(unittest.TestCase):
    def test_only_today_and_yesterday_are_current(self):
        self.assertIsNone(assessment_date_problem(TODAY, TODAY))
        self.assertIsNone(assessment_date_problem(TODAY - timedelta(days=1), TODAY))
        self.assertEqual(assessment_date_problem(TODAY + timedelta(days=1), TODAY)[0], "ASSESSMENT_DATE_IN_FUTURE")
        self.assertEqual(assessment_date_problem(TODAY + timedelta(days=365), TODAY)[0], "ASSESSMENT_DATE_IN_FUTURE")
        self.assertEqual(assessment_date_problem(TODAY - timedelta(days=2), TODAY)[0], "ASSESSMENT_DATE_NOT_CURRENT")
        self.assertEqual(assessment_date_problem(TODAY - timedelta(days=365), TODAY)[0], "ASSESSMENT_DATE_NOT_CURRENT")

    def test_today_is_a_calendar_date_or_the_local_clock(self):
        for wrong in ("2026-12-23", datetime(2026, 12, 23), 20261223, True):
            with self.subTest(today=wrong), self.assertRaises(TypeError):
                assessment_date_problem(TODAY, wrong)
        # Without an argument the rule reads this machine's clock.
        self.assertIsNone(assessment_date_problem(date.today()))
        self.assertEqual(assessment_date_problem(date.today() + timedelta(days=2))[0], "ASSESSMENT_DATE_IN_FUTURE")
        self.assertEqual(assessment_date_problem(date.today() - timedelta(days=3))[0], "ASSESSMENT_DATE_NOT_CURRENT")

    def test_every_guarded_entry_refuses_a_future_or_older_assessment_date(self):
        cases = [(antibiotics.calculate, entry) for entry in sorted(set(GUARDS) | {TARGET_ENTRY_ID})]
        cases += [(boluses.calculate, entry) for entry in sorted(BOLUS_GUARDS)]
        self.assertGreaterEqual(len(cases), 35)
        for calculate, entry in cases:
            registry = None
            if calculate is antibiotics.calculate and entry not in antibiotics.load_registry():
                registry = ROOT / "qa/pediatric-antibiotics-by-syndrome.json"
            args = (entry, 20) if registry is None else (entry, 20, registry)
            for offset, code in ((1, "ASSESSMENT_DATE_IN_FUTURE"), (400, "ASSESSMENT_DATE_IN_FUTURE"),
                                 (-2, "ASSESSMENT_DATE_NOT_CURRENT"), (-400, "ASSESSMENT_DATE_NOT_CURRENT")):
                with self.subTest(entry=entry, offset=offset):
                    with self.assertRaisesRegex(ValueError, "^" + code + ":"):
                        calculate(*args, context=child(TODAY + timedelta(days=offset)), today=TODAY)

    def test_a_future_assessment_date_cannot_open_an_older_age_band(self):
        # Born 22 days before today: ibuprofen requires more than 3 months of age.
        birth = TODAY - timedelta(days=22)
        with self.assertRaisesRegex(ValueError, "^OUTSIDE_VERIFIED_AGE_SCOPE:"):
            boluses.calculate(IBUPROFEN, 4, context=dates(birth, TODAY), today=TODAY)
        with self.assertRaisesRegex(ValueError, "^ASSESSMENT_DATE_IN_FUTURE:"):
            boluses.calculate(IBUPROFEN, 4, context=dates(birth, TODAY + timedelta(days=365)), today=TODAY)

    def test_yesterday_is_accepted_and_the_age_comes_from_the_entered_dates(self):
        yesterday = TODAY - timedelta(days=1)
        result = antibiotics.calculate(MENINGITIS, 20, context=child(yesterday), today=TODAY)
        self.assertEqual(result["age_days"], 365 * 8)
        self.assertEqual(result["dose"], antibiotics.calculate(MENINGITIS, 20, context=child(), today=TODAY)["dose"])
        self.assertNotIn("assessment_date", result)
        self.assertNotIn("birth_date", result)

    def test_selected_concentration_cannot_bypass_the_date_rule(self):
        with self.assertRaisesRegex(ValueError, "^ASSESSMENT_DATE_NOT_CURRENT:"):
            boluses.calculate_with_selected_concentration(IBUPROFEN, 20, 20, context=child(TODAY - timedelta(days=2)), today=TODAY)
        self.assertEqual(boluses.calculate_with_selected_concentration(IBUPROFEN, 20, 20, context=child(), today=TODAY)["volume_ml"], 10)

    def test_a_stated_today_reaches_the_rule_on_every_path_whatever_the_machine_clock_says(self):
        # A day that is never the machine's today or yesterday: an ignored `today` fails here on any date.
        far = date.today() + timedelta(days=1000)
        sepsis = {"community_acquired": True, "known_infection_focus": False, "ceftriaxone_resistance_history": False,
                  "calcium_iv_mode": "none", "premature": False, "diluent_contains_lidocaine": False,
                  "diluent_contains_calcium": False, "renal_hepatic_status": "no_impairment"}
        paths = {
            "antibiotic guard": lambda context, today: antibiotics.calculate(MENINGITIS, 20, context=context, today=today),
            "ceftriaxone sepsis": lambda context, today: antibiotics.calculate(TARGET_ENTRY_ID, 20, context={**context, **sepsis}, today=today),
            "bolus guard": lambda context, today: boluses.calculate(IBUPROFEN, 20, context=context, today=today),
            "selected concentration": lambda context, today: boluses.calculate_with_selected_concentration(IBUPROFEN, 20, 20, context=context, today=today),
        }
        for name, path in paths.items():
            with self.subTest(path=name):
                self.assertIn("dose", path(child(far), far))  # Accepted only if `far` arrives at the rule.
                with self.assertRaisesRegex(ValueError, "^ASSESSMENT_DATE_NOT_CURRENT:"):
                    path(child(date.today()), far)  # Seen from `far`, the machine's today is 1000 days old.
                with self.assertRaisesRegex(ValueError, "^ASSESSMENT_DATE_IN_FUTURE:"):
                    path(child(far), None)  # Without `today`, the machine clock decides.

    def test_malformed_dates_keep_their_own_reason(self):
        for context, code in (({"birth_date": "2018-11-15"}, "AGE_CONTEXT_REQUIRED"),
                              ({"birth_date": "2018-11-15", "assessment_date": "23/12/2026"}, "AGE_CONTEXT_REQUIRED"),
                              ({"birth_date": "2018-11-15", "assessment_date": "2026-02-30"}, "INVALID_AGE_CONTEXT"),
                              ({"birth_date": "2026-12-24", "assessment_date": "2026-12-23"}, "INVALID_AGE_CONTEXT")):
            with self.subTest(context=context), self.assertRaisesRegex(ValueError, "^" + code + ":"):
                antibiotics.calculate(MENINGITIS, 20, context=context, today=TODAY)


class EnteredWeightDomain(unittest.TestCase):
    OUTSIDE = (0.02, 0.5, 0.99, 180.01, 181, 500, 1e308)

    def test_bolus_calculator_uses_the_1_to_180_kg_domain(self):
        for weight in self.OUTSIDE:
            with self.subTest(weight=weight), self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                boluses.calculate(UNGUARDED_BOLUS, weight)
        for weight in (1, 12.5, 180):
            with self.subTest(weight=weight):
                self.assertEqual(boluses.calculate(UNGUARDED_BOLUS, weight)["weight_kg"], weight)

    def test_antibiotic_calculator_uses_the_1_to_180_kg_domain(self):
        for weight in self.OUTSIDE:
            with self.subTest(weight=weight), self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                antibiotics.calculate(MENINGITIS, weight, context=child(), today=TODAY)
            with self.subTest(target=weight), self.assertRaisesRegex(ValueError, "^INVALID_WEIGHT: .*between 1 and 180 kg"):
                antibiotics.calculate(TARGET_ENTRY_ID, weight, context=child(), today=TODAY)
        for weight in (1, 12.5, 180):
            with self.subTest(weight=weight):
                self.assertEqual(antibiotics.calculate(MENINGITIS, weight, context=child(), today=TODAY)["weight_kg"], weight)

    def test_weight_is_refused_before_any_context_and_on_the_selected_concentration_path(self):
        for weight in (0.99, 180.01):
            with self.subTest(weight=weight):
                # Guarded entries with no context at all: the weight is refused first.
                with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                    antibiotics.calculate(MENINGITIS, weight)
                with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                    boluses.calculate(IBUPROFEN, weight)
                with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                    boluses.calculate_with_selected_concentration(UNGUARDED_BOLUS, weight, 2)
                with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                    boluses.calculate_with_selected_concentration(IBUPROFEN, weight, 20, context=child(), today=TODAY)

    def test_stored_doses_are_unchanged_inside_the_domain(self):
        registry = boluses.load_registry()[UNGUARDED_BOLUS]
        result = boluses.calculate(UNGUARDED_BOLUS, 10)
        expected = min(registry["dose_per_kg"] * 10, registry.get("max_dose", float("inf")))
        self.assertEqual(result["dose"], expected)


class WeightText(unittest.TestCase):
    REFUSED = ("1_0", "1e1", "1E1", "nan", "inf", "-inf", "infinity", "+10", "-10", " 10", "10 ", "10\n",
               "1,5", "1.5.0", ".5", "5.", "0x10", "", "１２", "١٢", "ten")

    def test_weight_is_plain_ascii_digits_with_one_optional_decimal_point(self):
        for text in self.REFUSED:
            with self.subTest(text=text), self.assertRaises(argparse.ArgumentTypeError):
                weight_argument(text)
        for text, value in (("1", 1.0), ("12.5", 12.5), ("180", 180.0), ("012", 12.0), ("3.250", 3.25)):
            with self.subTest(text=text):
                self.assertEqual(weight_argument(text), value)

    def run_cli(self, *argv):
        out, err = io.StringIO(), io.StringIO()
        code = 0
        with redirect_stdout(out), redirect_stderr(err):
            try:
                run(boluses.calculate, boluses.DEFAULT_REGISTRY, list(argv))
            except SystemExit as stop:
                code = stop.code
        return code, out.getvalue(), err.getvalue()

    def test_command_line_prints_no_dose_for_a_refused_weight_text(self):
        for text in ("1_0", "1e1", "nan", "inf", "1,5"):
            with self.subTest(text=text):
                code, out, err = self.run_cli(UNGUARDED_BOLUS, text)
                self.assertEqual(code, 2)
                self.assertEqual(out, "")
                self.assertIn("weight_kg must be written with digits", err)
        code, out, _ = self.run_cli(UNGUARDED_BOLUS, "12.5")
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["weight_kg"], 12.5)

    def test_command_line_refuses_weights_outside_the_domain(self):
        for text in ("0.02", "0.99", "180.01", "500"):
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                self.run_cli(UNGUARDED_BOLUS, text)


if __name__ == "__main__":
    unittest.main()
