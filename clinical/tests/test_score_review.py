"""Synthetic transport regression. Independent clinical validation remains outstanding."""
import importlib.util
import json
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from clinical_calculator import calculate_scale
from clinical_scores_api import FORMS as standard_forms


class ReviewContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location('review_scores', ROOT/'scripts/clinical_scores_api.py')
        cls.api = importlib.util.module_from_spec(spec)
        with patch.dict(os.environ, EMERGENCY_LOCAL_REVIEW='1', EMERGENCY_SCORE_REVIEW='1'):
            spec.loader.exec_module(cls.api)
        cls.catalog = cls.api.catalog()

    def compute(self, sid, fields):
        return self.api.calculate_request(dict(score_id=sid, values=fields, revision=self.catalog['revision']))

    def test_inventory_and_formula_examples(self):
        ids = [s['id'] for s in self.catalog['scores']]
        self.assertEqual(len(ids), 180)
        self.assertEqual(len(set(ids)), 180)
        self.assertEqual(len(standard_forms), 13)
        cases = json.loads((ROOT/'qa/CALCULATOR_REFERENCE_CASES_20261120.json').read_text(encoding='utf8'))
        self.assertEqual(len(cases), 45)
        for case in cases:
            with self.subTest(id=case['id']):
                fields = case['inputs'].copy()
                if case['id']=='alveolar-o2':
                    fields.update(Patm_mmHg=760, PH2O_mmHg=47, RQ=0.8)
                if case['id']=='meld-na-formula':
                    fields.update(dialysis_twice_last_7_days=False, cvvhd_24h_last_7_days=False)
                result = self.compute(case['id'], fields)['result']
                self.assertAlmostEqual(case['expected'], result['value'], places=5)
                self.assertEqual(case['unit'], result['unit'])

    def test_extended_scale_dispatch(self):
        rows = json.loads((ROOT/'qa/SCORE_REVIEW_SYNTHETIC_INPUTS.json').read_text(encoding='utf8'))
        self.assertEqual(len(rows), 122)
        for sid,fields in rows.items():
            with self.subTest(id=sid):
                response = self.compute(sid, fields)
                self.assertEqual(response['result'], calculate_scale(sid, response['inputs']))
                self.assertEqual(response['clinical_status'], 'CLINICALLY_PENDING')
                if sid=='cssrs':
                    self.assertEqual(response['result']['status'], 'official_instrument_required')
                    self.assertNotIn('total', response['result'])

    def test_reject_unsafe_input(self):
        for sid, values in [('map',{'SBP':80,'DBP':100}),('map',{'SBP':120}),
                            ('map',{'SBP':True,'DBP':60}),('map',{'SBP':float('inf'),'DBP':60}),
                            ('pao2-fio2',{'PaO2_mmHg':85,'FiO2_fraction':35})]:
            with self.assertRaises(ValueError):
                self.compute(sid, values)
