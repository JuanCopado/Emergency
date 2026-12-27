"""IMP-12 3Q: BSPED 2023, IPFNG 2023, BSH 2025, NatPSA/2025/005, French SCD guideline 2025, McMaster ITP 2026 and four RCH guidelines.

Text approved by the owner on 25/12/2026 (issue #209, comment 8071401256) and corrected after the independent audit, also with the owner's approval.
Second batch (four RCH guidelines): text approved on 26/12/2026 (issue #209, comment 8108095943). Fixes labels, limits and "not executable" marks.
It is not clinical validation: CLINICALLY_PENDING.
"""
import re
import sys
import json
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
                 'Both RCH tables print "6 weeks-2 years" and "3-12 years"', 'The gap is in the source: not executable for that age', 'Do not delay hydrocortisone')
        self.assertNotIn('has not been checked yet', line(ADRENAL, '**3Q-AD03 |'))

    def test_rch_tables_differ_at_age_six_and_the_crisis_schedule_stays(self):
        text = line(ADRENAL, '**3Q-AD05 |')
        self.has(text, 'Crisis table: 3-6 years 12.5 mg, 7-12 years 25 mg', 'Perioperative table: 3-5 years 12.5 mg, 6-12 years 25 mg', 'internal discrepancy, as printed',
                 'The crisis schedule above stays as it is', 'must not be delayed')
        self.has(line(ADRENAL, 'Continue hydrocortisone every 6 h'), 'age 3--6 years **12.5 mg q6h**; age 7--12 years **25 mg q6h**')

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

    def test_priapism_shows_both_guidelines_and_selects_neither(self):
        self.has(line(HEMONC, '**3Q-HO08 |'), 'transfusion is also suggested when non-invasive and invasive treatments fail, or after at least 4 h (R19.5)',
                 'RCH does not recommend it: see 3Q-HO11')
        self.has(line(HEMONC, '**3Q-HO11 |'), 'neither selected', 'Acute transfusion is not recommended to manage priapism', 'No ice', 'haematology decides',
                 'Do not delay urology, injection or drainage', 'not executable')

    def test_splenic_sequestration_volume_keeps_its_limits(self):
        self.has(line(HEMONC, '**3Q-HO12 |'), 'at least 20 g/L below', 'First transfusion 5-10 mL/kg', 'initial haemoglobin target 50-60 g/L', '0.9% sodium chloride 10-20 mL/kg',
                 'increases the risk of stroke', 'printed as an initial target; do not take it as a final one', 'Do not wait for the haemoglobin result if there is shock')

    def test_acute_chest_saturation_matches_rch_2026(self):
        self.has(line(HEMONC, 'Acute chest syndrome: oxygen'), 'RCH 2026 target 95% or more, 3Q-HO13')
        self.assertNotIn('>96%', load(ROOT, HEMONC))
        self.has(line(HEMONC, '**3Q-HO13 |'), 'a saturation of 95% or more', 'consider antibiotics if pneumonia is strongly suspected', 'initial simple transfusion to haemoglobin 100 g/L',
                 'haemoglobin is below 50 g/L', 'should generally not exceed 100 g/L', 'do not merge the two sets of targets')

    def test_mediastinal_mass_airway_warnings(self):
        text = line(HEMONC, '**3Q-HO14 |')
        self.has(text, 'never force them to lie flat', 'only if the child can lie flat comfortably', 'no corticosteroids without consulting oncology',
                 'before any sedation', 'not executable')
        self.assertIsNone(re.search(r'\d\s?(?:mg|mcg|µg|mL)/kg', text))

    def test_rch_neutropenia_differences_are_labelled(self):
        self.has(line(HEMONC, '**3Q-HO15 |'), 'neither selected', 'the table prints only the second reason: internal discrepancy', 'after 24-48 h', '24-72 h in 3Q-HO02',
                 'more than 72 h here and 96 h or more in 3Q-HO02', 'without delaying the first antibiotic', 'not to the emergency department', 'not executable')

    def test_sickle_morphine_figure_is_limited_to_the_printed_age(self):
        text = line(HEMONC, 'Sickle vaso-occlusive pain')
        self.has(text, 'RCH prints no morphine dose in its sickle-cell guideline', '0.05 mg/kg IV or subcutaneous only for 1-12 months', 'see 3S-BU06 in `pediatric-burns`')
        self.assertNotIn('RCH includes morphine', load(ROOT, HEMONC))
        self.has(line('pediatric-burns', '**3S-BU06 |'), 'under 1 month 0.025 mg/kg', '1–12 months 0.05 mg/kg', 'over 12 months up to 0.2 mg/kg (maximum 5–10 mg')

    def test_audit_corrections_keep_the_safety_conditions(self):
        self.has(line(HEMONC, '**3Q-HO13 |'), 'transfusion should not be withheld in a life-threatening situation because it is unavailable', 'code stroke with haematology consultation',
                 'Safety note, not printed: the discussion with haematology must not delay a life-saving transfusion.')
        self.has(line(HEMONC, '**3Q-HO11 |'), 'consider transfer, ideally to a sickle-cell treatment centre')
        self.has(line(HEMONC, '**3Q-HO15 |'), 'Stop amikacin and/or vancomycin, if started', 'discuss either exception with infectious diseases', 'consult infectious diseases; amphotericin')
        self.has(line(HEMONC, '**3Q-HO14 |'), 'distended jugular veins, muffled cardiac sounds, low blood pressure', 'consider CT chest, only if the child can lie flat comfortably', 'flow cytometry')
        # The coverage catalogue reads the bare word as the HEART score.
        self.assertNotRegex(line(HEMONC, '**3Q-HO14 |'), r'(?i)\bheart\b')
        self.has(line(HEMONC, 'Sickle vaso-occlusive pain'), 'and different doses for other ages: see 3S-BU06')

    def test_acute_chest_syndrome_antibiotics_are_attributed(self):
        text = line(HEMONC, 'Acute chest syndrome: oxygen')
        self.has(text, 'the two guidelines differ and neither is selected', '3Q-HO07', '3Q-HO13', 'considers antibiotics if pneumonia is strongly suspected', 'IV third-generation cephalosporin to any febrile child')
        self.assertNotIn('atypical coverage', text)

    def test_acute_chest_syndrome_minor_corrections(self):
        self.has(line(HEMONC, 'Acute chest syndrome: oxygen'), 'Avoid excess fluids, which may precipitate acute chest syndrome (3Q-HO13).')
        self.assertNotIn('worsen pulmonary disease', load(ROOT, HEMONC))
        self.has(line(HEMONC, '**3Q-HO13 |'), 'treat concomitant conditions such as an asthma exacerbation', 'For both antibiotic indications, RCH refers to the local antimicrobial guidelines.')
        # Hindi 'samjhauta' means agreement, not physiological compromise.
        folder = ROOT.parent / 'app/src/clinical-guides/clinicalTranslations'
        for name in (HEMONC, 'pediatric-major-trauma'):
            self.assertNotRegex((folder / f'{name}.json').read_text(encoding='utf-8'), 'समझौत')

    def test_translations_keep_the_threshold_and_the_unselected_label(self):
        path = ROOT.parent / 'app/src/clinical-guides/clinicalTranslations' / f'{HEMONC}.json'
        locales = json.loads(path.read_text(encoding='utf-8'))['locales']

        def text(locale, start):
            return next(b['text'] for b in locales[locale]['blocks'] if b['text'].startswith(start))
        # 'Compromise' must not narrow to 'instability', nor 'distress' to 'failure'.
        # Hindi keeps the English term alone until a Hindi-speaking physician translates it.
        self.assertEqual(sum('systemic compromise' in b['text'] for b in locales['hi']['blocks']), 2)
        self.assertFalse(any('प्रणालीगत प्रभाव' in b['text'] or 'प्रणालीगत अस्थिरता' in b['text'] for b in locales['hi']['blocks']))
        self.assertNotIn('дыхательной недостаточности', text('ru', '**3Q-HO13 |'))
        self.assertNotIn('дыхательная недостаточность', text('ru', '**3Q-HO14 |'))
        old = {'fr': 'préférée', 'it': 'preferita', 'de': 'vorgezogen', 'ja': '優先しない', 'ko': '우선하지', 'ar': 'فضيل', 'tr': 'tercih edilmez', 'ru': 'не предпочтена', 'zh': '不优先'}
        for locale, words in old.items():
            for line_id in ('3Q-HO11', '3Q-HO13', '3Q-HO15'):
                self.assertNotIn(words, text(locale, f'**{line_id} |').split(':**')[0], (locale, line_id))


if __name__ == '__main__':
    unittest.main()
