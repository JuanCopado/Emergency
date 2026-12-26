"""Owner-scoped JBDS warnings and explicit-concentration regression, synthetic only."""
import base64
import copy
import hashlib
import io
import json
import subprocess
import sys
import unittest
import zipfile
from pathlib import Path
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from acute_medication_api import catalog, calculate_request, export_request, _insulin_advice_reference
from acute_medication_contracts import JBDS02_DOSE_ADVICE, JBDS02_ADVICE_PREFIX, JBDS06_WEIGHT_ADVICE, JBDS06_BAND_ADVICE
from acid_base_hyperglycemia import calculate
from blood_gas_review import interpret
from insulin_cad01_text import before_cad01


class InsulinAdviceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((Path(__file__).parent / 'fixtures/insulin_f11ad06c.json').read_text(encoding='utf-8'))
        cls.current = catalog()

    def payload(self, case, weight=None):
        inputs = copy.deepcopy(case['inputs'])
        if weight is not None:
            inputs['weight_kg'] = weight
        return {'regimen_id': case['regimen_id'], 'inputs': inputs,
                'source_revision': self.current['source_revision']}

    def test_all_24_original_cases_preserve_values_blocking_and_unrelated_warnings(self):
        for case in self.fixture['cases']:
            with self.subTest(regimen=case['regimen_id'], weight=case['inputs']['weight_kg']):
                outcome = calculate_request(self.payload(case))
                self.assertEqual(outcome['blocked'], case['blocked'])
                self.assertEqual(outcome['alerts'], case['alerts'])
                result = copy.deepcopy(outcome['result'])
                result.pop('source')  # Full canonical hash intentionally changes.
                advice = result.pop('warnings', [])
                monitoring = result.pop('monitoring_and_warnings')
                self.assertEqual(hashlib.sha256(before_cad01(monitoring).encode()).hexdigest(), case['monitoring_sha256'])
                self.assertEqual(result, case['result'])
                expected = case['regimen_id'] in ('insulin-dka', 'insulin-mixed') and case['dose'] > 15
                hhs = case['regimen_id'] == 'insulin-hhs' and not 50 <= case['inputs']['weight_kg'] <= 140
                band = case['regimen_id'] == 'insulin-hhs' and 50 <= case['inputs']['weight_kg'] < 60
                self.assertEqual(advice, list(JBDS02_DOSE_ADVICE) if expected else list(JBDS06_WEIGHT_ADVICE) if hhs else list(JBDS06_BAND_ADVICE) if band else [])

    def test_150_150_5_180_result_report_and_all_exports_are_conditional(self):
        from pypdf import PdfReader
        for rid in ('insulin-dka', 'insulin-mixed', 'insulin-hhs', 'insulin-dextrose'):
            case = next(c for c in self.fixture['cases'] if c['regimen_id'] == rid)
            for weight in (150, 150.5, 180):
                payload = self.payload(case, weight)
                outcome = calculate_request(payload)
                expected = rid in ('insulin-dka', 'insulin-mixed') and weight > 150
                with self.subTest(regimen=rid, weight=weight):
                    self.assertFalse(outcome['blocked'])
                    reference = calculate({'weight_kg': weight, 'insulin_concentration_units_ml': 1})['insulin_infusion_reference']
                    key = next(r['insulin_key'] for r in self.current['regimens'] if r['id'] == rid)
                    self.assertEqual(outcome['result']['dose'], reference[key + '_units_h'])
                    self.assertEqual(outcome['result']['pump_ml_h'], reference[key + '_ml_h'])
                    self.assertEqual(outcome['result'].get('warnings', []), list(JBDS02_DOSE_ADVICE) if expected else list(JBDS06_WEIGHT_ADVICE) if rid == 'insulin-hhs' else [])
                    report = '\n'.join(line for _, lines in outcome['report']['sections'] for line in lines)
                    for advice in JBDS02_DOSE_ADVICE:
                        self.assertEqual(advice in report, expected)
                    for fmt in ('json', 'pdf', 'docx'):
                        exported = export_request({'format': fmt, 'calculation': payload,
                                                   'expected_result': outcome['result'], 'confirmed': True})
                        raw = base64.b64decode(exported['content_base64'])
                        if fmt == 'pdf':
                            text = '\n'.join(p.extract_text() or '' for p in PdfReader(io.BytesIO(raw)).pages)
                        elif fmt == 'docx':
                            with zipfile.ZipFile(io.BytesIO(raw)) as doc:
                                xml = ElementTree.fromstring(doc.read('word/document.xml'))
                            text = '\n'.join(n.text or '' for n in xml.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t'))
                        else:
                            document = json.loads(raw)
                            self.assertEqual(document['snapshot']['result'], outcome['result'])
                            text = '\n'.join(line for _, lines in document['sections'] for line in lines)
                        compact = ''.join(text.split())
                        for advice in JBDS02_DOSE_ADVICE:
                            with self.subTest(format=fmt):
                                self.assertEqual(''.join(advice.split()) in compact, expected)

    def test_warning_does_not_bypass_existing_safety_gates(self):
        case = next(c for c in self.fixture['cases'] if c['regimen_id'] == 'insulin-dka')
        for key, invalid in [('potassium_mmol_l', 3.5), ('preparation_verified', False), ('concentration', 2)]:
            payload = self.payload(case, 180)
            payload['inputs'][key] = invalid
            with self.subTest(field=key):
                outcome = calculate_request(payload)
                self.assertTrue(outcome['blocked'])
                self.assertNotIn('result', outcome)

    def test_source_condition_is_bound_and_never_silently_reworded(self):
        body = '\n'.join(JBDS02_ADVICE_PREFIX + t for t in JBDS02_DOSE_ADVICE)
        self.assertEqual(_insulin_advice_reference(body), '')
        for changed in (body.replace('15ml/hour', '15 units/h'), body + '\n' + body, ''):
            with self.subTest(source=changed), self.assertRaises(ValueError):
                _insulin_advice_reference(changed)

    def test_acid_base_explicit_concentration_and_no_weight_outputs_equal_f11ad06c(self):
        for case in self.fixture['acid_base']:
            inputs = case['inputs']
            if 'insulin_concentration_units_ml' in inputs or 'weight_kg' not in inputs:
                with self.subTest(inputs=inputs):
                    self.assertEqual(calculate(inputs), case['result'])

    def test_acid_base_missing_concentration_changes_only_pump_fields_and_note(self):
        for case in self.fixture['acid_base']:
            inputs = case['inputs']
            if 'weight_kg' not in inputs or 'insulin_concentration_units_ml' in inputs:
                continue
            with self.subTest(weight=inputs['weight_kg']):
                expected = copy.deepcopy(case['result'])
                reference = expected['insulin_infusion_reference']
                for key in list(reference):
                    if key.endswith('_ml_h') or key == 'concentration_units_ml':
                        del reference[key]
                actual = calculate(inputs)
                actual_reference = actual['insulin_infusion_reference']
                self.assertIn('required', actual_reference.pop('concentration_note'))
                self.assertEqual(actual, expected)

    def test_cli_uses_same_explicit_and_missing_concentration_contract(self):
        script = Path(__file__).resolve().parents[1] / 'scripts/acid_base_hyperglycemia.py'
        for inputs in ({'weight_kg': 70}, {'weight_kg': 70, 'insulin_concentration_units_ml': 2}):
            result = subprocess.check_output([sys.executable, str(script), json.dumps(inputs)], text=True)
            self.assertEqual(json.loads(result), calculate(inputs))

    def test_blood_gas_all_three_sample_outputs_equal_f11ad06c(self):
        for case in self.fixture['blood_gas']:
            with self.subTest(sample=case['sample']):
                self.assertEqual(interpret(case['rows'], case['sample']), case['result'])


if __name__ == '__main__':
    unittest.main()
