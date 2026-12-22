import copy
import unittest
import json
from pathlib import Path

from clinical_numeric_input import structured_number


class ClinicalNumericInputTest(unittest.TestCase):
    def setUp(self):
        self.value = dict(schema='clinical-decimal/v1', whole='70', fraction='125', unit='kg',
                          origin=dict(kind='explicit_choice', raw='70.125', interpretation='decimal'))

    def test_exact_round_trip_and_unit(self):
        self.assertEqual(structured_number(self.value, unit='kg', minimum=1, maximum=180), 70.125)
        with self.assertRaises(ValueError):
            structured_number(self.value, unit='mg')

    def test_no_flag_or_unstructured_api_bypass(self):
        for value in ['70.125', '1.000', '1e3', {'validated': True, 'value': 70.125}]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                structured_number(value, unit='kg')

    def test_choice_and_parts_must_match(self):
        altered = copy.deepcopy(self.value)
        altered['whole'] = '71'
        with self.assertRaises(ValueError):
            structured_number(altered, unit='kg')

    def test_unambiguous_source_survives_canonical_round_trip_without_fabricating_a_choice(self):
        value = copy.deepcopy(self.value)
        value['origin'] = dict(kind='validated_text', raw='70.1250')
        self.assertEqual(structured_number(value, unit='kg'), 70.125)
        for raw in ['70.125', '70,1250', '+70.1250', '70.1250e0', ' 70.1250', '71.1250']:
            value['origin']['raw'] = raw
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                structured_number(value, unit='kg')

    def test_exact_boundary_before_float_rounding(self):
        value = dict(schema='clinical-decimal/v1', whole='180', fraction='00000000000000001',
                     unit='kg', origin=dict(kind='decimal_control'))
        with self.assertRaises(ValueError):
            structured_number(value, unit='kg', maximum=180)

    def test_no_unrequested_integer_precision_or_underflow(self):
        with self.assertRaises(ValueError):
            structured_number(self.value, unit='kg', integer=True)
        tiny = dict(schema='clinical-decimal/v1', whole='0', fraction='0' * 400 + '1',
                    unit='kg', origin=dict(kind='decimal_control'))
        with self.assertRaises(ValueError):
            structured_number(tiny, unit='kg')

    def test_signed_values_need_the_current_fields_signed_contract(self):
        value = dict(schema='clinical-decimal/v1', whole='-1', fraction='25', unit='mmol/L',
                     origin=dict(kind='decimal_control'))
        self.assertEqual(structured_number(value, unit='mmol/L', signed=True), -1.25)
        with self.assertRaises(ValueError):
            structured_number(value, unit='mmol/L')

    def test_real_scores_adapter_revalidates_and_preserves_provenance(self):
        from clinical_scores_api import calculate_request, catalog, FORMS
        cases = json.loads((Path(__file__).parents[1] / 'qa/V1.44_SCORE_CASES.json').read_text(encoding='utf-8'))['cases']
        case = next(c for c in cases if c['id'] == 'glasgow-blatchford')
        values = dict(case['normal'])
        revision = catalog()['revision']
        original = calculate_request(dict(score_id=case['id'], revision=revision, values=values))
        field = next(f for f in FORMS[case['id']] if f['type'] == 'number')
        key = field['key']
        text = str(values[key])
        whole, _, fraction = text.partition('.')
        encoded = dict(schema='clinical-decimal/v1', whole=whole, fraction=fraction.rstrip('0'),
                       unit=field.get('unit') or '', origin=dict(kind='decimal_control'))
        values[key] = encoded
        result = calculate_request(dict(score_id=case['id'], revision=revision, values=values))
        self.assertEqual(result['result'], original['result'])
        self.assertEqual(result['numeric_provenance'][key], encoded)
        encoded['unit'] = 'WRONG_UNIT'
        with self.assertRaises(ValueError):
            calculate_request(dict(score_id=case['id'], revision=revision, values=values))

        values[key] = '1.000'
        with self.assertRaises(ValueError):
            calculate_request(dict(score_id=case['id'], revision=revision, values=values))

    def test_real_formula_adapter_revalidates_an_explicit_choice(self):
        from clinical_formulas_api import calculate_request, catalog, SPECS
        unit = SPECS['anion-gap']['by_key']['Na']['unit']
        chosen = dict(schema='clinical-decimal/v1', whole='140', fraction='', unit=unit,
                      origin=dict(kind='explicit_choice', raw='140.000', interpretation='decimal'))
        payload = dict(score_id='anion-gap', revision=catalog()['revision'],
                       values=dict(Na=chosen, Cl=100, HCO3=20))
        result = calculate_request(payload)
        self.assertEqual(result['result']['value'], 20)
        self.assertEqual(result['numeric_provenance']['Na'], chosen)
        chosen['unit'] = 'WRONG_UNIT'
        with self.assertRaises(ValueError):
            calculate_request(payload)
