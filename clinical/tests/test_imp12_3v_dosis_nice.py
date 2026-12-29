"""IMP-12 3V, dose batch: NICE NG126 recommendations copied literally. Draft, pending human clinical review."""
import hashlib
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'modules' / 'special-populations.md'
SECTION = MODULE.read_text(encoding='utf-8').split('## obstetric-emergencies\n', 1)[1].split('\n## ', 1)[0]
IDS = ('3V-NG03', '3V-NG04', '3V-NG05', '3V-NG06')
LINES = [x for x in SECTION.splitlines() if x.startswith(tuple('- **' + i + ' |' for i in IDS))]


class NiceLiteralDoses(unittest.TestCase):
    def test_four_lines_in_order_with_audited_fingerprint(self):
        self.assertEqual([x[4:11] for x in LINES], list(IDS))
        joined = '\n\n'.join(LINES) + '\n'
        self.assertEqual(hashlib.sha256(joined.encode('utf-8')).hexdigest()[:16], '4c938060192f8ade')

    def test_headers_notes_and_no_damaged_characters(self):
        for line in LINES:
            self.assertIn('recommendations copied literally from the document', line)
            self.assertIn('UK guidance, local protocol and national product information prevail', line)
            self.assertIn('3V_N126.pdf:**', line)
            self.assertIn('[Notes, not printed:', line)
            self.assertTrue(line.endswith(']'))
            self.assertNotIn('?', line)
            self.assertNotIn('\ufffd', line)

    def test_source_gaps_are_declared_not_filled(self):
        mtx, antid = LINES[0], LINES[1]
        self.assertIn('The source does not print a methotrexate dose or a specific route; it says systemic.', mtx)
        self.assertNotRegex(mtx.split(':** ', 1)[1], r'\d\s*mg')
        self.assertIn('The source does not print a route for anti-D immunoglobulin.', antid)
        self.assertIn("up to and including 11+6 weeks' gestation", antid)
        self.assertIn('In April 2019, the use of methotrexate in recommendations 1.15.1 to 1.15.4 was off label.', mtx)
        self.assertIn('In August 2023, the use of mifepristone and misoprostol in recommendations 1.11.1 and 1.11.3 was off label.', LINES[2])


if __name__ == '__main__':
    unittest.main()
