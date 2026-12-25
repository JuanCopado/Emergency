"""Actual HTTP exports of the synthetic note, without mock review tokens."""
import base64
import http.client
import io
import json
import threading
import unittest
import zipfile
from xml.etree import ElementTree
from pypdf import PdfReader
from clinical_note_api import make_server
from clinical_note_support import new_note


def selected(raw,whole,fraction,unit):
    return dict(schema='clinical-decimal/v1',whole=whole,fraction=fraction,unit=unit,
                origin=dict(kind='explicit_choice',raw=raw,interpretation='decimal'))


class NumericNoteExports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=make_server(ui_port=5173)
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()
        cls.addClassCleanup(cls.server.server_close)
        cls.addClassCleanup(cls.server.shutdown)

    def post(self,path,payload):
        client=http.client.HTTPConnection('127.0.0.1',self.server.server_port,timeout=45)
        try:
            client.request('POST',path,json.dumps(payload),{'Content-Type':'application/json','Origin':'http://127.0.0.1:5173','X-Emergency-Local-Token':self.server.clinical_session_token})
            response=client.getresponse()
            return response.status,json.load(response)
        finally:
            client.close()

    def test_age_vitals_and_therapy_quantity_remain_visible_in_all_real_exports(self):
        note=new_note(age_years=40,language='es-ES')
        note['privacy'].update(direct_identifiers_removed=True,free_text_screened=True)
        note['history']['chief_complaint']='Caso ficticio para comprobar cantidades.'
        note['encounter']['numeric_provenance']={'years':selected('40.000','40','','years')}
        note['exam']['vitals']=[dict(time_label='12:00',bp=None,hr=80.5,rr=None,spo2=None,oxygen=None,temperature_c=None,gcs='15',source='clinician_entry',numeric_provenance={'hr':selected('80.500','80','5','bpm')})]
        context=dict(weight_kg=70.125,allergies_reviewed=True,numeric_provenance={'weight_kg':selected('70.125','70','125','kg')})
        status,result=self.post('/api/clinical-note/therapy/suggest',{'note':note,'selection':{'label':'Synthetic clinician-plan fixture','module_id':None,'selection':'manual'},'context':context})
        self.assertEqual(status,200,result);self.assertFalse(result['blocked'],result)
        note['therapeutic_plan']=result['plan']
        note['therapeutic_plan']['sections']={key:'Synthetic completeness fixture, not clinical advice.' for key in ['initial_actions','medications','monitoring','reassessment','disposition']}
        status,result=self.post('/api/clinical-note/therapy/validate',{'note':note,'confirmations':{'individualized':True,'medication_safety_reviewed':True}})
        self.assertEqual(status,200,result);self.assertFalse(result['blocked'],result)
        note['therapeutic_review']=result['review'];note['clinician_validation']['reviewed']=True
        for fmt in ['json','pdf','docx']:
            with self.subTest(format=fmt):
                status,result=self.post('/api/clinical-note/export',{'note':note,'format':fmt})
                self.assertEqual(status,200,result)
                data=base64.b64decode(result['content_base64'])
                if fmt=='pdf':text=' '.join(page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)
                elif fmt=='docx':
                    with zipfile.ZipFile(io.BytesIO(data)) as z:text=' '.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())
                else:text=data.decode('utf-8')
                for original in ['40.000','80.500','70.125','years','bpm','kg']:
                    self.assertIn(original,text)
        note['exam']['vitals'][0]['gcs']='12.500'
        status,result=self.post('/api/clinical-note/analyze',{'note':note})
        self.assertTrue(status==422 or result.get('blocked'),result)
        self.assertNotIn('rule_hits',result)

if __name__=='__main__':unittest.main()
