import sys
import json
import copy
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / 'scripts'), str(Path(__file__).resolve().parent)]
from canonical_plan_references import reference_ids, references_in, bibliography_section
from test_therapeutic_plan_workflow import clean_note, add_manual_draft, complete_draft, review
from clinical_note_support import validate_for_export
from clinical_note_exporter import note_to_sections, professional_report_sections
from clinical_note_api import export_note_bytes


class MeteredText(str):
    visits = 0
    calls = 0
    def find(self, sub, start=0, end=None):
        stop = len(self) if end is None else end
        found = super().find(sub, start, stop)
        self.calls += 1
        self.visits += (stop if found < 0 else found + len(sub)) - start
        return found


class AuditRegressions(unittest.TestCase):
    def test_malformed_prefixes_reject_without_repeated_suffix_scans(self):
        text = MeteredText('[C44REF:' * 8000)
        with self.assertRaisesRegex(ValueError, 'malformed'):
            list(reference_ids(text))
        self.assertEqual(text.calls, 1)
        self.assertLessEqual(text.visits, len('[C44REF:'))
        for body in ['', 'unknown', 'x:'+'a'*1000, '../bad:id', 'frequent:paracetamol\n']:
            with self.assertRaises(ValueError):
                references_in({'text': '[C44REF:'+body+']'})

    def test_valid_reference_scan_work_is_linear(self):
        text = MeteredText(('plain [C44REF:frequent:paracetamol] ')*2000)
        self.assertEqual(len(list(reference_ids(text))), 2000)
        self.assertEqual(text.calls, 2001)
        self.assertLessEqual(text.visits, len(text))

    def test_output_reference_does_not_change_therapy_context_but_remains_screened(self):
        note = complete_draft(add_manual_draft(clean_note()))
        review(note)
        self.assertFalse(validate_for_export(note)['blocked'])
        note['discharge'] = dict(report='Salida ficticia. [C44REF:frequent:paracetamol]', instructions='', treatment='', follow_up='', warning_signs='')
        self.assertFalse(validate_for_export(note)['blocked'])
        self.assertIn('NHS', str(professional_report_sections(note)))
        note['discharge']['report'] += ' DNI: 00000000X'
        self.assertTrue(validate_for_export(note)['blocked'])

    def test_patient_and_professional_resolve_their_own_output_references(self):
        note = clean_note()
        note['discharge'] = dict(report='', instructions='Instrucción ficticia. [C44REF:frequent:paracetamol]', treatment='', follow_up='', warning_signs='')
        note = complete_draft(add_manual_draft(note)); review(note)
        title = bibliography_section({'text': note['discharge']['instructions']})[1][0]
        for document in ['patient', 'full']:
            self.assertIn(title, str(note_to_sections(note, document)))
            self.assertNotIn('[C44REF:', str(note_to_sections(note, document)))
            self.assertIn('[1]', str(note_to_sections(note, document)))
            for fmt in ['pdf', 'docx']:
                self.assertTrue(export_note_bytes(note, fmt, document))
        # Patient-only sources do not bleed into the professional-only document.
        self.assertNotIn(title, str(note_to_sections(note, 'professional')))

    def test_plan_only_reference_can_be_reviewed_and_catalog_change_invalidates_receipt(self):
        note = complete_draft(add_manual_draft(clean_note()))
        note['therapeutic_plan']['sections']['monitoring'] += ' [C44REF:frequent:paracetamol]'
        review(note)
        self.assertFalse(validate_for_export(note)['blocked'])
        original = references_in
        def changed(value):
            return [(key, {**entry, 'title': entry['title']+' changed'}) for key, entry in original(value)]
        with patch('canonical_plan_references.references_in', side_effect=changed):
            self.assertTrue(validate_for_export(note)['blocked'])

    def test_json_key_order_does_not_invalidate_review_but_real_changes_do(self):
        note = complete_draft(add_manual_draft(clean_note()))
        note['therapeutic_plan']['sections']['initial_actions'] += ' [C44REF:frequent:gina]'
        note['therapeutic_plan']['sections']['disposition'] += ' [C44REF:frequent:paracetamol]'
        review(note)
        self.assertFalse(validate_for_export(note)['blocked'])
        reordered = json.loads(json.dumps(note, sort_keys=True))
        self.assertEqual(note, reordered)
        self.assertFalse(validate_for_export(reordered)['blocked'])
        edited = copy.deepcopy(reordered)
        edited['therapeutic_plan']['sections']['initial_actions'] += ' Cambio clínico ficticio.'
        self.assertTrue(validate_for_export(edited)['blocked'])
        original = references_in
        def changed(value):
            return [(key, {**entry, 'title': entry['title']+' changed'}) for key, entry in original(value)]
        with patch('canonical_plan_references.references_in', side_effect=changed):
            self.assertTrue(validate_for_export(reordered)['blocked'])

    def test_context_reference_binding_is_independent_of_json_key_order(self):
        note = clean_note()
        note['history']['chief_complaint'] = 'Caso ficticio. [C44REF:frequent:gina]'
        note['history']['baseline_status'] = 'Situación basal ficticia. [C44REF:frequent:paracetamol]'
        # Compare canonical binding even when references occur in separately ordered subtrees.
        import therapeutic_plan_workflow as therapy
        self.assertEqual(therapy.context_digest(note), therapy.context_digest(json.loads(json.dumps(note, sort_keys=True))))
