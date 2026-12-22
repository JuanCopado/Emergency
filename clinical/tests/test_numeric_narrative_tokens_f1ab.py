"""F1-a/F1-b: a free-text number is read whole or refused; its last digit group is never a value."""
import json
from pathlib import Path
import re
import time
import unittest

import clinical_note_api
import test_numeric_therapy_weight_f1 as note_http
from therapeutic_flow import _CLOSED_MEASUREMENTS, NarrativeNumberError, recognize, separate_measurements

REFUSED = [
    '72 , 5 kg', '72, 5 kg', '72. 5 kg', '72 .5 kg', '72 ,5 kg', '72,5 kg', "72'5 kg", '72’5 kg', '72´5 kg', '72·5 kg',
    '1 80 kg', '1 250 kg', '1.250 kg', '1/2 kg', '70-80 kg', '70 – 80 kg', '-72 kg', 'peso,5 kg', '٧٢ kg',
    '1 80 años', '80-85 años', '80,5 años',
    'isoprenalina 1 000 mcg/min', 'isoprenalina 2 , 5 mcg/min', "isoprenalina 2'5 mcg/min", 'isoprenalina 0,5 mcg/min',
    'isoprenalina 1.250 mcg/min', 'isoprenalina 5-10 mcg/min',
]
READ = [  # text, weight, age, dose
    ('72 kg', 72, None, None), ('peso:72.5kg', 72.5, None, None), ('80 años, 72 kg', 72, 80, None),
    ('80 años. 72 kg', 72, 80, None), ('varón - 72 kg', 72, None, None), ('TA 120/80\n72 kg', 72, None, None),
    ('no 80 kg, sino 70 kg', 70, None, None), ('isoprenalina 5 mcg/min, 80 años', None, 80, 5),
    ('isoprenalina 0.5 µg/min', None, None, .5), ('1 kg', 1, None, None), ('180 kg', 180, None, None),
]


class WholeNarrativeNumbers(unittest.TestCase):
    def test_partial_or_unclear_numbers_are_refused_with_a_static_code(self):
        for text in REFUSED:
            with self.subTest(text=text), self.assertRaises(NarrativeNumberError) as caught:
                recognize(text)
            self.assertEqual(caught.exception.code, 'NARRATIVE_NUMBER_UNRESOLVED')
            self.assertNotIn(text, str(caught.exception))

    def test_weight_outside_the_owner_range_has_its_own_code(self):
        for text in ['0.99 kg', '180.0000000000000001 kg', '250 kg']:
            with self.subTest(text=text), self.assertRaises(NarrativeNumberError) as caught:
                recognize(text)
            self.assertEqual(caught.exception.code, 'NARRATIVE_WEIGHT_RANGE')

    def test_plainly_written_numbers_keep_their_value(self):
        for text, weight, age, dose in READ:
            with self.subTest(text=text):
                got = recognize(text)
                self.assertEqual((got['weight_kg'], got['age_years'], got['requested_dose_mcg_min']), (weight, age, dose))

    def test_body_mass_index_is_not_a_weight(self):
        for text, weight in [('IMC 28 kg/m2', None), ('IMC 28 kg/m²', None), ('IMC 28 kg / m2, peso 72 kg', 72)]:
            with self.subTest(text=text):
                got = recognize(text)
                self.assertEqual(got['weight_kg'], weight)
                self.assertEqual(got['ambiguities'], [])

    def test_every_split_of_a_weight_is_refused_or_read_whole(self):
        for whole in range(1, 181, 7):
            for tenth in range(10):
                for join in [' , ', ', ', ' ,', ' . ', '. ', ' .', ' ', "'", '·']:
                    with self.subTest(whole=whole, join=join, tenth=tenth), self.assertRaises(NarrativeNumberError):
                        recognize(f'peso {whole}{join}{tenth} kg')
                if whole < 180:
                    self.assertEqual(recognize(f'peso {whole}.{tenth} kg')['weight_kg'], whole + tenth / 10)


ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / 'clinical/tests/fixtures/narrative-measurement-cases.json').read_text(encoding='utf-8'))


class CompleteMeasurements(unittest.TestCase):
    """Owner decision 22/12/2026: "TA 120/80, 72 kg" is read, not refused."""

    def read(self, text, field):
        try:
            result = recognize(text)
            name = {'weight_kg':'weight','age_years':'age','requested_dose_mcg_min':'dose'}[field]
            return 'refused' if name in result['ambiguities'] else result[field]
        except NarrativeNumberError:
            return 'refused'

    def test_shared_case_table(self):
        for group, field in [('weight', 'weight_kg'), ('age', 'age_years'), ('dose', 'requested_dose_mcg_min')]:
            for text, expected in CASES[group]:
                with self.subTest(text=text):
                    self.assertEqual(self.read(text, field), expected)

    def test_every_weight_after_a_complete_measurement_is_read_whole(self):
        for before in ['TA 120/80', 'FC 90', 'SpO2 98', 'Glasgow 15/15', 'DM2']:
            for joint in [', ', '. ', ' ', ' - ', '; ']:
                for weight in ['1', '5', '9.5', '10', '72', '72.5', '180']:
                    with self.subTest(before=before, joint=joint, weight=weight):
                        self.assertEqual(self.read(before + joint + weight + ' kg', 'weight_kg'), float(weight))

    def test_a_split_weight_stays_refused_after_a_complete_measurement(self):
        for before in ['TA 120/80', 'FC 90', 'SpO2 98', 'DM2', 'varón', 'peso']:
            for split in ['72, 5', '72 , 5', '72. 5', '72 5', "72'5", '72 - 5', '72,5']:
                with self.subTest(before=before, split=split):
                    self.assertEqual(self.read(before + ', ' + split + ' kg', 'weight_kg'), 'refused')

    def test_separation_keeps_length_and_every_digit(self):
        for text in [row[0].casefold() for group in ('weight', 'age', 'dose') for row in CASES[group]]:
            with self.subTest(text=text):
                got = separate_measurements(text)
                self.assertEqual(len(got), len(text))
                self.assertEqual(re.sub(r'\D', '', got), re.sub(r'\D', '', text))

    def test_browser_reader_uses_the_same_patterns(self):
        source = (ROOT / 'app/src/lib/closedMeasurements.ts').read_text(encoding='utf-8')
        self.assertEqual(re.findall(r'String\.raw`(.+)`,', source), [pattern.pattern for pattern in _CLOSED_MEASUREMENTS])

    def test_long_hostile_text_stays_fast(self):
        for text in ['fc ' * 660, 'ta 1' * 500, '1 ' * 1000, 'fc 9, ' * 330, '- , ' * 500, '120/80,' * 280, 'tipo ' * 400, ' ' * 2000]:
            started = time.perf_counter()
            self.read(text, 'weight_kg')
            self.assertLess(time.perf_counter() - started, 1)


class NarrativeHTTP(unittest.TestCase):
    """Real loopback server, reusing the existing synthetic note and transport."""

    setUpClass = classmethod(note_http.NoteWeightF1.setUpClass.__func__)
    post = note_http.NoteWeightF1.post

    def test_http_reads_the_weight_written_after_blood_pressure(self):
        status, result = self.post(note_http.body(None, 'SYNTHETIC isoprenalina, TA 120/80, 72 kg'))
        self.assertEqual(status, 200)
        self.assertNotIn('error', result)

    def test_http_refuses_split_ranged_and_signed_weights(self):
        for text in ['72 - 5 kg', '70 – 80 kg', 'peso - 5 kg', 'peso − 5 kg', 'TA 120/80, 72, 5 kg', 'IMC 28, 5 kg']:
            with self.subTest(text=text):
                status, result = self.post(note_http.body(None, 'SYNTHETIC isoprenalina, ' + text))
                self.assertEqual(status, 422)
                self.assertEqual(result['error_code'], 'NARRATIVE_NUMBER_UNRESOLVED')

    def test_http_returns_code_without_echoing_the_text(self):
        for text, code in [('SYNTHETIC 72 , 5 kg', 'NARRATIVE_NUMBER_UNRESOLVED'), ('SYNTHETIC 250 kg', 'NARRATIVE_WEIGHT_RANGE')]:
            with self.subTest(text=text):
                status, result = self.post(note_http.body(None, text))
                self.assertEqual(status, 422)
                self.assertEqual(result, {'error': 'invalid clinical request', 'error_code': code})
                self.assertNotIn('SYNTHETIC', json.dumps(result))
                self.assertIn(code, clinical_note_api.NARRATIVE_NUMBER_CODES)


if __name__ == '__main__':
    unittest.main()
