"""Synthetic owner-scoped JBDS 06 boundaries; pre-edit c5c3262d arithmetic."""
import base64
import copy
import hashlib
import io
import json
import sys
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from acute_medication_api import (
    catalog, calculate_request, export_request, _insulin_hhs_advice_reference, _section,
)
from acute_medication_contracts import (
    JBDS02_DOSE_ADVICE, JBDS06_WEIGHT_ADVICE, JBDS06_ADVICE_PREFIX,
    JBDS06_BAND_ADVICE, JBDS06_BAND_PREFIX, JBDS06_BAND_CONDITION,
)
from insulin_cad01_text import before_cad01


class InsulinHHSAdviceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((Path(__file__).parent / 'fixtures/insulin_hhs_c5c3262d.json').read_text(encoding='utf-8'))
        cls.current = catalog()
        cls.band_fixture = json.loads((Path(__file__).parent / 'fixtures/insulin_hhs_band_dad093dd.json').read_text(encoding='utf-8'))

    def payload(self, case):
        return {'regimen_id': case['regimen_id'], 'inputs': copy.deepcopy(case['inputs']),
                'source_revision': self.current['source_revision']}

    def expected_warnings(self, case):
        rid, weight = case['regimen_id'], case['inputs']['weight_kg']
        if rid == 'insulin-hhs' and 50 <= weight < 60:
            return list(JBDS06_BAND_ADVICE)
        if rid == 'insulin-hhs' and (weight < 50 or weight > 140):
            return list(JBDS06_WEIGHT_ADVICE)
        return case['result'].get('warnings', [])

    def test_all_60_pre_edit_cases_preserve_every_other_result_field_and_guard(self):
        self.assertEqual(self.fixture['base'], 'c5c3262d0cc1d968d9a2302e3f403ef0ff43eed4')
        self.assertEqual(len(self.fixture['cases']), 60)
        for case in self.fixture['cases']:
            with self.subTest(regimen=case['regimen_id'], weight=case['inputs']['weight_kg']):
                outcome = calculate_request(self.payload(case))
                self.assertEqual(outcome['blocked'], case['blocked'])
                self.assertEqual(outcome['alerts'], case['alerts'])
                actual = copy.deepcopy(outcome['result'])
                actual.pop('source')  # Canonical full-body/revision hash must change.
                self.assertEqual(actual.pop('warnings', []), self.expected_warnings(case))
                monitoring = actual.pop('monitoring_and_warnings')
                self.assertEqual(hashlib.sha256(before_cad01(monitoring).encode()).hexdigest(), case['monitoring_sha256'])
                expected = copy.deepcopy(case['result'])
                expected.pop('warnings', None)
                self.assertEqual(actual, expected)

    def test_boundaries_minimum_and_cross_regimen_isolation_in_report_json_pdf_docx(self):
        from pypdf import PdfReader
        self.assertEqual(self.band_fixture['base'], 'dad093ddd6e33391302f144a81ce3591b6595780')
        self.assertEqual(len(self.band_fixture['cases']), 44)
        weights = {1, 49.5, 50, 55, 59, 59.5, 60, 100, 140, 140.5, 180}
        for rid in ('insulin-hhs', 'insulin-dextrose', 'insulin-dka', 'insulin-mixed'):
            self.assertEqual({c['inputs']['weight_kg'] for c in self.band_fixture['cases'] if c['regimen_id'] == rid}, weights)
        for case in self.band_fixture['cases']:
            payload = self.payload(case)
            outcome = calculate_request(payload)
            expected = self.expected_warnings(case)
            with self.subTest(regimen=case['regimen_id'], weight=case['inputs']['weight_kg']):
                self.assertEqual(outcome['blocked'], case['blocked'])
                self.assertEqual(outcome['alerts'], case['alerts'])
                actual = copy.deepcopy(outcome['result'])
                actual.pop('source')
                self.assertEqual(actual.pop('warnings', []), expected)
                self.assertEqual(hashlib.sha256(before_cad01(actual.pop('monitoring_and_warnings')).encode()).hexdigest(), case['monitoring_sha256'])
                prior = copy.deepcopy(case['result'])
                prior.pop('warnings', None)
                self.assertEqual(actual, prior)
                report = '\n'.join(line for _, lines in outcome['report']['sections'] for line in lines)
                for advice in (*JBDS02_DOSE_ADVICE, *JBDS06_WEIGHT_ADVICE, *JBDS06_BAND_ADVICE):
                    self.assertEqual(advice in report, advice in expected)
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
                    for advice in (*JBDS02_DOSE_ADVICE, *JBDS06_WEIGHT_ADVICE, *JBDS06_BAND_ADVICE):
                        with self.subTest(format=fmt):
                            self.assertEqual(''.join(advice.split()) in compact, advice in expected)

    def test_exact_unique_source_binding_missing_reworded_duplicate_fail_closed(self):
        bindings = [JBDS06_ADVICE_PREFIX + JBDS06_WEIGHT_ADVICE[0],
                    JBDS06_BAND_PREFIX + JBDS06_BAND_ADVICE[0], JBDS06_BAND_CONDITION]
        bound = '\n'.join(bindings)
        self.assertEqual(_insulin_hhs_advice_reference(bound), '')
        for line in bindings:
            for changed in ('', line.replace('kg', 'kilograms'), line + '\n' + line):
                with self.subTest(source=changed):
                    with self.assertRaises(ValueError):
                        _insulin_hhs_advice_reference(bound.replace(line, changed))
                    preamble, body = _section('renal-metabolic.md', 'diabetic-ketoacidosis-hhs')
                    altered = body.replace(line, changed)
                    def source(bundle, module):
                        if module == 'diabetic-ketoacidosis-hhs':
                            return preamble, altered
                        return _section(bundle, module)
                    with patch('acute_medication_api._section', side_effect=source):
                        with self.assertRaisesRegex(ValueError, 'Canonical JBDS 06'):
                            catalog()

    def test_unconditional_projection_excludes_both_source_conditions_keeps_full_hash(self):
        _, full_body = _section('renal-metabolic.md', 'diabetic-ketoacidosis-hhs')
        for row in self.current['regimens']:
            if row['model'] != 'insulin':
                continue
            with self.subTest(regimen=row['id']):
                for advice in (*JBDS02_DOSE_ADVICE, *JBDS06_WEIGHT_ADVICE, *JBDS06_BAND_ADVICE, JBDS06_BAND_CONDITION):
                    self.assertNotIn(advice, row['source']['body'])
                self.assertEqual(row['source']['projection']['full_body_sha256'],
                                 hashlib.sha256(full_body.encode()).hexdigest())

    def test_admitted_range_unchanged_and_existing_safety_gates_still_block(self):
        row = next(r for r in self.current['regimens'] if r['id'] == 'insulin-hhs')
        weight = next(f for f in row['fields'] if f['key'] == 'weight_kg')
        self.assertEqual((weight['minimum'], weight['maximum']), (1, 180))
        case = next(c for c in self.fixture['cases'] if c['regimen_id'] == 'insulin-hhs')
        for weight_kg in (1, 180):
            for key, invalid in [('potassium_mmol_l', 3.5), ('preparation_verified', False),
                                 ('concentration', 2), ('fluid_osmolality_plan', False)]:
                payload = self.payload(case)
                payload['inputs'].update({'weight_kg': weight_kg, key: invalid})
                with self.subTest(weight=weight_kg, field=key):
                    outcome = calculate_request(payload)
                    self.assertTrue(outcome['blocked'])
                    self.assertNotIn('result', outcome)


if __name__ == '__main__':
    unittest.main()
