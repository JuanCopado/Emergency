"""Synthetic boundary tests for the pediatric bolus age and weight guards."""

from contextlib import redirect_stderr, redirect_stdout
from datetime import date, timedelta
from functools import partial
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from pediatric_bolus_calculator import calculate as dated_calculate, calculate_with_selected_concentration as dated_with_concentration, load_registry
from pediatric_bolus_guards import BOLUS_GUARDS
from pediatric_dose_cli import run

TODAY = date(2026, 11, 15)
# The calculators reject an assessment date that is not today's or yesterday's (OP-07).
# These synthetic cases state their own "today" instead of depending on the real clock.
calculate = partial(dated_calculate, today=TODAY)
calculate_with_selected_concentration = partial(dated_with_concentration, today=TODAY)
FENTANYL = "pain-fentanyl-intranasal"
IBUPROFEN = "pain-ibuprofen-po"
AGE_BAND_TEXT_ONLY = "urticaria-cetirizine-age-bands"  # stores no arithmetic dose
# Reviewed on 25/12/2026: no source consulted prints an age limit that changes these doses.
WEIGHT_ONLY = {
    "anaphylaxis-epinephrine-im", "hypoglycemia-dextrose10", "hyperkalemia-arrest-insulin",
    "hyperkalemia-arrest-dextrose10", "severe-hypokalemia-potassium", "hypomagnesemia-magnesium",
    "rsi-ketamine", "rsi-rocuronium",
    "opioid-toxicity-naloxone-initial", "opioid-toxicity-naloxone-escalation",
}
# Each band: youngest and oldest eligible birth dates, then the first ones outside.
AGE_BANDS = (  # entry, band, dose or dose range for 10 kg
    ("acute-asthma-magnesium", ("2024-11-15", None, "2024-11-16", None), [400, 500]),
    ("pain-paracetamol-po", ("2026-10-14", None, "2026-10-15", None), 150),
    (IBUPROFEN, ("2026-08-14", None, "2026-08-15", None), 100),
    (FENTANYL, ("2025-11-15", None, "2025-11-16", None), 15),
    ("asthma-discharge-salbutamol-pmdi", ("2026-11-15", "2020-11-16", None, "2020-11-15"), 2),
    ("gastroenteritis-ors-rehydration", ("2026-11-15", "2021-11-16", None, "2021-11-15"), 500),
    ("asthma-prednisolone-lt2", ("2026-11-15", "2024-11-16", None, "2024-11-15"), [10, 20]),
    ("asthma-prednisolone-2to5", ("2024-11-15", "2020-11-16", "2024-11-16", "2020-11-15"), [10, 20]),
    ("asthma-prednisolone-6to11", ("2020-11-15", "2014-11-16", "2020-11-16", "2014-11-15"), [10, 20]),
    ("urticaria-cetirizine-6to11mo", ("2026-05-15", "2025-11-16", "2026-05-16", "2025-11-15"), 2.5),
    ("gastroenteritis-ondansetron-single-dose", ("2026-05-15", None, "2026-05-16", None), 1.5),
    ("acute-asthma-ipratropium", ("2026-10-15", "2014-11-16", "2026-10-16", "2014-11-15"), 250),
    ("rsi-succinylcholine-lt1", ("2026-10-15", "2025-11-16", "2026-10-16", "2025-11-15"), 20),
    ("rsi-succinylcholine", ("2025-11-15", "2014-11-16", "2025-11-16", "2014-11-15"), [10, 20]),
    ("rsi-succinylcholine-12to17", ("2014-11-15", "2008-11-16", "2014-11-16", "2008-11-15"), 10),
    ("croup-dexamethasone-severe", ("2026-05-15", None, "2026-05-16", None), 6),
    ("asthma-dexamethasone", ("2025-11-15", "2014-11-16", "2025-11-16", "2014-11-15"), [3, 6]),
)


def born(birth_date):
    return {"birth_date": birth_date, "assessment_date": TODAY.isoformat()}


class BolusGuards(unittest.TestCase):
    def reject(self, code, entry, weight, context):
        with self.assertRaisesRegex(ValueError, "^" + code + ":"):
            calculate(entry, weight, context=context)

    def test_weight_alone_never_returns_a_dose(self):
        for entry, _band, _dose in AGE_BANDS:
            for context in (None, [], "context"):
                with self.subTest(entry=entry, context=context):
                    self.reject("CONTEXT_REQUIRED", entry, 10, context)
            with self.subTest(entry=entry, context="no dates"):
                self.reject("AGE_CONTEXT_REQUIRED", entry, 10, {})

    def test_eligible_boundaries_keep_the_original_dose(self):
        for entry, (youngest, oldest, _young, _old), dose in AGE_BANDS:
            for birth in filter(None, (youngest, oldest)):
                with self.subTest(entry=entry, birth=birth):
                    result = calculate(entry, 10, context=born(birth))
                    self.assertAlmostEqual(result.get("dose", result.get("dose_range")), dose)
                    self.assertEqual(result["clinical_status"], "CLINICAL_REVIEW_REQUIRED")
                    self.assertEqual(result["clinical_release_status"], "CLINICALLY_PENDING")
                    self.assertNotIn(birth, json.dumps(result))

    def test_one_day_outside_the_declared_band_is_rejected(self):
        for entry, (_youngest, _oldest, too_young, too_old), _dose in AGE_BANDS:
            for birth in filter(None, (too_young and TODAY.isoformat(), too_young, too_old)):
                with self.subTest(entry=entry, birth=birth):
                    self.reject("OUTSIDE_VERIFIED_AGE_SCOPE", entry, 10, born(birth))

    def test_intranasal_fentanyl_also_requires_ten_kilograms(self):
        self.reject("WEIGHT_BELOW_DECLARED_MINIMUM", FENTANYL, 9.99, born("2023-11-15"))
        self.assertAlmostEqual(calculate(FENTANYL, 10, context=born("2023-11-15"))["volume_ml"], 0.3)

    def test_intranasal_fentanyl_ceiling_matches_the_50_microgram_per_ml_product(self):
        # Owner decision #209/8079311527: 75 micrograms with 50 micrograms/mL, as in pediatric-procedural-sedation.
        for weight, dose, volume in ((49, 73.5, 1.47), (50, 75, 1.5), (60, 75, 1.5), (100, 75, 1.5)):
            with self.subTest(weight=weight):
                result = calculate(FENTANYL, weight, context=born("2012-11-15"))
                self.assertAlmostEqual(result["dose"], dose)
                self.assertAlmostEqual(result["volume_ml"], volume)

    def test_selected_concentration_cannot_bypass_the_guard(self):
        with self.assertRaisesRegex(ValueError, "^CONTEXT_REQUIRED:"):
            calculate_with_selected_concentration(IBUPROFEN, 10, 20)
        with self.assertRaisesRegex(ValueError, "^OUTSIDE_VERIFIED_AGE_SCOPE:"):
            calculate_with_selected_concentration(IBUPROFEN, 5, 20, context=born("2026-08-15"))
        result = calculate_with_selected_concentration(IBUPROFEN, 10, 20, context=born("2025-11-15"))
        self.assertAlmostEqual(result["volume_ml"], 5)

    def test_every_entry_is_guarded_or_listed_as_weight_only(self):
        self.assertEqual({entry for entry, _band, _dose in AGE_BANDS}, set(BOLUS_GUARDS))
        self.assertEqual(set(load_registry()) - set(BOLUS_GUARDS) - {AGE_BAND_TEXT_ONLY}, WEIGHT_ONLY)

    def test_weight_only_entries_still_calculate_without_dates(self):
        for entry in sorted(WEIGHT_ONLY):
            with self.subTest(entry=entry):
                result = calculate(entry, 10)
                self.assertTrue("dose" in result or "dose_range" in result)
                self.assertNotIn("eligibility", result)

    def test_succinylcholine_has_exactly_one_dose_at_every_age(self):
        entries = sorted(entry for entry in load_registry() if entry.startswith("rsi-succinylcholine"))
        self.assertEqual(len(entries), 3)
        for months in range(1, 18 * 12):
            year, month = divmod(2026 * 12 + 10 - months, 12)
            answers = []
            for entry in entries:
                try:
                    answers.append(calculate(entry, 10, context=born(date(year, month + 1, 15).isoformat())))
                except ValueError as error:
                    self.assertIn("OUTSIDE_VERIFIED_AGE_SCOPE", str(error))
            with self.subTest(months=months):
                self.assertEqual(len(answers), 1)
                expected = 20 if months < 12 else 10 if months >= 144 else [10, 20]
                self.assertEqual(answers[0].get("dose", answers[0].get("dose_range")), expected)

    def test_intubation_ranges_match_the_pediatric_airway_module(self):
        module = (ROOT / "modules/procedures-pharmacology.md").read_text(encoding="utf-8")
        airway = module.split("\n## pediatric-airway-rsi\n")[1].split("\n## ")[0]
        for entry, printed, expected in (
            ("rsi-ketamine", "ketamine **0.5--2 mg/kg IV**", [5, 20]),
            ("rsi-rocuronium", "rocuronium **1.2--1.6 mg/kg IV**", [12, 16]),
        ):
            with self.subTest(entry=entry):
                self.assertIn(printed, airway)
                for shown, dose in zip(calculate(entry, 10)["dose_range"], expected, strict=True):
                    self.assertAlmostEqual(shown, dose)

    def test_magnesium_for_hypomagnesemia_never_exceeds_two_grams(self):
        for weight, expected in ((10, [300, 500]), (40, [1200, 2000]), (41, [1230, 2000]), (70, [2000, 2000])):
            with self.subTest(weight=weight):
                self.assertEqual(calculate("hypomagnesemia-magnesium", weight)["dose_range"], expected)
        administration = calculate("hypomagnesemia-magnesium", 10)["administration"]
        for condition in ("over 2-4 h", "severe symptoms", "10 mg/kg/min"):
            self.assertIn(condition, administration)

    def test_corrected_doses_show_their_main_hazard(self):
        dates = {entry: born(band[0]) for entry, band, _dose in AGE_BANDS}
        for entry, hazard in (
            ("hypomagnesemia-magnesium", "severe renal failure"),
            ("rsi-ketamine", "marked dose reduction"), ("rsi-rocuronium", "do not recommend"), ("rsi-succinylcholine-lt1", "hyperkalaemi"),
            ("rsi-succinylcholine", "hyperkalaemi"), ("rsi-succinylcholine-12to17", "hyperkalaemi"),
        ):
            with self.subTest(entry=entry):
                self.assertIn(hazard, " ".join(calculate(entry, 10, context=dates.get(entry))["cautions"]))

    def test_potassium_dose_is_never_shown_without_its_rate_and_indication(self):
        result = calculate("severe-hypokalemia-potassium", 10)
        self.assertEqual(result["dose"], 10)
        self.assertIn("2 mmol/min", result["administration"])
        self.assertIn("cardiac arrest", result["indication"])

    def test_results_carry_the_stored_conditions_of_use(self):
        dates = {entry: born(band[0]) for entry, band, _dose in AGE_BANDS}
        for entry, stored in load_registry().items():
            if entry == AGE_BAND_TEXT_ONLY:
                continue
            result = calculate(entry, 10, context=dates.get(entry))
            for field in ("indication", "administration", "repeat", "frequency", "daily_limit", "cautions"):
                with self.subTest(entry=entry, field=field):
                    self.assertEqual(result.get(field), stored.get(field))

    def test_cli_needs_context_and_prints_no_dose_without_it(self):
        command = [sys.executable, str(ROOT / "scripts/pediatric_bolus_calculator.py"), IBUPROFEN, "10"]
        missing = subprocess.run(command, capture_output=True, text=True, check=False)
        self.assertNotEqual(missing.returncode, 0)
        self.assertEqual(missing.stdout, "")
        self.assertIn("CONTEXT_REQUIRED", missing.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "context.json"
            # The command line compares the assessment date with this machine's clock.
            now = date.today()
            current = {"birth_date": (now - timedelta(days=365)).isoformat(), "assessment_date": now.isoformat()}
            path.write_text(json.dumps(current), encoding="utf-8")
            result = subprocess.run(command + ["--context-json", str(path)], cwd=tmp, capture_output=True, text=True, check=False)
            path.write_text("[]", encoding="utf-8")
            wrong = subprocess.run(command + ["--context-json", str(path)], cwd=tmp, capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["dose"], 100)
        self.assertNotEqual(wrong.returncode, 0)
        self.assertEqual(wrong.stdout, "")
        self.assertIn("INVALID_CONTEXT", wrong.stderr)

    def test_shared_cli_uses_only_the_files_it_is_given(self):
        def stored(entry, weight, registry, *, context):
            return {"entry": entry, "weight": weight, "registry": str(registry), "context": context}

        def output(*options):
            printed = io.StringIO()
            with redirect_stdout(printed):
                run(stored, "stored-registry", ["entry", "10", *options])
            return json.loads(printed.getvalue())

        with tempfile.TemporaryDirectory() as tmp:
            allowed = Path(tmp).resolve() / "allowed"
            allowed.mkdir()
            chosen, context, outside = allowed / "registry.json", allowed / "context.json", allowed.parent / "outside.json"
            for path in (chosen, context, outside):
                path.write_text('{"birth_date": "2025-11-15"}', encoding="utf-8")
            with patch.dict(os.environ, EMERGENCY_CLI_INPUT_ROOT=str(allowed)):
                self.assertEqual(output(), {"entry": "entry", "weight": 10, "registry": "stored-registry", "context": None})
                self.assertEqual(output("--registry", str(chosen))["registry"], str(chosen))
                self.assertEqual(output("--context-json", str(context))["context"], {"birth_date": "2025-11-15"})
                for option in ("--registry", "--context-json"):
                    with self.subTest(option=option), redirect_stderr(io.StringIO()) as shown, self.assertRaises(SystemExit) as stopped:
                        output(option, str(outside))
                    self.assertEqual(stopped.exception.code, 2)
                    self.assertIn("escapes the launcher workspace", shown.getvalue())
                context.write_text("[]", encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "INVALID_CONTEXT"):
                    output("--context-json", str(context))


if __name__ == "__main__":
    unittest.main()
