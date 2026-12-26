"""Single pre-hospital benzylpenicillin dose in children: bands, units, preparation and limits."""
from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CNS = "pediatric-cns-infection"
FEVER = "pediatric-fever-3-months-5-years"
MG_PER_MILLION_IU = 600


def module(name: str) -> str:
    text = (ROOT / "modules/special-populations.md").read_text(encoding="utf-8")
    match = re.search(rf"^## {re.escape(name)}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    assert match is not None, name
    return match.group(1)


def line(name: str, tag: str) -> str:
    found = [row for row in module(name).splitlines() if row.startswith(f"- **{tag} |")]
    assert len(found) == 1, (tag, len(found))
    return found[0]


class PrehospitalBenzylpenicillinTest(unittest.TestCase):
    def check(self, name: str, tag: str, *phrases: str) -> str:
        text = line(name, tag)
        for phrase in phrases:
            self.assertIn(phrase, text)
        return text

    def test_age_bands_and_single_dose(self) -> None:
        text = self.check(CNS, "3O-CN20", "UKHSA", "updated November 2026", "PDF p. 13", "Immediate single dose, IV or IM",
                          "Rapid admission to hospital is the highest priority",
                          "80 to 100 mg/kg (maximum per dose 4 g)", "not a treatment course", "3O-CN07")
        bands = re.findall(r"(under 1 year|1 to 9 years|10 years or over), \*\*([\d.]+) (mg|g)\*\*", text)
        self.assertEqual(bands, [("under 1 year", "300", "mg"), ("1 to 9 years", "600", "mg"), ("10 years or over", "1.2", "g")])

    def test_penicillin_is_never_per_kg(self) -> None:
        dose = line(CNS, "3O-CN20").split("Alternatively benzylpenicillin:")
        self.assertEqual(len(dose), 2)
        self.assertNotRegex(dose[1], r"mg/kg|IU/kg")
        self.assertNotRegex(line(CNS, "3O-CN22"), r"mg/kg|IU/kg")

    def test_hospital_drug_is_ceftriaxone(self) -> None:
        self.check(CNS, "3O-CN21", "NICE NG240, 19 March 2024", "Do not delay transfer to give antibiotics",
                   "In hospital: IV ceftriaxone", "severe antibiotic allergy to either ceftriaxone or benzylpenicillin",
                   "Doses not printed; incomplete, not executable")

    def test_units_and_preparation(self) -> None:
        text = self.check(CNS, "3O-CN22", "600 mg of benzylpenicillin sodium is 1 million IU", "300 mg is 500,000 IU",
                          "contains 360 mg, not 600 mg", "4 to 10 mL", "1.6 to 2.0 mL", "prefer IV",
                          "2.2 mL of 4.4 mL", "about 136 mg/mL", "never IV")
        self.assertEqual(300 / MG_PER_MILLION_IU * 1_000_000, 500_000)
        self.assertEqual(600_000 / 1_000_000 * MG_PER_MILLION_IU, 360)
        total = 4 + 0.4
        self.assertEqual(round(600 / total), 136)
        self.assertAlmostEqual(300 / (600 / total), 2.2)
        self.assertRegex(text, r"[Bb]enzathine")
        self.assertRegex(text, r"[Pp]rocaine")

    def test_fever_module_points_to_the_dose(self) -> None:
        self.check(FEVER, "3O-FC04", "3O-CN20", "3O-CN22")
        self.check(FEVER, "3O-FC06", "3O-CN20", "3O-CN21")
        self.assertNotIn("benzylpenicillin dose for this age", module(FEVER))

    def test_dose_line_carries_its_own_conditions(self) -> None:
        printed = line(CNS, "3O-CN20").split("[Safety note")[0]
        self.assertIn("Do not delay transfer to give antibiotics", printed)
        self.assertIn("severe antibiotic allergy to either ceftriaxone or benzylpenicillin", printed)
        self.check(CNS, "3O-CN20", "under 9 years and below 50 kg only the dose by weight applies",
                   "before giving ceftriaxone at any age")

    def test_nothing_delays_the_transfer(self) -> None:
        self.check(CNS, "3O-CN22", "prefer IV if possible", "do not delay the dose or the transfer to get a line",
                   "Observe during the transfer; do not wait before leaving")

    def test_gaps_in_the_sources_are_declared(self) -> None:
        self.check(CNS, "3O-CN20", "do not delay the transfer to resolve this")
        self.check(CNS, "3O-CN21", "separate single pre-hospital dose for bacterial meningitis",
                   "neither repeat it automatically nor omit it", "3O-CN06, from 2 months of age")
        self.check(CNS, "3O-CN22", "Do not delay transfer to prepare or give the dose", "Genus: not to be used")

    def test_wording_does_not_name_an_adult_chest_pain_score(self) -> None:
        # The coverage catalogue reads the bare word as the HEART score.
        self.assertNotRegex(line(CNS, "3O-CN22"), r"(?i)\bheart\b")
        self.check(CNS, "3O-CN22", "In renal or cardiac failure do not dissolve it in sodium-containing liquids")

    def test_hospital_wording_in_the_fever_module(self) -> None:
        self.check(FEVER, "3O-FC04", "In hospital, including a general emergency department")
        self.check(FEVER, "3O-FC06", "This line has no antibiotic or aciclovir doses")
        self.check(CNS, "3O-CN21", "even if benzylpenicillin was given before", "senior clinical decision maker")

    def test_volumes_belong_to_one_preparation(self) -> None:
        self.check(CNS, "3O-CN22", "only for the 4 mL IV preparation", "1.6 mL gives about 2.0 mL, half is 1.0 mL",
                   "2.0 mL gives about 2.4 mL, half is 1.2 mL", "the 1,000,000 IU vial contains 600 mg",
                   "Benzetacil and Farmaproina")
        for added, total, half in ((1.6, 2.0, 1.0), (2.0, 2.4, 1.2)):
            self.assertAlmostEqual(added + 0.4, total)
            self.assertAlmostEqual(total / 2, half)

    def test_hospital_reference_is_unchanged(self) -> None:
        text = module(CNS)
        self.assertIn("RCH uses ceftriaxone **100 mg/kg IV daily, max 4 g** when >4 weeks", text)
        self.assertIn("RCH lists benzylpenicillin **60 mg/kg IV every 4 h** once >4 weeks", text)


if __name__ == "__main__":
    unittest.main()
