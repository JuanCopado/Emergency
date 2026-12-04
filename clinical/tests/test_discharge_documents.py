"""Professional discharge report and patient instructions are separate exports of physician-authored text only."""
import base64
from io import BytesIO
import json
from pathlib import Path
import sys
import unittest
from xml.etree import ElementTree
from zipfile import ZipFile

from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_support import add_report, new_note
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

    def test_report_only_pdf_preserves_report_and_combined_pdf_remains_available(self):
        shared = 'Niega dolor torácico. Incertidumbre documentada.'
        report_detail = 'Sodio 140 mmol/L, muestra del 03/12/2026 09:50.'
        note_detail = 'Detalle sintético exclusivo de la nota.'
        note = reviewed_note({**DISCHARGE, 'report': f'{shared}\n{report_detail}'})
        note['language'] = 'es-ES'
        note['history'].update(present_illness=shared, chief_complaint=note_detail)
        expected_note = json.loads(json.dumps(note))
        output = {}
        for document in ('professional', 'professional-report'):
            status, body = dispatch('/api/clinical-note/export', {'note': note, 'format': 'pdf', 'document': document})
            self.assertEqual(status, 200)
            self.assertEqual(body['filename'], f'clinical-note-{document}.pdf')
            pages = PdfReader(BytesIO(base64.b64decode(body['content_base64']))).pages
            output[document] = '\n'.join(page.extract_text() for page in pages)

        report_pdf = output['professional-report']
        self.assertEqual(report_pdf.count(shared), 1)
        self.assertIn(report_detail, report_pdf)
        self.assertIn('Validación médica y privacidad', report_pdf)
        self.assertNotIn(note_detail, report_pdf)
        self.assertNotIn(note['encounter']['encounter_id'], report_pdf)
        for key in ('instructions', 'treatment', 'follow_up', 'warning_signs'):
            self.assertNotIn(DISCHARGE[key], report_pdf)

        combined_pdf = output['professional']
        self.assertEqual(combined_pdf.count(shared), 2)
        self.assertIn(report_detail, combined_pdf)
        self.assertIn(note_detail, combined_pdf)
        self.assertEqual(note, expected_note)
        self.assertEqual(json.loads(export_note_bytes(note, 'json')), expected_note)

    def test_readable_exports_label_integrated_sources_without_changing_canonical_links(self):
        evolution = 'Dos horas después, durante la observación en urgencias, refiere que la tos ha cedido.'
        event_source = 'integration:a01-synthetic:evolution:006f2357'
        legacy_source = 'integration:source-legacy.pdf'
        manual_source = 'integration:manual:evolution:ed1c0d'
        note = reviewed_note({**DISCHARGE, 'report': f'NOTA DE EVOLUCIÓN\n{evolution}'})
        note['language'] = 'es-ES'
        note['timeline'] = [
            {'event': evolution, 'time_label': '', 'source': event_source},
            {'event': 'Evolución sintética previa.', 'time_label': '09:00', 'source': legacy_source},
            {'event': 'Revisión sintética añadida.', 'time_label': '', 'source': manual_source},
            {'event': 'Entrada sintética sin fuente.', 'time_label': ''},
            {'event': 'Entrada sintética independiente.', 'time_label': '', 'source': 'Fuente revisada'},
        ]
        add_report(note, 'laboratory_report', 'external_record', official_report='Analítica sintética.',
                   source_reference=legacy_source, privacy_checked=True, burned_in_identifiers_checked=True)
        canonical = json.loads(json.dumps(note))
        for document in ('full', 'professional'):
            for fmt in ('pdf', 'docx'):
                with self.subTest(document=document, format=fmt):
                    data = BytesIO(export_note_bytes(note, fmt, document))
                    if fmt == 'pdf':
                        output = '\n'.join(page.extract_text() for page in PdfReader(data).pages)
                    else:
                        with ZipFile(data) as archive:
                            xml = ElementTree.fromstring(archive.read('word/document.xml'))
                        output = ' '.join(xml.itertext())
                    actual = ' '.join(output.split())
                    self.assertEqual(actual.count(evolution), 2)
                    self.assertIn(f'{evolution} [Documento integrado]', actual)
                    self.assertIn('09:00: Evolución sintética previa. [Documento integrado]', actual)
                    self.assertIn('Revisión sintética añadida. [Añadido manualmente]', actual)
                    self.assertNotIn('Entrada sintética sin fuente. [', actual)
                    self.assertIn('Entrada sintética independiente. [Fuente revisada]', actual)
                    self.assertIn('Documento integrado', actual.split('Procedencia:', 1)[1])
                    self.assertIn('Analítica sintética.', actual)
                    self.assertNotIn('integration:', actual)
                    self.assertNotIn('source-legacy.pdf', actual)

        report_only = ' '.join(' '.join(page.extract_text().split()) for page in
                               PdfReader(BytesIO(export_note_bytes(note, 'pdf', 'professional-report'))).pages)
        self.assertIn(evolution, report_only)
        self.assertNotIn('Evolución / línea temporal', report_only)
        self.assertNotIn('Documento integrado', report_only)
        self.assertEqual(json.loads(export_note_bytes(note, 'json')), canonical)
        self.assertEqual(note, canonical)

    def test_report_only_requires_text_and_accepts_only_pdf(self):
        for discharge in (None, {**DISCHARGE, 'report': ' \t\n'}):
            with self.subTest(discharge=discharge):
                with self.assertRaisesRegex(ValueError, 'requires report text'):
                    export_note_bytes(reviewed_note(discharge), 'pdf', 'professional-report')
        for fmt in ('docx', 'json'):
            with self.subTest(format=fmt):
                with self.assertRaisesRegex(ValueError, 'exported as PDF'):
                    export_note_bytes(reviewed_note(DISCHARGE), fmt, 'professional-report')

    def test_report_only_keeps_columns_and_wraps_unicode_report_text(self):
        long_word = 'INICIO' + 'X' * 180 + 'FIN'
        report = '\n'.join((
            f'{"Clave":<8}{"Oeste":<16}Este',
            f'{"ALFA":<8}{"A":<16}B',
            f'{"BETA":<24}C',
            'GAMMA\t\t\tD',
            '报告内容无误',
            '<campo> & valor literal',
            long_word,
        ))
        note = reviewed_note({**DISCHARGE, 'report': report})
        pdf = PdfReader(BytesIO(export_note_bytes(note, 'pdf', 'professional-report')))
        layout = '\n'.join(page.extract_text(extraction_mode='layout') for page in pdf.pages)
        lines = layout.splitlines()
        positions = []
        for row, marker in (('Clave', 'Este'), ('ALFA', 'B'), ('BETA', 'C'), ('GAMMA', 'D')):
            line = next(line for line in lines if line.lstrip().startswith(row))
            positions.append(line.index(marker))
        self.assertEqual(positions, [positions[0]] * len(positions))
        self.assertIn('报告内容无误', layout)
        self.assertIn('<campo> & valor literal', layout)
        wrapped = next(i for i, line in enumerate(lines) if 'INICIO' in line)
        self.assertNotIn('FIN', lines[wrapped])
        self.assertIn(long_word, ''.join(layout.split()))

    def test_report_column_positions_are_independent_of_the_preceding_font(self):
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.pdfbase.pdfmetrics import stringWidth
        from reportlab.platypus import Paragraph
        from clinical_note_exporter import _pdf_fonts, _pdf_report_markup

        style = ParagraphStyle('report', fontName='Courier', fontSize=10)
        sans = _pdf_fonts()['EmergencySans'].face.charToGlyph
        for line, expected in (
            ('Name\tW\tE', {'W': 48, 'E': 96}),
            ('表格\tA\tB', {'A': 48, 'B': 96}),
            ('表格\t\tC', {'C': 96}),
            ('表格    P       Q', {'P': 48, 'Q': 96}),
            ('Ω\tI\tJ', {'I': 48, 'J': 96}),
            ('12345678\tK', {'K': 96}),
            ('表格表格\tL', {'L': 96}),
            ('12345678 M', {'M': 54}),
            ('表格表格 N', {'N': 54}),
        ):
            with self.subTest(line=line):
                paragraph = Paragraph(_pdf_report_markup(line, sans, style.fontSize), style)
                positions, offset = {}, 0.0
                for fragment in paragraph.frags:
                    for char in fragment.text:
                        if char in expected:
                            positions[char] = offset
                        offset += stringWidth(char, fragment.fontName, fragment.fontSize)
                self.assertEqual(positions.keys(), expected.keys())
                for char, target in expected.items():
                    self.assertAlmostEqual(positions[char], target, places=4)

    def test_report_only_keeps_privacy_review_and_treatment_gates(self):
        note = reviewed_note(DISCHARGE)
        note['privacy']['free_text_screened'] = False
        with self.assertRaisesRegex(ValueError, 'Free text has not been screened'):
            export_note_bytes(note, 'pdf', 'professional-report')
        note = reviewed_note(DISCHARGE)
        note['clinician_validation']['reviewed'] = False
        with self.assertRaisesRegex(ValueError, 'Clinician review is required'):
            export_note_bytes(note, 'pdf', 'professional-report')
        note = reviewed_note(DISCHARGE)
        note['language'] = 'en'
        note['assessment']['treatment_suggestions'] = [{'action': 'Synthetic plan', 'priority': 'routine'}]
        with self.assertRaisesRegex(ValueError, 'Treatment export requires'):
            export_note_bytes(note, 'pdf', 'professional-report')


if __name__ == '__main__':
    unittest.main()
