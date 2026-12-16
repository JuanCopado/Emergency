"""Verify downloaded documents from app/scripts/check-guide-exports.mjs. Requires clinical/requirements-test.txt."""
import json
import re
import sys
import unicodedata
from pathlib import Path
from zipfile import ZipFile

from defusedxml import ElementTree as ET
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]


def norm(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text)).replace('\xad', '')


def body(path, lang):
    if path.suffix == '.docx':
        with ZipFile(path) as archive:
            doc = ET.fromstring(archive.read('word/document.xml'), forbid_dtd=True)
            if lang == 'ar':
                assert doc.find('.//{*}bidi') is not None, path
            return norm(''.join(n.text or '' for n in doc.iter() if n.tag.endswith('}t')))
    pages = PdfReader(path).pages
    text = ''.join(p.extract_text() for p in pages)
    if lang in ('ar', 'hi', 'ko'):
        logical = [bytes.fromhex(h.decode()).decode('utf-16-be') for page in pages
                   for h in re.findall(rb'/ActualText <FEFF([0-9a-fA-F]+)>', page.get_contents().get_data())]
        assert logical, path
        if lang != 'ko':
            text = ''.join(logical) + text
    return norm(text)


def verify(root):
    if not __debug__:
        raise RuntimeError('Checks require Python assertions')
    labels = json.loads((ROOT / 'clinical/qa/document-labels.json').read_bytes())
    langs = {x['code'] for x in json.loads((ROOT / 'app/src/i18n/locales/languages.json').read_bytes())}
    run = json.loads((root / 'run.json').read_bytes())
    rows = run['results']
    assert run['ids'] and len(rows) == len(run['ids']) * len(langs)
    assert {(r['id'], r['code']) for r in rows} == {(k, lang) for k in run['ids'] for lang in langs}
    guides = ROOT / 'app/src/clinical-guides'
    links = json.loads((guides / 'evidenceLinks.json').read_bytes())
    paths = json.loads((guides / 'decisionPaths.json').read_bytes())
    episodes, reviewed = {}, {}
    for key in run['ids']:
        translations = ROOT / 'app/src/clinical-guides/clinicalTranslations' / (key + '.json')
        guide = json.loads(translations.read_bytes())
        locales = guide['locales']
        assert guide['guideId'] == key and set(locales) == langs - {guide['sourceLanguage']}, key
        sources = None
        for lang, data in locales.items():
            assert data['review'] == 'machine_draft_unreviewed' and not data.get('reviewedBy'), (key, lang)
            blocks = data['blocks']
            assert blocks and all(block['text'].strip() for block in blocks), (key, lang)
            keys = [block['source'] for block in blocks]
            if sources is None:
                sources = keys
            assert sources == keys, (key, lang)
        print('Drafts', key, len(locales), sum(len(v['blocks']) for v in locales.values()))
    for row in rows:
        key, lang = row['id'], row['code']
        name = key + '-' + lang
        doc = json.loads((root / (name + '.json')).read_bytes())
        eid = doc['encounter']['encounter_id']
        assert eid and episodes.setdefault(key, eid) == eid == row['encounter'], name
        refs = doc['evidence_references_resolved']
        assert refs and all(r['status'] == 'verified' and r['revision'] and
                            re.fullmatch('[0-9a-f]{64}', r['sha256']) for r in refs), name
        assert [(r['catalog'], r['id']) for r in refs] == [
            (r['catalog'], r['id']) for r in doc['evidence_refs']], name
        # A branch may cite only specific documents rather than the umbrella guide.
        allowed = {'link-' + uid: url for uid, url, *_ in links.get(key, [])}
        allowed[key] = paths[key]['reference']
        assert all(r['catalog'] == 'guide' and r['id'] in allowed and
                   r['url'] == allowed[r['id']] for r in refs), name
        plan = doc['therapeutic_plan']
        copy = labels[lang]
        assert plan['diagnosis']['label'].startswith(copy['partial']), name
        for field in ('monitoring', 'reassessment', 'disposition'):
            assert plan['sections'][field] == copy['projection'][field], name
        assert plan['sections']['initial_actions'].endswith(copy['projection']['simulation']), name
        med = plan['sections']['medications']
        assert med.count('Revisión de acciones') == 1 and doc['discharge']['report'].count(med) == 1, name
        notice = ('Propuesta parcial original en español [es].' if lang == 'es' else
                  'Original: ES | Translation: pending | Target: ' + lang)
        assert notice in med and 'Destino y seguimiento' in med, name
        payload = (med[med.index('Revisión de acciones'):], refs)
        assert reviewed.setdefault(key, payload) == payload, name
        patient = doc['discharge']['instructions']
        assert patient, name
        for ext in ('.pdf', '.docx'):
            for mode in ('', '-patient', '-professional'):
                path = root / (name + mode + ext)
                text = body(path, lang)
                assert (norm(patient) in text) == (mode != '-professional'), path
                if mode == '-patient':
                    assert norm('Revisión de acciones') not in text and norm('Simulación ' + key) not in text, path
                    continue
                assert norm('Simulación ' + key) in text, path
                if not mode:
                    assert norm(row['marker']) in text, path
                assert text.count(norm(copy['partial'] + ' ' + copy['scope'])) == 1, path
                if lang != 'es':
                    for phrase in labels['es']['projection'].values():
                        assert norm(phrase) not in text, path
                fixed = [copy['projection'][k] for k in ('simulation', 'monitoring', 'reassessment', 'disposition')]
                for line in med.splitlines() + [r['url'] for r in refs] + fixed:
                    assert norm(line) in text, (path, line[:80])
        print('Verified', name, len(refs), row['stale'])
    assert len(episodes) == len(set(episodes.values())) == len(run['ids'])
    print('Verified', len(rows), 'cases', len(rows) * 7, 'exports', run['head'])


if __name__ == '__main__':
    verify(Path(sys.argv[1]))
