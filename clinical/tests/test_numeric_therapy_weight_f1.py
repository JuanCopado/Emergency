"""F1 owner-approved note weight domain; actual loopback HTTP, synthetic only."""
import http.client
import json
import threading
import unittest

from clinical_note_api import make_server
from clinical_note_support import new_note
from therapeutic_flow import recognize


def body(weight, query=''):
    note = new_note(age_years=40, language='en')
    note['privacy'].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    return {'note': note, 'intent': {'query': query, 'diagnosis': {
        'label': 'SYNTHETIC F1', 'module_id': 'adult-arrhythmias',
        'status': 'established', 'origin': 'direct'}},
        'context': {'weight_kg': weight, 'allergies_reviewed': True}}


class NoteWeightF1(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = make_server(ui_port=5173)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)

    def post(self, payload):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=10)
        self.addCleanup(client.close)
        client.request('POST', '/api/clinical-note/therapy/flow', json.dumps(payload), {
            'Content-Type': 'application/json', 'Origin': 'http://127.0.0.1:5173',
            'X-Emergency-Local-Token': self.server.clinical_session_token})
        response = client.getresponse()
        return response.status, json.load(response)

    def test_query_recognizer_uses_the_same_owner_domain(self):
        for weight in ['0.999', '180.001']:
            with self.subTest(weight=weight), self.assertRaisesRegex(ValueError, '1.*180.*kg'):
                recognize('SYNTHETIC weight '+weight+' kg')
        for weight in ['1', '180']:
            self.assertEqual(recognize('SYNTHETIC weight '+weight+' kg')['weight_kg'], float(weight))

    def test_http_query_outside_domain_never_returns_a_plan(self):
        for weight in ['0.999', '180.001', '-1', '1000', '1,250']:
            with self.subTest(weight=weight):
                status, result = self.post(body(None, 'SYNTHETIC weight '+weight+' kg'))
                self.assertEqual(status, 422, result)
                self.assertIsNone(result.get('plan'))

    def test_http_context_boundaries_and_missing_weight_are_not_clipped(self):
        for weight in [0.999, 1, 180, 180.001, None, '', '1.250']:
            with self.subTest(weight=weight):
                status, result = self.post(body(weight))
                self.assertEqual(status, 200, result)
                if weight in (1, 180, None):
                    self.assertFalse(result['blocked'], result)
                    self.assertEqual(result['plan']['context']['weight_kg'], weight)
                else:
                    self.assertTrue(result['blocked'], result)
                    self.assertIsNone(result['plan'])

    def test_http_explicit_ambiguous_readings_keep_source_and_domain(self):
        for whole, fraction, interpretation, valid in [('1', '25', 'decimal', True), ('1250', '', 'integer', False)]:
            with self.subTest(interpretation=interpretation):
                p = body(1.25 if valid else 1250)
                entry = {'schema': 'clinical-decimal/v1', 'whole': whole, 'fraction': fraction, 'unit': 'kg',
                         'origin': {'kind': 'explicit_choice', 'raw': '1.250', 'interpretation': interpretation}}
                p['context']['numeric_provenance'] = {'weight_kg': entry}
                status, result = self.post(p)
                self.assertEqual(status, 200, result)
                self.assertEqual(result['blocked'], not valid, result)
                if valid:
                    self.assertEqual(result['plan']['context']['numeric_provenance']['weight_kg'], entry)
                else:
                    self.assertIsNone(result['plan'])

    def test_ambiguous_query_weight_is_not_selected_by_its_range(self):
        status, result = self.post(body(None, 'SYNTHETIC weight 1.250 kg'))
        self.assertEqual(status, 422, {'status': status, 'blocked': result.get('blocked'),
                                      'effective_weight': (result.get('plan') or {}).get('context', {}).get('weight_kg')})
        self.assertIsNone(result.get('plan'))
        with self.assertRaisesRegex(ValueError, 'reconciliation'):
            recognize('SYNTHETIC weight 1.250 kg')

    def test_exact_query_boundaries_are_checked_before_float_rounding(self):
        for raw in ['180.0000000000000001', '0.99999999999999999']:
            with self.subTest(raw=raw):
                status, result = self.post(body(None, 'SYNTHETIC weight '+raw+' kg'))
                self.assertEqual(status, 422, {'status': status, 'blocked': result.get('blocked'),
                                              'weight': (result.get('plan') or {}).get('context', {}).get('weight_kg')})
                self.assertIsNone(result.get('plan'))

    def test_unicode_minus_and_weight_interval_never_become_a_positive_suffix(self):
        for raw in ['−70', '70–80']:
            with self.subTest(raw=raw):
                status, result = self.post(body(None, 'SYNTHETIC weight '+raw+' kg'))
                self.assertEqual(status, 422, {'status': status, 'blocked': result.get('blocked'),
                                              'weight': (result.get('plan') or {}).get('context', {}).get('weight_kg')})
                self.assertIsNone(result.get('plan'))


if __name__ == '__main__':
    unittest.main()
