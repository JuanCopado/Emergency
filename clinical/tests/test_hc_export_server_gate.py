"""HC-EXPORT-SERVER (PR222): the server repeats the clinical-history review gate before any export, so a request that
skips the interface cannot export an unreviewed or altered history. FICTITIOUS data only."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from clinical_note_api import dispatch, export_note_bytes
from clinical_note_support import attest_history_review, new_note, validate_for_export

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
