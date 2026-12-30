"""IMP-12 3X: documentary draft, pending human clinical review."""
import hashlib
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def section(filename, name):
    text = (ROOT / 'modules' / filename).read_text(encoding='utf-8')
    return text.split('## ' + name + '\n', 1)[1].split('\n## ', 1)[0]


class RCEMAdultSedation(unittest.TestCase):
    def test_headers_locations_and_exact_numbers_in_body(self):
        approved = []
        for filename, name, key, pages, notes, numbers in (
            ('procedures-pharmacology.md', 'sedoanalgesia', '3X-RC01', '7–14, 29', 2,
             '3 4 8 4 8 4 4 4 2 9 7 1 6 1 2 2 9 4 4 13 14 1 7 7 1'),
            ('disposition-crosscutting.md', 'observation-discharge', '3X-RC02', '14, 25', 1,
             '14 3 14 4 25 48 24 24'),
        ):
            lines = [x for x in section(filename, name).splitlines() if x.strip()]
            matches = [x for x in lines if x.startswith('- **' + key + ' |')]
            self.assertEqual(len(matches), 1)
            line = matches[0]
            self.assertEqual(lines[-1], line)
            self.assertTrue(line.startswith(f'- **{key} | UK · RCEM · 3X_RCEM_2022.pdf pp. {pages} | '))
            self.assertEqual(line.count('['), notes)
            self.assertEqual(line.count('[Editorial scope — '), notes)
            self.assertEqual(line.count(']'), notes)
            self.assertTrue(line.endswith(']'))
            body = line.split('** — ', 1)[1]
            self.assertEqual(re.findall(r'\d+', body), numbers.split())
            self.assertNotRegex(body, r'(?i)\b(?:kg|mg|mcg|[µμu]g|ml|milligrams?|micrograms?|millilitres?)\b')
            approved.append(line)
        # Approved V2, in RC01/RC02 order, UTF-8 with LF and a final newline.
        payload = ('\n'.join(approved) + '\n').encode('utf-8')
        self.assertEqual(hashlib.sha256(payload).hexdigest(),
                         '76b0262a7ee2cd40bf1bd8cbb0b2c5fc2a68943e920821eb517477cfe88b2a97')

    def test_assessment_staff_monitoring_and_events(self):
        text = section('procedures-pharmacology.md', 'sedoanalgesia').split('- **3X-RC01 |', 1)[1]
        for anchor in (
            'Selected adult emergency department safeguards', 'Consider alternatives.',
            'only after considering urgency', 'last food and drink, recent alcohol or drugs, pregnancy',
            'senior involvement for ASA III or higher if sedation cannot be deferred',
            'no clear evidence', 'obtain consent', 'Sedation is no substitute for analgesia.',
            'Drug adjustment is outside this summary.', 'brief the team without causing undue anxiety',
            'a minimum of a nurse, sedationist and proceduralist', 'resuscitation room facilities',
            'ILS / ALS and local sign-off for Level 1', 'RCoA initial assessment of competencies',
            'local sign-off for Level 2', 'dedicated emergency clinician',
            'pulse oximetry, capnography, ECG and NIBP', 'both are mandatory if oxygen is withheld',
            'three-lead ECG, oxygen saturation, continuous capnography and non-invasive blood pressure',
            'same facilities and staffing available until consciousness returns', 'Never Event list',
            'wrong person or site', 'overdose through selection of a higher-strength midazolam preparation',
            'unintended connection to an air flowmeter', 'an oxygen flowmeter was intended',
            'omits strengths and dosing and is not a complete protocol',
        ):
            self.assertIn(anchor, text)
        for literal in ('Monitoring equipment is not a substitute for skilled staff.',
                        'The Safety Brief should include:',
                        'Consent (ideally written), if time permits should be gained before any procedure'):
            self.assertNotIn(literal, text)

    def test_recovery_discharge_and_limitations(self):
        text = section('disposition-crosscutting.md', 'observation-discharge').split('- **3X-RC02 |', 1)[1]
        for anchor in (
            'Adult recovery and discharge examples', 'monitor for longer than after sedation without reversal',
            'experienced clinician', 'Nurse-led discharge criteria', 'example of minimum discharge criteria',
            'baseline vital signs without additional oxygen', 'alertness and orientation',
            'tolerance of oral fluids', 'adequate analgesia', 'absent or minimal nausea',
            'two hours elapsed since use of flumazenil or naloxone if given for reversal',
            'suitable care at home', 'follow-up and additional medicines', 'local example (Appendix 4, p. 25)',
            'avoid driving or operating heavy machinery for 48 hours', 'must accompany the patient home',
            'care for them for 24 hours after the procedure', 'For 24 hours the patient must not drink alcohol',
            'These examples do not authorise automatic discharge.',
        ):
            self.assertIn(anchor, text)
        for literal in ('Vital signs returned to baseline (no additional oxygen requirement)',
                        'The use of a patient advice leaflet is strongly encouraged',
                        'You must not make any important decisions or sign any documents'):
            self.assertNotIn(literal, text)


if __name__ == '__main__':
    unittest.main()
