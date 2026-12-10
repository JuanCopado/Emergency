"""C47 · auditoría A (Codex, PR237 fb6b4e83): A1 incertidumbre sin sustancia, A2 normalización Unicode, A4 not_recorded con literal.

Datos ficticios. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
"""
import copy
import io
import json
import sys
import unittest
import zipfile
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / 'scripts'), str(Path(__file__).resolve().parent)]
from test_therapeutic_plan_workflow import clean_note
from clinical_note_support import detect_data_quality_issues, is_allergy_status_uncertainty, is_general_allergy_negation, validate_for_export
from clinical_note_api import export_note_bytes

STOP = 'ALLERGY_STATUS_INCONSISTENT'
UNICODE_MIXED = ['No conocidas. 青霉素', 'NKDA — 青霉素', 'Sin alergias conocidas. Пенициллин']


def note_with(status, statement, allergies=()):
    note = copy.deepcopy(clean_note(52))
    note['language'] = 'es-ES'
    note['history'].update({'allergies': [dict(a) for a in allergies], 'allergy_status': status, 'allergy_statement': statement})
    return note


def codes(note):
    return {i['code'] for i in detect_data_quality_issues(note)} | {f['code'] for f in validate_for_export(note)['findings']}


def docx_text(note):
    with zipfile.ZipFile(io.BytesIO(export_note_bytes(note, 'docx'))) as z:
        return z.read('word/document.xml').decode('utf-8')


def entry(substance):
    return {'substance': substance, 'class': None, 'reaction': None, 'severity': None, 'confirmed': None}


class A2UnicodeNormalization(unittest.TestCase):
    def test_non_latin_letters_survive_folding_so_mixed_literals_are_not_general_negations(self):
        for line in UNICODE_MIXED:
            with self.subTest(line=line):
                self.assertFalse(is_general_allergy_negation(line))

    def test_none_known_with_a_mixed_unicode_literal_is_stopped_and_no_format_is_exported(self):
        for line in UNICODE_MIXED:
            note = note_with('none_known', line)
            with self.subTest(line=line):
                self.assertIn(STOP, codes(note))
                for fmt in ('json', 'pdf', 'docx'):
                    with self.assertRaises(ValueError):
                        export_note_bytes(note, fmt)

    def test_controls_valid_negation_and_mixed_latin_text_are_unchanged(self):
        for line in ['Alergias: no conocidas.', 'NKDA', 'SIN ALERGIAS CONOCIDAS', 'Sín alergías conocidas', 'Sem alergias conhecidas.']:
            with self.subTest(line=line):
                self.assertTrue(is_general_allergy_negation(line))
                self.assertNotIn(STOP, codes(note_with('none_known', line)))
        for line in ['No conocidas. Amoxicilina', 'Sin alergias conocidas salvo penicilina', 'NKDA pero reacción a contraste yodado']:
            with self.subTest(line=line):
                self.assertFalse(is_general_allergy_negation(line))
                self.assertIn(STOP, codes(note_with('none_known', line)))


class A4NotRecordedWithPositiveLiteral(unittest.TestCase):
    def test_not_recorded_with_an_allergen_literal_and_empty_list_is_stopped(self):
        for statement in ['Penicilina', 'Penicilina (exantema)', 'No consta\nPenicilina', 'Sin alergias conocidas']:
            note = note_with('not_recorded', statement)
            with self.subTest(statement=statement):
                self.assertIn(STOP, codes(note))
                for fmt in ('json', 'pdf', 'docx'):
                    with self.assertRaises(ValueError):
                        export_note_bytes(note, fmt)

    def test_not_recorded_without_statement_keeps_exporting_as_not_documented(self):
        note = note_with('not_recorded', None)
        self.assertNotIn(STOP, codes(note))
        self.assertIn('Alergias no documentadas; confirmar revisión.', docx_text(note))


class A1UncertaintyIsNotASubstance(unittest.TestCase):
    def test_uncertainty_literal_is_kept_without_substance_and_never_reads_as_absence(self):
        for statement in ['No consta', 'Alergias desconocidas']:
            note = note_with('not_recorded', statement)
            with self.subTest(statement=statement):
                self.assertNotIn(STOP, codes(note))
                exported = json.loads(export_note_bytes(note, 'json'))
                self.assertEqual(exported['history']['allergies'], [])
                self.assertEqual(exported['history']['allergy_status'], 'not_recorded')
                self.assertEqual(exported['history']['allergy_statement'], statement)
                text = docx_text(note)
                self.assertIn(f'«{statement}»', text)
                self.assertNotIn('Sin alergias conocidas', text)
                self.assertIn('confirmar', text)

    def test_uncertainty_beside_a_documented_allergen_is_kept_and_shown(self):
        note = note_with('documented', 'No consta', [entry('Penicilina')])
        self.assertNotIn(STOP, codes(note))
        text = docx_text(note)
        self.assertIn('Penicilina', text)
        self.assertIn('«No consta»', text)

    def test_a_documented_statement_that_is_not_an_uncertainty_is_stopped(self):
        self.assertIn(STOP, codes(note_with('documented', 'Amoxicilina', [entry('Penicilina')])))

    def test_uncertainty_is_never_a_general_negation(self):
        for line in ['No consta', 'Alergias desconocidas', 'Desconocidas']:
            with self.subTest(line=line):
                self.assertFalse(is_general_allergy_negation(line))
                self.assertIn(STOP, codes(note_with('none_known', line)))


class SharedContractV2(unittest.TestCase):
    def test_contract_cases_are_read_identically_to_the_app(self):
        contract = json.loads((Path(__file__).resolve().parents[1] / 'qa' / 'allergy-general-negation.json').read_text(encoding='utf-8'))
        self.assertEqual(contract['contract'], 'c47-allergy-general-negation/2')
        for line in contract['cases']['uncertain'] + contract['uncertain_phrases']:
            with self.subTest(uncertain=line):
                self.assertTrue(is_allergy_status_uncertainty(line))
                self.assertFalse(is_general_allergy_negation(line))
        for line in contract['cases']['none_known'] + contract['cases']['documented']:
            with self.subTest(other=line):
                self.assertFalse(is_allergy_status_uncertainty(line))
        self.assertFalse(set(contract['uncertain_phrases']) & set(contract['phrases']))


if __name__ == '__main__':
    unittest.main()
