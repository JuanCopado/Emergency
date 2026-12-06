"""HC-EXPORT-01/02 (Work receipt 05/12/2026, issue #208), FICTITIOUS data only.

01: a recorded content review in this NO_GO build must never read as a real clinical authorization.
02: free text supplied in the note must never be labelled as an official/external report, and a pending study
    («TC pendiente») must stay pending, not become a performed or reported test.
"""
from io import BytesIO
import hashlib
from pathlib import Path
import re
import sys
import unittest
import zipfile

from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_api import export_note_bytes  # noqa: E402
from clinical_note_support import new_note  # noqa: E402

CASE = ('Hb 12 g/dL', 'ECG sin cambios', 'Rx tórax sin infiltrado', 'TC pendiente', 'POCUS sin derrame')
KINDS = ('clinical_note_text',) * 5


def note_with(reports, reviewed=True, language='es-ES'):
    note = new_note(age_years=53)
    note['language'] = language
    note['privacy'].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    note['clinician_validation'].update(reviewed=reviewed, reviewer_role='treating_clinician',
                                        reviewed_at='2026-12-05T19:30:03.123Z' if reviewed else None)
    for provenance, text, reference in reports:
        note['complementary_tests'].setdefault('imaging', []).append({
            'kind': 'clinical_note_text', 'time_label': None, 'provenance': provenance, 'source_reference': reference,
            'official_report': text, 'ai_interpretation': None, 'findings': None, 'impression': None, 'limitations': [],
            'privacy_checked': True, 'burned_in_identifiers_checked': True, 'routed_modules': []})
    return note


def docx_text(data):
    with zipfile.ZipFile(BytesIO(data)) as archive:
        xml = archive.read('word/document.xml').decode('utf-8')
    paragraphs = re.findall(r'<w:p[ >].*?</w:p>', xml, flags=re.S)
    return '\n'.join(''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)) for p in paragraphs)


def pdf_text(data):
    return '\n'.join(page.extract_text() or '' for page in PdfReader(BytesIO(data)).pages)


def both(note, document='full'):
    return {'docx': docx_text(export_note_bytes(note, 'docx', document)), 'pdf': pdf_text(export_note_bytes(note, 'pdf', document))}


def squash(text):
    return re.sub(r'\s+', ' ', text)


class ExportStatusTests(unittest.TestCase):
    """HC-EXPORT-01."""

    def test_reviewed_synthetic_note_is_marked_simulation_without_authorization(self):
        for fmt, text in both(note_with([('clinician_entry', 'Hb 12 g/dL', 'texto-libre:tests')])).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertNotIn('Revisión clínica: sí', flat)
                self.assertIn('NO_GO_CLINICAL_RELEASE', flat)
                self.assertIn('CLINICALLY_PENDING', flat)
                self.assertIn('simulación', flat)
                self.assertIn('Revisión de contenido registrada en simulación: sí', flat)
                self.assertIn('Autorización médica asistencial: no existe', flat)
                self.assertIn('2026-12-05T19:30:03.123Z', flat)  # traceability kept
                self.assertIn('médico responsable', flat)  # declared role kept, labelled as declared
                self.assertIn('Rol declarado (no verificado)', flat)
                self.assertLess(flat.index('NO_GO_CLINICAL_RELEASE'), flat.index('Contexto clínico'))  # visible at the top

    def test_unreviewed_note_stays_blocked(self):
        # The existing gate is kept: no document without a recorded content review.
        note = note_with([('clinician_entry', 'Hb 12 g/dL', 'texto-libre:tests')], reviewed=False)
        for fmt in ('docx', 'pdf'):
            with self.subTest(fmt=fmt), self.assertRaisesRegex(ValueError, 'Clinician review is required'):
                export_note_bytes(note, fmt)

    def test_every_document_and_language_carries_the_banner(self):
        note = note_with([('clinician_entry', 'Hb 12 g/dL', 'texto-libre:tests')])
        note['discharge'] = {'report': 'Informe sintético.', 'instructions': 'Volver si empeora.', 'treatment': '',
                             'follow_up': '', 'warning_signs': ''}
        for document in ('full', 'professional', 'patient'):
            for fmt, text in both(note, document).items():
                with self.subTest(document=document, fmt=fmt):
                    self.assertIn('NO_GO_CLINICAL_RELEASE', text)
        report = pdf_text(export_note_bytes(note, 'pdf', 'professional-report'))
        self.assertIn('NO_GO_CLINICAL_RELEASE', report)
        self.assertNotIn('Revisión clínica: sí', squash(report))
        for language, needle in (('pt-PT', 'Autorização médica assistencial: não existe'),
                                 ('en', 'Real clinical authorization: none'), ('zh', 'NO_GO_CLINICAL_RELEASE')):
            text = squash(docx_text(export_note_bytes(note_with([('clinician_entry', 'Hb 12 g/dL', None)], language=language), 'docx')))
            with self.subTest(language=language):
                self.assertIn(needle, text)
                self.assertNotIn('Revisão clínica: sim', text)
                self.assertNotIn('Clinical review: yes', text)


class ExportProvenanceTests(unittest.TestCase):
    """HC-EXPORT-02."""

    def test_pasted_free_text_is_supplied_text_not_official_report(self):
        reports = [('clinician_entry', text, f'texto-libre:tests:{index}') for index, text in enumerate(CASE)]
        for fmt, text in both(note_with(reports)).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertNotIn('Informe oficial', flat)
                self.assertEqual(flat.count('Texto aportado en la nota (no es un informe oficial)'), 5)
                for literal in CASE:
                    self.assertIn(literal, flat)  # literal kept

    def test_unverified_external_record_is_not_official(self):
        for fmt, text in both(note_with([('external_record', 'Rx tórax sin infiltrado', 'integration:paste:radiology:1')])).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertNotIn('Informe oficial', flat)
                self.assertIn('Documento externo aportado (procedencia oficial no verificada)', flat)
                self.assertIn('integration:paste:radiology:1', flat)  # locator kept

    def test_declared_official_is_never_labelled_official_whatever_its_reference(self):
        # Antigravity 05/12 and Work 06/12: a producer-declared «official_report» is not accreditation, and a SHA-256
        # string is only a format (64 zeros, or the hash of the text itself, prove neither the original nor its origin).
        text_hash = 'sha256:' + hashlib.sha256('Rx tórax sin infiltrado'.encode()).hexdigest()
        for reference in (None, 'sha256:ab', 'integration:paste:radiology:1', 'sha256:' + 'z' * 64, 'sha256:' + '0' * 64, text_hash):
            for fmt, text in both(note_with([('official_report', 'Rx tórax sin infiltrado', reference)])).items():
                flat = squash(text)
                with self.subTest(reference=reference, fmt=fmt):
                    self.assertNotIn('Informe oficial', flat)
                    self.assertIn('Informe declarado oficial (procedencia no acreditada): Rx tórax sin infiltrado', flat)

    def test_declared_official_keeps_text_date_source_trace_and_review_state(self):
        # CIERRE TÉCNICO P1 tarea B: a valid-looking SHA-256 is not origin evidence; nothing else is dropped.
        note = note_with([('official_report', 'TC craneal: sin hallazgos agudos', 'sha256:' + 'ab' * 32)])
        note['complementary_tests']['imaging'][0]['time_label'] = '06/12 10:40'
        for fmt, text in both(note).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertIn('Informe declarado oficial (procedencia no acreditada): TC craneal: sin hallazgos agudos', flat)
                self.assertIn('Declarado informe oficial (no verificado)', flat)
                self.assertIn('06/12 10:40', flat)
                self.assertIn('sha256:' + 'ab' * 32, flat)
                self.assertIn('Revisión de contenido registrada en simulación: sí', flat)
                self.assertIn('Autorización médica asistencial: no existe', flat)
                self.assertNotIn('Informe oficial verificado', flat)
                self.assertNotIn('firma digital', flat.lower())

    def test_pending_ct_stays_pending(self):
        reports = [('clinician_entry', 'TC pendiente', 'texto-libre:tests'), ('clinician_entry', 'Rx tórax sin infiltrado', 'texto-libre:tests')]
        for fmt, text in both(note_with(reports)).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertIn('TC pendiente', flat)
                self.assertEqual(flat.count('Estado: pendiente; no consta realización ni resultado'), 1)


class ExportPendingContextTests(unittest.TestCase):
    """PR217 residual cases (order CIERRE EJECUTIVO P1, 06/12/2026): «pendiente» is read in context."""

    def export(self, text):
        return {fmt: squash(value) for fmt, value in both(note_with([('clinician_entry', text, 'texto-libre:tests')])).items()}

    def test_performed_ct_with_pending_control_is_not_pending_without_result(self):
        for fmt, flat in self.export('TC realizada, informe sin hallazgos; control pendiente').items():
            with self.subTest(fmt=fmt):
                self.assertIn('TC realizada, informe sin hallazgos; control pendiente', flat)
                self.assertNotIn('no consta realización ni resultado', flat)
                self.assertIn('Estado: realizada, con informe o resultado aportado; control, seguimiento o repetición posterior pendiente', flat)

    def test_no_longer_pending_is_not_pending_and_not_performed(self):
        for fmt, flat in self.export('TC ya no pendiente').items():
            with self.subTest(fmt=fmt):
                self.assertNotIn('Estado: pendiente', flat)
                self.assertNotIn('Estado: realizada', flat)
                self.assertIn('Estado: no determinado; ya no figura como pendiente y no consta realización ni resultado', flat)

    def test_existing_results_with_pending_repeat_keep_results(self):
        for fmt, flat in self.export('Na 134/139 mmol/L a las 10:15; pendiente de repetición').items():
            with self.subTest(fmt=fmt):
                self.assertIn('Na 134/139 mmol/L a las 10:15; pendiente de repetición', flat)
                self.assertNotIn('no consta realización ni resultado', flat)
                self.assertIn('control, seguimiento o repetición posterior pendiente', flat)

    def test_angio_ct_pending_execution_stays_pending(self):
        for fmt, flat in self.export('Angio-TC pendiente de realización').items():
            with self.subTest(fmt=fmt):
                self.assertIn('Estado: pendiente; no consta realización ni resultado', flat)
                self.assertNotIn('Estado: realizada', flat)

    def test_negated_performance_is_never_read_as_performed(self):
        # HC-EXPORT-STATUS-NEG (Work 06/12): a negated participle is not evidence of a performed study or a result.
        for literal in ('TC no realizada; pendiente de realización', 'TC não realizada; pendente de realização',
                        'CT not performed; pending', 'TAC não foi realizada, pendente', 'TC aún no realizada, pendiente'):
            for fmt, flat in self.export(literal).items():
                with self.subTest(literal=literal, fmt=fmt):
                    self.assertIn(squash(literal), flat)
                    self.assertIn('Estado: no realizada; pendiente de realización; no consta resultado', flat)
                    self.assertNotIn('Estado: realizada', flat)

    def test_report_pending_after_the_noun_is_report_pending(self):
        for literal in ('TC realizada; informe pendiente', 'TC realizada; pendiente de informe'):
            for fmt, flat in self.export(literal).items():
                with self.subTest(literal=literal, fmt=fmt):
                    self.assertIn('Estado: realizada; informe o resultado pendiente', flat)
                    self.assertNotIn('resultado aportado', flat)

    def test_negation_next_to_another_performed_study_stays_undetermined(self):
        for literal in ('TC no realizada; Rx realizada, sin hallazgos; TC pendiente',
                        'TAC não foi realizada; Rx efetuada, sem achados; TAC pendente',
                        'CT was not performed; X-ray done, no findings; CT pending'):
            for fmt, flat in self.export(literal).items():
                with self.subTest(literal=literal, fmt=fmt):
                    self.assertIn(squash(literal), flat)
                    self.assertIn('Estado: no determinado', flat)
                    self.assertNotIn('Estado: realizada', flat)
                    self.assertNotIn('Estado: pendiente', flat)

    def test_performed_without_result_never_claims_a_result(self):
        for fmt, flat in self.export('TC realizada; control pendiente').items():
            with self.subTest(fmt=fmt):
                self.assertIn('Estado: realizada; resultado no aportado en este texto; control o repetición posterior pendiente', flat)
                self.assertNotIn('con informe o resultado aportado', flat)
        for fmt, flat in self.export('Rx realizada; pendiente').items():
            with self.subTest(fmt=fmt):
                self.assertIn('Estado: no determinado', flat)

    def test_work_status_matrix_cierre_tecnico(self):
        # CIERRE TÉCNICO P1 (06/12): study status, report status and later controls are kept apart.
        matrix = (
            ('TC no realizada; pendiente de realización', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('TC não realizada; pendente de realização', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('CT not performed; pending', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('TC realizada; informe pendiente', 'Estado: realizada; informe o resultado pendiente'),
            ('TC realizada; pendiente de informe', 'Estado: realizada; informe o resultado pendiente'),
            ('TC ya no pendiente', 'Estado: no determinado; ya no figura como pendiente y no consta realización ni resultado'),
            ('TC realizada, informe sin hallazgos; control pendiente', 'Estado: realizada, con informe o resultado aportado; control, seguimiento o repetición posterior pendiente'),
            ('Angio-TC pendiente de realización', 'Estado: pendiente; no consta realización ni resultado'),
            ('TC no realizada', 'Estado: no realizada; no consta resultado'),
            ('TC ya no pendiente; realizada', 'Estado: realizada; resultado no aportado en este texto; no figura como pendiente'),
            ('TC ya no pendiente; realizada, sin hallazgos', 'Estado: realizada, con informe o resultado aportado; no figura como pendiente'),
        )
        for literal, expected in matrix:
            for fmt, flat in self.export(literal).items():
                with self.subTest(literal=literal, fmt=fmt):
                    self.assertIn(squash(literal), flat)
                    self.assertIn(expected, flat)
                    self.assertEqual(flat.count('Estado: '), 1)  # exactly one test status line

    def test_several_tests_in_one_sentence(self):
        cases = (
            ('Rx y TC pendientes', 'Estado: pendiente; no consta realización ni resultado'),
            ('Rx e TC pendentes', 'Estado: pendiente; no consta realización ni resultado'),
            ('X-ray and CT pending', 'Estado: pendiente; no consta realización ni resultado'),
            ('TC y Rx no realizadas; pendientes', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('TC e Rx não realizadas; pendentes', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('CT and X-ray not done; pending', 'Estado: no realizada; pendiente de realización; no consta resultado'),
            ('TC realizada; Rx pendiente', 'Estado: no determinado'),
            ('Rx realizada sin hallazgos y TC no realizada, pendiente', 'Estado: no determinado'),
            ('Rx efetuada sem achados e TAC não realizada, pendente', 'Estado: no determinado'),
            ('X-ray done, no findings, and CT not performed, pending', 'Estado: no determinado'),
        )
        for literal, expected in cases:
            for fmt, flat in self.export(literal).items():
                with self.subTest(literal=literal, fmt=fmt):
                    self.assertIn(squash(literal), flat)
                    self.assertIn(expected, flat)
                    self.assertNotIn('resultado aportado', flat)

    def test_text_without_pending_gets_no_status(self):
        for fmt, flat in self.export('Rx tórax sin infiltrado').items():
            with self.subTest(fmt=fmt):
                self.assertNotIn('Estado: pendiente', flat)
                self.assertNotIn('Estado: realizada', flat)
                self.assertNotIn('ya no figura', flat)


class ExportEditorialTests(unittest.TestCase):
    """HC-EXPORT-03."""

    def test_written_imaging_reports_are_grouped_by_their_own_modality(self):
        reports = [('clinician_entry', t, f'texto-libre:tests:{i}') for i, t in enumerate(CASE[2:])]
        reports.append(('clinician_entry', 'Gammagrafía sin hallazgos', 'texto-libre:tests:9'))
        flat = squash(docx_text(export_note_bytes(note_with(reports), 'docx')))
        for heading, literal in (('Radiografía (Rx)', 'Rx tórax sin infiltrado'), ('TC / RM', 'TC pendiente'),
                                 ('Ecografía / POCUS', 'POCUS sin derrame')):
            self.assertLess(flat.index(heading), flat.index(literal))
        self.assertLess(flat.index('Otra imagen'), flat.index('Gammagrafía sin hallazgos'))  # unknown stays unclassified
        self.assertEqual(flat.count('Otra imagen 1. Pruebas de la nota'), 1)  # one unclassified group only

    def test_technical_locators_leave_the_clinical_body_but_stay_traceable(self):
        note = note_with([('external_record', 'Rx tórax sin infiltrado', 'integration:paste:radiology:1')])
        for fmt, text in both(note).items():
            flat = squash(text)
            with self.subTest(fmt=fmt):
                self.assertNotIn('Registro externo aportado · integration', flat)
                self.assertIn('Trazabilidad de procedencia (localizadores técnicos)', flat)
                self.assertIn('Radiografía (Rx) 1: integration:paste:radiology:1', flat)

    def test_review_block_is_not_split_across_pages(self):
        reports = [('clinician_entry', f'Rx tórax control {i}: sin cambios respecto al previo.', f'texto-libre:tests:{i}')
                   for i in range(14)]
        reader = PdfReader(BytesIO(export_note_bytes(note_with(reports), 'pdf')))
        pages = [squash(page.extract_text() or '') for page in reader.pages]
        holder = [i for i, page in enumerate(pages) if 'Estado de revisión y privacidad' in page]
        self.assertEqual(len(holder), 1)
        self.assertIn('Los archivos clínicos originales no se incorporan', pages[holder[0]])
        self.assertIn('Autorización médica asistencial: no existe', pages[holder[0]])


if __name__ == '__main__':
    unittest.main()


A01_BLOCK = ('Discrepancia de sodio entre fuentes:',
             'Na 134 mmol/L a las 10:15 (fuente: analítica urgencias)',
             'Na 139 mmol/L a las 10:15 (fuente: gasometría venosa)',
             'Adenda: pendiente de repetición; no se reinterpreta.')


def discharge_note(report):
    note = note_with([], reviewed=True)
    note['discharge'] = {'report': report, 'instructions': '', 'treatment': '', 'follow_up': '', 'warning_signs': ''}
    return note


def pdf_pages(data):
    return [squash(page.extract_text() or '') for page in PdfReader(BytesIO(data)).pages]


class ExportA01LayoutTests(unittest.TestCase):
    """A01 (06/12/2026): the discrepancy block of the report is never split while it fits; DOCX keeps paragraphs."""

    def test_pdf_discrepancy_block_stays_on_one_page_wherever_it_falls(self):
        split_before = 0
        for filler in range(18, 32):
            report = '\n\n'.join([f'Línea previa {i}.' for i in range(filler)] + ['\n'.join(A01_BLOCK), 'Fin del informe.'])
            for document in ('professional-report', 'full'):
                pages = pdf_pages(export_note_bytes(discharge_note(report), 'pdf', document))
                holders = [index for index, page in enumerate(pages) if A01_BLOCK[0] in page]
                with self.subTest(filler=filler, document=document):
                    self.assertEqual(len(holders), 1)
                    for line in A01_BLOCK:
                        self.assertIn(squash(line), pages[holders[0]])
                if holders[0] > 0:
                    split_before += 1
        self.assertGreater(split_before, 0)  # the range really reaches a page boundary

    def test_pdf_block_longer_than_a_page_repeats_its_heading_and_hides_nothing(self):
        values = [f'Na {130 + i % 10} mmol/L a las 10:{i % 60:02d} (fuente {i})' for i in range(80)]
        report = '\n'.join([A01_BLOCK[0], *values, A01_BLOCK[3]])
        pages = pdf_pages(export_note_bytes(discharge_note(report), 'pdf', 'professional-report'))
        joined = ' '.join(pages)
        self.assertGreater(len(pages), 1)
        for value in values:
            self.assertIn(value, joined)
        self.assertIn('Discrepancia de sodio entre fuentes: (continuación)', pages[1])
        self.assertIn(A01_BLOCK[3], joined)

    def test_docx_keeps_one_paragraph_per_line_and_block_kept_together(self):
        report = 'Línea previa.\n\n' + '\n'.join(A01_BLOCK)
        data = export_note_bytes(discharge_note(report), 'docx', 'full')
        with zipfile.ZipFile(BytesIO(data)) as archive:
            xml = archive.read('word/document.xml').decode('utf-8')
        paragraphs = re.findall(r'<w:p>.*?</w:p>', xml, flags=re.S)
        texts = [''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)) for p in paragraphs]
        for line in A01_BLOCK:
            self.assertIn(line, texts)  # each line is its own paragraph, nothing flattened
        start = texts.index(A01_BLOCK[0])
        for offset in range(len(A01_BLOCK) - 1):
            self.assertIn('<w:keepNext/>', paragraphs[start + offset])
        self.assertNotIn('<w:keepNext/>', paragraphs[start + len(A01_BLOCK) - 1])
        self.assertNotIn('\n', ''.join(texts))

    def test_pdf_blocks_never_raise_layout_errors(self):
        # CI 06/12 (acute-medication export, 500): a block whose first part only fits without its spacing, or with one
        # line longer than a page, must still lay out, with all of its text.
        from clinical_note_exporter import export_sections_pdf
        import tempfile
        giant = 'Fuente: ' + ' '.join(f'palabra{i}' for i in range(2500))
        cases = {
            'giant-line': [('Informe', ['Discrepancia de sodio entre fuentes:\n' + giant])],
            'bottom-fit': [('Informe', ['\n\n'.join(f'Línea {i}.' for i in range(n)) + '\n\n' + '\n'.join(A01_BLOCK)]) for n in range(1)]
            + [('Informe', ['\n'.join(f'Fila {i} de una tabla larga' for i in range(150))])],
        }
        for n in range(20, 34):
            cases[f'filler-{n}'] = [('Informe', ['\n\n'.join(f'Línea {i}.' for i in range(n)) + '\n\n' + '\n'.join(A01_BLOCK)])]
        for name, sections in cases.items():
            with self.subTest(case=name), tempfile.TemporaryDirectory() as tmp:
                target = Path(tmp) / 'x.pdf'
                export_sections_pdf(sections, target)
                text = squash(' '.join(page.extract_text() or '' for page in PdfReader(str(target)).pages))
                if name == 'giant-line':
                    self.assertIn('palabra2499', text)
