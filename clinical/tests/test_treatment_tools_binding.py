"""The TREATMENT tool links are bound to statements the canon itself makes."""
from pathlib import Path
import json
import re
import unittest

ROOT=Path(__file__).resolve().parents[2]


def section(path,module_id):
    text=(ROOT/path).read_text(encoding="utf-8")
    match=re.search(rf"^## {re.escape(module_id)}\n(.*?)(?=^## |\Z)",text,re.M|re.S)
    return match.group(1) if match else ""


class TreatmentToolsBindingTests(unittest.TestCase):
    def test_sepsis_module_cites_norepinephrine_with_infusion_arithmetic_and_the_calculator_drug_exists(self):
        body=section("clinical/modules/infection-respiratory.md","sepsis-shock")
        self.assertIn("norepinephrine",body)
        self.assertIn("infusion arithmetic",body)
        drugs=json.loads((ROOT/"app/src/data/drugs.json").read_text(encoding="utf-8"))
        self.assertIn("norepinephrine",{d["id"] for d in drugs["drugs"]})
        source=(ROOT/"app/src/clinical-note/DiagnosisTools.tsx").read_text(encoding="utf-8")
        self.assertIn("'sepsis-shock': [{ key: 'toolNorepinephrine', drug: 'norepinephrine' }]",source)


if __name__=="__main__":unittest.main()
