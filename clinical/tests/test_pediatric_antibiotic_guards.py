"""Synthetic boundary tests for four weight-based pediatric antibiotic guards."""

from datetime import date, timedelta
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from pediatric_antibiotic_calculator import calculate

NEWBORN = "sepsis-newborn-community-ceftriaxone"
PYELO = "pyelonephritis-ceftriaxone"
PYELO_BY_SYNDROME = "pyelonephritis-ceftriaxone-3m-11y"
VANCOMYCIN = "meningitis-vancomycin-pneumococcal-risk"
NEUTROPENIA = "febrile-neutropenia-vancomycin-severe-allergy"
BY_SYNDROME = ROOT / "qa/pediatric-antibiotics-by-syndrome.json"
TODAY = date(2026, 11, 15)


def aged(days):
    return {"birth_date": (TODAY - timedelta(days=days)).isoformat(), "assessment_date": TODAY.isoformat()}


def born(birth_date):
    return {"birth_date": birth_date, "assessment_date": TODAY.isoformat()}


def newborn(days=10, postmenstrual=290, **changes):
    return {**aged(days), "postmenstrual_age_days": postmenstrual, "calcium_iv_mode": "none",
            "neonatal_bilirubin_risk": False, **changes}


class GuardCase(unittest.TestCase):
    def reject(self, code, entry, weight, context, **kwargs):
        with self.assertRaisesRegex(ValueError, "^" + code + ":"):
            calculate(entry, weight, context=context, **kwargs)


class SharedContract(GuardCase):
    def test_weight_alone_never_returns_a_dose(self):
        for entry, weight in ((NEWBORN, 3), (PYELO, 4), (VANCOMYCIN, 3.5), (NEUTROPENIA, 3.5)):
            for context in (None, [], "context"):
                with self.subTest(entry=entry, context=context):
                    self.reject("CONTEXT_REQUIRED", entry, weight, context)

    def test_dates_are_explicit_strict_iso_and_ordered(self):
        for entry in (NEWBORN, PYELO, VANCOMYCIN, NEUTROPENIA):
            for bad in (None, 20261105, "05/11/2026", "20261105", "2026-11-5"):
                with self.subTest(entry=entry, bad=bad):
                    self.reject("AGE_CONTEXT_REQUIRED", entry, 5, newborn(birth_date=bad))
            self.reject("INVALID_AGE_CONTEXT", entry, 5, newborn(birth_date="2026-02-30"))
            self.reject("INVALID_AGE_CONTEXT", entry, 5, newborn(birth_date="2026-11-16"))

    def test_result_keeps_pending_status_without_returning_dates(self):
        for entry, weight, context in ((NEWBORN, 3, newborn()), (PYELO, 20, aged(3000)), (VANCOMYCIN, 20, aged(3000)),
                                       (NEUTROPENIA, 20, aged(3000))):
            with self.subTest(entry=entry):
                result = calculate(entry, weight, context=context)
                self.assertEqual(result["clinical_status"], "CLINICAL_REVIEW_REQUIRED")
                self.assertEqual(result["clinical_release_status"], "CLINICALLY_PENDING")
                self.assertNotIn(context["birth_date"], json.dumps(result))

    def test_invalid_weight_is_still_rejected(self):
        for weight in (0, -3, float("nan"), True, "3"):
            with self.subTest(weight=weight), self.assertRaises(ValueError):
                calculate(NEWBORN, weight, context=newborn())


class NeonatalCeftriaxone(GuardCase):
    def test_eligible_boundaries_keep_the_original_dose(self):
        for days, postmenstrual in ((0, 281), (10, 290), (22, 281), (27, 286), (0, 308)):
            with self.subTest(days=days, postmenstrual=postmenstrual):
                result = calculate(NEWBORN, 3, context=newborn(days, postmenstrual))
                self.assertEqual((result["dose"], result["dose_unit"], result["age_days"]), (150, "mg", days))

    def test_age_limit_is_below_28_days(self):
        self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", NEWBORN, 3, newborn(28, 300))

    def test_corrected_age_must_exceed_40_weeks(self):
        for value in (None, "290", 290.0, True):
            self.reject("POSTMENSTRUAL_AGE_REQUIRED", NEWBORN, 3, newborn(postmenstrual=value))
        for value in (-1, 279, 280):
            self.reject("POSTMENSTRUAL_AGE_BELOW_LIMIT", NEWBORN, 3, newborn(postmenstrual=value))

    def test_premature_newborns_are_excluded(self):
        # 27 days old: 285 implies birth at 36+6 weeks and 286 implies 37+0 weeks.
        self.reject("PREMATURITY_CONTRAINDICATED", NEWBORN, 3, newborn(27, 285))

    def test_weeks_and_days_typed_together_are_inconsistent(self):
        self.reject("POSTMENSTRUAL_AGE_INCONSISTENT", NEWBORN, 3, newborn(10, 395))
        self.reject("POSTMENSTRUAL_AGE_INCONSISTENT", NEWBORN, 3, newborn(0, 309))

    def test_required_or_expected_calcium_is_excluded(self):
        for mode in ("planned", "sequential", "simultaneous"):
            self.reject("NEONATAL_CALCIUM_CONTRAINDICATED", NEWBORN, 3, newborn(calcium_iv_mode=mode))
        for mode in (None, False, "no"):
            self.reject("CALCIUM_CONTEXT_REQUIRED", NEWBORN, 3, newborn(calcium_iv_mode=mode))

    def test_bilirubin_risk_requires_an_explicit_false(self):
        self.reject("NEONATAL_BILIRUBIN_CONTRAINDICATED", NEWBORN, 3, newborn(neonatal_bilirubin_risk=True))
        for value in (None, 0, "false"):
            self.reject("CONTEXT_REVIEW_REQUIRED", NEWBORN, 3, newborn(neonatal_bilirubin_risk=value))


class PyelonephritisCeftriaxone(GuardCase):
    def test_eligible_boundaries_keep_the_original_range(self):
        for birth, weight, expected in (
            ("2026-08-15", 5, [250, 400]),          # exactly 3 calendar months
            ("2017-11-16", 50, [2500, 4000]),       # last day before the ninth birthday
            ("2017-11-15", 49.99, [2499.5, 3999.2]),
            ("2014-11-16", 40, [2000, 3200]),       # last day before the twelfth birthday
        ):
            with self.subTest(birth=birth, weight=weight):
                result = calculate(PYELO, weight, context=born(birth))
                self.assertEqual(result["dose_unit"], "mg")
                for actual, target in zip(result["dose_range"], expected, strict=True):
                    self.assertAlmostEqual(actual, target)

    def test_age_outside_the_weight_based_band(self):
        for birth in ("2026-08-16", "2014-11-15", "2009-01-01"):
            self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", PYELO, 20, born(birth))

    def test_weight_outside_the_weight_based_band(self):
        self.reject("WEIGHT_BAND_REVIEW_REQUIRED", PYELO, 50.01, born("2018-11-15"))
        self.reject("WEIGHT_BAND_REVIEW_REQUIRED", PYELO, 50, born("2017-11-15"))
        self.reject("WEIGHT_BAND_REVIEW_REQUIRED", PYELO, 60, born("2016-11-15"))

    def test_second_registry_identifier_has_the_same_guard(self):
        self.reject("CONTEXT_REQUIRED", PYELO_BY_SYNDROME, 20, None, path=BY_SYNDROME)
        self.assertEqual(calculate(PYELO_BY_SYNDROME, 20, BY_SYNDROME, context=aged(3000))["dose_range"], [1000, 1600])


class MeningitisVancomycin(GuardCase):
    def test_age_must_exceed_ninety_days(self):
        for days in (0, 89, 90):
            self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", VANCOMYCIN, 5, aged(days))
        self.assertEqual(calculate(VANCOMYCIN, 5, context=aged(91))["dose"], 75)

    def test_maximum_dose_is_unchanged(self):
        self.assertEqual(calculate(VANCOMYCIN, 60, context=aged(5000))["dose"], 750)


class FebrileNeutropeniaVancomycin(GuardCase):
    def test_age_must_exceed_ninety_days(self):
        for days in (0, 89, 90):
            self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", NEUTROPENIA, 5, aged(days))
        self.assertEqual(calculate(NEUTROPENIA, 5, context=aged(91))["dose"], 75)

    def test_oncology_maximum_stays_at_500_mg(self):
        for weight, dose in ((33, 495), (34, 500), (60, 500)):
            self.assertEqual(calculate(NEUTROPENIA, weight, context=aged(5000))["dose"], dose)

    def test_companion_regimens_keep_their_arithmetic(self):
        self.assertEqual(calculate("febrile-neutropenia-piptazo", 20)["dose"], 2000)


class CommandLine(unittest.TestCase):
    def test_cli_needs_context_and_prints_no_dose_without_it(self):
        command = [sys.executable, str(ROOT / "scripts/pediatric_antibiotic_calculator.py"), NEWBORN, "3"]
        missing = subprocess.run(command, capture_output=True, text=True, check=False)
        self.assertNotEqual(missing.returncode, 0)
        self.assertEqual(missing.stdout, "")
        self.assertIn("CONTEXT_REQUIRED", missing.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "context.json"
            path.write_text(json.dumps(newborn()), encoding="utf-8")
            result = subprocess.run(command + ["--context-json", str(path)], cwd=tmp, capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["dose"], 150)


if __name__ == "__main__":
    unittest.main()
