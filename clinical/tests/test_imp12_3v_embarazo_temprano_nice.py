"""IMP-12 3V NICE NG126. Content checks for the two approved V2 summaries only."""
import hashlib
import re
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'modules' / 'special-populations.md'
V2_SHA256 = '110fd0c8a5fe0db5404db1aaefdc971235790cf4b477d8e3b069d168356fa559'
NUMBER = r'\d+(?:,\d{3})*(?:\.\d+)*%?'


class NiceEarlyPregnancy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        content = MODULE.read_text(encoding='utf-8')
        section = content.split('## obstetric-emergencies\n', 1)[1].split('\n## ', 1)[0]
        cls.bullets = [x for x in section.splitlines() if x.startswith('- ')]
        cls.lines = [x for x in cls.bullets if x.startswith(('- **3V-NG01 |', '- **3V-NG02 |'))]

    def test_headers_and_section_end(self):
        self.assertEqual(len(self.lines), 2)
        # NG03–06 are a separately reviewed dose batch. Keep the two summaries immediately before it.
        start = self.bullets.index(self.lines[0])
        self.assertEqual(self.bullets[start:start + 2], self.lines)
        self.assertTrue(self.bullets[start + 2].startswith('- **3V-NG03 |'))
        headers = (
            '- **3V-NG01 | UK · NICE NG126 · Ectopic pregnancy and miscarriage | 3V_N126.pdf pp. 5, 12–14, 19–22, 45** — ',
            '- **3V-NG02 | UK · NICE NG126 · Selected early pregnancy management and follow-up | 3V_N126.pdf pp. 5, 8, 25–26, 36–37, 39, 45** — ',
        )
        notes = (
            '[Editorial scope — selected UK pathways only. No branch inferred at equality with either strict percentage boundary.]',
            '[Editorial scope — this list is incomplete. Consult §1.15.2 for the separate criterion concerning inability to return after drug treatment. Drug selection and medication instructions remain deferred.]',
        )
        for line, header, note in zip(self.lines, headers, notes, strict=True):
            self.assertTrue(line.startswith(header))
            self.assertEqual(line.count('[Editorial scope — '), 1)
            self.assertTrue(line.endswith(note))

    def test_sentence_anchors_and_all_numeric_tokens(self):
        # Each list includes the clinical values, section references and page locators in order.
        numbers = (
            ['3', '01', '126', '3', '126', '5', '12', '14', '19', '22', '45', '13', '100', '100', '60', '1.4.4', '1.4.7', '6', '1.4.9', '1.7.6', '1.7.3', '1.7.2', '3', '20', '48', '63%', '48', '7', '14', '1,500', '50%', '48', '14', '24', '50%', '63%', '24', '1.8.1', '9', '1.8.10'],
            ['3', '02', '126', '3', '126', '5', '8', '25', '26', '36', '37', '39', '45', '13', '5', '45', '1.1.1', '1.2.1', '8', '7', '14', '7', '14', '3', '1.10.1', '6', '14', '1.10.7', '1.13.1', '35', '1,000', '1,000', '1,500', '2', '4', '7', '15%', '20', '1.14.1', '3', '35', '5,000', '1.15.2', '1.15.2'],
        )
        expected = (
            (
                'The guideline covers women, trans men and non-binary people with complications in early pregnancy, up to 13 completed weeks.',
                'Atypical ectopic presentations are common.',
                'Common symptoms include abdominal or pelvic pain, amenorrhoea or a missed period and vaginal bleeding with or without clots.',
                'Even less common symptoms can be significant.',
                'Other reported symptoms include breast tenderness, gastrointestinal or urinary symptoms, dizziness, fainting or syncope, shoulder-tip pain, passage of tissue, rectal pressure or pain on defecation.',
                'On examination by a healthcare professional, pelvic, adnexal or abdominal tenderness is more common.',
                'Other reported signs include cervical motion tenderness, rebound tenderness or peritoneal signs, pallor, abdominal distension, an enlarged uterus, tachycardia (more than 100 beats per minute) or hypotension (less than 100/60 mmHg), shock or collapse and orthostatic hypotension (§1.4.4).',
                'Refer directly to A&E for haemodynamic instability or significant concern about the degree of pain or bleeding.',
                'After a positive pregnancy test, refer immediately to an early pregnancy assessment service or, if unavailable, out-of-hours gynaecology if examination shows any of the following alternatives (§1.4.7) — (a) both pain and abdominal tenderness, or (b) pelvic tenderness, or (c) cervical motion tenderness.',
                'Refer to the same services for bleeding or other signs or symptoms of early pregnancy complications with pain, gestation of 6 weeks or more or uncertain gestation.',
                'Clinical circumstances determine urgency for this latter referral (§1.4.9).',
                'All scans should be performed or directly supervised and reviewed by suitably qualified healthcare professionals trained and experienced in diagnosing ectopic pregnancies (§1.7.6).',
                'On transvaginal ultrasound, an adnexal mass that moves separately from the ovary and either contains an empty gestational sac or is complex and inhomogeneous indicates a high probability of tubal ectopic pregnancy.',
                'An empty uterus or intrauterine fluid collection suggests possible ectopic pregnancy.',
                'Distinguish fluid from an early intrauterine sac by looking for an eccentrically placed hypoechoic structure in the endometrium with the double decidual sign, two concentric echogenic rings around the gestational sac (§1.7.3).',
                'These features alone cannot establish the diagnosis.',
                'Consider other uterine and adnexal findings, clinical presentation and serum hCG (§§1.7.2–3 and rationale p. 20).',
                'A positive pregnancy test with no pregnancy seen inside or outside the uterus on transvaginal ultrasound defines pregnancy of unknown location.',
                'Until located, ectopic pregnancy remains possible.',
                'Give symptoms more weight than serum hCG results, reassessing any change regardless of previous results or assessments.',
                'Use serum hCG only to assess trophoblastic proliferation to guide management, never to locate the pregnancy.',
                'Take two measurements as close to 48 hours apart as possible, never earlier.',
                'Further tests require prior senior healthcare professional review.',
                'Regardless of hCG, give written instructions covering new or worsening symptoms and access to emergency care around the clock.',
                'Advise return for new or worsening symptoms.',
                'For a rise greater than 63% after 48 hours, explain that a developing intrauterine pregnancy is likely but ectopic pregnancy remains possible.',
                'Offer transvaginal ultrasound for location 7–14 days later, considering an earlier scan at 1,500 IU/litre or above.',
                'Offer routine antenatal care if a viable intrauterine pregnancy is confirmed.',
                'Otherwise refer immediately for clinical review by a senior gynaecologist.',
                'For a fall greater than 50% after 48 hours, explain that continuation is unlikely but uncertain.',
                'Give oral and written information about accessing support and counselling.',
                'Request a urine pregnancy test 14 days after the second serum test.',
                'Explain that a negative result requires no further action and a positive result requires return to the early pregnancy assessment service for clinical review within 24 hours.',
                'For a fall less than 50% or a rise less than 63%, refer for clinical review in that service within 24 hours (§§1.8.1–9).',
                'When following a pregnancy of unknown location with serial serum hCG, do not use serum progesterone as an adjunct to diagnose viable intrauterine or ectopic pregnancy (§1.8.10).',
            ),
            (
                'This selection concerns women, trans men and non-binary people with complications of early pregnancy through 13 completed weeks.',
                'Expectant management means watching for natural resolution without medical or surgical treatment (pp. 5, 45).',
                'Provide respectful, sensitive support tailored to individual circumstances and emotional response.',
                'Throughout care give specific evidence-based information in different formats, including the partner with the person’s consent (§1.1.1 and only the opening sentence of §1.2.1 visible on p. 8).',
                'For confirmed miscarriage, use expectant management for 7–14 days first.',
                'Explore alternatives for increased risk of haemorrhage or harm from it, previous adverse or traumatic pregnancy experiences, or evidence of infection.',
                'Offer medical management if expectant care is unacceptable.',
                'Explain the process and that most need no further treatment.',
                'Provide oral and written guidance on further options, what to expect, pain relief and where and when to seek emergency help.',
                'If resolution of bleeding and pain indicates completion during those 7–14 days, provide a home urine pregnancy test for 3 weeks after miscarriage and advise return for individualised care if positive.',
                'If bleeding and pain have not started, persist or increase after this period, offer another scan.',
                'Discuss continuing expectant care, medical management and surgery to support an informed choice (§§1.10.1–6).',
                'If the person chooses continued expectant management of miscarriage, review their condition at least 14 days after the first follow-up appointment (§1.10.7).',
                'For ectopic pregnancy, explain orally and in writing the options, what to expect during and after treatment, which healthcare professional to contact for advice after treatment if needed and how to reach them, and where and when to get emergency help (§1.13.1).',
                'For tubal ectopic pregnancy, offer expectant care as an option if the person is clinically stable, pain free, able to return for follow-up, the tubal ectopic pregnancy measures less than 35 mm with no heartbeat visible on transvaginal ultrasound and serum hCG is 1,000 IU/L or less.',
                'With the same clinical, scan and follow-up conditions, consider this option for serum hCG above 1,000 IU/L and below 1,500 IU/L.',
                'During expectant care repeat hCG on days 2, 4 and 7 after the original test.',
                'If each value falls by at least 15% from the preceding one, repeat weekly until below 20 IU/L.',
                'For a smaller fall, unchanged value or rise, review the clinical condition and seek senior advice (§§1.14.1–3).',
                'Selected indications for offering surgery first in ectopic pregnancy include significant pain, an adnexal mass of 35 mm or larger, a fetal heartbeat visible on ultrasound or serum hCG of 5,000 IU/litre or more (§1.15.2).',
            ),
        )
        for line, anchors, tokens in zip(self.lines, expected, numbers, strict=True):
            body = line.split('** — ', 1)[1].split(' [Editorial scope — ', 1)[0]
            for anchor in anchors:
                self.assertIn(anchor, body)
            self.assertEqual(re.findall(NUMBER, line), tokens)

    def test_no_source_sentences_or_drug_details(self):
        text = ' '.join(self.lines).lower()
        for literal in ('do not use serum hcg measurements to determine the location of the pregnancy',
                        'be aware that atypical presentation for ectopic pregnancy is common',
                        'offer medical management to women with a confirmed diagnosis of miscarriage'):
            self.assertNotIn(literal, text)
        # The only progesterone mention is the negative instruction about a serum test.
        assay = ('When following a pregnancy of unknown location with serial serum hCG, '
                 'do not use serum progesterone as an adjunct to diagnose viable intrauterine '
                 'or ectopic pregnancy (§1.8.10).')
        self.assertEqual(self.lines[0].count(assay), 1)
        self.assertEqual(text.count('progesterone'), 1)
        for drug in ('progesterone', 'mifepristone', 'misoprostol', 'methotrexate', 'anti-d'):
            self.assertNotIn(drug, text.replace(assay.lower(), ''))
        self.assertNotRegex(text, r'\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|[μµ]g|ml|g)\b')

    def test_text_fingerprint(self):
        # Match the approved V2 file exactly: two bullet lines, LF separators and final LF.
        joined = '\n'.join(self.lines) + '\n'
        self.assertEqual(hashlib.sha256(joined.encode('utf-8')).hexdigest(), V2_SHA256)
        self.assertNotIn('?', joined)
        self.assertNotIn('\ufffd', joined)


if __name__ == '__main__':
    unittest.main()
