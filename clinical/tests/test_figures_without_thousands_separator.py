"""OP-06 (2026-12-23, #209/8018631813): clinical figures never carry a thousands separator.

Checks the current profiles (the 51 the reports read) and the app copy adultPlanSources.json. Superseded versions are history
and stay byte for byte; canon modules and drugs.json/infusionReferences.json are handled separately.
"""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

GROUPED = re.compile(r"(?<![\d.,])\d{1,3}(?:[.,]\d{3})+(?!\d|[.,]\d)")
UNIT = r"(?:mg|g|mcg|µg|μg|micrograms?|microgramos?|ng|kg|mL|L|UI|U\.I\.|IU|units?|unidades|U|USP|mmol|mEq|mOsm|kcal|/µL|/mm³)(?![A-Za-z])"
# The unit may follow directly, or after a range or a list: "500-1.000 mL", "1,000 / 5,000 / 10,000 USP units", "1,000 vs 5,000 USP".
WITH_UNIT = re.compile(r"(?:[`*]*\s*(?:-|–|/|vs|o|a|to)\s*[`*]*\d[\d.,]*)*[\s`*]*" + UNIT)
# Counts written without a unit that are still thousands (platelets, neutrophils).
COUNT_BEFORE = re.compile(r"(?:plaquetas|platelets|ANC)\s*`?[<>]=?\s*$", re.I)
# Legitimate decimals with three decimal places. A leading zero (0,002 mg; 0.375) is always a decimal.
DECIMALS = {
    "106,045",  # mg of doxycycline monohydrate = 100 mg of base
    "161,569",  # mg of sucrose per coated tablet
    "2,213",    # g of sucrose per sachet (fosfomycin)
    "4,565",    # mmol of calcium in 10 mL of calcium chloride (183 mg; decimal comma)
}


def offending(text):
    found = []
    for match in GROUPED.finditer(text):
        figure = match.group()
        if figure[0] == "0" or figure in DECIMALS:
            continue
        if WITH_UNIT.match(text, match.end()) or COUNT_BEFORE.search(text[max(0, match.start() - 30):match.start()]):
            found.append((figure, text[max(0, match.start() - 30):match.end() + 20]))
    return found


def current_profiles():
    paths = [ROOT / f"references/profile-candidates-p1-batch{row['batch']}" / row["file"] for row in closure.p1_batches_report()["profiles"]]
    return paths + [readiness.CANDIDATES_V5 / name for _, name in readiness.CANDIDATE_FILES_V6]


class FiguresWithoutThousandsSeparator(unittest.TestCase):
    def test_the_detector_tells_thousands_from_decimals(self):
        for text in ("máx `3.000 mg`", "`500–1.000 mL/h`", "`1,000 / 5,000 USP units/mL`", "`1,000` vs `5,000 USP units/mL`", "plaquetas `< 100.000/µL`", "ANC `> 4.000`", "25.000 U.I./5 mL"):
            self.assertTrue(offending(text), text)
        for text in ("máx `3000 mg`", "0.375 micrograms/kg/min", "0,002 mg", "0.125 mg", "106,045 mg", "4,565 mmol", "[p103,104]", "1,5 g"):
            self.assertEqual(offending(text), [], text)

    def test_current_profiles_and_app_copy_have_no_thousands_separator(self):
        paths = current_profiles()
        self.assertEqual(len(paths), 51)
        paths.append(ROOT.parent / "app/src/treatment-plans/adultPlanSources.json")
        found = {}
        for path in paths:
            text = path.read_text(encoding="utf-8")
            json.loads(text)
            if offending(text):
                found[path.name] = offending(text)
        self.assertEqual(found, {})


if __name__ == "__main__":
    unittest.main()
