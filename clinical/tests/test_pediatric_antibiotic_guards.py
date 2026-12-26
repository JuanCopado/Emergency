"""Synthetic boundary tests for the weight-based pediatric antibiotic guards."""

from datetime import date, timedelta
from functools import partial
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from pediatric_antibiotic_calculator import calculate as dated_calculate, load_registry
from pediatric_antibiotic_guards import GUARDS

NEWBORN = "sepsis-newborn-community-ceftriaxone"
PYELO = "pyelonephritis-ceftriaxone"
PYELO_BY_SYNDROME = "pyelonephritis-ceftriaxone-3m-11y"
VANCOMYCIN = "meningitis-vancomycin-pneumococcal-risk"
NEUTROPENIA = "febrile-neutropenia-vancomycin-severe-allergy"
CANONICAL = ROOT / "qa/pediatric-antibiotics.json"
BY_SYNDROME = ROOT / "qa/pediatric-antibiotics-by-syndrome.json"
TODAY = date(2026, 11, 15)
# The calculators reject an assessment date that is not today's or yesterday's (OP-07).
# These synthetic cases state their own "today" instead of depending on the real clock.
calculate = partial(dated_calculate, today=TODAY)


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
        self.assertEqual(calculate("febrile-neutropenia-piptazo", 20, context=aged(3000))["dose"], 2000)


# TODAY is 2026-11-15. Each band: youngest and oldest eligible birth dates, then the first ones outside.
NEWBORN_BAND = ("2026-11-15", "2026-10-19", None, "2026-10-18")
FROM_2_MONTHS = ("2026-09-15", None, "2026-09-16", None)
FROM_6_MONTHS = ("2026-05-15", None, "2026-05-16", None)
FROM_1_YEAR = ("2025-11-15", None, "2025-11-16", None)
MONTHS_1_TO_2 = ("2026-10-15", "2026-08-16", "2026-10-16", "2026-08-15")
MONTH_1_TO_YEAR_11 = ("2026-10-15", "2014-11-16", "2026-10-16", "2014-11-15")
MONTH_1_TO_YEAR_17 = ("2026-10-15", "2008-11-16", "2026-10-16", "2008-11-15")
MONTH_3_TO_YEAR_11 = ("2026-08-15", "2014-11-16", "2026-08-16", "2014-11-15")
MONTH_3_TO_YEAR_15 = ("2026-08-15", "2010-11-16", "2026-08-16", "2010-11-15")
MONTH_3_TO_YEAR_17 = ("2026-08-15", "2008-11-16", "2026-08-16", "2008-11-15")
AGE_BANDS = (  # entry, registry, band, dose or dose range for 10 kg
    ("meningitis-ceftriaxone-ge2mo", CANONICAL, FROM_2_MONTHS, 1000),
    ("meningitis-cefotaxime-ge2mo", CANONICAL, FROM_2_MONTHS, 500),
    ("meningitis-dexamethasone-ge2mo", CANONICAL, FROM_2_MONTHS, 1.5),
    ("cap-severe-coamoxiclav-iv-1to2mo", CANONICAL, MONTHS_1_TO_2, 300),
    ("cap-severe-coamoxiclav-iv-ge3mo", CANONICAL, MONTH_3_TO_YEAR_17, 300),
    ("cap-severe-clarithromycin-iv-1mto11y", CANONICAL, MONTH_1_TO_YEAR_11, 75),
    ("cap-severe-coamoxiclav-iv-3m-17y", BY_SYNDROME, MONTH_3_TO_YEAR_17, 300),
    ("cap-severe-clarithromycin-iv-1m-11y", BY_SYNDROME, MONTH_1_TO_YEAR_11, 75),
    ("cellulitis-coamoxiclav-iv-3m-17y", BY_SYNDROME, MONTH_3_TO_YEAR_17, 300),
    ("lower-uti-trimethoprim-3m-11y", BY_SYNDROME, MONTH_3_TO_YEAR_11, 40),
    ("lower-uti-nitrofurantoin-3m-11y", BY_SYNDROME, MONTH_3_TO_YEAR_11, 7.5),
    ("lower-uti-cefalexin-3m-11y", BY_SYNDROME, MONTH_3_TO_YEAR_11, 125),
    ("pyelonephritis-cefalexin-3m-11y", BY_SYNDROME, MONTH_3_TO_YEAR_11, 125),
    ("sepsis-newborn-community-cefotaxime", CANONICAL, NEWBORN_BAND, 500),
    ("pyelonephritis-coamoxiclav-iv", CANONICAL, MONTH_3_TO_YEAR_15, 300),
    ("pyelonephritis-gentamicin-initial", CANONICAL, MONTH_3_TO_YEAR_15, 70),
    ("pyelonephritis-amikacin-initial", CANONICAL, MONTH_3_TO_YEAR_15, 150),
    ("lower-uti-trimethoprim", CANONICAL, MONTH_3_TO_YEAR_11, 40),
    ("lower-uti-nitrofurantoin", CANONICAL, MONTH_3_TO_YEAR_11, 7.5),
    ("cellulitis-flucloxacillin-iv", CANONICAL, MONTH_1_TO_YEAR_17, [125, 250]),
    ("cellulitis-flucloxacillin-iv", BY_SYNDROME, MONTH_1_TO_YEAR_17, [125, 250]),
    ("febrile-neutropenia-piptazo", CANONICAL, FROM_6_MONTHS, 1000),
    ("febrile-neutropenia-cefepime", CANONICAL, FROM_2_MONTHS, 500),
    ("febrile-neutropenia-ciprofloxacin-severe-allergy", CANONICAL, FROM_1_YEAR, 100),
)


class AgeBands(GuardCase):
    def test_weight_alone_never_returns_a_dose(self):
        for entry, registry, _band, _dose in AGE_BANDS:
            for context in (None, [], "context"):
                with self.subTest(entry=entry, context=context):
                    self.reject("CONTEXT_REQUIRED", entry, 10, context, path=registry)
            with self.subTest(entry=entry, context="no dates"):
                self.reject("AGE_CONTEXT_REQUIRED", entry, 10, {}, path=registry)

    def test_eligible_boundaries_keep_the_original_dose(self):
        for entry, registry, (youngest, oldest, _young, _old), dose in AGE_BANDS:
            for birth in filter(None, (youngest, oldest)):
                with self.subTest(entry=entry, birth=birth):
                    result = calculate(entry, 10, registry, context=born(birth))
                    self.assertAlmostEqual(result.get("dose", result.get("dose_range")), dose)
                    self.assertEqual(result["clinical_status"], "CLINICAL_REVIEW_REQUIRED")
                    self.assertNotIn(birth, json.dumps(result))

    def test_one_day_outside_the_declared_band_is_rejected(self):
        for entry, registry, (_youngest, _oldest, too_young, too_old), _dose in AGE_BANDS:
            for birth in filter(None, (too_young and TODAY.isoformat(), too_young, too_old)):
                with self.subTest(entry=entry, birth=birth):
                    self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", entry, 10, born(birth), path=registry)

    def test_month_end_births_use_the_last_day_of_a_shorter_month(self):
        def on(birth, assessed):
            return {"birth_date": birth, "assessment_date": assessed}
        entry = "cap-severe-coamoxiclav-iv-1to2mo"
        self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", entry, 4, on("2026-01-31", "2026-02-27"), today=date(2026, 2, 27))
        self.assertEqual(calculate(entry, 4, context=on("2026-01-31", "2026-02-28"), today=date(2026, 2, 28))["dose"], 120)

    def test_no_weight_based_entry_calculates_from_weight_alone(self):
        found = set()
        for registry in (CANONICAL, BY_SYNDROME):
            for entry, item in load_registry(registry).items():
                if entry == "sepsis-community-ceftriaxone":  # own module and tests
                    continue
                if "dose_per_kg" in item or "dose_per_kg_min" in item:
                    found.add(entry)
                    with self.subTest(entry=entry):
                        self.reject("CONTEXT_REQUIRED", entry, 10, None, path=registry)
        self.assertEqual(found, set(GUARDS))


class CommandLine(unittest.TestCase):
    def test_cli_needs_context_and_prints_no_dose_without_it(self):
        command = [sys.executable, str(ROOT / "scripts/pediatric_antibiotic_calculator.py"), NEWBORN, "3"]
        missing = subprocess.run(command, capture_output=True, text=True, check=False)
        self.assertNotEqual(missing.returncode, 0)
        self.assertEqual(missing.stdout, "")
        self.assertIn("CONTEXT_REQUIRED", missing.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "context.json"
            # The command line compares the assessment date with this machine's clock.
            now = date.today()
            current = {**newborn(), "birth_date": (now - timedelta(days=10)).isoformat(), "assessment_date": now.isoformat()}
            path.write_text(json.dumps(current), encoding="utf-8")
            result = subprocess.run(command + ["--context-json", str(path)], cwd=tmp, capture_output=True, text=True, check=False)
            stale_day = now - timedelta(days=3)
            stale_context = {**newborn(), "birth_date": (stale_day - timedelta(days=10)).isoformat(), "assessment_date": stale_day.isoformat()}
            path.write_text(json.dumps(stale_context), encoding="utf-8")
            stale = subprocess.run(command + ["--context-json", str(path)], cwd=tmp, capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["dose"], 150)
        self.assertNotEqual(stale.returncode, 0)
        self.assertEqual(stale.stdout, "")
        self.assertIn("ASSESSMENT_DATE_NOT_CURRENT", stale.stderr)


if __name__ == "__main__":
    unittest.main()
