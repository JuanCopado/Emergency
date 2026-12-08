"""HC-EXPORT-SERVER (PR222): the server repeats the clinical-history review gate before any export, so a request that
skips the interface cannot export an unreviewed or altered history. FICTITIOUS data only."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_api import dispatch, export_note_bytes
from clinical_note_support import _hc_stale_values, attest_history_review, new_note, validate_for_export

HISTORY = ('1. DATOS IDENTIFICATIVOS Y DEMOGRÁFICOS\nMujer de 79 años.\n2. MOTIVO DE CONSULTA\nFiebre.\n'
           '7. PRUEBAS COMPLEMENTARIAS\nClCr: 45 mL/min (valor vigente confirmado).')


def attested(report, reviewed_text=HISTORY, version='3', history_hash='h-3'):
    """What the interface obtains from the server once the clinician has reviewed the report."""
    return attest_history_review({'reviewed_text': reviewed_text, 'version': version, 'hash': history_hash, 'report': report})['attestation']


def note(report=HISTORY, attest_report=None, **review):
    value = new_note(age_years=79)
    value['privacy'].update(direct_identifiers_removed=True, free_text_screened=True,
                            source_metadata_checked=True, burned_in_identifiers_checked=True)
    value['clinician_validation'].update(reviewed=True, reviewer_role='treating_clinician')
    value['discharge'] = {'report': report, 'instructions': '', 'treatment': '', 'follow_up': '', 'warning_signs': ''}
    state = {'schema': 'hc-review/1', 'reconciliation_open': 0, 'linked': True, 'reviewed': True,
             'reviewed_text': HISTORY, 'addendum_pending': False, 'addendum_conflicts': 0, 'version': '3', 'hash': 'h-3'}
    state.update(review)
    if 'attestation' not in review:
        try:
            state['attestation'] = attested(report if attest_report is None else attest_report, state['reviewed_text'])
        except (ValueError, TypeError):  # the server attests nothing for a report that is not the reviewed history
            state['attestation'] = None
    value['history_review'] = state
    return value


def exported_text(data, fmt):
    """Text of an exported document, one line per paragraph, for content checks."""
    import io
    import json
    import zipfile
    if fmt == 'json':
        return json.loads(data.decode('utf-8'))['discharge']['report']
    if fmt == 'docx':
        from xml.etree import ElementTree
        ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
        body = ElementTree.fromstring(zipfile.ZipFile(io.BytesIO(data)).read('word/document.xml'))
        return '\n'.join(''.join(t.text or '' for t in p.iter(f"{{{ns['w']}}}t")) for p in body.iter(f"{{{ns['w']}}}p"))
    from pypdf import PdfReader
    return ' '.join(' '.join((page.extract_text() or '').split()) for page in PdfReader(io.BytesIO(data)).pages)


def codes(value):
    return {finding['code'] for finding in validate_for_export(value)['findings'] if finding['severity'] == 'STOP'}


class HcExportServerGateTests(unittest.TestCase):
    def test_reviewed_history_exports_in_every_format(self):
        value = note()
        self.assertFalse(validate_for_export(value)['blocked'])
        for fmt, magic in (('pdf', b'%PDF'), ('docx', b'PK')):
            self.assertTrue(export_note_bytes(value, fmt, 'professional').startswith(magic))
        # Text the clinician adds after the reviewed history, without conflicts and attested at review, stays exportable.
        self.assertFalse(validate_for_export(note(HISTORY + '\nComentario del médico: estable.'))['blocked'])
        # CRLF in the report or the reviewed text does not change what was reviewed.
        self.assertFalse(validate_for_export(note(HISTORY.replace('\n', '\r\n'), attest_report=HISTORY))['blocked'])

    def test_each_unreviewed_state_blocks_export_server_side(self):
        cases = {
            'HC_RECONCILIATION_OPEN': note(reconciliation_open=1),
            'HC_REPORT_NOT_REVIEWED': note(reviewed=False),
            'HC_REPORT_MODIFIED': note(HISTORY.replace('45 mL/min', '28 mL/min'), attest_report=HISTORY),
            'HC_ADDENDUM_UNREVIEWED': note(addendum_pending=True),
            'HC_ADDENDUM_CONFLICT': note(addendum_conflicts=1),
        }
        for code, value in cases.items():
            with self.subTest(code=code):
                self.assertIn(code, codes(value))
                for fmt in ('pdf', 'docx', 'json'):
                    with self.assertRaisesRegex(ValueError, 'export blocked'):
                        export_note_bytes(value, fmt)

    def test_work_c1_counterexamples_are_refused(self):
        """Work retest C1 (07/12) on 82932829: three requests that the isolated gate let through without STOP."""
        # A) report reviewed with ClCr 45, then a contradictory addendum (ClCr 28) keeping the previous review state.
        added = note(HISTORY + '\nAdenda: ClCr: 28 mL/min.', attest_report=HISTORY)
        self.assertIn('HC_ADDENDUM_UNREVIEWED', codes(added))
        # A previously reviewed addendum replaced by another one is not the reviewed text either.
        swapped = note(HISTORY + '\nAdenda: ClCr: 28 mL/min.', attest_report=HISTORY + '\nComentario: estable.')
        self.assertIn('HC_REVIEW_NOT_ATTESTED', codes(swapped))
        # B) the same figure changed in the report and in the client-declared reviewed text.
        forged = HISTORY.replace('45 mL/min', '30 mL/min')
        self.assertIn('HC_REVIEW_NOT_ATTESTED',
                      codes(note(forged, reviewed_text=forged, attestation=attested(HISTORY))))
        self.assertIn('HC_REVIEW_NOT_ATTESTED', codes(note(forged, reviewed_text=forged, attestation=None)))
        # The attestation binds the history version and hash too.
        self.assertIn('HC_REVIEW_NOT_ATTESTED', codes(note(version='4')))
        self.assertIn('HC_REVIEW_NOT_ATTESTED', codes(note(hash='h-other')))
        # C) a generated history without review state, with CRLF line endings, or lower case / indented headings.
        for report in (HISTORY.replace('\n', '\r\n'), HISTORY.replace('\n', '\r'), '\ufeff' + HISTORY,
                       HISTORY.lower(), '  ' + HISTORY.replace('\n', '\n  ')):
            value = note(report)
            del value['history_review']
            self.assertIn('HC_REVIEW_MISSING', codes(value), repr(report[:40]))
        # Not only the first heading: two numbered section headings of the app also mark a generated history.
        value = note('2. MOTIVO DE CONSULTA\nFiebre.\n7. PRUEBAS COMPLEMENTARIAS\nClCr: 28 mL/min.')
        del value['history_review']
        self.assertIn('HC_REVIEW_MISSING', codes(value))

    def test_work_c2_new_attestation_cannot_restate_a_reconciled_away_value(self):
        """Work retest C2 (07/12) on e628389e: a NEW attestation over a contradictory addendum was issued and exported."""
        stale = '\n- ClCr: 28 mL/min (no vigente tras la conciliación del médico; no se usa en cálculos)'
        reviewed = HISTORY + stale  # as the app renders a reconciled field: the replaced value stays, labelled
        for addendum in ('\nAdenda: ClCr: 28 mL/min.', '\nClCr al alta:\n28 mL/min.', '\nClCr vigente 28,0 mL/min.'):
            report = reviewed + addendum
            with self.subTest(addendum=addendum), self.assertRaises(ValueError):
                attested(report, reviewed)
            # Even with a token issued another way, export repeats the check on the attested text.
            self.assertIn('HC_ADDENDUM_CONFLICT', codes(note(report, reviewed_text=reviewed, attestation=None)))
        # pt / en renderings and a weight replaced by a later correction.
        for history, addendum in (
                ('1. DADOS DE IDENTIFICAÇÃO E DEMOGRÁFICOS\n- Peso: 78 kg (substituído por uma correção posterior; não é usado em cálculos)', '\nPeso 78,0 kg.'),
                ('1. IDENTIFICATION AND DEMOGRAPHICS\n- CrCl: 28 mL/min (not current after the clinician\'s reconciliation; not used for calculations)', '\nCrCl 28 mL/min.')):
            with self.subTest(history=history[:20]), self.assertRaises(ValueError):
                attested(history + addendum, history)

    def test_work_c2_legitimate_addenda_stay_attestable(self):
        stale = '\n- ClCr: 28 mL/min (no vigente tras la conciliación del médico; no se usa en cálculos)'
        reviewed = HISTORY + stale
        for addendum in ('\nComentario del médico: estable.', '\nAl alta ClCr: 45 mL/min.', '\nClCr: 128 mL/min.',
                         '\nAdenda: ClCr: 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].',
                         '\nAdenda: (ClCr 28 mL/min) [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].',
                         '\nClCr 28 mL/min no vigente.', '\nClCr previo 28 mL/min.', '\nClCr 28 mL/min (dato no vigente).'):
            report = reviewed + addendum
            with self.subTest(addendum=addendum):
                value = note(report, reviewed_text=reviewed, attestation=attested(report, reviewed))
                self.assertFalse(validate_for_export(value)['blocked'], codes(value))
        for history, addendum in (
                ('1. DADOS DE IDENTIFICAÇÃO E DEMOGRÁFICOS\n- Peso: 78 kg (substituído por uma correção posterior; não é usado em cálculos)',
                 '\nPeso 78 kg [peso: dado não vigente 78 kg; valor vigente confirmado: 72 kg].'),
                ('1. IDENTIFICATION AND DEMOGRAPHICS\n- CrCl: 28 mL/min (not current after the clinician\'s reconciliation; not used for calculations)',
                 '\nCrCl 28 mL/min [CrCl: not current 28 mL/min; confirmed current value: 45 mL/min].')):
            with self.subTest(history=history[:20]):
                self.assertTrue(attested(history + addendum, history))
        # A manual report without generated history is outside this gate and keeps exporting.
        manual = note('Informe manual: estable. ClCr: 28 mL/min.')
        del manual['history_review']
        self.assertFalse(validate_for_export(manual)['blocked'])

    def test_work_c4_each_value_is_bound_to_its_own_field_and_unit(self):
        """Work retest C4 (08/12) on fae82e32: «1,73» taken as the stale eGFR, and an age attributed to the CrCl."""
        egfr = HISTORY + '\n- FGe: 28 mL/min/1,73 m² (no vigente tras la conciliación del médico; no se usa en cálculos)'
        for addendum in ('\nFGe 28 mL/min/1,73 m².', '\nFGe: 28 mL/min/1.73 m2.'):
            with self.subTest(addendum=addendum), self.assertRaises(ValueError):
                attested(egfr + addendum, egfr)
        self.assertTrue(attested(egfr + '\nFGe 45 mL/min/1,73 m².', egfr))
        # The tests line exactly as historyDocument.ts renders it once the clinician confirms 45 (Dictamen PR222 caso 06).
        rendered = {'es': 'no vigente tras la conciliación del médico; no se usa en cálculos',
                    'pt': 'não vigente após a conciliação do médico; não é usado em cálculos',
                    'en': "not current after the clinician's reconciliation; not used for calculations"}
        for language, label in rendered.items():
            reviewed = HISTORY + f'\n  ClCr (aclaramiento de creatinina): 28 mL/min ({label}) · 45 mL/min (valor vigente confirmado)'
            for addendum in ('\nClCr 45 mL/min; edad 28 años.', '\nClCr 45 mL/min, edad 28 años.', '\nClCr 45 mL/min, 28 años.'):
                with self.subTest(language=language, addendum=addendum):
                    report = reviewed + addendum
                    self.assertFalse(validate_for_export(note(report, reviewed_text=reviewed,
                                                              attestation=attested(report, reviewed)))['blocked'])
            for addendum in ('\nClCr 28 mL/min.', '\nClCr: 45 mL/min; antes 28 mL/min.', '\nCreatinina 1,6 mg/dL; ClCr 28 mL/min.'):
                with self.subTest(language=language, addendum=addendum), self.assertRaises(ValueError):
                    attested(reviewed + addendum, reviewed)
            # «aclaramiento de creatinina» names the clearance, never a creatinine value.
            self.assertTrue(attested(reviewed + '\nCreatinina 28 mg/dL.', reviewed))

    def test_gemini_srv_09_11_only_the_exact_label_of_this_field_and_value_resolves(self):
        """Gemini retest (08/12) on fae82e32: three ambiguous labels the interface blocks were attested by the server."""
        reviewed = HISTORY + '\n- ClCr: 28 mL/min (no vigente tras la conciliación del médico; no se usa en cálculos)'
        for addendum in ('\nClCr vigente: 28 mL/min [dato no vigente: 28 mL/min; peso vigente confirmado: 45 kg].',
                         '\nClCr vigente: 28 mL/min [dato no vigente: 45 mL/min; valor vigente confirmado: 28 mL/min].',
                         '\nClCr 28 mL/min (previo desconocido, vigente actual).',
                         '\nClCr 28 mL/min previo desconocido.', '\nClCr 28 mL/min previo, vigente.',
                         '\nClCr previo desconocido 28 mL/min.',
                         '\nPeso 80 kg; ClCr 28 mL/min [peso: dato no vigente 28 kg; valor vigente confirmado: 45 kg].',
                         '\nClCr 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 28 mL/min].'):
            with self.subTest(addendum=addendum), self.assertRaises(ValueError):
                attested(reviewed + addendum, reviewed)
        for addendum in ('\nClCr vigente: 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].',
                         '\nClCr 28 mL/min (no vigente).', '\nClCr 28 mL/min - no vigente.', '\nClCr anterior: 28 mL/min.'):
            with self.subTest(addendum=addendum):
                self.assertTrue(attested(reviewed + addendum, reviewed))

    def test_work_20261208_a_reconciliation_mark_binds_to_its_named_field_only(self):
        """Work 08/12 (PR224, Antigravity exports of fae82e32): in «Peso 80 kg. ClCr vigente: 45 mL/min. (sustituido ...)» the server
        took the current ClCr 45 as reconciled away and missed the superseded weight 80. The app now names the field and value of each
        mark, one parenthesis per field (historyDocument.ts reconMarks), and the server reads it."""
        marks = {'es': ('(peso {} kg: sustituido por una corrección posterior; no se usa en cálculos)', '(peso 82 kg: valor vigente confirmado por el médico)'),
                 'pt': ('(peso {} kg: substituído por uma correção posterior; não é usado em cálculos)', '(peso 82 kg: valor vigente confirmado pelo médico)'),
                 'en': ('(weight {} kg: replaced by a later correction; not used for calculations)', '(weight 82 kg: current value confirmed by the clinician)')}
        for language, (old, confirmed) in marks.items():
            for fragment in ('Peso 80 kg. ClCr vigente: 45 mL/min.', 'ClCr vigente: 45 mL/min. Peso 80 kg.'):
                line = f'- {fragment} {old.format(80)}'
                reviewed = '\n'.join([HISTORY, f'- Peso 78 kg. {old.format(78)}', f'- Pesaje definitivo en báscula: Peso 82 kg. {confirmed}', line])
                with self.subTest(language=language, fragment=fragment):
                    for addendum in ('\nAdenda: Peso 80 kg.', '\nAdenda: Peso 78 kg.'):
                        with self.assertRaises(ValueError):
                            attested(reviewed + addendum, reviewed)
                    for addendum in ('\nAdenda: ClCr 45 mL/min.', '\nAdenda: Peso 82 kg.'):
                        self.assertTrue(attested(reviewed + addendum, reviewed))
                    value = note(reviewed, reviewed_text=reviewed)
                    self.assertFalse(validate_for_export(value)['blocked'], codes(value))
                    for fmt, document in (('docx', 'full'), ('pdf', 'full'), ('json', 'full'), ('docx', 'professional'), ('pdf', 'professional'),
                                          ('docx', 'professional-report'), ('pdf', 'professional-report')):
                        self.assertIn(line[2:], exported_text(export_note_bytes(value, fmt, document), fmt), (fmt, document))
        # Two fields superseded in one fragment: one mark each.
        line = ('- Peso 80 kg. ClCr vigente: 45 mL/min. (peso 80 kg: sustituido por una corrección posterior; no se usa en cálculos) '
                '(aclaramiento de creatinina 45 mL/min: sustituido por una corrección posterior; no se usa en cálculos)')
        for addendum in ('\nAdenda: Peso 80 kg.', '\nAdenda: ClCr 45 mL/min.'):
            with self.subTest(addendum=addendum), self.assertRaises(ValueError):
                attested(HISTORY + '\n' + line + addendum, HISTORY + '\n' + line)

    def test_work_c7_marks_name_each_value_of_a_multi_value_fragment(self):
        """Work C7 (PR224 issuecomment-7504964034 / -7506366795, on 639786a5): with several values of one field in a fragment the app wrote
        «(peso: valor vigente confirmado por el médico)», no figure and no mark for the discarded value, so no stale value reached the
        server. The app now marks each value with its figure (lines below as rendered by the app, es/pt/en); the server reads every one,
        laboratory rows with several marked values included."""
        rows = {'es': ('sustituido por una corrección posterior; no se usa en cálculos', 'valor vigente confirmado por el médico',
                       'no vigente tras la conciliación del médico; no se usa en cálculos', 'peso'),
                'pt': ('substituído por uma correção posterior; não é usado em cálculos', 'valor vigente confirmado pelo médico',
                       'não vigente após a conciliação do médico; não é usado em cálculos', 'peso'),
                'en': ('replaced by a later correction; not used for calculations', 'current value confirmed by the clinician',
                       "not current after the clinician's reconciliation; not used for calculations", 'weight')}
        for language, (old, ok, lab, weight) in rows.items():
            cases = (
                ([f'- Peso 78 vs 80 kg. ({weight} 78 kg: {old}) ({weight} 80 kg: {ok})'], ('Peso 78 kg',), ('Peso 80 kg',)),
                ([f'- Peso 80 kg. ({weight} 80 kg: {old})', f'- Corrección: peso 82 kg (no 80 kg). ({weight} 82 kg: {ok}) ({weight} 80 kg: {old})'],
                 ('Peso 80 kg',), ('Peso 82 kg',)),
                ([f'- Corrección: peso 82 kg (no 80 kg). ({weight} 82 kg: {ok}) ({weight} 80 kg: {old})'], ('Peso 80 kg',), ('Peso 82 kg',)),
                ([f'  ClCr (aclaramiento de creatinina): 28 ({lab}) · 45 mL/min ({ok})'], ('ClCr 28 mL/min',), ('ClCr 45 mL/min',)),
                ([f'  ClCr (aclaramiento de creatinina): 28 ({lab}) · 30 mL/min ({lab}) · 45 mL/min ({ok})'], ('ClCr 28 mL/min', 'ClCr 30 mL/min'),
                 ('ClCr 45 mL/min',)),
                ([f'  ClCr (aclaramiento de creatinina): 45 ({ok}) · 28 mL/min ({lab})'], ('ClCr 28 mL/min',), ('ClCr 45 mL/min',)),
            )
            for lines, stale, current in cases:
                reviewed = '\n'.join([HISTORY, *lines])
                with self.subTest(language=language, line=lines[-1][:40]):
                    for value in stale:
                        with self.assertRaises(ValueError):
                            attested(f'{reviewed}\nAdenda: {value}.', reviewed)
                    for value in current:
                        self.assertTrue(attested(f'{reviewed}\nAdenda: {value}.', reviewed))
                    exported = note(reviewed, reviewed_text=reviewed)
                    self.assertFalse(validate_for_export(exported)['blocked'], codes(exported))
                    for fmt, document in (('docx', 'full'), ('pdf', 'full'), ('json', 'full'), ('docx', 'professional'), ('pdf', 'professional'),
                                          ('docx', 'professional-report'), ('pdf', 'professional-report')):
                        text = exported_text(export_note_bytes(exported, fmt, document), fmt)
                        for line in lines:
                            self.assertIn(line.strip().removeprefix('- '), text, (fmt, document))

    def test_work_c8_unit_written_with_spaces_is_compared_without_them(self):
        """Work C8 (PR224 issuecomment-7509514584, on 86879662): _HC_UNIT required «ml/min» with no inner spaces, so «28 mL / min (no
        vigente)» or the exact label written with «mL / min» still blocked. Spaces around «/» of a recognised unit are ignored only to
        compare; the text is kept as written and a label naming another unit (mg/dL for a clearance) still resolves nothing."""
        rows = {'es': ('no vigente tras la conciliación del médico; no se usa en cálculos', 'valor vigente confirmado por el médico',
                       '[ClCr: dato no vigente 28 {u}; valor vigente confirmado: 45 {u}]'),
                'pt': ('não vigente após a conciliação do médico; não é usado em cálculos', 'valor vigente confirmado pelo médico',
                       '[ClCr: dado não vigente 28 {u}; valor vigente confirmado: 45 {u}]'),
                'en': ("not current after the clinician's reconciliation; not used for calculations", 'current value confirmed by the clinician',
                       '[CrCl: not current 28 {u}; confirmed current value: 45 {u}]')}
        for language, (old, ok, label) in rows.items():
            reviewed = f'{HISTORY}\n  ClCr (aclaramiento de creatinina): 28 mL/min ({old}) · 45 mL/min ({ok})'
            for unit in ('mL/min', 'mL / min', 'mL/ min', 'mL /min'):
                with self.subTest(language=language, unit=unit):
                    for addendum in (f'ClCr 28 {unit}.', f'ClCr 28 {unit} ' + label.format(u='mg/dL') + '.', f'ClCr 28 {unit} ' + label.format(u='kg') + '.'):
                        with self.assertRaises(ValueError):
                            attested(f'{reviewed}\nAdenda: {addendum}', reviewed)
                    for addendum in (f'ClCr 28 {unit} ' + label.format(u=unit) + '.', f'ClCr 28 {unit} (no vigente).', f'ClCr 45 {unit}.'):
                        report = f'{reviewed}\nAdenda: {addendum}'
                        self.assertTrue(attested(report, reviewed), addendum)
                    report = f'{reviewed}\nAdenda: ClCr 28 {unit} ' + label.format(u=unit) + '.'
                    exported = note(report, reviewed_text=reviewed)
                    self.assertFalse(validate_for_export(exported)['blocked'], codes(exported))
                    for fmt, document in (('docx', 'full'), ('pdf', 'full'), ('json', 'full'), ('docx', 'professional'), ('pdf', 'professional'),
                                          ('docx', 'professional-report'), ('pdf', 'professional-report')):
                        self.assertIn(f'ClCr 28 {unit}', exported_text(export_note_bytes(exported, fmt, document), fmt), (fmt, document))

    def test_work_c9_unit_with_spaces_in_the_reviewed_history_marks_the_value(self):
        """Work C9 (PR224 issuecomment-7510857619, on e9b7dd01): _hc_stale_values read the value before a mark with «[^\\d\\s]*», so
        «28 mL / min (no vigente…)» in the REVIEWED history gave no stale value and an addendum «ClCr 28 mL/min» was not detected.
        The recognised unit is now read with its inner spaces, in either order of the row; the number keeps its own boundaries."""
        rows = {'es': ('no vigente tras la conciliación del médico; no se usa en cálculos', 'valor vigente confirmado por el médico',
                       '[ClCr: dato no vigente 28 {u}; valor vigente confirmado: 45 {u}]'),
                'pt': ('não vigente após a conciliação do médico; não é usado em cálculos', 'valor vigente confirmado pelo médico',
                       '[ClCr: dado não vigente 28 {u}; valor vigente confirmado: 45 {u}]'),
                'en': ("not current after the clinician's reconciliation; not used for calculations", 'current value confirmed by the clinician',
                       '[CrCl: not current 28 {u}; confirmed current value: 45 {u}]')}
        units = ('mL/min', 'mL / min', 'mL/ min', 'mL /min')
        for language, (old, ok, label) in rows.items():
            for unit in units:
                for row in (f'28 {unit} ({old}) · 45 {unit} ({ok})', f'45 {unit} ({ok}) · 28 {unit} ({old})'):
                    reviewed = f'{HISTORY}\n  ClCr (aclaramiento de creatinina): {row}'
                    with self.subTest(language=language, unit=unit, row=row[:2]):
                        self.assertEqual({'crcl': {'28'}}, _hc_stale_values(reviewed))
                        for written in units:
                            for addendum in (f'ClCr 28 {written}.', f'ClCr 28 {written} ' + label.format(u='mg/dL') + '.'):
                                with self.assertRaises(ValueError):
                                    attested(f'{reviewed}\nAdenda: {addendum}', reviewed)
                            for addendum in (f'ClCr 28 {written} ' + label.format(u=written) + '.', f'ClCr 28 {written} (no vigente).',
                                             f'ClCr 45 {written}.'):
                                self.assertTrue(attested(f'{reviewed}\nAdenda: {addendum}', reviewed), addendum)
                        exported = note(f'{reviewed}\nAdenda: ClCr 28 {unit}.', reviewed_text=reviewed)
                        self.assertIn('HC_ADDENDUM_CONFLICT', codes(exported))
        # Number boundaries: «128 mL / min» is 128, not 28; a value without a mark is not stale; another field's word is not ClCr.
        self.assertEqual({'crcl': {'128'}}, _hc_stale_values(f'ClCr: 128 mL / min ({rows["es"][0]}) · 45 mL / min ({rows["es"][1]})'))
        self.assertEqual({}, _hc_stale_values('ClCr: 28 mL / min · 45 mL / min (valor vigente confirmado por el médico)'))
        self.assertEqual({'weight': {'78'}}, _hc_stale_values(f'Peso: 78 kg ({rows["es"][0]}) · 80 kg ({rows["es"][1]})'))

    def test_attestation_endpoint(self):
        status, body = dispatch('/api/clinical-note/history-review/attest',
                                {'reviewed_text': HISTORY, 'version': '3', 'hash': 'h-3', 'report': HISTORY + '\nNota.'})
        self.assertEqual(200, status)
        self.assertFalse(validate_for_export(note(HISTORY + '\nNota.', attestation=body['attestation']))['blocked'])
        for bad in ({'reviewed_text': HISTORY, 'version': '3', 'hash': 'h-3', 'report': 'Otro informe.'},
                    {'reviewed_text': '', 'version': '3', 'hash': 'h-3', 'report': HISTORY},
                    {'reviewed_text': HISTORY, 'version': None, 'hash': 'h-3', 'report': HISTORY}):
            with self.subTest(bad=list(bad.values())[0:1]), self.assertRaises(ValueError):
                dispatch('/api/clinical-note/history-review/attest', bad)

    def test_generated_history_without_review_state_is_refused(self):
        value = note()
        del value['history_review']
        self.assertIn('HC_REVIEW_MISSING', codes(value))
        self.assertIn('HC_REVIEW_MISSING', codes(note(linked=False)))
        for language in ('1. DADOS DE IDENTIFICAÇÃO E DEMOGRÁFICOS', '1. IDENTIFICATION AND DEMOGRAPHICS'):
            other = note(language + '\nTexto.')
            del other['history_review']
            self.assertIn('HC_REVIEW_MISSING', codes(other), language)

    def test_malformed_review_states_are_refused(self):
        for bad in ({'schema': 'other'}, {'reconciliation_open': -1}, {'reconciliation_open': '0'}, {'linked': 'yes'},
                    {'reviewed_text': ''}, {'reviewed_text': None}, {'addendum_conflicts': None}, {'addendum_pending': None}):
            with self.subTest(bad=bad):
                self.assertTrue(validate_for_export(note(**bad))['blocked'])
        value = note()
        value['history_review'] = 'reviewed'
        self.assertIn('HC_REVIEW_INVALID', codes(value))

    def test_manual_report_and_unlinked_history_without_signature_keep_existing_gates(self):
        value = note('Informe redactado por el médico.')
        del value['history_review']
        self.assertFalse(validate_for_export(value)['blocked'])
        self.assertFalse(validate_for_export(note('Informe redactado por el médico.', linked=False))['blocked'])
        # The existing clinician gate is unchanged.
        unreviewed = deepcopy(value)
        unreviewed['clinician_validation']['reviewed'] = False
        self.assertIn('CLINICIAN_REVIEW_REQUIRED', codes(unreviewed))


if __name__ == '__main__':
    unittest.main()
