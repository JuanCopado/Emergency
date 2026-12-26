"""NICE NG143 and NG217 lines in the paediatric modules: attribution, thresholds and limits."""
from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FEVER = "febrile-infant-0-90-days"
SEIZURE = "pediatric-status-epilepticus"
DOSE = r"\d\s*(?:mg|mcg|micrograms|g)\b(?!/hpf)"


def module(name: str) -> str:
    text = (ROOT / "modules/special-populations.md").read_text(encoding="utf-8")
    match = re.search(rf"^## {re.escape(name)}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    assert match is not None, name
    return match.group(1)


def line(name: str, tag: str) -> str:
    found = [row for row in module(name).splitlines() if row.startswith(f"- **{tag} |")]
    assert len(found) == 1, (tag, len(found))
    return found[0]


class NiceFeverAndSeizureLinesTest(unittest.TestCase):
    def check(self, name: str, tag: str, phrases: tuple[str, ...]) -> str:
        text = line(name, tag)
        for phrase in phrases:
            self.assertIn(phrase, text)
        return text

    def test_fever_investigations_under_3_months(self) -> None:
        self.check(FEVER, "3O-FI11", (
            "NICE NG143, 7 November 2019",
            "all infants younger than 1 month",
            "less than 5 or greater than 15 × 10⁹/L",
            "chest X-ray only if respiratory signs are present",
            "Do not mix",
            "Could this be sepsis?",
        ))

    def test_fever_antibiotics_have_no_nice_dose(self) -> None:
        text = self.check(FEVER, "3O-FI12", (
            "third-generation cephalosporin",
            "active against Listeria",
            "fluid bolus of 10 mL/kg",
            "not printed; incomplete, not executable",
            "3O-CN07",
            "reassess after 1 to 2 hours",
            "consider referral to paediatric intensive care",
        ))
        self.assertNotRegex(text, DOSE)

    def test_status_first_line(self) -> None:
        text = self.check(SEIZURE, "3P-SE11", (
            "NICE NG217, 27 April 2022",
            "buccal midazolam or rectal diazepam",
            "within 5 to 10 minutes of the first",
            "no more than 2 benzodiazepine doses in total",
        ))
        self.assertNotRegex(text, DOSE)

    def test_status_second_and_third_line(self) -> None:
        text = self.check(SEIZURE, "3P-SE12", (
            "levetiracetam, phenytoin or sodium valproate",
            "phenobarbital or general anaesthesia",
            "2 specialists independently",
            "must not postpone anaesthesia beyond 40 min",
            "Do not delay second-line treatment to find 2 specialists",
            "or phenytoin if not contraindicated (3P-SE08, 3P-SE09)",
        ))
        self.assertNotRegex(text, DOSE)

    def test_cluster_and_prolonged_seizures(self) -> None:
        text = self.check(SEIZURE, "3P-SE13", (
            "3 or more self-terminating seizures in 24 hours",
            "more than 2 minutes longer than the person's usual seizure",
            "individualised emergency management plan",
            "use a non-oral benzodiazepine",
        ))
        self.assertNotRegex(text, DOSE)

    def test_selected_pathways_are_unchanged(self) -> None:
        fever = module(FEVER)
        self.assertIn("Selected CPS 2026 pathway, 0–28 days", fever)
        self.assertIn("IV ceftriaxone 100 mg/kg every 24 h", fever)
        seizure = module(SEIZURE)
        self.assertIn("retain the HSE 2025 pathway as one complete reference", seizure)
        self.assertIn("IV levetiracetam **40 mg/kg (max 3 g)**", seizure)


if __name__ == "__main__":
    unittest.main()
