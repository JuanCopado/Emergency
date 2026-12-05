import unittest
from collections import Counter

from translation_tokens import patterns, tokens


class CompoundUnitAuditTests(unittest.TestCase):
    def test_lost_denominator(self):
        for compound, numerator in (
            ("mg/dL", "mg"), ("mL/h", "mL"), ("mmol/L", "mmol"),
            ("mg/kg", "mg"), ("J/kg", "J"),
        ):
            with self.subTest(compound=compound):
                self.assertNotEqual(
                    tokens(compound, patterns["units"]),
                    tokens(numerator, patterns["units"]),
                )

    def test_missing_slash_and_reversed_units(self):
        for changed in ("mg kg", "kg/mg"):
            with self.subTest(changed=changed):
                self.assertNotEqual(
                    tokens("mg/kg", patterns["units"]),
                    tokens(changed, patterns["units"]),
                )

    def test_equivalent_spacing_and_case(self):
        units = tokens("mg/dL MG / dl mg\u202f/\u00a0dL", patterns["units"])
        self.assertEqual(units, Counter({"mg/dl": 3}))

    def test_links_and_existing_tokens(self):
        text = "[2,5 μg](https://example.test/3mg/kg) ≤ 4 µg. 1mgBASE"
        self.assertEqual(tokens(text, patterns["units"]), Counter(mcg=2, mg=1))
        self.assertEqual(tokens(text, patterns["numbers"]), Counter(["2.5", "4", "1"]))
        self.assertEqual(tokens(text, patterns["bounds"]), Counter(["<="]))


if __name__ == "__main__":
    unittest.main()
