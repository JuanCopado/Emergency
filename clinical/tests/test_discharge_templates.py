"""Discharge instruction lines survive only while the repository canon still states the same content."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import discharge_templates as dt
from clinical_note_api import dispatch


class DischargeTemplateTests(unittest.TestCase):
    def test_every_line_is_verified_against_the_canon_and_localised(self):
        for language in dt.LANGUAGES:
            data=dt.templates(language)
            self.assertEqual(len(data["templates"]),3)
            for template in data["templates"]:
                self.assertEqual(template["excluded_line_ids"],[])
                for line in template["lines"]:
                    self.assertTrue(line["text"].strip());self.assertIn(line["field"],dt.FIELDS)

    def test_no_line_prescribes_a_dose_duration_or_time_threshold(self):
        import re
        banned=re.compile(r"\d+\s*(mg|ml|mL|g|h|horas|hours|d[ií]as|days|min)\b|\b\d+\s*[-–]\s*\d+",re.I)
        for language in dt.LANGUAGES:
            for template in dt.templates(language)["templates"]:
                for line in template["lines"]:
                    self.assertIsNone(banned.search(line["text"]),line["line_id"])

    def test_the_module_suggests_its_template_only(self):
        suggested={t["template_id"] for t in dt.templates("es","anaphylaxis")["templates"] if t["suggested"]}
        self.assertEqual(suggested,{"disch-anaphylaxis-post-observation"})
        self.assertFalse(any(t["suggested"] for t in dt.templates("es","sepsis-shock")["templates"]))

    def test_a_line_whose_canon_text_disappears_or_sits_in_another_section_is_excluded(self):
        registry=dt.registry()
        lines=registry["templates"][0]["lines"]
        lines[0]["evidence"]["contains"]=["TEXT_THAT_IS_NOT_IN_THE_CANON"]
        lines[1]["evidence"]["section"]="status-epilepticus"
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"lines.json";path.write_text(json.dumps(registry))
            with patch.object(dt,"REGISTRY",path):
                template=dt.templates("es")["templates"][0]
        self.assertEqual(sorted(template["excluded_line_ids"]),["ana-autoinjectors","ana-trigger"])
        self.assertEqual(len(template["lines"]),2)

    def test_a_missing_canon_file_excludes_the_line_instead_of_trusting_it(self):
        registry=dt.registry()
        for template in registry["templates"]:
            for line in template["lines"]:line["evidence"]["path"]="clinical/qa/does-not-exist.json"
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"lines.json";path.write_text(json.dumps(registry))
            with patch.object(dt,"REGISTRY",path):
                data=dt.templates("es")
        self.assertTrue(all(not t["lines"] for t in data["templates"]))

    def test_invalid_language_is_rejected_and_the_api_serves_the_same_content(self):
        with self.assertRaises(ValueError):
            dt.templates("fr")
        status,body=dispatch("/api/clinical-note/discharge/templates",{"language":"pt","module_id":"anaphylaxis"})
        self.assertEqual(body,dt.templates("pt","anaphylaxis"))

    def test_the_policy_forbids_automatic_discharge_and_iv_to_home_conversion(self):
        policy=dt.templates("es")["policy"]
        self.assertIs(policy["automatic_discharge_allowed"],False);self.assertIs(policy["iv_to_home_conversion_forbidden"],True)


if __name__=="__main__":
    unittest.main()
