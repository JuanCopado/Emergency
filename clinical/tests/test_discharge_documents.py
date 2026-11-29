"""Professional discharge report and patient instructions are separate exports of physician-authored text only."""
import base64
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_support import new_note
from clinical_note_exporter import note_to_sections
from clinical_note_api import dispatch, export_note_bytes

DISCHARGE = {'report': 'SYNTHETIC_REPORT', 'instructions': 'SYNTHETIC_INSTRUCTIONS', 'treatment': 'SYNTHETIC_TREATMENT',
             'follow_up': 'SYNTHETIC_FOLLOWUP', 'warning_signs': 'SYNTHETIC_WARNINGS'}


def reviewed_note(discharge=None):
    note = new_note(age_years=45)
    note['privacy'].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note['clinician_validation'].update(reviewed=True, reviewer_role='treating_clinician')
    if discharge is not None:
        note['discharge'] = dict(discharge)
    return note


def text(sections):
    return '\n'.join(' '.join([heading, *lines]) for heading, lines in sections)


class DischargeDocumentTests(unittest.TestCase):
    def test_full_document_is_unchanged_and_keeps_everything(self):
        note = reviewed_note(DISCHARGE)
        rendered = text(note_to_sections(note))
        self.assertEqual(note_to_sections(note), note_to_sections(note, 'full'))
        for value in DISCHARGE.values():
            self.assertIn(value, rendered)

    def test_professional_report_excludes_only_the_patient_instructions(self):
        rendered = text(note_to_sections(reviewed_note(DISCHARGE), 'professional'))
        self.assertNotIn('SYNTHETIC_INSTRUCTIONS', rendered)
        for key in ('report', 'treatment', 'follow_up', 'warning_signs'):
            self.assertIn(DISCHARGE[key], rendered)

    def test_patient_document_has_only_physician_authored_discharge_text(self):
        sections = note_to_sections(reviewed_note(DISCHARGE), 'patient')
        rendered = text(sections)
        for key in ('instructions', 'treatment', 'follow_up', 'warning_signs'):
            self.assertIn(DISCHARGE[key], rendered)
        self.assertNotIn('SYNTHETIC_REPORT', rendered)
        headings = [heading for heading, _ in sections[1:]]
        self.assertEqual(headings, ['Instrucciones para el paciente', 'Tratamiento al alta', 'Seguimiento', 'Signos de alarma'])

    def test_patient_document_is_blocked_without_instructions_and_never_invents_them(self):
        for discharge in (None, {**DISCHARGE, 'instructions': '   '}):
            with self.subTest(discharge=bool(discharge)):
                with self.assertRaises(ValueError):
                    note_to_sections(reviewed_note(discharge), 'patient')

    def test_unknown_document_and_json_for_separate_documents_are_rejected(self):
        note = reviewed_note(DISCHARGE)
        with self.assertRaises(ValueError):
            note_to_sections(note, 'other')
        with self.assertRaises(ValueError):
            export_note_bytes(note, 'json', 'patient')
        with self.assertRaises(ValueError):
            export_note_bytes(note, 'docx', 'other')

    def test_review_gate_still_blocks_separate_documents(self):
        note = reviewed_note(DISCHARGE)
        note['clinician_validation']['reviewed'] = False
        for document in ('professional', 'patient'):
            with self.assertRaises(ValueError):
                export_note_bytes(note, 'docx', document)

    def test_api_exports_both_documents_with_distinct_filenames(self):
        note = reviewed_note(DISCHARGE)
        for document, magic in (('professional', b'PK'), ('patient', b'PK')):
            status, body = dispatch('/api/clinical-note/export', {'note': note, 'format': 'docx', 'document': document})
            self.assertEqual(body['filename'], f'clinical-note-{document}.docx')
            self.assertTrue(base64.b64decode(body['content_base64']).startswith(magic))
        status, body = dispatch('/api/clinical-note/export', {'note': note, 'format': 'pdf'})
        self.assertEqual(body['filename'], 'clinical-note.pdf')
        self.assertTrue(base64.b64decode(body['content_base64']).startswith(b'%PDF'))


if __name__ == '__main__':
    unittest.main()
