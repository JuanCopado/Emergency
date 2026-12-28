"""IMP-12 3X, second batch: adult dose line and reversal agents copied literally from RCEM 2022. Draft, pending human clinical review."""
import hashlib
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SECTION = (ROOT / 'modules' / 'procedures-pharmacology.md').read_text(encoding='utf-8').split('## sedoanalgesia\n', 1)[1].split('\n## ', 1)[0]
LINES = [x for x in SECTION.splitlines() if x.strip()]


class RCEMAdultDoses(unittest.TestCase):
    def setUp(self):
        self.dose = [x for x in LINES if x.startswith('- The following adult reference regimens are from RCEM 2022')]
        self.rev = [x for x in LINES if x.startswith('- **3X-RC03 |')]

    def test_single_lines_and_audited_fingerprint(self):
        self.assertEqual(len(self.dose), 1)
        self.assertEqual(len(self.rev), 1)
        a = self.dose[0]
        i = a.index(' Project warning')
        audited = a[:i] + '\n\n' + a[i + 1:] + '\n\n' + self.rev[0] + '\n'
        self.assertEqual(hashlib.sha256(audited.encode('utf-8')).hexdigest()[:16], 'd652368be0555073')

    def test_no_damaged_characters_and_units(self):
        for line in self.dose + self.rev:
            self.assertNotIn('?', line)
            self.assertNotIn('\ufffd', line)
        self.assertEqual(self.dose[0].count('\u00b5g/kg'), 4)
        self.assertIn('0.5\u2013 1.0 mg/kg', self.dose[0])

    def test_project_warning_is_not_attributed_to_rcem(self):
        self.assertIn('Project warning, not printed in the RCEM table, pending a source and clinical review: '
                      'Reduce substantially in older, frail, shocked or opioid-exposed patients.', self.dose[0])

    def test_removed_wording_and_scope(self):
        for old in ('small repeat doses', 'repeat no sooner than every 2 minutes', 'propofol 0.5--1 mg/kg IV slowly'):
            self.assertNotIn(old, SECTION)
        self.assertIn('Adult information only; paediatric dosing omitted.', self.rev[0])
        self.assertIn('PDF p. 32; 3X_RCEM_2022.pdf', self.rev[0])


if __name__ == '__main__':
    unittest.main()
