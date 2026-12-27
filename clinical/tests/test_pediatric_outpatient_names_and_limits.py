"""Outpatient paediatric engine: names in es/pt/en and typing-error limits (owner decision #209/8107330170)."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from pediatric_outpatient_alert_engine import evaluate  # noqa: E402
from pediatric_outpatient_calculator import calculate, load_registry  # noqa: E402

RULES = json.loads((ROOT / 'qa/pediatric-outpatient-alert-rules.json').read_text(encoding='utf-8'))
AMOX, CEFA = 'amoxicillin-aom', 'cefalexin-gas-sore-throat-nonimmediate-penicillin-allergy'
IBU, PARA = 'ibuprofen-pain-fever-home', 'paracetamol-pain-fever-home'
FLAGS = {'home_analgesia_antipyresis_appropriate': True, 'ibuprofen_age_weight_product_checked': True,
         'secondary_headache_red_flags_excluded': True}


def child(**extra):
    return {'age_months': 24, 'actual_weight_kg': 12, 'ideal_weight_kg': 12, 'allergies': [],
            'active_medications': [], **FLAGS, **extra}


def codes(regimen, severity=None, **extra):
    return {a['code'] for a in evaluate(regimen, child(**extra))['alerts'] if severity in (None, a['severity'])}


class NamesInThreeLanguages(unittest.TestCase):
    def test_same_allergy_blocks_in_every_language(self):
        cases = {
            AMOX: ('penicillin', 'penicilina', 'Alergia a la PENICILINA', 'amoxicilina', 'Augmentine', 'Clavamox',
                   'betalactámicos', 'β-lactámicos', 'penicilínicos', 'amoxicilinas', 'AINE y amoxicilina',
                   'anafilaxia a cefalexina', {'class': 'penicilínicos'}),
            IBU: ('ibuprofeno', 'aspirin', 'aspirina', 'ácido acetilsalicílico', 'AINE', 'AINEs', 'naproxeno',
                  'anti-inflamatórios', 'Neobrufen; penicilina', {'class': 'antiinflamatorio no esteroideo'}),
            PARA: ('paracetamol', 'acetaminophen', 'acetaminofén', 'Ben-u-ron', 'Panadol'),
        }
        for regimen, names in cases.items():
            for name in names:
                with self.subTest(regimen=regimen, name=name):
                    self.assertTrue(evaluate(regimen, child(allergies=[name]))['blocked'])

    def test_severe_words_raise_the_cross_class_alert(self):
        self.assertIn('ALLERGY_BETA_LACTAM', codes(CEFA, 'ALERT', allergies=['penicilina']))
        for name in ('anafilaxia a penicilina', 'shock anafiláctico por penicilina', 'DRESS por penicilina',
                     'edema de glotis por penicilina', {'substance': 'penicilina', 'phenotype': 'inmediata'},
                     {'substance': 'penicilina', 'severity': 'grave'}):
            with self.subTest(name=name):
                self.assertIn('ALLERGY_BETA_LACTAM', codes(CEFA, 'STOP', allergies=[name]))

    def test_non_immediate_reaction_keeps_its_alert(self):
        for phenotype in ('non_immediate', 'no inmediata'):
            self.assertNotIn('ALLERGY_BETA_LACTAM',
                             codes(CEFA, 'STOP', allergies=[{'substance': 'penicillin', 'phenotype': phenotype}]))

    def test_severe_reactions_in_portuguese_and_abbreviated(self):
        for text in ('penicilina, necrólise epidérmica', 'NET por penicilina', 'edema de glote por penicilina',
                     'edema da glote, penicilina', 'laringospasmo penicilina'):
            with self.subTest(text=text):
                self.assertIn('ALLERGY_BETA_LACTAM', codes(CEFA, 'STOP', allergies=[text]))

    def test_second_unknown_name_is_never_silent(self):
        for text in ('penicilina. Marcax', 'penicilina (Marcax)', 'penicilina - Marcax', 'penicilina & Marcax',
                     'penicilina con Marcax', 'penicilina ou Marcax', 'penicilina y 布洛芬'):
            with self.subTest(text=text):
                self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[text]))

    def test_strengths_and_no_medication_are_not_unknown_names(self):
        for text in ('Apiretal 100 mg/ml', 'Dalsy 20 mg/ml', 'salbutamol 2 puff/4 h', 'ninguna', 'no', 'nada'):
            self.assertNotIn('MEDICATION_NOT_RECOGNISED', codes(AMOX, active_medications=[text]), text)
        self.assertIn('MEDICATION_NOT_RECOGNISED', codes(AMOX, active_medications=['Apiretal 500 mg/Marcax']))

    def test_other_scripts_are_never_silent(self):
        for name in ('阿莫西林', 'ибупрофен', 'アモキシシリン', 'أموكسيسيلين'):
            for text in (name, f'penicilina; {name}', f'penicilina {name}', f'{name} penicilina', f'penicilina、{name}'):
                with self.subTest(text=text):
                    self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[text]))
                    self.assertIn('MEDICATION_NOT_RECOGNISED', codes(IBU, 'CAUTION', active_medications=[text]))
        self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[{'substance': 'penicilina', 'class': '青霉素'}]))
        self.assertIn('ALLERGY_EXACT', codes(IBU, 'STOP', allergies=['布洛芬 ibuprofeno']))
        self.assertNotIn('ALLERGY_NOT_RECOGNISED', codes(IBU, allergies=['β-lactámicos']))

    def test_no_allergies_statement_never_hides_unreadable_text(self):
        for text in ('sin alergias; 阿莫西林', 'sem alergias; ибупрофен', 'NKDA; アモキシシリン',
                     'no known allergies; أموكسيسيلين', 'ninguna, 布洛芬', 'no 阿莫西林', '阿莫西林 no'):
            for item in (text, {'substance': text}, {'name': text}):
                with self.subTest(item=item):
                    self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[item]))
        self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[{'substance': 'none', 'class': '青霉素'}]))
        for text in ('ninguna 布洛芬', 'no 布洛芬', 'amoxicillin 布洛芬'):
            for item in (text, {'name': text}):
                self.assertIn('MEDICATION_NOT_RECOGNISED', codes(IBU, 'CAUTION', active_medications=[item]), item)
        for text in ('sin alergias', 'sem alergias', 'NKDA', 'no known allergies'):
            self.assertNotIn('ALLERGY_NOT_RECOGNISED', codes(IBU, allergies=[text]), text)

    def test_unreadable_text_in_any_field_is_reported(self):
        for item in ({'substance': 'paracetamol', 'note': '阿莫西林'}, {'name': 'paracetamol', 'class': '青霉素'},
                     {'name': 'paracetamol', 'substance': 'ибупрофен'}, {'class': '阿莫西林'},
                     {'name': 'paracetamol', 'class': ['阿莫西林']}, {'substance': 'sin alergias', 'note': ['阿莫西林']}):
            with self.subTest(item=item):
                self.assertIn('ALLERGY_NOT_RECOGNISED', codes(IBU, 'ALERT', allergies=[item]))
                self.assertIn('MEDICATION_NOT_RECOGNISED', codes(IBU, 'CAUTION', active_medications=[item]))
        for text in ('paracetamol ʳ', 'paracetamol'):
            self.assertNotIn('MEDICATION_NOT_RECOGNISED', codes(IBU, active_medications=[text]), text)

    def test_invisible_and_direction_marks_do_not_hide_an_allergy(self):
        for text in ('ibu\u200bprofeno', '\u200fibuprofeno', '\u202eibuprofeno\u202c', 'ibu\u00adprofeno'):
            with self.subTest(text=ascii(text)):
                self.assertTrue(codes(IBU, 'STOP', allergies=[text]) or
                                'ALLERGY_NOT_RECOGNISED' in codes(IBU, 'ALERT', allergies=[text]))

    def test_unrelated_allergy_does_not_block(self):
        self.assertFalse(evaluate(PARA, child(allergies=['ibuprofeno', 'penicilina']))['blocked'])
        self.assertFalse(evaluate(IBU, child(allergies=['paracetamol']))['blocked'])

    def test_unrecognised_names_are_never_silent(self):
        self.assertIn('ALLERGY_NOT_RECOGNISED', codes(AMOX, 'ALERT', allergies=['marca inventada']))
        self.assertIn('MEDICATION_NOT_RECOGNISED', codes(AMOX, 'CAUTION', active_medications=['marca inventada']))
        self.assertNotIn('ALLERGY_NOT_RECOGNISED', codes(AMOX, allergies=['ibuprofeno']))
        for item in ('ibuprofeno y marca inventada', 'marca inventada; ibuprofeno', {'class': 'otra'},
                     {'substance': 'marca inventada', 'class': 'antibiótico'}):
            with self.subTest(item=item):
                self.assertIn('ALLERGY_NOT_RECOGNISED', codes(AMOX, 'ALERT', allergies=[item]))
        for text in ('NKDA', 'Sin alergias conocidas', 'nenhuma'):
            self.assertNotIn('ALLERGY_NOT_RECOGNISED', codes(AMOX, allergies=[text]), text)
        for text in ('drops', 'Apiretal y marca inventada'):
            self.assertIn('MEDICATION_NOT_RECOGNISED', codes(AMOX, 'CAUTION', active_medications=[text]), text)

    def test_metamizole_allergy_is_reviewed_before_ibuprofen(self):
        for name in ('metamizol', 'Nolotil', 'dipirona'):
            self.assertIn('ALLERGY_RELATED_MEDICINE', codes(IBU, 'ALERT', allergies=[name]), name)

    def test_duplicates_and_interactions(self):
        for name in ('acetaminofén', 'Panadol', 'paracetamol 500 mg'):
            self.assertIn('DUPLICATE_INGREDIENT', codes(PARA, 'ALERT', active_medications=[name]), name)
        self.assertIn('DUPLICATE_CLASS', codes(IBU, 'ALERT', active_medications=['naproxeno']))
        self.assertIn('DRUG_INTERACTION:ibuprofen-anticoagulant', codes(IBU, active_medications=['varfarina']))
        self.assertIn('DRUG_INTERACTION:ondansetron-qt',
                      codes('ondansetron-migraine-vomiting-ed', active_medications=['azitromicina']))

    def test_dictionary_is_unambiguous_and_covers_registry_drugs(self):
        owner = {}
        for name, aliases in RULES['name_aliases'].items():
            for term in (name, *aliases):
                self.assertEqual(owner.setdefault(term, name), name, term)
        self.assertFalse([e['drug'] for e in load_registry()['entries']
                          if 'MEDICATION_NOT_RECOGNISED' in codes(AMOX, active_medications=[e['drug']])])


class TypingErrorLimits(unittest.TestCase):
    def test_ideal_weight_cannot_raise_the_dose(self):
        self.assertIn('IDEAL_ABOVE_ACTUAL_WEIGHT', codes(PARA, 'STOP', ideal_weight_kg=12.1))
        self.assertNotIn('IDEAL_ABOVE_ACTUAL_WEIGHT', codes(PARA, ideal_weight_kg=11))

    def test_weight_must_fit_age(self):
        for age, weight in ((3, 21), (12, 3.9), (59, 61), (60, 5.9), (143, 151), (144, 11.9)):
            with self.subTest(age=age, weight=weight):
                self.assertIn('WEIGHT_AGE_IMPLAUSIBLE', codes(AMOX, 'STOP', age_months=age, actual_weight_kg=weight))
        for age, weight in ((3, 20), (12, 4), (59, 60), (60, 6), (143, 150), (144, 12), (216, 180)):
            with self.subTest(age=age, weight=weight):
                self.assertFalse({'WEIGHT_AGE_IMPLAUSIBLE', 'AGE_IMPLAUSIBLE'} &
                                 codes(AMOX, age_months=age, actual_weight_kg=weight, ideal_weight_kg=weight))
        self.assertIn('AGE_IMPLAUSIBLE', codes(AMOX, 'STOP', age_months=217, actual_weight_kg=60))

    def test_concentration_volume_and_days(self):
        for concentration in (0.001, 0.09, 301):
            with self.subTest(concentration=concentration), self.assertRaises(ValueError):
                calculate(PARA, child(), {'concentration_mg_per_ml': concentration, 'external_concentration_verified': True},
                          selected_duration_days=1)
        with self.assertRaisesRegex(ValueError, '50 mL per dose'):
            calculate(PARA, child(), {'concentration_mg_per_ml': 3.5, 'external_concentration_verified': True},
                      selected_duration_days=1)
        with self.assertRaisesRegex(ValueError, 'whole number'):
            calculate(PARA, child(), selected_duration_days=1.5)

    def test_ibuprofen_under_six_months_follows_its_own_note(self):
        small = dict(age_months=4, ideal_weight_kg=5)
        self.assertIn('IBUPROFEN_UNDER_6_MONTHS_WEIGHT', codes(IBU, 'STOP', actual_weight_kg=5, **small))
        with self.assertRaisesRegex(ValueError, 'at most 24 h'):
            calculate(IBU, child(actual_weight_kg=6, **small), selected_duration_days=2)
        self.assertEqual(calculate(IBU, child(actual_weight_kg=6, **small), selected_duration_days=1)['dose_mg'], 60)

    def test_ondansetron_and_congenital_long_qt(self):
        regimen = 'ondansetron-migraine-vomiting-ed'
        self.assertTrue(evaluate(regimen, child(known_congenital_long_qt=True))['blocked'])
        self.assertFalse(evaluate(regimen, child(known_qt_prolongation_or_ventricular_arrhythmia=True))['blocked'])


if __name__ == '__main__':
    unittest.main()
