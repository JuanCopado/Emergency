"""IMP-12 3V NICE draft: structural and content checks, not clinical validation."""
import re
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'modules' / 'special-populations.md'

class NiceEarlyPregnancy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        content = MODULE.read_text(encoding='utf-8')
        section = content.split('## obstetric-emergencies\n', 1)[1].split('\n## ', 1)[0]
        bullets = [x for x in section.splitlines() if x.startswith('- ')]
        cls.lines = [x for x in bullets if x.startswith('- **3V-NG01 |') or x.startswith('- **3V-NG02 |')]
        assert len(cls.lines) == 2

    def test_headers_and_section_end(self):
        for line, id in zip(self.lines, ('3V-NG01', '3V-NG02')):
            self.assertTrue(line.startswith('- **' + id + ' | Source: National Institute for Health and Care Excellence'))
            self.assertIn("summarized in this project's own words, not a reproduction of the document", line)
            self.assertIn('United Kingdom', line)
            self.assertIn('3V_N126.pdf:**', line)
            self.assertIn('[Notes, not printed:', line)
            self.assertTrue(line.endswith(']'))

    def test_sentence_anchors_and_all_numeric_tokens(self):
        expected = [['Atypical presentation of ectopic pregnancy is common.', 'Common symptoms are abdominal or pelvic pain, a missed period and vaginal bleeding; other reported symptoms include fainting, shoulder-tip pain and urinary or gastrointestinal symptoms.', 'Examination may find pelvic, abdominal or adnexal tenderness, cervical motion tenderness, peritoneal signs, pallor, shock or collapse.', 'Send a person who is haemodynamically unstable or whose pain or bleeding causes significant concern directly to A&E.', 'With a positive pregnancy test and, on examination, pain and abdominal tenderness, or pelvic tenderness, or cervical motion tenderness, refer immediately to an early pregnancy assessment service or, when unavailable, an out-of-hours gynaecology service.', 'For bleeding or other signs or symptoms of early pregnancy complications with pain, gestation of 6 weeks or more, or uncertain gestation, refer to that service; urgency depends on the clinical situation.', 'A positive test with no pregnancy visible inside or outside the uterus on transvaginal ultrasound is a pregnancy of unknown location; ectopic pregnancy remains possible until its location is established.', 'An empty uterus or an adnexal mass on ultrasound can raise suspicion, but scan findings, clinical presentation and serum hCG must be considered together before diagnosis.', 'In pregnancy of unknown location, do not use serum hCG to locate the pregnancy; give symptoms priority and reassess if they change, irrespective of earlier results.', 'Take 2 serum hCG measurements as close as possible to 48 hours apart, but not earlier; take further measurements only after review by a senior healthcare professional.', 'Give written instructions for new or worsening symptoms and how to obtain emergency care 24 hours a day.', 'A rise greater than 63% after 48 hours makes a developing intrauterine pregnancy likely without excluding ectopic pregnancy: offer transvaginal ultrasound between 7 and 14 days later, considering an earlier scan at 1,500 IU/litre or more; if a viable intrauterine pregnancy is not confirmed, arrange immediate senior gynaecology review.', 'With a fall greater than 50% after 48 hours, ask for a urine pregnancy test 14 days after the second serum test; a positive result needs clinical review within 24 hours and a negative result needs no further action.', 'A fall less than 50% or rise less than 63% calls for clinical review in the early pregnancy assessment service within 24 hours.'], ['For confirmed miscarriage, use expectant management for 7 to 14 days first; explore alternatives where haemorrhage risk or its consequences are increased, there has been a previous adverse or traumatic pregnancy experience, or infection is evident.', 'Offer medical management for confirmed miscarriage when expectant management is unacceptable to the patient.', 'After expectant management, offer repeat scanning if pain and bleeding have not begun or are persisting or increasing, and discuss continued expectant, medical and surgical options.', 'If pain and bleeding resolve during expectant management, provide a home urine pregnancy test for 3 weeks after miscarriage and advise return for individualised care if positive.', 'For tubal ectopic pregnancy, offer expectant management when the patient is clinically stable, pain free, able to return for follow-up, and has a mass less than 35 mm without visible heartbeat on transvaginal ultrasound and serum hCG of 1,000 IU/L or less.', 'With the same clinical and ultrasound conditions and ability to return, consider expectant management when serum hCG is above 1,000 IU/L and below 1,500 IU/L.', 'During expectant management of tubal ectopic pregnancy, repeat hCG on days 2, 4 and 7 after the original test; if each falls by 15% or more from the previous value, repeat weekly until less than 20 IU/L, but if the fall is smaller, the value is unchanged or it rises, review the clinical condition and seek senior advice.', 'Offer surgery first for ectopic pregnancy with significant pain, an adnexal mass of 35 mm or larger, a fetal heartbeat visible on ultrasound, or serum hCG of 5,000 IU/litre or more.', 'Provide sensitive support and oral and written information on options, what to expect and where and when to obtain emergency help.']]
        for line, anchors, numbers in zip(self.lines, expected, [['6', '2', '48', '24', '63%', '48', '7', '14', '1,500', '50%', '48', '14', '24', '50%', '63%', '24'], ['7', '14', '3', '35', '1,000', '1,000', '1,500', '2,', '4', '7', '15%', '20', '35', '5,000']]):
            body = line.split(':** ', 1)[1].split(' [Notes, not printed:', 1)[0]
            for anchor in anchors:
                self.assertIn(anchor, body)
            self.assertEqual(re.findall(r'\d[\d,]*%{0,1}', body), numbers)

    def test_no_source_sentences_or_drug_details(self):
        text = ' '.join(self.lines).lower()
        for literal in ('do not use serum hcg measurements to determine the location of the pregnancy',
                        'be aware that atypical presentation for ectopic pregnancy is common',
                        'offer medical management to women with a confirmed diagnosis of miscarriage'):
            self.assertNotIn(literal, text)
        for drug in ('progesterone', 'mifepristone', 'misoprostol', 'methotrexate', 'anti-d'):
            self.assertNotIn(drug, text)

    def test_text_fingerprint(self):
        import hashlib
        joined = '\n\n'.join(self.lines) + '\n'
        self.assertEqual(hashlib.sha256(joined.encode('utf-8')).hexdigest()[:16], '8774e61069e71dd6')
        self.assertNotIn('?', joined)

if __name__ == '__main__':
    unittest.main()
