"""Manual (joint) plan: source_refs carry only the server-verified catalog citations of the note version."""
import copy
import json
import sys
import unittest
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / 'scripts'), str(Path(__file__).resolve().parent)]
import therapeutic_plan_workflow as therapy
from test_therapeutic_plan_workflow import clean_note, add_manual_draft, complete_draft, review
from clinical_note_support import validate_for_export
from clinical_note_api import export_note_bytes
from canonical_references import catalog
from therapeutic_plan_sources import build_reference

REFS = [{'catalog': 'frequent', 'id': 'atsDuration'}, {'catalog': 'frequent', 'id': 'atsAbx'},
        {'catalog': 'frequent', 'id': 'paracetamol'}]


EXTENSION = {'granted_by': 'owner', 'granted_on': '2027-01-04', 'until': '2027-01-31', 'owner_response_literal': 'x',
             'evidence_reviewed': False, 'record': 'r', 'limitations': 'l'}


@contextmanager
def guide_clock(now, extensions=None):
    """Fixed clock and extension list: guide windows must not depend on the day the tests run."""
    with patch('canonical_references.load_extensions', return_value=extensions or {}), \
            patch('canonical_references.datetime', wraps=datetime) as clock:
        clock.now.return_value = now
        yield clock


def guide_due(key):
    from canonical_references import CATALOG_FILES
    path = json.loads(CATALOG_FILES['guide'].read_text(encoding='utf-8'))[key]
    return datetime.fromisoformat(path['checked']).replace(tzinfo=timezone.utc) + timedelta(days=path['days'])


def note_with(refs, age=45):
    note = clean_note(age)
    note['evidence_refs'] = copy.deepcopy(refs)
    return note


def every_guide_current():
    """One hour before the first guide window ends."""
    from canonical_references import GUIDE_TITLES
    return min(guide_due(key) for key in GUIDE_TITLES) - timedelta(hours=1)


class ManualPlanCatalogSourceRefs(unittest.TestCase):
    def setUp(self):
        clock = guide_clock(every_guide_current())
        clock.__enter__()
        self.addCleanup(clock.__exit__, None, None, None)

    def test_imp12_expired_after_review(self):
        limit = guide_due("potassium-emergencies")
        for key in ("potassium-emergencies", "link-42e6cd67a52a73"):
            note = review(complete_draft(add_manual_draft(note_with([{"catalog": "guide", "id": key}]))))
            history = copy.deepcopy(note)
            with guide_clock(limit - timedelta(seconds=1)) as clock:
                self.assertFalse(validate_for_export(note)["blocked"])
                clock.now.return_value = limit
                self.assertTrue(validate_for_export(note)["blocked"])
                for fmt in ("pdf", "docx", "json"):
                    with self.assertRaises(ValueError):
                        export_note_bytes(note, fmt)
            self.assertEqual(note, history)

    def test_owner_extension_keeps_the_export_open_and_says_so(self):
        from io import BytesIO
        from xml.etree import ElementTree
        from zipfile import ZipFile
        from pypdf import PdfReader
        from canonical_references import EXTENSION_NOTICES

        key = 'potassium-emergencies'
        checked = (guide_due(key) - timedelta(days=30)).date()
        granted, until = checked + timedelta(days=22), checked + timedelta(days=49)
        extension = {**EXTENSION, 'granted_on': granted.isoformat(), 'until': until.isoformat()}
        end = datetime(until.year, until.month, until.day, tzinfo=timezone.utc) + timedelta(days=1)
        notices = json.loads(EXTENSION_NOTICES.read_text(encoding='utf-8'))['notices']

        def texts(note):
            pdf = ''.join(page.extract_text() for page in PdfReader(BytesIO(export_note_bytes(note, 'pdf'))).pages)
            with ZipFile(BytesIO(export_note_bytes(note, 'docx'))) as z:
                doc = ''.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())
            return [''.join(text.split()) for text in (pdf, doc)]

        for ref in (key, 'link-42e6cd67a52a73'):
            note = review(complete_draft(add_manual_draft(note_with([{'catalog': 'guide', 'id': ref}]))))
            sentence = notices[note['language'].split('-')[0]]['text']
            expected = ''.join(f"[guide/{key}] {sentence}".replace('{checked}', checked.isoformat())
                               .replace('{until}', until.isoformat()).split())
            with self.subTest(ref=ref), guide_clock(guide_due(key) - timedelta(seconds=1), {key: extension}) as clock:
                for text in texts(note):
                    self.assertNotIn(expected, text)
                self.assertNotIn('evidence_extension_notices', json.loads(export_note_bytes(note, 'json')))
                for moment in (guide_due(key), end - timedelta(seconds=1)):
                    clock.now.return_value = moment
                    self.assertFalse(validate_for_export(note)['blocked'])
                    for text in texts(note):
                        self.assertEqual(text.count(expected), 1)
                    line, = json.loads(export_note_bytes(note, 'json'))['evidence_extension_notices']
                    self.assertEqual(''.join(line.split()), expected)
                clock.now.return_value = end
                self.assertTrue(validate_for_export(note)['blocked'])
        note = review(complete_draft(add_manual_draft(note_with([{'catalog': 'guide', 'id': key}]))))
        for bad in ({**extension, 'evidence_reviewed': True}, {**extension, 'granted_by': None},
                    {**extension, 'granted_on': (guide_due(key) + timedelta(days=1)).date().isoformat()}):
            with self.subTest(bad=bad), guide_clock(guide_due(key), {key: bad}):
                self.assertTrue(validate_for_export(note)['blocked'])
        with guide_clock(guide_due(key), {'cns-infection': extension}):
            self.assertTrue(validate_for_export(note)['blocked'])

    def test_owner_extension_export_in_every_active_language(self):
        """PDF, DOCX and JSON of a note in each active language: notice in that language, block when it ends."""
        from io import BytesIO
        from xml.etree import ElementTree
        from zipfile import ZipFile
        from pypdf import PdfReader
        from canonical_references import EXTENSION_NOTICES, ROOT
        key = 'tension-pneumothorax'
        due = guide_due(key)
        checked, until = (due - timedelta(days=30)).date().isoformat(), (due + timedelta(days=19)).date().isoformat()
        extension = {**EXTENSION, 'granted_on': (due - timedelta(days=8)).date().isoformat(), 'until': until}
        notices = json.loads(EXTENSION_NOTICES.read_text(encoding='utf-8'))['notices']
        for item in json.loads((ROOT / 'app/src/i18n/locales/languages.json').read_text(encoding='utf-8')):
            code = item['code']
            draft = note_with([{'catalog': 'guide', 'id': key}])
            draft['language'] = {'es': 'es-ES', 'pt': 'pt-PT'}.get(code, code)
            with self.subTest(language=code):
                note = review(complete_draft(add_manual_draft(draft)))
                expected = f"[guide/{key}] {notices[code]['text']}".replace('{checked}', checked).replace('{until}', until)
                with guide_clock(due, {key: extension}) as clock:
                    self.assertEqual(json.loads(export_note_bytes(note, 'json'))['evidence_extension_notices'], [expected])
                    with ZipFile(BytesIO(export_note_bytes(note, 'docx'))) as z:
                        document = ''.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())
                    self.assertEqual(document.count(expected), 1)
                    pdf = ''.join(page.extract_text() for page in PdfReader(BytesIO(export_note_bytes(note, 'pdf'))).pages)
                    # Dates are the figures of the notice: both must survive shaping and right-to-left order.
                    for day in (checked, until):
                        self.assertIn(day, ''.join(pdf.split()))
                    clock.now.return_value = due + timedelta(days=20)
                    for fmt in ('pdf', 'docx', 'json'):
                        with self.assertRaises(ValueError):
                            export_note_bytes(note, fmt)

    def test_json_notice_does_not_need_a_structured_plan(self):
        key = 'tension-pneumothorax'
        due = guide_due(key)
        extension = {**EXTENSION, 'granted_on': (due - timedelta(days=8)).date().isoformat(),
                     'until': (due + timedelta(days=19)).date().isoformat()}
        note = note_with([{'catalog': 'guide', 'id': key}])
        self.assertIsNone(note.get('therapeutic_plan'))
        with guide_clock(due, {key: extension}):
            line, = therapy.export_payload(note)['evidence_extension_notices']
            self.assertIn(extension['until'], line)
            self.assertNotIn('evidence_extension_notices', therapy.export_payload(note_with(REFS)))
        with guide_clock(due - timedelta(seconds=1), {key: extension}):
            self.assertNotIn('evidence_extension_notices', therapy.export_payload(note))

    def test_extension_notice_exists_in_every_active_language(self):
        from canonical_references import EXTENSION_NOTICES, ROOT, _extension_notices
        languages = [item['code'] for item in json.loads(
            (ROOT / 'app/src/i18n/locales/languages.json').read_text(encoding='utf-8'))]
        notices = json.loads(EXTENSION_NOTICES.read_text(encoding='utf-8'))['notices']
        self.assertEqual(set(notices), set(languages))
        for code, item in notices.items():
            with self.subTest(language=code):
                self.assertEqual((item['text'].count('{checked}'), item['text'].count('{until}')), (1, 1))
                self.assertIn(item['review'], ('maintained', 'machine_draft_unreviewed'))
        # The PDF only keeps the order of a date in right-to-left text inside parentheses (clinical_note_shaping).
        for field in ('({checked})', '({until})'):
            self.assertIn(field, notices['ar']['text'])
        key = 'potassium-emergencies'
        due = guide_due(key)
        extension = {**EXTENSION, 'granted_on': (due - timedelta(days=8)).date().isoformat(),
                     'until': (due + timedelta(days=19)).date().isoformat()}
        with guide_clock(due, {key: extension}):
            for tag, code in (('es-ES', 'es'), ('pt-PT', 'pt'), ('en', 'en'), ('ar', 'ar')):
                line, = _extension_notices({key}, tag, due)
                self.assertIn(notices[code]['text'].split('{')[0].strip(), line)
                self.assertIn(extension['until'], line)

    def test_imp12_guide_citations_export_in_pdf_and_docx(self):
        from io import BytesIO
        from xml.etree import ElementTree
        from zipfile import ZipFile
        from pypdf import PdfReader
        from canonical_references import GUIDE_LINKS, GUIDE_TITLES

        links = json.loads(GUIDE_LINKS.read_text(encoding='utf-8'))
        entries = catalog()['guide']['entries']
        self.assertEqual(len(GUIDE_TITLES), 8)
        for key in GUIDE_TITLES:
            with self.subTest(guide=key), guide_clock(guide_due(key) - timedelta(hours=1)):
                ids = [key] + ['link-' + row[0] for row in links.get(key, [])]
                refs = [{'catalog': 'guide', 'id': name} for name in ids]
                note = review(complete_draft(add_manual_draft(note_with(refs))))
                self.assertFalse(validate_for_export(note)['blocked'])
                sources = note['therapeutic_plan']['source_refs']
                self.assertEqual([s['module_id'] for s in sources], ['guide/' + name for name in ids])
                self.assertTrue(sources[0]['path'].endswith('/decisionPaths.json'))
                self.assertTrue(all(s['path'].endswith('/evidenceLinks.json') for s in sources[1:]))
                pdf = PdfReader(BytesIO(export_note_bytes(note, 'pdf')))
                pdf_text = ''.join(page.extract_text() for page in pdf.pages)
                with ZipFile(BytesIO(export_note_bytes(note, 'docx'))) as z:
                    doc_text = ''.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())
                for rendered in (pdf_text, doc_text):
                    for name in ids:
                        self.assertIn('[guide/' + name + ']', rendered)
                        self.assertIn(entries[name]['url'], ''.join(rendered.split()))
                        self.assertIn(entries[name]['sha256'][:12], rendered)

    def test_imp12_does_not_admit_an_unlisted_guide_or_client_url(self):
        from canonical_references import resolve
        unknown = [{'catalog': 'guide', 'id': 'sepsis-shock'}]
        self.assertEqual(resolve(unknown)[0]['status'], 'not_verifiable')
        self.assertEqual(build_reference(None, 'adult', unknown)['source_refs'], [])
        refs = [{'catalog': 'guide', 'id': 'cns-infection'}]
        self.assertEqual(build_reference(None, 'pediatric', refs)['source_refs'], [])
        forged = note_with([{**refs[0], 'url': 'https://evil.example/'}])
        self.assertTrue(validate_for_export(forged)['blocked'])
        note = review(complete_draft(add_manual_draft(note_with(refs))))
        note['evidence_refs'][0]['id'] = 'upper-gi-bleeding'
        self.assertTrue(validate_for_export(note)['blocked'])
        for fmt in ('pdf', 'docx'):
            with self.assertRaises(ValueError):
                export_note_bytes(note, fmt)
            with self.assertRaises(ValueError):
                export_note_bytes(forged, fmt)

    def test_verified_refs_become_signed_source_refs_in_order(self):
        plan = add_manual_draft(note_with(REFS))['therapeutic_plan']
        entries = catalog()['frequent']['entries']
        self.assertEqual(plan['source_refs'], [
            {'module_id': f'frequent/{key}', 'path': 'app/src/treatment-plans/frequentEvidence.json',
             'sha256': entries[key]['sha256'], 'language': 'original'} for key in ('atsDuration', 'atsAbx', 'paracetamol')])
        self.assertEqual(plan['reference_text'], '')
        self.assertIn('server-verified catalog citations', plan['missing_requirements'][1])
        self.assertIn('No canonical module was selected', plan['missing_requirements'][0])

    def test_not_verifiable_and_rejected_refs_are_left_out(self):
        refs = REFS[:1] + [{'catalog': 'frequent', 'id': 'noSuchEntry'}, {'catalog': 'frequent', 'id': 'https://evil.example/x'}]
        self.assertEqual(build_reference(None, 'adult', refs)['source_refs'][0]['module_id'], 'frequent/atsDuration')
        self.assertEqual(len(build_reference(None, 'adult', refs)['source_refs']), 1)

    def test_no_refs_or_pediatric_population_keeps_empty_source_refs(self):
        self.assertEqual(add_manual_draft(clean_note())['therapeutic_plan']['source_refs'], [])
        self.assertEqual(add_manual_draft(note_with(REFS, age=5))['therapeutic_plan']['source_refs'], [])

    def test_reviewed_joint_plan_exports_source_refs_in_all_formats(self):
        note = review(complete_draft(add_manual_draft(note_with(REFS))))
        self.assertFalse(validate_for_export(note)['blocked'])
        exported = __import__('json').loads(export_note_bytes(note, 'json'))
        self.assertEqual([s['module_id'] for s in exported['therapeutic_plan']['source_refs']],
                         ['frequent/atsDuration', 'frequent/atsAbx', 'frequent/paracetamol'])
        trace = therapy.export_sections(note)[-1][1]
        self.assertTrue(any(line.startswith('frequent/atsAbx | app/src/treatment-plans/frequentEvidence.json | SHA-256 ') for line in trace))
        for fmt in ('pdf', 'docx'):
            self.assertTrue(export_note_bytes(note, fmt))

    def test_changed_refs_or_forged_source_refs_invalidate_the_draft(self):
        note = review(complete_draft(add_manual_draft(note_with(REFS))))
        changed = copy.deepcopy(note)
        changed['evidence_refs'] = REFS[:2]
        self.assertTrue(validate_for_export(changed)['blocked'])
        forged = copy.deepcopy(note)
        forged['therapeutic_plan']['source_refs'] = forged['therapeutic_plan']['source_refs'][:1]
        self.assertTrue(validate_for_export(forged)['blocked'])

    def test_changed_catalog_entry_invalidates_and_regeneration_recovers(self):
        note = review(complete_draft(add_manual_draft(note_with(REFS))))
        changed = copy.deepcopy(catalog())
        changed['frequent']['entries']['atsAbx'].update(title='SYNTHETIC_NEW_SOURCE', sha256='f' * 64)
        with patch('canonical_references.catalog', return_value=changed):
            self.assertTrue(validate_for_export(note)['blocked'])
            refreshed = review(complete_draft(add_manual_draft(note_with(REFS))))
            self.assertEqual(refreshed['therapeutic_plan']['source_refs'][1]['sha256'], 'f' * 64)
            self.assertFalse(validate_for_export(refreshed)['blocked'])


if __name__ == '__main__':
    unittest.main()
