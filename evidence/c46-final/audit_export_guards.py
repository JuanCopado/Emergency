"""Independent final export checks for SHA 61bae7d0. Synthetic, manual, non-prescribing content only."""
import sys,unittest,tempfile,copy,json
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
sys.path[:0]=[str(ROOT/'clinical/scripts'),str(ROOT/'clinical/tests')]
from test_therapeutic_plan_workflow import clean_note,add_manual_draft,complete_draft,review
from clinical_note_api import export_note_bytes
from clinical_note_exporter import export_json,export_pdf,export_docx
from clinical_note_support import validate_for_export
from canonical_references import catalog

class FinalExportAudit(unittest.TestCase):
 def reviewed(self):
  n=clean_note();n['evidence_refs']=[{'catalog':'frequent','id':'paracetamol'}]
  return review(complete_draft(add_manual_draft(n)))
 def blocked_everywhere(self,n):
  self.assertTrue(validate_for_export(n)['blocked'])
  with tempfile.TemporaryDirectory() as tmp:
   for fmt,writer in [('json',export_json),('pdf',export_pdf),('docx',export_docx)]:
    with self.subTest(format=fmt,entry='api'):
     with self.assertRaisesRegex(ValueError,'export blocked'):export_note_bytes(n,fmt)
    with self.subTest(format=fmt,entry='direct'):
     with self.assertRaisesRegex(ValueError,'export blocked'):writer(n,Path(tmp)/('n.'+fmt))
 def test_positive_current_review_exports_real_payloads(self):
  n=self.reviewed()
  self.assertEqual(json.loads(export_note_bytes(n,'json'))['evidence_references_resolved'][0]['url'],catalog()['frequent']['entries']['paracetamol']['url'])
  self.assertTrue(export_note_bytes(n,'pdf').startswith(b'%PDF'))
  self.assertTrue(export_note_bytes(n,'docx').startswith(b'PK'))
 def test_missing_or_forged_review_blocks_all_writers(self):
  for mode in ['missing','forged']:
   n=self.reviewed()
   if mode=='missing':n.pop('therapeutic_review')
   else:n['therapeutic_review']['validation_token']='0'*64
   self.blocked_everywhere(n)
 def test_post_review_case_or_plan_edit_blocks_all_writers(self):
  for mode in ['case','plan']:
   n=self.reviewed()
   if mode=='case':n['history']['chief_complaint']='Modified synthetic case'
   else:n['therapeutic_plan']['sections']['monitoring']='Modified synthetic monitoring'
   self.blocked_everywhere(n)
 def test_reloaded_source_url_blocks_all_writers(self):
  n=self.reviewed();snapshot=copy.deepcopy(catalog())
  snapshot['frequent']['entries']['paracetamol']['url']='https://example.invalid/changed-source'
  with patch('canonical_references.catalog',return_value=snapshot):self.blocked_everywhere(n)
 def test_provenance_age_and_sex_mismatch_block_all_writers(self):
  for entry in [{'age':{'value':60,'quote':'60 años','source':'Synthetic'},'sex':None},{'age':None,'sex':{'value':'female','quote':'Mujer','source':'Synthetic'}}]:
   n=clean_note();n['encounter']['demographics_provenance']=entry
   self.assertIn('DEMOGRAPHICS_PROVENANCE_MISMATCH',{i['code'] for i in validate_for_export(n)['findings']})
   self.blocked_everywhere(n)
 def test_omitted_plan_cannot_export_legacy_treatment(self):
  n=clean_note();n['assessment']['treatment_suggestions']=['Synthetic treatment without a reviewed plan']
  self.blocked_everywhere(n)

if __name__=='__main__':unittest.main(verbosity=2)
