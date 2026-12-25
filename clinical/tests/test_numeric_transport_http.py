"""Real loopback HTTP, synthetic decimal transport; no external clinical service."""
import copy
import http.client
import json
import threading
import unittest

from clinical_note_api import make_server
from clinical_formulas_api import catalog


class NumericTransportHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = make_server(ui_port=5173)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)
        cls.revision = catalog()['revision']

    def post(self, value):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=10)
        self.addCleanup(client.close)
        body = dict(score_id='anion-gap', revision=self.revision,
                    values=dict(Na=value, Cl=100, HCO3=20))
        client.request('POST', '/api/clinical-scores/formulas/calculate', json.dumps(body),
                       {'Content-Type': 'application/json', 'Origin': 'http://127.0.0.1:5173',
                        'X-Emergency-Local-Token': self.server.clinical_session_token})
        response = client.getresponse()
        return response.status, json.load(response)

    def test_independent_readings_and_provenance(self):
        for interpretation, whole in [('decimal', '140'), ('integer', '140000')]:
            with self.subTest(interpretation=interpretation):
                value = dict(schema='clinical-decimal/v1', whole=whole, fraction='', unit='mmol/L',
                             origin=dict(kind='explicit_choice', raw='140.000', interpretation=interpretation))
                status, body = self.post(value)
                self.assertEqual(status, 200, body)
                self.assertEqual(body['inputs']['Na'], int(whole))
                self.assertEqual(body['numeric_provenance']['Na'], value)
                # Arithmetic support has no invented clinical range; no clinical interpretation is approved here.

    def test_tampered_and_ambiguous_requests_return_no_result(self):
        value = dict(schema='clinical-decimal/v1', whole='140', fraction='', unit='mmol/L',
                     origin=dict(kind='explicit_choice', raw='140.000', interpretation='decimal'))
        wrong_unit = copy.deepcopy(value)
        wrong_unit['unit'] = 'mg/dL'
        wrong_reading = copy.deepcopy(value)
        wrong_reading['origin']['interpretation'] = 'integer'
        for bad in ['140.000', '140,000', '1e3', {'validated': True, 'value': 140}, wrong_unit, wrong_reading]:
            with self.subTest(value=bad):
                status, body = self.post(bad)
                self.assertEqual(status, 422, body)
                self.assertNotIn('result', body)

    def test_unambiguous_literal_is_revalidated_not_a_client_boolean(self):
        value = dict(schema='clinical-decimal/v1', whole='140', fraction='', unit='mmol/L',
                     origin=dict(kind='validated_text', raw='140.0000'))
        status, body = self.post(value)
        self.assertEqual(status, 200, body)
        self.assertEqual(body['numeric_provenance']['Na'], value)
        value['origin']['raw'] = '140.000'
        status, body = self.post(value)
        self.assertEqual(status, 422, body)
        self.assertNotIn('result', body)
