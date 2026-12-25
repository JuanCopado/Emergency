"""F2: the unit shown beside a value is contract data, not text parsed from a label."""
import unittest

from acute_medication_api import _numeric_field_contract, _numeric_inputs, _numeric_provenance_lines, catalog
from acute_medication_contracts import NUMERIC_FIELD_UNITS, field

ALLOWED = {'', '%', 'U', 'UI anti-Xa', 'años', 'horas', 'kg', 'mL', 'meses', 'mg', 'mg/dL', 'mg/kg', 'mg/mL',
           'mg/min', 'microgramos', 'microgramos/mL', 'min', 'mmol/L', 'units/mL'}
COUNTS = {'pretreatment_inr', 'previous_complete_5g_courses', 'prior_bzd_doses', 'prior_im_doses', 'shock_count'}
# Independent reading of the unit from the key's own suffix.
SUFFIX = [('_mg_dl', 'mg/dL'), ('_mmol_l', 'mmol/L'), ('_mg_kg', 'mg/kg'), ('_mg_min', 'mg/min'), ('_mg_ml', 'mg/mL'),
          ('_micrograms', 'microgramos'), ('_years', 'años'), ('_months', 'meses'), ('_hours', 'horas'),
          ('_min', 'min'), ('_ml', 'mL'), ('_mg', 'mg'), ('_kg', 'kg')]


def entry(whole, unit):
    return {'schema': 'clinical-decimal/v1', 'whole': whole, 'fraction': '', 'unit': unit,
            'origin': {'kind': 'validated_text', 'raw': whole}}


class ExplicitUnits(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = catalog()['regimens']
        cls.fields = [(row, f) for row in cls.rows for f in row['fields'] if f['kind'] == 'number']

    def find(self, regimen, key):
        return next((r, f) for r, f in self.fields if r['id'] == regimen and f['key'] == key)

    def test_every_catalogue_number_has_a_plain_explicit_unit(self):
        self.assertGreater(len(self.fields), 90)
        for row, item in self.fields:
            with self.subTest(regimen=row['id'], field=item['key']):
                self.assertIn(item['unit'], ALLOWED)
                self.assertNotRegex(item['unit'], r'\d|;')
                self.assertEqual(item['unit'] == '', item['key'] in COUNTS)
                self.assertEqual(_numeric_field_contract(item)['unit'], item['unit'])

    def test_unit_agrees_with_the_key_and_with_the_printed_label(self):
        for row, item in self.fields:
            with self.subTest(regimen=row['id'], field=item['key']):
                expected = next((u for suffix, u in SUFFIX if item['key'].endswith(suffix)), None)
                if expected is not None:
                    self.assertEqual(item['unit'], expected)
                if item['key'] == 'concentration':
                    self.assertIn('(' + item['unit'], item['label'])

    def test_label_notes_never_become_a_unit(self):
        for regimen, key, unit in [('anaphylaxis-adult', 'elapsed_min', 'min'), ('status-lorazepam', 'prior_bzd_doses', ''),
                                   ('anaphylaxis-under6months', 'age_months', 'meses')]:
            with self.subTest(regimen=regimen, field=key):
                self.assertEqual(self.find(regimen, key)[1]['unit'], unit)

    def test_transport_rejects_the_former_annotated_unit(self):
        row, _ = self.find('anaphylaxis-adult', 'elapsed_min')
        values, provenance = _numeric_inputs(row, {'elapsed_min': entry('10', 'min')})
        self.assertEqual(values['elapsed_min'], 10)
        self.assertRegex(_numeric_provenance_lines(row, provenance)[0], r': 10 min · ')
        for stale in ['0 si ninguna', '', 'horas']:
            with self.subTest(unit=stale), self.assertRaises(ValueError):
                _numeric_inputs(row, {'elapsed_min': entry('10', stale)})

    def test_undeclared_numeric_field_fails_closed(self):
        with self.assertRaisesRegex(ValueError, 'explicit unit'):
            field('new_value', 'Nuevo valor (mg)', 'number')
        with self.assertRaisesRegex(ValueError, 'explicit unit'):
            field('concentration', 'Concentración (mg/mL)', 'number')
        self.assertNotIn('concentration', NUMERIC_FIELD_UNITS)
        self.assertNotIn('unit', field('confirmed', 'Confirmado (0 o 1)', expected=True))


if __name__ == '__main__':
    unittest.main()
