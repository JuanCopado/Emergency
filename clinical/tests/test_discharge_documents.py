"""Professional discharge report and patient instructions are separate exports of physician-authored text only."""
import base64
from io import BytesIO
import json
from pathlib import Path
import sys
import unittest

from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_support import new_note
from clinical_note_exporter import note_to_sections
from clinical_note_export_labels import DOCUMENT_COPY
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
    def test_hindi_searchable_pdf_matches_docx_in_all_four_documents(self):
        import unicodedata
        from xml.etree import ElementTree
        from zipfile import ZipFile

        def comparable(text):
            return "".join(unicodedata.normalize("NFC", text).split())

        sample = "परीक्षण 36.5 mg/mL (TEST) 120/80"
        note = reviewed_note({key: value + " " + sample for key, value in DISCHARGE.items()})
        note["language"] = "hi"
        for mode in ("full", "patient", "professional", "professional-report"):
            with self.subTest(document=mode):
                with ZipFile(BytesIO(export_note_bytes(note, "docx", mode))) as doc:
                    expected = "".join(ElementTree.fromstring(doc.read("word/document.xml")).itertext())
                reader = PdfReader(BytesIO(export_note_bytes(note, "pdf", mode)))
                actual = "".join(page.extract_text() for page in reader.pages)
                self.assertIn(comparable(sample), comparable(actual))
                self.assertFalse(any(unicodedata.category(c) == "Co" or c == "\ufffd" for c in actual))
                self.assertEqual(comparable(expected), comparable(actual))

    def test_arabic_reading_order_in_all_four_pdf_exports(self):
        import unicodedata
        from xml.etree import ElementTree
        from zipfile import ZipFile

        def comparable(text):
            return "".join(unicodedata.normalize("NFC", text).split())

        sample = "لا حساسية (TEST 120/80 mmHg) · SpO2 98%\nلا جرعة 0.5 mg/kg أو ١٢٣٫٤٥ مل\nالضغط (مستقر)"
        note = reviewed_note({key: value + "\n" + sample for key, value in DISCHARGE.items()})
        note["language"] = "ar"
        for mode in ("full", "patient", "professional", "professional-report"):
            with self.subTest(document=mode):
                with ZipFile(BytesIO(export_note_bytes(note, "docx", mode))) as doc:
                    expected = "".join(ElementTree.fromstring(doc.read("word/document.xml")).itertext())
                reader = PdfReader(BytesIO(export_note_bytes(note, "pdf", mode)))
                actual = "".join(page.extract_text() for page in reader.pages)
                self.assertIn("لا حساسية", actual)
                self.assertIn("0.5 mg/kg", actual)
                self.assertIn("١٢٣٫٤٥", actual)
                self.assertIn(comparable(sample), comparable(actual))
                self.assertEqual(comparable(expected), comparable(actual))

    def test_arabic_mixed_numeric_tokens_and_unit_direction(self):
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.pdfgen.canvas import Canvas
        from clinical_note_exporter import _pdf_fonts
        from clinical_note_shaping import shaped_lines

        samples = (
            "لا جرعة 0.5 mg/kg أو ١٢٣٫٤٥ مل", "لا 50 mg/dL", "لا ١١١٫٠٠ mg/mL",
            "لا ١٢ ٣٤ مل", "سجل ١-٢-٣ ١٠:٢٣", "لا ١٢.٥٦ mg", "لا ١ ٢ مل",
            "لا ۹۸٫۵ mg/kg", "١٢٣٫٤٥", "صِفر ٠٫٥ ملغ/كغ، ممنوع 25.59 mg/kg.",
            "TEST 01: لا تكرار 12.50 mg/mL", "لا حساسية (TEST 120/80 mmHg) · SpO2 98%",
        )
        stream = BytesIO()
        canvas = Canvas(stream)
        style = ParagraphStyle("ar", fontName="EmergencySans", fontSize=12)
        for sample in samples:
            line, = shaped_lines(sample, style, _pdf_fonts, arabic_document=True)
            line.drawOn(canvas, 100, 700)
            canvas.showPage()
        canvas.save()
        for sample, page in zip(samples, PdfReader(stream).pages, strict=True):
            with self.subTest(sample=sample):
                self.assertEqual(page.extract_text().split(), sample.split())
                # pypdf does not perform spatial bidi sorting. Check the actual
                # PDF text positions too, to guard against flattening the layer.
                positions = []

                def record_rise(operator, args, *_):
                    if operator == b"Ts" and args[0]:
                        positions.append(float(args[0]))

                page.extract_text(visitor_operand_before=record_rise)
                self.assertTrue(positions)
                self.assertLessEqual(max(map(abs, positions)), style.fontSize / 2)
                if sample == "لا ١٢ ٣٤ مل":
                    # The two groups must not share a baseline across the space.
                    first, second = positions[2:4], positions[5:7]
                    self.assertEqual(len(set(first)), 1)
                    self.assertEqual(len(set(second)), 1)
                    self.assertNotEqual(first, second)
                if sample == "١٢٣٫٤٥":
                    self.assertEqual(len(set(positions)), 1)
                else:
                    self.assertGreater(max(positions) - min(positions), style.fontSize / 2)

    def test_localized_exports_only_change_structured_display(self):
        from io import BytesIO
        from zipfile import ZipFile
        from pypdf import PdfReader
        note = reviewed_note({**DISCHARGE, "report": "SYNTHETIC_REPORT 36.5"})
        note["exam"]["vitals"] = [{"temperature_c": 36.5}]
        for sep in (",", "."):
            for fmt in ("docx", "pdf"):
                with self.subTest(fmt=fmt, sep=sep):
                    data = BytesIO(export_note_bytes(note, fmt, display_decimal=sep))
                    if fmt == "docx":
                        text = ZipFile(data).read("word/document.xml").decode()
                    else:
                        text = " ".join(page.extract_text() for page in PdfReader(data).pages)
                    self.assertIn("temperature_c: 36" + sep + "5", text)
                    self.assertIn("SYNTHETIC_REPORT 36.5", text)
        self.assertEqual(export_note_bytes(note, "json"), export_note_bytes(note, "json", display_decimal=","))
        with self.assertRaises(ValueError):
            export_note_bytes(note, "pdf", display_decimal=" ")

    def test_chinese_discrepancy_continuation_embeds_the_suffix(self):
        from clinical_note_exporter import _pdf_block
        from reportlab.platypus import Paragraph
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.pdfbase import pdfmetrics
        style = ParagraphStyle("continuation", fontName="Courier", fontSize=10, leading=14)
        block = _pdf_block([Paragraph("Conflict", style)], 140, style, "zh")
        repeated = Paragraph(block.repeat_header, style)
        font = pdfmetrics.getFont("EmergencyCJK")
        suffix = repeated.frags[-1]
        self.assertEqual(suffix.text, "（续）")
        self.assertEqual(suffix.fontName, "EmergencyCJK")
        self.assertTrue(all(font.face.charToGlyph.get(ord(c)) for c in suffix.text))

    def test_cjk_padding_never_overlaps_prior_lines(self):
        from clinical_note_exporter import _pdf_fonts, _pdf_report_markup, simulation_banner
        from reportlab.platypus import Paragraph
        from reportlab.lib.styles import ParagraphStyle
        sans = _pdf_fonts()["EmergencySans"].face.charToGlyph
        style = ParagraphStyle("report", fontName="Courier", fontSize=10, leading=14)
        for lang in ("ja", "zh"):
            for text in (simulation_banner(lang), "患者" * 16 + "  123"):
                with self.subTest(lang=lang, text=text):
                    paragraph = Paragraph(_pdf_report_markup(text, sans, style.fontSize), style)
                    self.assertTrue(paragraph.frags)
                    self.assertLessEqual(max(f.fontSize for f in paragraph.frags), style.fontSize)

    def test_localized_discharge_by_field_in_all_document_languages(self):
        for code, labels in DOCUMENT_COPY.items():
            note = reviewed_note(DISCHARGE)
            note["language"] = {"es": "es-ES", "pt": "pt-PT"}.get(code, code)
            note["assessment"]["active_problems"] = ["PRIVATE_TEST"]
            for mode, excluded in (("full", None), ("professional", "instructions"), ("patient", "report")):
                with self.subTest(code=code, mode=mode):
                    sections = note_to_sections(note, mode)
                    projected = [(title, line) for title, lines in sections for line in lines if line in DISCHARGE.values()]
                    self.assertEqual(projected, [(labels["discharge"][key], value)
                                                 for key, value in DISCHARGE.items() if key != excluded])
                    if mode == "patient":
                        self.assertEqual(len(sections), 5)
                        self.assertNotIn("PRIVATE_TEST", text(sections))
                        self.assertEqual(sections[0][0], labels["patient"])
            note["discharge"]["instructions"] = "  "
            with self.assertRaisesRegex(ValueError, "physician-authored instructions"):
                note_to_sections(note, "patient")

    def test_invalid_document_language_never_falls_back_or_leaks_key_error(self):
        note = reviewed_note(DISCHARGE)
        for language in ("xx", "es", "pt", "en_US", "", None, []):
            with self.subTest(language=language):
                note["language"] = language
                with self.assertRaisesRegex(ValueError, "language"):
                    export_note_bytes(note, "pdf")
                for mode in ("full", "professional", "patient"):
                    with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "language"):
                        note_to_sections(note, mode)

    def test_identical_headings_cannot_change_discharge_visibility(self):
        from unittest.mock import patch
        note = reviewed_note(DISCHARGE)
        note["language"] = "en"
        with patch.dict(DOCUMENT_COPY["en"]["discharge"], dict.fromkeys(DISCHARGE, "Same")):
            self.assertNotIn(DISCHARGE["instructions"], text(note_to_sections(note, "professional")))
            self.assertNotIn(DISCHARGE["report"], text(note_to_sections(note, "patient")))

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
        note = reviewed_note(DISCHARGE)
        note['language'] = 'es-ES'
        sections = note_to_sections(note, 'patient')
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
        self.assertIn('Estado de revisión y privacidad', report_pdf)
        self.assertIn('Autorización médica asistencial: no existe', report_pdf)  # HC-EXPORT-01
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

    def test_report_only_requires_text_and_accepts_pdf_and_docx(self):
        for discharge in (None, {**DISCHARGE, 'report': ' \t\n'}):
            with self.subTest(discharge=discharge):
                with self.assertRaisesRegex(ValueError, 'requires report text'):
                    export_note_bytes(reviewed_note(discharge), 'pdf', 'professional-report')
        with self.assertRaisesRegex(ValueError, 'separate discharge documents'):
            export_note_bytes(reviewed_note(DISCHARGE), 'json', 'professional-report')
        import zipfile
        from xml.etree import ElementTree
        docx = export_note_bytes(reviewed_note(DISCHARGE), 'docx', 'professional-report')
        with zipfile.ZipFile(BytesIO(docx)) as archive:
            document = ElementTree.fromstring(archive.read('word/document.xml'))
            content = ''.join(document.itertext())
            self.assertIn(DISCHARGE['report'], content)
            self.assertNotIn(DISCHARGE['instructions'], content)
        for discharge in (None, {**DISCHARGE, 'report': ''}):
            with self.assertRaisesRegex(ValueError, 'requires report text'):
                export_note_bytes(reviewed_note(discharge), 'docx', 'professional-report')

    def test_docx_preserves_explicit_breaks_in_regimens_sources_and_report_text(self):
        import zipfile
        from xml.etree import ElementTree
        source = 'SYNTHETIC_DOSE\r\nSYNTHETIC_ROUTE\nhttps://example.invalid/source'
        for kind in ('full', 'professional-report'):
            data = export_note_bytes(reviewed_note({**DISCHARGE, 'report': source}), 'docx', kind)
            with zipfile.ZipFile(BytesIO(data)) as archive:
                doc = ElementTree.fromstring(archive.read('word/document.xml'))
                ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
                paragraph = next(p for p in doc.findall('.//w:p', ns) if 'SYNTHETIC_DOSE' in ''.join(p.itertext()))
                self.assertEqual(len(paragraph.findall('.//w:br', ns)), 2)
                self.assertEqual([t.text for t in paragraph.findall('.//w:t', ns)], source.replace('\r\n', '\n').split('\n'))

    def test_report_only_pdf_and_docx_share_title_warning_and_status(self):
        # Encargo PR220 (06/12/2026): one title, the simulation warning first, the report text, the status; no signature.
        import zipfile
        from xml.etree import ElementTree
        note = {**reviewed_note(DISCHARGE), 'language': 'es-ES'}
        with zipfile.ZipFile(BytesIO(export_note_bytes(note, 'docx', 'professional-report'))) as archive:
            body = ElementTree.fromstring(archive.read('word/document.xml'))
        ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
        docx_lines = [''.join(p.itertext()) for p in body.iter(f'{ns}p') if ''.join(p.itertext()).strip()]
        pdf_lines = [line for page in PdfReader(BytesIO(export_note_bytes(note, 'pdf', 'professional-report'))).pages
                     for line in page.extract_text().splitlines() if line.strip()]
        for label, lines in (('docx', docx_lines), ('pdf', pdf_lines)):
            with self.subTest(format=label):
                text = '\n'.join(lines)
                self.assertEqual(lines[0], 'Informe profesional')
                self.assertEqual(text.count('Informe profesional'), 1)
                self.assertTrue(lines[1].startswith('DOCUMENTO CANDIDATO EN SIMULACIÓN'))
                self.assertEqual(text.count('DOCUMENTO CANDIDATO EN SIMULACIÓN'), 1)
                self.assertIn('Estado de revisión y privacidad', text)
                self.assertIn('no lleva firma ni autorización médica', text)
                self.assertNotIn(DISCHARGE['instructions'], text)
        for line in DISCHARGE['report'].splitlines():
            if line.strip():
                self.assertIn(line.strip(), docx_lines)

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
