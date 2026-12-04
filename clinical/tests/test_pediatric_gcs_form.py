"""Synthetic regression: age-dependent canonical options of the Pediatric GCS review form (no patient data)."""
import importlib.util
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from clinical_scores_api import FORMS as standard_forms
from core_score_pediatric_gcs import EYE, MOTOR, MOTOR_UNDER4, VERBAL_4_PLUS, VERBAL_UNDER4, calculate_pediatric_gcs

NT_ALIASES = ('nt', 'not_testable', 'untestable')


class PediatricGcsForm(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location('review_scores_gcs', ROOT / 'scripts/clinical_scores_api.py')
        cls.api = importlib.util.module_from_spec(spec)
        with patch.dict(os.environ, EMERGENCY_LOCAL_REVIEW='1', EMERGENCY_SCORE_REVIEW='1'):
            spec.loader.exec_module(cls.api)
        cls.catalog = cls.api.catalog()
        cls.fields = {f['key']: f for f in cls.api.FORMS['pediatric-gcs']}

    def compute(self, **values):
        return self.api.calculate_request(dict(score_id='pediatric-gcs', values=values, revision=self.catalog['revision']))

    def options(self, key, age):
        return {o['value'] for o in self.api._eligible_options(self.fields[key], {'age_years': age})}

    def test_standard_catalogue_is_unchanged(self):
        self.assertNotIn('pediatric-gcs', standard_forms)
        self.assertEqual(len(standard_forms), 13)

    def test_age_domain_is_half_open_0_to_18(self):
        age = self.fields['age_years']
        self.assertEqual((age['minimum'], age['maximum'], age['maximum_exclusive']), (0, None, 18))
        full = dict(eye='spontaneous', verbal='none', motor='none')
        for value in (0, 3.99, 4, 17.99):
            with self.subTest(age=value):
                self.assertEqual(self.compute(age_years=value, **dict(full))['result']['total'], 6)
        for value in (18, 130, -0.01, float('nan'), True):
            with self.subTest(age=value), self.assertRaises(ValueError):
                self.compute(age_years=value, **dict(full))

    def test_catalogue_options_match_engine_vocabulary_by_age(self):
        nt = set(NT_ALIASES)
        for age, verbal, motor in [(3.99, VERBAL_UNDER4, MOTOR_UNDER4), (0, VERBAL_UNDER4, MOTOR_UNDER4),
                                   (4, VERBAL_4_PLUS, MOTOR), (17.99, VERBAL_4_PLUS, MOTOR)]:
            with self.subTest(age=age):
                self.assertEqual(self.options('eye', age), set(EYE) | nt)
                self.assertEqual(self.options('verbal', age), set(verbal) | nt)
                self.assertEqual(self.options('motor', age), set(motor) | nt)
        for key in ('verbal', 'motor'):
            for age in (0, 3.99, 4, 17.99):
                values = [o['value'] for o in self.api._eligible_options(self.fields[key], {'age_years': age})]
                self.assertEqual(len(values), len(set(values)), f'{key}@{age}: duplicate option value')

    def test_motor_6_keeps_one_canonical_id_with_age_specific_label(self):
        labels = {o['label'] for o in self.fields['motor']['options'] if o['value'] == 'obeys_or_normal_spontaneous'}
        self.assertEqual(labels, {'6 · Movimiento espontáneo u obedece órdenes verbales', '6 · Obedece órdenes verbales'})
        for age, expected in [(3.99, '6 · Movimiento espontáneo u obedece órdenes verbales'), (4, '6 · Obedece órdenes verbales')]:
            shown = [o['label'] for o in self.api._eligible_options(self.fields['motor'], {'age_years': age}) if o['value'] == 'obeys_or_normal_spontaneous']
            self.assertEqual(shown, [expected])

    def test_none_is_one_point_and_distinct_from_not_testable(self):
        labels = {o['value']: o['label'] for o in self.fields['eye']['options']}
        self.assertNotEqual(labels['none'], labels['nt'])
        for age in (2, 9):
            result = self.compute(age_years=age, eye='none', verbal='none', motor='none')['result']
            self.assertEqual((result['status'], result['total'], result['components']), ('complete', 3, dict(E=1, V=1, M=1)))

    def test_synthetic_cases_from_gcs_order(self):
        ok = self.compute(age_years=5, eye='spontaneous', verbal='oriented', motor='obeys_or_normal_spontaneous')['result']
        self.assertEqual((ok['total'], ok['display']), (15, 'E4 V5 M6 = 15/15'))
        with self.assertRaisesRegex(ValueError, 'Respuesta verbal'):
            self.compute(age_years=5, eye='spontaneous', verbal='alert_babbles_coos_words_usual', motor='obeys_or_normal_spontaneous')
        with self.assertRaisesRegex(ValueError, 'Respuesta motora'):
            self.compute(age_years=5, eye='spontaneous', verbal='oriented', motor='withdraws_to_touch')
        young = self.compute(age_years=3, eye='spontaneous', verbal='alert_babbles_coos_words_usual', motor='withdraws_to_touch')['result']
        self.assertEqual(young['total'], 14)
        with self.assertRaises(ValueError):
            self.compute(age_years=18, eye='spontaneous', verbal='oriented', motor='obeys_or_normal_spontaneous')

    def test_every_incompatible_option_is_rejected_and_every_compatible_one_accepted(self):
        base = dict(eye='spontaneous', verbal='none', motor='none')
        for age, other in [(3.99, 4), (4, 3.99)]:
            allowed_v, allowed_m = self.options('verbal', age), self.options('motor', age)
            for key, allowed, other_allowed in (('verbal', allowed_v, self.options('verbal', other)), ('motor', allowed_m, self.options('motor', other))):
                for value in sorted(allowed):
                    with self.subTest(age=age, key=key, value=value):
                        result = self.compute(age_years=age, **{**base, key: value})['result']
                        self.assertEqual(result['status'], 'not_testable_component_present' if value in NT_ALIASES else 'complete')
                for value in sorted(other_allowed - allowed):
                    with self.subTest(age=age, key=key, rejected=value), self.assertRaises(ValueError):
                        self.compute(age_years=age, **{**base, key: value})

    def test_not_testable_aliases_leave_total_null_and_show_evm(self):
        for alias in NT_ALIASES:
            for key in ('eye', 'verbal', 'motor'):
                with self.subTest(alias=alias, key=key):
                    values = dict(age_years=5, eye='spontaneous', verbal='oriented', motor='obeys_or_normal_spontaneous')
                    values[key] = alias
                    result = self.compute(**values)['result']
                    self.assertEqual(result['status'], 'not_testable_component_present')
                    self.assertIsNone(result['total'])
                    self.assertIsNone(result['components'][{'eye': 'E', 'verbal': 'V', 'motor': 'M'}[key]])
                    self.assertEqual(sorted(result['components']), ['E', 'M', 'V'])
                    self.assertEqual({k: v for k, v in result.items() if k != 'registry_id'}, calculate_pediatric_gcs(dict(values)))

    def test_form_cannot_reach_engine_with_integer_scores_or_booleans(self):
        for bad in (5, True, 'NT', 'oriented '):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.compute(age_years=5, eye='spontaneous', verbal=bad, motor='obeys_or_normal_spontaneous')

    def test_age_dependent_choice_needs_a_valid_age(self):
        with self.assertRaises(ValueError):
            self.compute(eye='spontaneous', verbal='oriented', motor='obeys_or_normal_spontaneous')

    def test_engine_and_scores_stay_review_only(self):
        result = self.compute(age_years=5, eye='spontaneous', verbal='oriented', motor='obeys_or_normal_spontaneous')
        self.assertEqual(result['clinical_status'], 'CLINICALLY_PENDING')


if __name__ == '__main__':
    unittest.main()
