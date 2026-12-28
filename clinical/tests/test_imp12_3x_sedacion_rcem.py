"""IMP-12 3X: documentary draft, pending human clinical review."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def section(filename, name):
    text = (ROOT / 'modules' / filename).read_text(encoding='utf-8')
    return text.split('## ' + name + '\n', 1)[1].split('\n## ', 1)[0]


class RCEMAdultSedation(unittest.TestCase):
    def test_headers_locations_and_no_digits_in_body(self):
        for filename, name, key in (
            ('procedures-pharmacology.md', 'sedoanalgesia', '3X-RC01'),
            ('disposition-crosscutting.md', 'observation-discharge', '3X-RC02'),
        ):
            lines = [x for x in section(filename, name).splitlines() if x.strip()]
            matches = [x for x in lines if x.startswith('- **' + key + ' |')]
            self.assertEqual(len(matches), 1)
            line = matches[0]
            self.assertEqual(lines[-1], line)
            for anchor in ('Source: The Royal College of Emergency Medicine', 'August 2022 (United Kingdom)',
                           "summarized in this project's own words, not a reproduction of the document",
                           'PDF p.', '3X_RCEM_2022.pdf', '[Notes, not printed:'):
                self.assertIn(anchor, line)
            self.assertEqual(line.count('['), 1)
            self.assertTrue(line.endswith(']'))
            self.assertIsNone(re.search(r'\d', line.split(':**', 1)[1]))

    def test_assessment_staff_monitoring_and_events(self):
        text = section('procedures-pharmacology.md', 'sedoanalgesia').split('- **3X-RC01 |', 1)[1]
        for anchor in ('consider alternatives, urgency', 'recent intake, alcohol or drugs, pregnancy',
                       'no clear evidence', 'obtain consent', 'brief the team', 'resuscitation facilities',
                       'locally signed-off level one', 'locally signed-off level two', 'dedicated emergency clinician',
                       'pulse oximetry, capnography, ECG and non-invasive blood pressure',
                       'same facilities including staff', 'wrong patient or site', 'midazolam formulation selection error',
                       'connection to air when oxygen was intended', 'this no-dose batch leaves out the formulation strengths'):
            self.assertIn(anchor, text)
        for literal in ('Monitoring equipment is not a substitute for skilled staff.',
                        'The Safety Brief should include:',
                        'Consent (ideally written), if time permits should be gained before any procedure'):
            self.assertNotIn(literal, text)

    def test_recovery_discharge_and_limitations(self):
        text = section('disposition-crosscutting.md', 'observation-discharge').split('- **3X-RC02 |', 1)[1]
        for anchor in ('experienced clinician', 'nurse-led discharge criteria', 'baseline vital signs without extra oxygen',
                       'alertness and orientation', 'tolerance of oral fluids', 'adequate pain relief',
                       'absent or minimal nausea', 'appropriate care at home', 'follow-up and additional medication',
                       'local example leaflet', 'post-reversal interval is omitted', 'differing precaution periods are omitted'):
            self.assertIn(anchor, text)
        for literal in ('Vital signs returned to baseline (no additional oxygen requirement)',
                        'The use of a patient advice leaflet is strongly encouraged',
                        'You must not make any important decisions or sign any documents'):
            self.assertNotIn(literal, text)


if __name__ == '__main__':
    unittest.main()
