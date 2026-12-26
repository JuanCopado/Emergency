"""IMP-12 3K/3L: NICE NG29, CG84 and NG18, and WHO 2024. Text approved by the owner on 25/12/2026 (issue #209).

Fixes labels, limits and "not executable" marks. It is not clinical validation: CLINICALLY_PENDING.
"""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402
from pediatric_emergency_calculator import maintenance_ml_day as emergency_maintenance_ml_day  # noqa: E402
from pediatric_fluid_calculator import maintenance_ml_day, maintenance_ml_h  # noqa: E402


def line(module, start):
    found = [x[2:] for x in load(ROOT, module).splitlines() if x.startswith('- ' + start)]
    assert len(found) == 1, (module, start, len(found))
    return found[0]


class NiceWhoPaediatricLines(unittest.TestCase):
    def has(self, text, *anchors):
        for anchor in anchors:
            self.assertIn(anchor, text)

    def test_hyponatraemia_ceiling_is_a_limit_and_keeps_its_scope(self):
        text = line('pediatric-electrolyte-emergencies', '**3L-EL05 |')
        self.has(text, 'DURING IV fluid therapy', 'immediate expert advice', '12 mmol/L in 24 h', 'a ceiling, not a target',
                 'no limit for the period before symptoms resolve', 'not written for hyponatraemia already present on arrival',
                 'the RCH limit is pending its original')
        self.assertTrue(line('pediatric-iv-fluid-therapy', '**Acute symptomatic hyponatraemia during IV therapy')
                        .endswith('Correction limit: see 3L-EL05.'))

    def test_maintenance_usual_volume_matches_the_formula(self):
        text = line('pediatric-iv-fluid-therapy', '**3K-FL01 |')
        self.has(text, '2500 mL in 24 h (males)', '2000 mL in 24 h (females)', '2000 mL/day above 45 kg', '2500 mL/day above 70 kg',
                 'not an absolute maximum', 'stop maintenance at 2400 mL/day', 'not by NICE')
        self.assertIsNone(re.search(r'\d,\d{3}', text))
        for daily in (maintenance_ml_day, emergency_maintenance_ml_day):
            self.assertEqual([daily(w) for w in (10, 20, 45, 64, 65, 70, 100)], [1000, 1500, 2000, 2380, 2400, 2400, 2400])
        self.assertEqual((maintenance_ml_h(70), maintenance_ml_h(70, 0.5)), (100, 50))

    def test_hypernatraemia_guidelines_are_not_merged(self):
        text = line('pediatric-iv-fluid-therapy', '**3K-FL02 |')
        ng29, cg84 = text.split('CG84 (gastroenteritis, under 5):')
        self.has(ng29, '48 h', '12 mmol/L in 24 h', 'every 4-6 h')
        self.has(cg84, 'urgent expert advice', 'below 0.5 mmol/L per hour', 'neither document prints the "10"')

    def test_cg84_age_label_on_every_gastroenteritis_line(self):
        self.has(line('pediatric-iv-fluid-therapy', '**Gastroenteritis without shock:**'), 'NICE CG84 (2009, children under 5 years)')
        for start in ('**Gastroenteritis with shock:**', '**IV rehydration after gastroenteritis'):
            self.assertTrue(line('pediatric-iv-fluid-therapy', start).endswith('[NICE CG84, children under 5 years.]'))
        self.has(line('pediatric-iv-fluid-therapy', '**3K-GE01 |'), 'ORS 5 mL/kg after each large watery stool', 'No antidiarrhoeal drugs',
                 'Its 48 h applies only to hypernatraemia')

    def test_who_antibiotics_stay_not_executable(self):
        text = line('pediatric-dehydration-shock', '**3K-GE02 |')
        self.has(text, 'CC BY-NC-SA 3.0 IGO', 'cholera not covered', 'up to 14 days (table 2) and 10-14 days (remarks)',
                 'suggested against in acute watery diarrhoea', '15 mg/kg per dose twice daily for 3 days', '50-80 mg/kg daily for 3 days',
                 'no route and no maximum dose', 'not executable without a verified product label', 'see 3L-EL03')

    def test_ng18_is_labelled_apart_from_ispad(self):
        text = load(ROOT, 'pediatric-dka')
        header = text.index('**Other guideline position (not selected over ISPAD 2026 above): NICE NG18')
        self.assertGreater(header, text.index('Use pediatric_dka_calculator.py'))
        self.assertIn('Do not mix its steps with those of ISPAD', text[header:])
        for number in range(1, 6):
            body = line('pediatric-dka', f'**3L-DK0{number} |')
            self.has(body, 'NICE NG18 2015, UK, under update; not selected over ISPAD 2026')
            self.assertGreater(text.index(body), header)
        self.has(line('pediatric-dka', '**3L-DK02 |'), 'subtract these boluses from the deficit', 'do NOT subtract it', 'capped at 75 kg',
                 'do not by themselves mean shock', 'No extra IV fluid for urinary losses')
        self.has(line('pediatric-dka', '**3L-DK04 |'), '1-2 h after IV fluids are started',
                 'Do not switch to subcutaneous insulin until ketosis is resolving')
        self.has(line('pediatric-dka', '**3L-DK05 |'), 'OR sodium chloride 2.7% or 3%', 'treat immediately', 'seek specialist advice at once',
                 'does not replace the 2.7% 2 mL/kg bolus for hyponatraemia')

    def test_ng18_sodium_rise_is_not_always_reassuring(self):
        self.has(line('pediatric-dka', '**3L-DK03 |'), 'a fall, or a rapid and sustained rise, may indicate cerebral oedema')

    def test_cg84_antibiotic_exceptions_are_complete(self):
        self.has(line('pediatric-iv-fluid-therapy', '**3K-GE01 |'), 'Antibiotics are not routine', 'septicaemia', 'spread outside the gut',
                 'malnutrition or immunocompromise', 'C. difficile', 'giardiasis', 'dysenteric shigellosis, dysenteric amoebiasis, or cholera')

    def test_ng29_maintenance_population_points_neonates_to_their_own_rates(self):
        self.has(line('pediatric-iv-fluid-therapy', '**3K-FL01 |'), '29 days to under 16 years',
                 'term neonates have separate rates in recommendation 1.4.2')

    def test_ng18_potassium_or_is_never_an_order(self):
        text = line('pediatric-dka', '**3L-DK03 |')
        self.has(text, 'with "or"; ambiguous, NOT executable', 'potassium in the fluids before insulin starts')
        # The canonical rule (ISPAD) still needs both conditions.
        self.assertIn('defer potassium until K <5.5 and urine output is documented', load(ROOT, 'pediatric-dka'))


if __name__ == '__main__':
    unittest.main()
