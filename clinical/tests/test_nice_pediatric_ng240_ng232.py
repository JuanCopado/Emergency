"""NICE NG240 and NG232 lines in the paediatric modules: attribution, thresholds and limits."""
from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def module(name: str) -> str:
    text = (ROOT / "modules/special-populations.md").read_text(encoding="utf-8")
    match = re.search(rf"^## {re.escape(name)}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    assert match is not None, name
    return match.group(1)


def line(name: str, tag: str) -> str:
    found = [row for row in module(name).splitlines() if row.startswith(f"- **{tag} |")]
    assert len(found) == 1, (tag, len(found))
    return found[0]


class NicePediatricLinesTest(unittest.TestCase):
    def test_lumbar_puncture_and_imaging(self) -> None:
        text = line("pediatric-cns-infection", "3O-CN18")
        for phrase in (
            "NICE NG240, 19 March 2024",
            "within 1 hour of arrival at hospital",
            "GCS 9 or less",
            "extensive or rapidly spreading purpura",
            "Take bloods, give antibiotics and stabilise before imaging",
        ):
            self.assertIn(phrase, text)

    def test_dexamethasone_has_no_nice_dose(self) -> None:
        text = line("pediatric-cns-infection", "3O-CN19")
        for phrase in (
            "over 3 months, give IV dexamethasone",
            "between 28 days and 3 months, get infection specialist advice",
            "do not delay antibiotics to wait for it",
            "stop for all other organisms",
            "Dose, maximum, interval and duration not printed; incomplete, not executable",
        ):
            self.assertIn(phrase, text)
        self.assertNotRegex(text, r"\d\s*(?:mg|mcg|micrograms)\b")
        self.assertIn("**0.15 mg/kg IV every 6 h, max 10 mg**", module("pediatric-cns-infection"))

    def test_ct_within_one_hour_under_16(self) -> None:
        single = line("pediatric-head-injury", "3P-HI13")
        for phrase in ("GCS less than 14 on initial", "paediatric GCS less than 15", "more than 5 cm", "post-traumatic seizure"):
            self.assertIn(phrase, single)
        several = line("pediatric-head-injury", "3P-HI14")
        for phrase in ("3 or more discrete episodes of vomiting", "more than 3 m", "minimum of 4 hours from the time of injury"):
            self.assertIn(phrase, several)

    def test_anticoagulants_and_adult_criteria_are_referred(self) -> None:
        text = line("pediatric-head-injury", "3P-HI15")
        self.assertIn("within 8 hours of the injury", text)
        self.assertIn("excluding aspirin monotherapy", text)
        self.assertIn("`traumatic-intracranial-mass-effect`", text)


if __name__ == "__main__":
    unittest.main()
