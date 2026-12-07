"""HC-LIBRE (issue #208): the structured clinical history keeps its content and structure through the existing
professional report export (DOCX and PDF). Uses the committed FICTITIOUS delivery document; no patient data."""
from io import BytesIO
from pathlib import Path
import re
import sys
import unittest
import zipfile

from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_api import export_note_bytes  # noqa: E402
from clinical_note_support import attest_history_review, new_note  # noqa: E402

DOC = Path(__file__).resolve().parents[2] / 'docs' / 'coordination' / 'hc-libre-20261205' / 'HC_SINTETICA_FINAL_es.txt'


def reviewed_note(discharge):
    note = new_note(age_years=45)
    note['privacy'].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note['clinician_validation'].update(reviewed=True, reviewer_role='treating_clinician')
    note['discharge'] = dict(discharge)
    # HC-EXPORT-SERVER: a generated history is exported only with its linked, reviewed state.
    note['history_review'] = {'schema': 'hc-review/1', 'reconciliation_open': 0, 'linked': True, 'reviewed': True,
                              'reviewed_text': discharge['report'], 'addendum_pending': False, 'addendum_conflicts': 0,
                              'version': '1', 'hash': 'h-synthetic'}
    note['history_review'].update(attest_history_review({'reviewed_text': discharge['report'], 'version': '1',
                                                         'hash': 'h-synthetic', 'report': discharge['report']}))
    return note


def squash(text):
    return re.sub(r'\s+', ' ', text).strip()


def docx_text(data):
    with zipfile.ZipFile(BytesIO(data)) as archive:
        xml = archive.read('word/document.xml').decode('utf-8')
    paragraphs = re.findall(r'<w:p[ >].*?</w:p>', xml, flags=re.S)
    return '\n'.join(''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)) for p in paragraphs)


class HcLibreExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.history = DOC.read_text(encoding='utf-8')
        cls.note = reviewed_note({'report': cls.history, 'instructions': '', 'treatment': '', 'follow_up': '', 'warning_signs': ''})
        cls.lines = [line.strip() for line in cls.history.splitlines() if line.strip()]

    def test_docx_keeps_every_line_and_section_order(self):
        data = export_note_bytes(self.note, 'docx', 'professional')
        self.assertTrue(data.startswith(b'PK'))
        text = docx_text(data)
        flat = squash(text).replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').replace('&quot;', '"').replace('&apos;', "'")
        for line in self.lines:
            self.assertIn(squash(line), flat, line)
        headings = [line for line in self.lines if re.match(r'^\d+\. [A-ZÁÉÍÓÚ]', line)]
        self.assertEqual(len(headings), 10)
        positions = [flat.index(squash(heading)) for heading in headings]
        self.assertEqual(positions, sorted(positions))
        self.assertEqual(flat.count('7. PRUEBAS COMPLEMENTARIAS'), 1)

    def test_pdf_report_keeps_figures_units_and_sections(self):
        data = export_note_bytes(self.note, 'pdf', 'professional-report')
        self.assertTrue(data.startswith(b'%PDF'))
        text = squash(' '.join(page.extract_text() or '' for page in PdfReader(BytesIO(data)).pages))
        for needle in ('1. DATOS IDENTIFICATIVOS Y DEMOGRÁFICOS', '10. PLAN, INTERCONSULTAS Y DESTINO DOCUMENTADO', 'Hb: 13,2 g/dL',
                       'Creatinina: 1,3 mg/dL', 'K: 4,9 mmol/L', '85 → 240 ng/L', 'Rx tórax: sin condensaciones', 'TC de tórax con contraste',
                       'Alergia a penicilina (exantema).', 'No toma anticoagulantes.', 'CLINICALLY_PENDING'):
            self.assertIn(squash(needle), text, needle)
        self.assertNotIn('angioplastia primaria angioplastia primaria', text)


if __name__ == '__main__':
    unittest.main()
