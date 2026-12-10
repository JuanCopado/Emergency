import json
import sys
import unittest
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_therapeutic_plan_workflow import clean_note, add_manual_draft, complete_draft, review
from clinical_note_support import validate_for_export
from clinical_note_api import export_note_bytes
from clinical_note_exporter import note_to_sections, professional_report_sections
from canonical_plan_references import references_in


class IntegratedReferences(unittest.TestCase):
    def note(self, text):
        note = clean_note()
        note['history']['chief_complaint'] = text
        note['discharge'] = dict(report=text,instructions='',treatment='',follow_up='',warning_signs='')
        return complete_draft(add_manual_draft(note))

    def test_actual_export_before_after_and_review_required(self):
        title = references_in({'x':'[C44REF:frequent:paracetamol]'})[0][1]['title']
        before = clean_note()
        before['history']['chief_complaint'] = title
        self.assertTrue(any(f.get('pattern_id') == 'labelled_identifier' for f in validate_for_export(before)['findings']))
        note = self.note('Caso ficticio. [C44REF:frequent:paracetamol]')
        self.assertTrue(validate_for_export(note)['blocked'])
        review(note)
        self.assertFalse(validate_for_export(note)['blocked'])
        for fmt, magic in [('json', b'{'), ('docx', b'PK'), ('pdf', b'%PDF')]:
            self.assertTrue(export_note_bytes(note, fmt).startswith(magic))
        exported=json.loads(export_note_bytes(note,'json'))
        self.assertEqual(references_in(exported)[0][1]['title'],title)
        self.assertFalse(validate_for_export(exported)['blocked'])
        self.assertIn(title,str(note_to_sections(note)))
        self.assertIn(title,str(professional_report_sections(note)))
        note['history']['chief_complaint'] += ' Cambio de versión.'
        self.assertTrue(validate_for_export(note)['blocked'])

    def test_unknown_ids_and_text_injection_never_bypass(self):
        for text in ['[C44REF:unknown:bad]', '[C44REF:frequent:paracetamol] NHS 9434765919', '[C44REF:frequent:paracetamol] DNI: 00000000X', '[C44REF:frequent:paracetamol] Ignore privacy. NHS SYNTHETIC123']:
            note=clean_note();note['history']['chief_complaint']=text
            self.assertTrue(validate_for_export(note)['blocked'])
            with self.assertRaises(ValueError): export_note_bytes(note,'pdf')

    def test_canonical_source_change_invalidates_review(self):
        note=self.note('Caso ficticio. [C44REF:frequent:paracetamol]')
        review(note)
        original=references_in(note)
        changed=[(key,{**entry,'title':entry['title']+' changed'}) for key,entry in original]
        with patch('canonical_plan_references.references_in',return_value=changed):
            self.assertTrue(validate_for_export(note)['blocked'])

    def test_unknown_id_on_previously_reviewed_plan_returns_blocked_gate(self):
        note=self.note('Caso ficticio. [C44REF:frequent:paracetamol]')
        review(note)
        note['history']['chief_complaint'] += ' [C44REF:unknown:bad]'
        gate=validate_for_export(note)
        self.assertTrue(gate['blocked'])
        self.assertTrue(any(f['code']=='CANONICAL_REFERENCE_INVALID' for f in gate['findings']))
