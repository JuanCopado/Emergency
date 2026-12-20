import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from acute_medication_api import _lines, catalog, calculate_request, export_request


def request(regimen, **inputs):
    return {'regimen_id': regimen, 'source_revision': catalog()['source_revision'], 'inputs': {
        'population': 'adult', 'route': 'IV', 'indication_confirmed': True,
        'allergy_contraindication_present': False, 'interaction_reviewed': True,
        'monitoring_ready': True, 'local_protocol_verified': True,
        'concentration': 50, 'product_verified': True, **inputs,
    }}


class AmiodaroneFlow(unittest.TestCase):
    def test_oversized_json_integer_is_a_gate_not_an_unhandled_exception(self):
        data = calculate_request(request('amiodarone-arrest-third', shock_count=3, concentration=10**400))
        self.assertTrue(data['blocked'])
        self.assertNotIn('result', data)

    def test_oversized_export_value_is_rejected_without_overflow(self):
        payload = request('amiodarone-arrest-third', shock_count=3)
        result = calculate_request(payload)['result']
        result['dose'] = 10**400
        with self.assertRaises(ValueError):
            export_request({'format':'json', 'calculation':payload, 'expected_result':result, 'confirmed':True})

    def test_distinct_indications_and_source_preparation_limits(self):
        for rid, extra, dose, volume in [
            ('amiodarone-arrest-third', {'shock_count': 3}, 300, 6),
            ('amiodarone-arrest-fifth', {'shock_count': 5, 'prior_300mg_given': True}, 150, 3),
            ('amiodarone-failed-cardioversion', {'failed_cardioversion_unstable': True, 'duration_min': 20}, 300, 6),
            ('amiodarone-maintenance', {'loading_pathway_confirmed': True}, 900, 18),
        ]:
            with self.subTest(rid=rid):
                data = calculate_request(request(rid, **extra))
                self.assertFalse(data['blocked'])
                self.assertEqual(data['result']['dose'], dose)
                self.assertEqual(data['result']['dose_unit'], 'mg')
                self.assertEqual(data['result']['withdrawal_ml'], volume)
                self.assertIsNone(data['result']['administration_volume_ml'])
                self.assertIsNone(data['result']['pump_ml_h'])
                self.assertTrue(data['result']['limitations'])
                self.assertEqual(data['result']['clinical_status'], 'CLINICALLY_PENDING')

    def test_gates_and_no_safe_fallback(self):
        for update in [{'shock_count': 2}, {'concentration': 0}, {'concentration': 0.1},
                       {'route': 'IM'}, {'population': 'pediatric'},
                       {'allergy_contraindication_present': True}, {'product_verified': False},
                       {'interaction_reviewed': False}, {'monitoring_ready': False},
                       {'shock_count': float('nan')}, {'concentration': float('inf')}]:
            with self.subTest(update=update):
                data = calculate_request(request('amiodarone-arrest-third', shock_count=3, **update) if 'shock_count' not in update else request('amiodarone-arrest-third', **update))
                self.assertTrue(data['blocked'])
                self.assertNotIn('result', data)
        data = calculate_request(request('amiodarone-failed-cardioversion', failed_cardioversion_unstable=True, duration_min=21))
        self.assertTrue(data['blocked'])

    def test_stale_revision_unknown_indication_and_fields(self):
        payload = request('amiodarone-arrest-third', shock_count=3)
        for altered in [{**payload, 'source_revision': 'stale'}, {**payload, 'regimen_id': 'amiodarone-af-unmodeled'}, {**payload, 'inputs': {**payload['inputs'], 'dose': 600}}]:
            with self.assertRaises(ValueError): calculate_request(altered)

    def test_export_requires_confirmation_and_complete_result_fidelity(self):
        payload = request('amiodarone-arrest-third', shock_count=3)
        calculated = calculate_request(payload)
        body = {'calculation': payload, 'expected_result': calculated['result'], 'format': 'json', 'confirmed': True}
        import base64, json
        report = json.loads(base64.b64decode(export_request(body)['content_base64']))
        self.assertEqual(report['snapshot']['result'], calculated['result'])
        for bad in [{**body, 'confirmed': False}, {**body, 'expected_result': {**body['expected_result'], 'dose': 150}}]:
            with self.assertRaises(ValueError): export_request(bad)
        blocked = copy.deepcopy(payload); blocked['inputs']['route'] = 'IM'
        with self.assertRaises(ValueError): export_request({**body, 'calculation': blocked})

    def test_browser_json_number_roundtrip_keeps_export_faithful(self):
        payload = request('amiodarone-arrest-third', shock_count=3)
        result = calculate_request(payload)['result']
        result['withdrawal_ml'] = 6  # JSON.stringify sends 6, not Python's 6.0.
        body = {'calculation': payload, 'expected_result': result, 'format': 'json', 'confirmed': True}
        self.assertEqual(export_request(body)['mime_type'], 'application/json')
        result['withdrawal_ml'] = 6.01
        with self.assertRaises(ValueError): export_request(body)

    def test_docx_preserves_every_report_section_including_release_warning(self):
        import base64, io, zipfile
        from xml.etree import ElementTree
        payload = request('amiodarone-arrest-third', shock_count=3)
        data = calculate_request(payload)
        exported = export_request({'calculation': payload, 'expected_result': data['result'], 'format': 'docx', 'confirmed': True})
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(exported['content_base64']))) as document:
            xml = ElementTree.fromstring(document.read('word/document.xml'))
        text = '\n'.join(n.text or '' for n in xml.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t'))
        for title, paragraphs in data['report']['sections']:
            for value in [title, *paragraphs]: self.assertIn(value, text)


    def test_language_notice_is_persisted_in_report_and_every_export(self):
        import base64, io, json, zipfile
        from acute_medication_api import REPORT_LANGUAGE_NOTICE
        from pypdf import PdfReader
        payload = request('amiodarone-arrest-third', shock_count=3)
        data = calculate_request(payload)
        status = dict(data['report']['sections'])['Estado del documento']
        self.assertIn(REPORT_LANGUAGE_NOTICE, status)
        self.assertIn('TRADUCCIÓN CLÍNICA PENDIENTE; no es una traducción', REPORT_LANGUAGE_NOTICE)
        def export(fmt):
            out = export_request({'calculation': payload, 'expected_result': data['result'], 'format': fmt, 'confirmed': True})
            return base64.b64decode(out['content_base64'])
        self.assertIn(REPORT_LANGUAGE_NOTICE, json.loads(export('json'))['sections'][1][1])
        with zipfile.ZipFile(io.BytesIO(export('docx'))) as document:
            self.assertIn('TRADUCCIÓN CLÍNICA PENDIENTE', document.read('word/document.xml').decode('utf-8'))
        pdf = ' '.join(page.extract_text() or '' for page in PdfReader(io.BytesIO(export('pdf'))).pages)
        self.assertIn('TRADUCCIÓN CLÍNICA PENDIENTE', ' '.join(pdf.split()))
        # The notice adds no dose, guard or source: the clinical result is unchanged.
        self.assertNotIn(REPORT_LANGUAGE_NOTICE, json.dumps(data['result'], ensure_ascii=False))


class HumanReportC22v4(unittest.TestCase):
    """C22 v4: human document separated from the audit record; nothing clinical altered."""

    def setUp(self):
        import base64, io, zipfile
        from pypdf import PdfReader
        self.payload = request('amiodarone-arrest-third', shock_count=3)
        self.data = calculate_request(self.payload)
        def export(fmt):
            out = export_request({'calculation': self.payload, 'expected_result': self.data['result'], 'format': fmt, 'confirmed': True})
            return base64.b64decode(out['content_base64'])
        self.pdf_pages = [' '.join((p.extract_text() or '').split()) for p in PdfReader(io.BytesIO(export('pdf'))).pages]
        with zipfile.ZipFile(io.BytesIO(export('docx'))) as z:
            self.docx = z.read('word/document.xml').decode('utf-8')
            self.docx_header = z.read('word/header1.xml').decode('utf-8') if 'word/header1.xml' in z.namelist() else ''
        self.json = export('json')
        self.lines = [p for _, ps in self.data['report']['sections'] for p in ps]
        self.text = '\n'.join(self.lines)

    def test_source_block_is_printed_once_in_report_pdf_and_docx(self):
        marker = 'Amiodarone for refractory VF/pVT: 300 mg IV'
        self.assertEqual(self.text.count(marker), 1)
        self.assertEqual(' '.join(self.pdf_pages).count(marker), 1)
        self.assertEqual(self.docx.count(marker), 1)

    def test_no_null_or_technical_field_dump_in_the_human_document(self):
        for bad in ('null', 'None', 'source.evidence', 'source.localization', 'inputs.', 'dose_unit:', 'concentration.role'):
            self.assertNotIn(bad, self.text, bad)
            self.assertNotIn(bad, ' '.join(self.pdf_pages), bad)

    def test_clinical_values_are_kept_and_result_unchanged(self):
        result = self.data['result']
        self.assertEqual((result['dose'], result['dose_unit'], result['withdrawal_ml']), (300, 'mg', 6.0))
        for value in ('Dosis: 300 mg', 'Volumen extraído del producto (mL): 6', result['administration'], *result['limitations']):
            self.assertIn(value, self.text)
        self.assertEqual(self.data['report']['snapshot']['result'], result)
        import json
        self.assertEqual(json.loads(self.json)['snapshot']['result']['monitoring_and_warnings'], result['source']['body'])

    def test_evidence_status_is_not_presented_as_approval(self):
        self.assertIn('No equivale a aprobación de este cálculo', self.text)

    def test_audit_annex_traces_the_full_record(self):
        import hashlib, json
        sections = dict(self.data['report']['sections'])
        audit = '\n'.join(sections['Registro técnico de auditoría'])
        fingerprint = hashlib.sha256(json.dumps(self.data['report']['snapshot'], ensure_ascii=False, sort_keys=True).encode()).hexdigest()
        self.assertIn(fingerprint, audit)
        self.assertIn('amiodarone-arrest-third', audit)
        self.assertIn('Cardiovascular modules', audit)

    def test_draft_header_on_every_pdf_page_and_in_docx_header(self):
        from acute_medication_api import REPORT_RUNNING_HEADER
        self.assertGreaterEqual(len(self.pdf_pages), 2)
        for page in self.pdf_pages:
            self.assertTrue(page.startswith(REPORT_RUNNING_HEADER), page[:120])
        self.assertIn(REPORT_RUNNING_HEADER, self.docx_header)

    def test_pdf_and_docx_carry_every_report_line(self):
        # A paragraph may cross a page break: drop each page's running header and page number first.
        import re
        from acute_medication_api import REPORT_RUNNING_HEADER
        bodies = [re.sub(r'^\s*\d+\s*', '', p[len(REPORT_RUNNING_HEADER):]) if p.startswith(REPORT_RUNNING_HEADER) else p
                  for p in self.pdf_pages]
        pdf = ''.join(''.join(bodies).split())
        for line in self.lines:
            for piece in line.split('\n'):
                if piece.strip():
                    self.assertIn(''.join(piece.split()), pdf, piece[:80])


class RunningHeaderC22v4(unittest.TestCase):
    def test_browser_print_header_is_the_same_backend_string_as_pdf_and_docx(self):
        from acute_medication_api import REPORT_RUNNING_HEADER
        data = calculate_request(request('amiodarone-arrest-third', shock_count=3))
        self.assertEqual(data['report']['running_header'], REPORT_RUNNING_HEADER)
        self.assertIn('BORRADOR NO VALIDADO', REPORT_RUNNING_HEADER)
        self.assertIn('no es una orden médica', REPORT_RUNNING_HEADER)


class DecisionReportC22v4(unittest.TestCase):
    def test_structured_decision_is_in_clinical_words_and_keeps_the_no_anaesthesia_statement(self):
        from test_acute_reviewed_status import REFRACTORY_INPUTS
        payload = {'regimen_id': 'status-refractory', 'source_revision': catalog()['source_revision'], 'inputs': REFRACTORY_INPUTS}
        data = calculate_request(payload)
        text = '\n'.join(p for _, ps in data['report']['sections'] for p in ps)
        self.assertIn('Tratamiento anestésico autorizado por este flujo: No', text)
        self.assertIn('Situación actual: Persisten las convulsiones', text)
        human = '\n'.join(p for h, ps in data['report']['sections'] if h not in ('Registro técnico de auditoría',) and 'texto de la fuente' not in h for p in ps)
        for bad in ('stage:', 'anaesthetic_treatment_authorized', 'null', 'None', 'refractory_status_supported'):
            self.assertNotIn(bad, human)
        self.assertNotIn('Vía', dict(data['report']['sections']).get('No especificado en la fuente · requiere verificación profesional', [''])[0])
        self.assertEqual(data['report']['snapshot']['result']['decision_support']['anaesthetic_treatment_authorized'], False)
        audit = dict(data['report']['sections'])['Registro técnico de auditoría']
        review = data['result']['source']['contract_review']
        self.assertTrue(any(review['sha256'] in line and review['path'] in line for line in audit))
        self.assertNotIn(review['body'][:200], text)


class SourceBoundFlowCases(unittest.TestCase):
    def test_acute_report_prose_preserves_raw_snapshot_and_clinical_payload(self):
        result = calculate_request(request('amiodarone-arrest-third', shock_count=3))
        original = result['result']['source']['body']
        self.assertIn('**Amiodarone for refractory VF/pVT:**', original)
        self.assertEqual(result['report']['snapshot']['result']['source']['body'], original)
        displayed = '\n'.join(p for _, paragraphs in result['report']['sections'] for p in paragraphs)
        self.assertIn('• Amiodarone for refractory VF/pVT: 300 mg IV', displayed)
        self.assertNotIn('**Amiodarone for refractory VF/pVT:**', displayed)
        self.assertIn('Dosis: 300 mg', displayed)

    def test_only_known_source_prose_is_formatted(self):
        source = '# Source\n- **Dose:** ≤ 0.5 mg/kg/min; **never** double.\n'
        protected = ('~~~text\n- **literal fenced**\n~~~\n'
                     '    - **indented**\n- `code **inside**`\n[title](url)\n'
                     '| **table** | text |\n\\**escaped**\n***nested***\n2**3**4\n**unpaired')
        literal = source + protected
        displayed = ('Source\n• Dose: ≤ 0.5 mg/kg/min; never double.\n'
                     + protected.replace('- `code **inside**`', '• `code **inside**`')
                     .replace('| **table** |', '| table |'))
        for field in ('source.body', 'source.preamble', 'source.contract_review.body', 'monitoring_and_warnings'):
            self.assertEqual(_lines(literal, field), [field + ': ' + displayed])
        self.assertEqual(_lines(literal, 'inputs.note'), ['inputs.note: ' + literal])

    def test_source_emphasis_next_to_numbers_and_mixed_literals(self):
        source = ('- **Bolus:**150mL over20min.\n'
                  '- **Preparation:** `V20 = Vfinal x (3 - 0.9) / (20 - 0.9)`; **3.001% w/v**.\n'
                  '- **Evidence:** [source](https://example.test/path); `2**3**4`.\n'
                  '| Drug | **5 g IV = 2 × 2.5 g** |\n')
        expected = ('• Bolus:150mL over20min.\n'
                    '• Preparation: `V20 = Vfinal x (3 - 0.9) / (20 - 0.9)`; 3.001% w/v.\n'
                    '• Evidence: [source](https://example.test/path); `2**3**4`.\n'
                    '| Drug | 5 g IV = 2 × 2.5 g |\n')
        self.assertEqual(_lines(source, 'source.body'), ['source.body: ' + expected])
        self.assertEqual(_lines(source, 'inputs.note'), ['inputs.note: ' + source])

    def test_source_reference_targets_are_literal(self):
        source = ('- **Evidence:** [**trial**](https://example.test/**name**/path)\n'
                  '[source](../references/**literal**.md) https://example.test/**raw**\n'
                  '[source](../refs/(part)/**name**.md) https://example.test/(part)/**name**/path\n')
        expected = ('• Evidence: [trial](https://example.test/**name**/path)\n'
                    '[source](../references/**literal**.md) https://example.test/**raw**\n'
                  '[source](../refs/(part)/**name**.md) https://example.test/(part)/**name**/path\n')
        self.assertEqual(_lines(source, 'source.body'), ['source.body: ' + expected])

    def test_source_fence_delimiters_preserve_literal_blocks(self):
        # Ordinary source fragments: short/mixed/suffixed fences must not close
        # the block, while a longer matching fence with whitespace does.
        for opening, nonclosers, closing in (
                ('```python', ['``', '~~~', '```suffix'], '````  '),
                ('   ~~~~text', ['~~~', '````', '~~~~suffix'], '   ~~~~~\t')):
            with self.subTest(opening=opening):
                literal = '\r\n'.join([opening, '- **inside**', *nonclosers,
                                         '- **still literal**', closing]) + '\r\n'
                self.assertEqual(_lines(literal + '- **Outside**\n', 'source.body'),
                                 ['source.body: ' + literal + '• Outside\n'])

    def test_catalog_reports_have_no_residual_emphasis(self):
        import re
        for row in catalog()['regimens']:
            sources = [row['source'].get('body', ''), row['source'].get('preamble', ''),
                       row['source'].get('contract_review', {}).get('body', '')]
            for source in sources:
                displayed = _lines(source, 'source.body')[0]
                # Preserve mathematical/code literals while checking the visible prose.
                prose = re.sub(r'`[^`]*`', '', displayed)
                self.assertNotIn('**', prose, row['id'])

    def test_every_contract_has_an_independent_browser_fixture(self):
        import json
        bank = json.loads((Path(__file__).resolve().parents[1] / 'qa/V1.44_ACUTE_MEDICATION_CASES.json').read_text(encoding='utf-8'))
        rows = catalog()['regimens']
        self.assertEqual({r['id'] for r in rows}, {c['id'] for c in bank['cases']})
        self.assertEqual(len(rows), len({r['id'] for r in rows}))
        self.assertEqual({r['group'] for r in rows}, {'amiodarone', 'insulin', 'sodium', 'status', 'anaphylaxis', 'reversal'})

    def test_independent_nominal_cases_and_patient_safety_gates(self):
        import json
        bank = json.loads((Path(__file__).resolve().parents[1] / 'qa/V1.44_ACUTE_MEDICATION_CASES.json').read_text(encoding='utf-8'))
        current = catalog()
        for case in bank['cases']:
            import os
            if os.environ.get('ACUTE_FLOW') and case['group'] != os.environ['ACUTE_FLOW']:
                continue
            with self.subTest(case=case.get('case_id', case['id'])):
                inputs = {**bank['common'], **case['inputs']}
                row = next((r for r in current['regimens'] if r['id'] == case['id']), None)
                self.assertIsNotNone(row, case['id'])
                inputs = {k: v for k, v in inputs.items() if k in {f['key'] for f in row['fields']}}
                payload = {'regimen_id': case['id'], 'source_revision': current['source_revision'], 'inputs': inputs}
                actual = calculate_request(payload)
                self.assertEqual(actual['blocked'], case.get('blocked', False))
                if actual['blocked']:
                    self.assertNotIn('result', actual)
                    self.assertEqual([a['code'] for a in actual['alerts']], ['CLINICAL_REVIEW_REQUIRED'])
                    with self.assertRaises(ValueError):
                        export_request({'format': 'json', 'calculation': payload, 'confirmed': True})
                    continue
                for key, expected in case['expect'].items():
                    self.assertEqual(actual['result'][key], expected, key)
                for updates in case.get('reject', []):
                    rejected = calculate_request({**payload, 'inputs': {**inputs, **updates}})
                    self.assertTrue(rejected['blocked'], updates)
                    self.assertNotIn('result', rejected)
                for f in row['fields']:
                    condition = f.get('required_if')
                    if condition and inputs.get(condition['key']) != condition['equals']:
                        continue
                    for value in [None, {}, [], float('nan'), float('inf')]:
                        rejected = calculate_request({**payload, 'inputs': {**inputs, f['key']: value}})
                        self.assertTrue(rejected['blocked'], (case['id'], f['key'], value))
                        self.assertNotIn('result', rejected)


class StatusMidazolamSourceRegression(unittest.TestCase):
    def payload(self, **changes):
        import json
        root = Path(__file__).resolve().parents[1]
        bank = json.loads((root / 'qa/V1.44_ACUTE_MEDICATION_CASES.json').read_text())
        case = next(c for c in bank['cases'] if c['id'] == 'status-midazolam')
        current = catalog()
        row = next(r for r in current['regimens'] if r['id'] == case['id'])
        allowed = {f['key'] for f in row['fields']}
        inputs = {k:v for k,v in {**bank['common'], **case['inputs']}.items() if k in allowed}
        return {'regimen_id':case['id'], 'source_revision':current['source_revision'],
                'inputs':{**inputs, **changes}}

    def test_aes_adult_im_dose_is_fixed_above_40kg(self):
        # AES initial IM dose is 10 mg above40 kg, including patients below50 kg.
        # A 0.2 mg/kg cap would silently underdose41 and49 kg.
        for weight in (40.0001, 41, 49, 50, 70, 180):
            with self.subTest(weight=weight):
                data = calculate_request(self.payload(weight_kg=weight, prior_bzd_doses=0))
                self.assertFalse(data['blocked'])
                self.assertEqual(data['result']['dose'], 10)
                self.assertEqual(data['result']['dose_unit'], 'mg')
                self.assertIsNone(data['result']['administration_volume_ml'])
                self.assertIsNone(data['result']['pump_ml_h'])

    def test_no_pediatric_fallback_or_automatic_initial_im_repeat(self):
        for change in ({'weight_kg':40}, {'weight_kg':13}, {'weight_kg':200}, {'population':'pediatric'},
                       {'prior_bzd_doses':1}, {'no_iv_access':False}, {'route':'IV'}):
            with self.subTest(change=change):
                data = calculate_request(self.payload(**change))
                self.assertTrue(data['blocked'])
                self.assertNotIn('result', data)

    def test_fixed_dose_export_matches_updated_canonical_source(self):
        import base64, json
        payload = self.payload(weight_kg=41, prior_bzd_doses=0)
        data = calculate_request(payload)
        result = data['result']
        self.assertEqual(result['dose'],10)
        self.assertIn('10 mg when >40 kg',result['source']['body'])
        exported = export_request({'format':'json','calculation':payload,
                                   'expected_result':result,'confirmed':True})
        snapshot = json.loads(base64.b64decode(exported['content_base64']))['snapshot']
        self.assertEqual(snapshot['result']['dose'],10)
        self.assertEqual(snapshot['source_revision'],payload['source_revision'])
        with self.assertRaises(ValueError):
            export_request({'format':'json','calculation':payload,
                            'expected_result':{**result,'dose':8.2},'confirmed':True})


if __name__ == '__main__':
    unittest.main()


class FullCoverageC33(unittest.TestCase):
    """C33: every executable fixture; full-text (not prefix) equivalence; clinically relevant fields always printed."""

    @classmethod
    def setUpClass(cls):
        import json
        bank = json.loads((Path(__file__).resolve().parents[1] / 'qa/V1.44_ACUTE_MEDICATION_CASES.json').read_text(encoding='utf-8'))
        current = catalog()
        rev = current['source_revision']
        cls.cases = []
        for case in bank['cases']:
            row = next(r for r in current['regimens'] if r['id'] == case['id'])
            keys = {f['key'] for f in row['fields']}
            inputs = {k: v for k, v in {**bank['common'], **case['inputs']}.items() if k in keys}
            payload = {'regimen_id': case['id'], 'source_revision': rev, 'inputs': inputs}
            try:
                data = calculate_request(payload)
            except ValueError:
                continue  # negative fixture: the API rejects it by design
            if not data['blocked']:
                cls.cases.append((case['id'], payload, data))
                cls.groups = getattr(cls, 'groups', set()) | {case['group']}

    @staticmethod
    def _human(sections):
        return '\n'.join(p for h, ps in sections if h != 'Registro técnico de auditoría' and 'texto de la fuente' not in h for p in ps)

    def test_fixture_bank_reaches_every_group(self):
        self.assertGreaterEqual(len(self.cases), 20)
        self.assertEqual(self.groups, {'amiodarone', 'insulin', 'sodium', 'status', 'anaphylaxis', 'reversal'})

    def test_clinically_relevant_result_fields_are_always_printed(self):
        from acute_medication_api import _RESULT_LABELS, _CAPABILITY_LABELS, _DECISION_LABELS
        for rid, _, data in self.cases:
            with self.subTest(rid=rid):
                result, text = data['result'], self._human(data['report']['sections'])
                kind = 'decision_support' if result.get('result_kind') == 'decision_support' else 'calculation'
                for key, label in _RESULT_LABELS[kind]:
                    value = result.get(key)
                    if value in (None, '', [], {}) or key == 'decision_support':
                        continue
                    self.assertIn(label + ':', text, key)
                for key in (result.get('decision_support') or {}) if isinstance(result.get('decision_support'), dict) else ():
                    self.assertIn(_DECISION_LABELS.get(key, key), text, key)
                for item in result.get('limitations') or []:
                    self.assertIn(str(item), text)
                if isinstance(result.get('treatment_calculated'), bool):
                    self.assertIn('Tratamiento calculado por este flujo: ' + ('Sí' if result['treatment_calculated'] else 'No'), text)
                for key, value in (result.get('capabilities') or {}).items():
                    self.assertIn(f"{_CAPABILITY_LABELS[key]}: {'Sí' if value else 'No'}", text, key)
                for bad in ('null', 'None', 'True', 'False'):
                    self.assertNotRegex(text, r'\b%s\b' % bad)

    def test_pdf_and_docx_text_equal_the_report_in_full_and_in_order(self):
        import base64, io, re, zipfile
        from pypdf import PdfReader
        from acute_medication_api import REPORT_RUNNING_HEADER
        squash = lambda t: re.sub(r'\s+', '', t)
        for rid, payload, data in self.cases:
            with self.subTest(rid=rid):
                expected = squash(''.join(h + ''.join(ps) for h, ps in data['report']['sections']))
                def export(fmt):
                    out = export_request({'calculation': payload, 'expected_result': data['result'], 'format': fmt, 'confirmed': True})
                    return base64.b64decode(out['content_base64'])
                body = []
                for number, page in enumerate(PdfReader(io.BytesIO(export('pdf'))).pages, 1):
                    text = squash(page.extract_text() or '')
                    self.assertTrue(text.startswith(squash(REPORT_RUNNING_HEADER)), (rid, number))
                    text = text[len(squash(REPORT_RUNNING_HEADER)):]
                    self.assertTrue(text.startswith(str(number)), (rid, number))
                    body.append(text[len(str(number)):])
                self.assertEqual(''.join(body), expected)
                with zipfile.ZipFile(io.BytesIO(export('docx'))) as z:
                    xml = z.read('word/document.xml').decode('utf-8')
                runs = ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', xml))
                runs = runs.replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&apos;', "'").replace('&amp;', '&')
                self.assertEqual(squash(runs), expected)
