"""Real local OCR-review HTTP with a fixed synthetic extraction fixture.

This tests review transport, not a native OCR engine or an actual uploaded image.
"""
import copy
import http.client
import json
import threading
import unittest

import test_blood_gas_review_contract as fixture
from blood_gas_local import make_server


class NumericOcrHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = make_server(ui_port=5173)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)

    def setUp(self):
        original = fixture.ReviewContract()
        original.setUp()
        self.server.ticket = original.server.ticket
        self.server.pages = copy.deepcopy(original.server.pages)
        self.server.source = b'synthetic source'
        self.server.document_context = []
        self.server.sample_sources = []
        self.body = copy.deepcopy(original.request)
        self.body['metadata'] = original.confirmed_metadata()
        self.server.pages[0]['fields'][0].update(number='7.280', raw='pH 7.280')
        self.body['rows'][0].update(number='7.28', numeric_entry=dict(
            schema='clinical-decimal/v1', whole='7', fraction='28', unit='',
            origin=dict(kind='explicit_choice', raw='7.280', interpretation='decimal')))

    def post(self):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        self.addCleanup(client.close)
        client.request('POST', '/api/blood-gas/review', json.dumps(self.body),
                       {'Content-Type': 'application/json', 'Origin': 'http://127.0.0.1:5173',
                        'X-Session': self.server.token})
        response = client.getresponse()
        return response.status, json.load(response)

    def test_original_and_selected_quantity_survive_http_review(self):
        status, result = self.post()
        self.assertEqual(status, 200, result)
        self.assertEqual(result['confirmed_values'][0]['number'], 7.28)
        self.assertEqual(result['confirmed_values'][0]['numeric_entry'], self.body['rows'][0]['numeric_entry'])
        cell = result['review_provenance']['fields'][0]
        self.assertEqual(cell['original_number'], '7.280')
        self.assertEqual(cell['number'], '7.28')
        self.assertEqual(cell['numeric_entry'], self.body['rows'][0]['numeric_entry'])
        self.assertEqual(result['clinical_status'], 'CLINICALLY_PENDING')

    def test_forged_interpretation_units_and_raw_ambiguous_or_comma_are_rejected(self):
        original = copy.deepcopy(self.body['rows'][0])
        probes = []
        for key, value in [('unit', 'mmHg'), ('whole', '8')]:
            row = copy.deepcopy(original)
            row['numeric_entry'][key] = value
            probes.append(row)
        for raw in ['7.280', '7,28', '7.28e0', '7.28 trailing']:
            row = copy.deepcopy(original)
            row.pop('numeric_entry')
            row['number'] = raw
            probes.append(row)
        for row in probes:
            with self.subTest(row=row):
                self.body['rows'][0] = row
                status, result = self.post()
                self.assertEqual(status, 422, result)
                self.assertNotIn('confirmed_values', result)

    def test_quantity_choice_does_not_replace_medical_or_visual_review(self):
        for key in ['medicalConfirmed', 'areaConfirmed', 'oneSample']:
            with self.subTest(key=key):
                self.body[key] = False
                status, result = self.post()
                self.assertEqual(status, 422, result)
                self.body[key] = True
        self.body['rows'][0]['visualReviewed'] = False
        self.assertEqual(self.post()[0], 422)
