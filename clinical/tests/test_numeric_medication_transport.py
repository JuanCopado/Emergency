"""NUM D: real medication boundaries, no changed clinical arithmetic."""
import base64
from copy import deepcopy
import http.client
import io
import zipfile
from xml.etree import ElementTree
from pypdf import PdfReader
import json
from pathlib import Path
import threading
import unittest

from acute_medication_api import catalog as acute_catalog, calculate_request as acute_calculate, export_request as acute_export
from pediatric_catalog import build_catalog
from pediatric_outpatient_api import calculate_request as pediatric_calculate
from pediatric_result_exporter import export_request as pediatric_export
from clinical_note_api import make_server


def quantity(raw, unit, whole=None):
    from decimal import Decimal
    text = format(Decimal(raw), 'f').rstrip('0').rstrip('.') if '.' in raw else raw
    integer, _, fraction = text.partition('.')
    return dict(schema='clinical-decimal/v1', whole=whole or integer, fraction=fraction, unit=unit,
                origin=dict(kind='validated_text', raw=raw))


class MedicationNumericTransport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = make_server(ui_port=5173)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)

    def bodies(self):
        root = Path(__file__).resolve().parents[1]
        case = json.loads((root/'tests/fixtures/insulin_preparation_5112817a.json').read_text(encoding='utf-8'))['cases'][0]
        acute = dict(regimen_id=case['regimen_id'], source_revision=acute_catalog()['source_revision'], inputs=deepcopy(case['inputs']))
        cases = json.loads((root/'qa/V1.44_PEDIATRIC_EXPORT_CASES.json').read_text(encoding='utf-8'))['cases']
        pediatric = deepcopy(next(c['calculation'] for c in cases if c['id']=='paracetamol'))
        pediatric['source_revision'] = build_catalog()['source_revision']
        return acute, pediatric

    def post(self, path, payload):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=30)
        self.addCleanup(client.close)
        client.request('POST', path, json.dumps(payload), {'Content-Type':'application/json',
                       'Origin':'http://127.0.0.1:5173', 'X-Emergency-Local-Token':self.server.clinical_session_token})
        response = client.getresponse()
        return response.status, json.load(response)

    def test_structured_inputs_preserve_arithmetic_and_provenance_in_three_formats(self):
        acute, pediatric = self.bodies()
        for body, calculate, export, parent, field in [(acute, acute_calculate, acute_export, 'inputs','weight_kg'),
                                                       (pediatric, pediatric_calculate, pediatric_export, 'patient','ideal_weight_kg')]:
            original = calculate(body)['result']
            raw = str(body[parent][field])+'.0000'
            entry = quantity(raw,'kg')
            body[parent][field] = entry
            computed = calculate(body)
            result = deepcopy(computed['result'])
            self.assertTrue(result.pop('numeric_input_revision'))
            self.assertEqual(result, original)
            provenance = computed.get('export_report',computed.get('report'))['snapshot']['numeric_provenance']
            self.assertIn(entry, provenance.values())
            for fmt in ('json','pdf','docx'):
                with self.subTest(parent=parent,fmt=fmt):
                    exported = export(dict(confirmed=True,format=fmt, calculation=body, expected_result=computed['result']))
                    data=base64.b64decode(exported['content_base64'])
                    self.assertGreater(len(data),100)
                    if fmt=='pdf':
                        text=' '.join(page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)
                    elif fmt=='docx':
                        with zipfile.ZipFile(io.BytesIO(data)) as archive:
                            text=' '.join(ElementTree.fromstring(archive.read('word/document.xml')).itertext())
                    else:
                        text=data.decode('utf-8')
                    self.assertIn(raw,text)
                    self.assertIn('kg',text)
            previous = deepcopy(computed['result'])
            body[parent][field]['origin']['raw'] += '0'
            with self.assertRaisesRegex(ValueError, 'changed|calculate again|recalcular'):
                export(dict(confirmed=True,format='json', calculation=body, expected_result=previous))

    def test_http_invalid_inputs_never_reach_clinical_alerts_or_results(self):
        acute, pediatric = self.bodies()
        for body, path, parent, field in [(acute,'/api/acute-medications/calculate','inputs','weight_kg'),
                                         (pediatric,'/api/pediatric-outpatient/calculate','patient','ideal_weight_kg')]:
            for bad in ['70.125','70,125','7e1',quantity('70.1250','mg'),quantity('181.0000','kg')]:
                with self.subTest(path=path,bad=bad):
                    body[parent][field] = bad
                    status, result = self.post(path,body)
                    self.assertEqual(status,422,result)
                    self.assertNotIn('result',result)
                    self.assertNotIn('alerts',result)

    def test_http_unambiguous_and_selected_readings_survive_real_server(self):
        acute, pediatric = self.bodies()
        # The transported ideal weight is 70.125 kg, so the synthetic patient must weigh more.
        pediatric['patient'].update(age_months=144, actual_weight_kg=75)
        for body,path,parent,field in [(acute,'/api/acute-medications/calculate','inputs','weight_kg'),
                                       (pediatric,'/api/pediatric-outpatient/calculate','patient','ideal_weight_kg')]:
            for entry in [quantity('70.1250','kg'),dict(schema='clinical-decimal/v1',whole='70',fraction='125',unit='kg',origin=dict(kind='explicit_choice',raw='70.125',interpretation='decimal'))]:
                with self.subTest(path=path,origin=entry['origin']):
                    body[parent][field]=entry
                    status,result=self.post(path,body)
                    self.assertEqual(status,200,result)
                    self.assertFalse(result['blocked'])
                    self.assertIn(entry,result.get('export_report',result.get('report'))['snapshot']['numeric_provenance'].values())


if __name__=='__main__':
    unittest.main()
