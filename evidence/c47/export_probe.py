import sys,json,copy,io,zipfile,tempfile
from pathlib import Path
from unittest.mock import patch
root=Path.cwd()
sys.path[:0]=[str(root/'clinical/scripts'),str(root/'clinical/tests')]
from test_therapeutic_plan_workflow import clean_note,add_manual_draft,complete_draft,review
from canonical_references import catalog
from clinical_note_api import export_note_bytes
from clinical_note_support import validate_for_export
from clinical_note_exporter import export_json,export_pdf,export_docx
def inspect(n):
 out={}
 for fmt in ('json','pdf','docx'):
  try: b=export_note_bytes(n,fmt)
  except ValueError: out[fmt]='blocked';continue
  out[fmt]={'bytes':len(b)}
  if fmt=='json':
   d=json.loads(b);out[fmt].update(encounter_age=d['encounter']['age'],provenance=d['encounter'].get('demographics_provenance'),refs=d.get('evidence_references_resolved'))
 return out
n=clean_note();n['evidence_refs']=[{'catalog':'frequent','id':'paracetamol'}]
review(complete_draft(add_manual_draft(n)))
print(json.dumps({'case':'canonical positive', 'results':inspect(n)}))
snap=copy.deepcopy(catalog());snap['frequent']['entries']['paracetamol'].update(url='https://example.invalid/synthetic-source',sha256='a'*64)
with patch('canonical_references.catalog',return_value=snap):
 print(json.dumps({'case':'changed server snapshot after review','results':inspect(n)}))
n=clean_note();n['encounter']['demographics_provenance']={'age':{'value':60,'quote':'60 años','source':'Synthetic'},'sex':None}
print(json.dumps({'case':'incompatible current demographics','results':inspect(n)}))
