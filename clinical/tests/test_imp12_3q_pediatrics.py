"""IMP-12 3Q: BSPED 2023, IPFNG 2023, BSH 2025, NatPSA/2025/005, French SCD guideline 2025 and McMaster ITP 2026.

Text approved by the owner on 25/12/2026 (issue #209, comment 8071401256) and corrected after the independent audit, also with the owner's approval. Fixes labels, limits and "not executable" marks.
It is not clinical validation: CLINICALLY_PENDING.
"""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402

ADRENAL, HEMONC = 'pediatric-adrenal-crisis', 'pediatric-hematology-oncology-emergencies'


def line(module, start):
    found = [x[2:] for x in load(ROOT, module).splitlines() if x.startswith('- ' + start)]
    assert len(found) == 1, (module, start, len(found))
    return found[0]


class PaediatricAdrenalAndHaematologyLines(unittest.TestCase):
    def has(self, text, *anchors):
        for anchor in anchors:
            self.assertIn(anchor, text)

    def test_bsped_doses_sit_next_to_rch_without_replacing_them(self):
        rch = line(ADRENAL, 'Give stress-dose hydrocortisone immediately.')
        self.has(rch, 'birth--6 weeks 25 mg; 6 weeks--2 years 25 mg; 3--12 years 50 mg; >12 years 100 mg')
        text = line(ADRENAL, '**3Q-AD01 |')
        self.has(text, 'not selected over it', 'under 1 year 25 mg; 1-5 years 50 mg; 6 years and over 100 mg', '2 mg/kg (maximum 100 mg)',
                 'under 28 days 4 mg/kg', 'twice the RCH dose above at 1-2 years (50 versus 25 mg) and at 6-12 years (100 versus 50 mg)',
                 'Use one schedule, not a mixture', 'never a reason to delay the first dose')

    def test_maintenance_and_deficit_are_not_added(self):
        self.has(line(ADRENAL, '**3Q-AD02 |'), '10% glucose 2 mL/kg IV', '10 mL/kg', 'does not include the deficit', 'Do not add one to the other')

    def test_age_gap_is_not_executable_and_does_not_delay(self):
        self.has(line(ADRENAL, '**3Q-AD03 |'), 'a 2-year-old falls in the first band (25 mg)', 'the year between the second and third birthday is not covered',
                 'not executable for that age until it is', 'Do not delay hydrocortisone')

    def test_spanish_vial_notice_matches_the_adult_module(self):
        text = line(ADRENAL, '**3Q-AD04 |')
        self.has(text, 'Spain only', '74.53 mg of hydrocortisone, not 100 mg', 'about 25% less', '100 mg in 1 mL and are not copied here')
        self.assertIn('**74.53 mg of hydrocortisone**', (ROOT / 'modules/renal-metabolic.md').read_text(encoding='utf-8'))
        self.assertEqual(round(100 - 74.53), 25)

    def test_neutropenia_position_keeps_rch_times_and_shows_the_amikacin_difference(self):
        text = line(HEMONC, '**3Q-HO01 |')
        self.has(text, 'not selected over RCH', 'only if clinically unstable', 'RCH above also adds amikacin', 'No antibiotic dose in mg/kg is printed',
                 'The RCH 30 and 60 min limits above are unchanged')
        self.has(line(HEMONC, '**3Q-HO02 |'), 'not an emergency department decision', 'do not broaden antibiotics (strong, low)', 'not executable')

    def test_empirical_antifungal_needs_neutropenia_that_does_not_respond_to_antibiotics(self):
        text = line(HEMONC, '**3Q-HO02 |')
        self.has(text, 'prolonged febrile neutropenia (96 h or more) unresponsive to broad-spectrum antibacterial therapy', 'becoming clinically unstable: escalate',
                 'initial blood cultures negative at 48 h')
        self.assertNotIn('Fever for 96 h or more', text)

    def test_tumour_lysis_limits_and_g6pd_exception(self):
        self.has(line(HEMONC, '**3Q-HO03 |'), '2.5-3 L/m²/day (narrative) and 2-3 L/m²/day (recommendation)', '100 mg/m² every 8 h',
                 'each also met by a 25% increase from baseline', 'also met by a 25% decrease from baseline', 'age over 12 years, or age-adjusted',
                 'intermediate risk when allopurinol or febuxostat cannot be taken', 'Febuxostat is not recommended in children', 'fixed 3 mg rasburicase dose is for adult prophylaxis only')
        text = line(HEMONC, '**3Q-HO04 |')
        self.has(text, 'up to 4 L/m²/day', 'printed for adults only', '0.2 mg/kg/day for up to 7 days', 'only if symptomatic', 'the responsible consultant decides',
                 'UNKNOWN result', 'known G6PD deficiency remains a contraindication', 'a ceiling, not a target', 'add no potassium')
        # The earlier canonical safeguard stays in the module.
        self.assertIn('Rasburicase is contraindicated with G6PD deficiency; do not treat unknown G6PD status as a negative test', load(ROOT, HEMONC))

    def test_alert_time_is_a_ceiling_and_strengths_are_not_executable(self):
        self.has(line(HEMONC, '**3Q-HO05 |'), 'within 1 h of prescribing', 'not a period to wait', 'not executable for preparation')

    def test_sickle_cell_lines_print_no_dose_and_keep_their_scope(self):
        crisis, chest, transfusion = (line(HEMONC, f'**3Q-HO0{n} |') for n in (6, 7, 8))
        self.has(crisis, 'No codeine under 12 years', '1.5 L/m²/day, not above 2 L/m²/day or 3 L/day', 'not written for acute chest syndrome',
                 'Shock is treated as shock', 'no analgesic dose is printed')
        self.has(chest, 'No routine systemic corticosteroid')
        self.has(transfusion, 'Acute splenic sequestration', 'more than 2 g/dL', 'ideally within 2 h of onset', 'Haemorrhagic stroke may also need', 'no higher than 33% ± 3%',
                 'transfusion should probably be avoided', 'no transfusion volume', 'not executable without haematology', 'Do not wait for the haemoglobin fall')
        for text in (crisis, chest, transfusion):
            self.assertIsNone(re.search(r'\d\s?(?:mg|mcg|µg|mL)/kg', text))

    def test_itp_line_is_limited_to_critical_bleeding_and_states_its_gaps(self):
        self.has(line(HEMONC, '**3Q-HO09 |'), '30 mg/kg/day IV, up to 1 g (for 3 days in the summary for adults and children, p. 5559), OR',
                 'dexamethasone 0.6 mg/kg/day IV for 4 days, maximum 40 mg/day', 'at least 1 dose in the same summary',
                 '0.8-1.0 g/kg for 1 or 2 consecutive days', '10-15 mg/kg IV, maximum 1 g, every 8 h', '5-10 µg/kg SC', 'only if Rh-positive and not asplenic',
                 'Alternative to immunoglobulin: anti-D', 'boxed warning for intravascular haemolysis', 'Alternative to tranexamic acid: aminocaproic acid, loading dose',
                 'maintenance not executable', 'not for uncomplicated thrombocytopenia')

    def test_paediatric_cord_compression_gap_is_declared(self):
        self.has(line(HEMONC, '**3Q-HO10 |'), 'does not prove that none exists', 'do not transfer its doses to a child')


if __name__ == '__main__':
    unittest.main()
