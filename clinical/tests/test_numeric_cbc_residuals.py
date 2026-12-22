"""Synthetic C1/C2/C3/C5 counterexamples; no dose or medical boundary changes."""
import base64
import io
import json
from pathlib import Path
import unittest
import zipfile
from xml.etree import ElementTree
from pypdf import PdfReader
from clinical_note_numeric import numeric_note_issues,numeric_trace
from clinical_note_support import new_note
from therapeutic_plan_workflow import suggest,export_findings,export_sections
import test_numeric_note_exports as note_exports


class NumericCbcResiduals(unittest.TestCase):
    setUpClass=classmethod(note_exports.NumericNoteExports.setUpClass.__func__)
    post=note_exports.NumericNoteExports.post
    def test_C1_months_are_not_replaced_by_derived_years_in_the_reviewed_export(self):
        for months in [217.5,240]:
            with self.subTest(months=months):
                note=new_note(age_years=None,language='en')
                note['encounter']['age']={'years':None,'months':months}
                whole,_,fraction=str(months).partition('.')
                entry={'schema':'clinical-decimal/v1','whole':whole,'fraction':fraction,'unit':'months','origin':{'kind':'validated_text','raw':str(months)}}
                note['encounter']['numeric_provenance']={'months':entry}
                note['history']['chief_complaint']='Synthetic manual plan export'
                note['privacy'].update(direct_identifiers_removed=True,free_text_screened=True)
                self.assertEqual(numeric_note_issues(note),[])
                status,body=self.post('/api/clinical-note/therapy/suggest',{'note':note,'selection':{'label':'Synthetic manual plan','module_id':None,'selection':'manual'},'context':{'weight_kg':None,'allergies_reviewed':True}})
                self.assertEqual(status,200,body);self.assertFalse(body['blocked'],body)
                note['therapeutic_plan']=body['plan']
                note['therapeutic_plan']['sections']={key:'Synthetic fixture, no medical recommendation.' for key in ['initial_actions','medications','monitoring','reassessment','disposition']}
                status,body=self.post('/api/clinical-note/therapy/validate',{'note':note,'confirmations':{'individualized':True,'medication_safety_reviewed':True}})
                self.assertEqual(status,200,body);self.assertFalse(body['blocked'],body)
                note['therapeutic_review']=body['review'];note['clinician_validation']['reviewed']=True
                for fmt in ['json','pdf','docx']:
                    status,body=self.post('/api/clinical-note/export',{'note':note,'format':fmt})
                    self.assertEqual(status,200,body)
                    data=base64.b64decode(body['content_base64'])
                    if fmt=='pdf':text=' '.join(page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)
                    elif fmt=='docx':
                        with zipfile.ZipFile(io.BytesIO(data)) as z:text=' '.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())
                    else:text=data.decode('utf-8')
                    self.assertIn(str(months),text);self.assertIn('months',text)
                note['encounter']['age']['months']=months+1
                status,body=self.post('/api/clinical-note/export',{'note':note,'format':'json'})
                self.assertEqual(status,422,body);self.assertNotIn('content_base64',body)

    def test_C2_canonical_gcs_matches_its_original_numeric_token(self):
        for raw in ['12.0','12.00','012']:
            note=new_note(age_years=40,language='en')
            note['exam']['vitals']=[{'gcs':'12','source':'clinician_entry','numeric_provenance':{'gcs':{'schema':'clinical-decimal/v1','whole':'12','fraction':'','unit':'','origin':{'kind':'validated_text','raw':raw}}}}]
            self.assertEqual(numeric_note_issues(note),[])
            note['exam']['vitals'][0]['gcs']=raw
            self.assertTrue(numeric_note_issues(note))

    def test_C3_shared_labels_cover_active_languages_without_translating_quantities(self):
        root=Path(__file__).resolve().parents[2]
        languages=json.loads((root/'app/src/i18n/locales/languages.json').read_text(encoding='utf-8'))
        copies=json.loads((root/'clinical/qa/numeric-provenance-labels.json').read_text(encoding='utf-8'))
        context={'weight_kg':70.125,'numeric_provenance':{'weight_kg':{'schema':'clinical-decimal/v1','whole':'70','fraction':'125','unit':'kg','origin':{'kind':'validated_text','raw':'70.1250'}}}}
        self.assertEqual(set(copies),{lang['code'] for lang in languages})
        for lang in languages:
            code=lang['code'];copy=copies[code]
            self.assertEqual(copy['review'],'machine_draft_unreviewed')
            lines=numeric_trace(context,context,{'weight_kg':'kg'},code)
            self.assertIn(copy['pending'],lines[0]);self.assertIn(copy['fields']['weight_kg'],lines[1])
            self.assertTrue(lines[1].startswith('weight_kg: 70.1250 → 70.125 kg'))

    def test_C5_tampered_context_cannot_render_as_a_reviewed_plan_or_raise_in_trace(self):
        note=new_note(age_years=40,language='en')
        result=suggest({'note':note,'selection':{'label':'Synthetic','module_id':None,'selection':'manual'},'context':{'weight_kg':70,'allergies_reviewed':True}})
        self.assertFalse(result['blocked'],result);note['therapeutic_plan']=result['plan']
        note['therapeutic_plan']['context']['numeric_provenance']={'weight_kg':{'schema':'clinical-decimal/v1','whole':'80','fraction':'','unit':'kg','origin':{'kind':'validated_text','raw':'80'}}}
        self.assertTrue(export_findings(note))
        sections=export_sections(note)
        self.assertIn('DRAFT',sections[0][0]);self.assertNotIn('80 → 80 kg',str(sections))
        note['privacy'].update(direct_identifiers_removed=True,free_text_screened=True)
        note['clinician_validation']['reviewed']=True
        for fmt in ['json','pdf','docx']:
            status,body=self.post('/api/clinical-note/export',{'note':note,'format':fmt})
            self.assertEqual(status,422,body);self.assertNotIn('content_base64',body)


if __name__=='__main__':unittest.main()
