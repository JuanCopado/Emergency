import copy
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / 'scripts'), str(Path(__file__).resolve().parent)]
from test_therapeutic_plan_workflow import clean_note, add_manual_draft, complete_draft, review
from clinical_note_support import validate_for_export
from clinical_note_api import export_note_bytes
from canonical_references import catalog


class C46Integrity(unittest.TestCase):
    def test_reloaded_canonical_source_invalidates_existing_review(self):
        note = clean_note()
        note['evidence_refs'] = [{'catalog': 'frequent', 'id': 'paracetamol'}]
        note = complete_draft(add_manual_draft(note)); review(note)
        self.assertFalse(validate_for_export(note)['blocked'])
        changed = copy.deepcopy(catalog())
        changed['frequent']['entries']['paracetamol'].update(title='SYNTHETIC_NEW_SOURCE', sha256='f'*64)
        changed['frequent']['file_sha256'] = 'e'*64
        with patch('canonical_references.catalog', return_value=changed):
            self.assertTrue(validate_for_export(note)['blocked'])
            for fmt in ['json','pdf','docx']:
                with self.assertRaises(ValueError): export_note_bytes(note, fmt)
            refreshed = clean_note()
            refreshed['evidence_refs'] = note['evidence_refs']
            refreshed = complete_draft(add_manual_draft(refreshed)); review(refreshed)
            self.assertFalse(validate_for_export(refreshed)['blocked'])

    def test_reviewed_plan_with_nhs_reference_exports_all_formats(self):
        note = clean_note()
        note['evidence_refs'] = [{'catalog':'frequent','id':'paracetamol'}]
        note = complete_draft(add_manual_draft(note)); review(note)
        for fmt in ['json','pdf','docx']:
            self.assertTrue(export_note_bytes(note, fmt))

    def test_client_object_order_does_not_change_source_binding(self):
        note = clean_note()
        note['evidence_refs'] = [{'id':'paracetamol','catalog':'frequent'}, {'id':'gina','catalog':'frequent'}]
        note = complete_draft(add_manual_draft(note)); review(note)
        self.assertFalse(validate_for_export(json.loads(json.dumps(note, sort_keys=True)))['blocked'])

    def test_demographic_provenance_must_match_encounter_values(self):
        for entry in [
            {'age': {'value':60,'quote':'60 años','source':'Synthetic'},'sex':None},
            {'age':None,'sex':{'value':'female','quote':'Mujer','source':'Synthetic'}},
        ]:
            note = clean_note()
            note['encounter']['demographics_provenance'] = entry
            gate = validate_for_export(note)
            self.assertTrue(gate['blocked'])
            self.assertTrue(any(f['code']=='DEMOGRAPHICS_PROVENANCE_MISMATCH' for f in gate['findings']))
