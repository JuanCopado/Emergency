"""C50: check both the reference text and its generated app projection."""
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]


class EndocrineReferences(unittest.TestCase):
    def documents(self, key):
        text = (ROOT / "clinical/modules/renal-metabolic.md").read_text(encoding="utf8")
        yield text.split("## " + key + "\n", 1)[1].split("\n## ", 1)[0]
        guides = (ROOT / "app/src/data/generatedClinicalGuides.json").read_text(encoding="utf8")
        yield next(item["sectionBody"] for item in json.loads(guides) if item["id"] == key)

    def test_storm_alternative_and_distinct_steroid_reference(self):
        for body in self.documents("thyroid-storm"):
            self.assertNotIn("syringe driver", body)
            self.assertIn("hydrocortisone 100 mg IV once, then 50 mg IV every 6 hours", body)
            self.assertIn("ETJ-26-0043", body)
            self.assertIn("carbimazole 80–100 mg/day", body)
            self.assertIn("Do not select or substitute automatically", body)
            self.assertIn("at least 1 hour after the thionamide", body)

    def test_coma_specialist_review_and_reduced_load(self):
        for body in self.documents("myxedema-coma"):
            self.assertIn("ETJ-26-0044", body)
            self.assertIn("200 mg/24 hours by syringe driver", body)
            self.assertIn("reduced IV loading dose of 100–200 micrograms", body)
            self.assertIn("smaller or older patients or those with ischaemic heart disease or significant arrhythmia", body)
            self.assertIn("no automatic calculation", body)
            self.assertIn("broad-spectrum antibiotics until infection is ruled out", body)
            self.assertIn("do not select a regimen automatically", body)
            self.assertIn("BEFORE thyroid hormone", body)
            self.assertNotIn("carbimazole", body)
