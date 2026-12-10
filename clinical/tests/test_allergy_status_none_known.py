"""C47: a general written allergy negation is recorded as allergy_status «none_known» (literal kept), never as a substance."""
import copy
import io
import json
import sys
import unittest
import zipfile
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / 'scripts'), str(Path(__file__).resolve().parent)]
from test_therapeutic_plan_workflow import clean_note
from clinical_note_support import detect_data_quality_issues, is_general_allergy_negation, validate_for_export, validate_contract
from clinical_note_api import export_note_bytes


def nkda(note=None, statement='no conocidas.'):
    note = copy.deepcopy(note or clean_note(52))
    note['history'].update({'allergies': [], 'allergy_status': 'none_known', 'allergy_statement': statement})
    return note


def docx_text(note):
    with zipfile.ZipFile(io.BytesIO(export_note_bytes(note, 'docx'))) as z:
        return z.read('word/document.xml').decode('utf-8')


class AllergyStatusNoneKnown(unittest.TestCase):
    def test_schema_accepts_the_additive_fields_and_rejects_unknown_values(self):
        self.assertFalse([f for f in validate_for_export(nkda())['findings'] if f['code'] == 'INVALID_CONTRACT'])
        bad = nkda(); bad['history']['allergy_status'] = 'none'
        self.assertTrue([f for f in validate_for_export(bad)['findings'] if f['code'] == 'INVALID_CONTRACT'])

    def test_notes_without_the_field_remain_valid(self):
        self.assertNotIn('allergy_status', clean_note(52)['history'])
        self.assertFalse([f for f in validate_for_export(clean_note(52))['findings'] if f['code'] in {'INVALID_CONTRACT', 'ALLERGY_STATUS_INCONSISTENT'}])

    def test_export_shows_the_negation_with_its_literal_text_in_spanish_and_english(self):
        note = nkda(); note['language'] = 'es-ES'
        text = docx_text(note)
        self.assertIn('Sin alergias conocidas (texto literal: «no conocidas.»).', text)
        self.assertNotIn('Alergias no documentadas', text)
        en = nkda(statement='NKDA'); en['language'] = 'en'
        self.assertIn('No known allergies (literal text: «NKDA»).', docx_text(en))

    def test_json_export_keeps_empty_list_and_status(self):
        exported = json.loads(export_note_bytes(nkda(), 'json'))
        self.assertEqual(exported['history']['allergies'], [])
        self.assertEqual(exported['history']['allergy_status'], 'none_known')
        self.assertEqual(exported['history']['allergy_statement'], 'no conocidas.')

    def test_status_contradicting_the_list_blocks(self):
        cases = []
        a = nkda(); a['history']['allergies'] = [{'substance': 'penicilina', 'class': None, 'reaction': None, 'severity': None, 'confirmed': None}]; cases.append(a)
        b = nkda(statement=''); cases.append(b)
        c = clean_note(52); c['history'].update({'allergies': [], 'allergy_status': 'documented', 'allergy_statement': None}); cases.append(c)
        for note in cases:
            with self.subTest(note=note['history']):
                self.assertIn('ALLERGY_STATUS_INCONSISTENT', {i['code'] for i in detect_data_quality_issues(note)})
        self.assertNotIn('ALLERGY_STATUS_INCONSISTENT', {i['code'] for i in detect_data_quality_issues(nkda())})

    def test_none_known_with_a_non_negating_literal_blocks_and_is_never_exported_as_negation(self):
        # Work 10/12: API payload with none_known, empty list and an allergen as the «literal».
        for statement in ['Penicilina', 'Sin alergias conocidas salvo penicilina', 'NKDA pero reacción a contraste yodado',
                          'Alergias desconocidas', 'no conocidas.\nPenicilina']:
            with self.subTest(statement=statement):
                note = nkda(statement=statement)
                self.assertIn('ALLERGY_STATUS_INCONSISTENT', {i['code'] for i in detect_data_quality_issues(note)})
                self.assertIn('ALLERGY_STATUS_INCONSISTENT', {f['code'] for f in validate_for_export(note)['findings']})
        self.assertNotIn('ALLERGY_STATUS_INCONSISTENT', {i['code'] for i in detect_data_quality_issues(nkda(statement='NKDA\nSin alergias medicamentosas conocidas.'))})

    def test_shared_contract_cases_match_the_app_reading(self):
        contract = json.loads((Path(__file__).resolve().parents[1] / 'qa' / 'allergy-general-negation.json').read_text(encoding='utf-8'))
        for line in contract['cases']['none_known'] + contract['phrases']:
            with self.subTest(line=line):
                self.assertTrue(is_general_allergy_negation(line))
        for line in contract['cases']['documented']:
            with self.subTest(line=line):
                self.assertFalse(is_general_allergy_negation(line))


if __name__ == '__main__':
    unittest.main()
