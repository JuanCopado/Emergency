"""IMP-12 4E FDA CDS: draft source boundaries, not clinical validation."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / 'modules' / 'documentation-governance.md'


class FdaCdsLine(unittest.TestCase):
    def setUp(self):
        text = MODULE.read_text(encoding='utf-8')
        section = text.split('## clinical-note-diagnostic-support\n', 1)[1].split('\n## ', 1)[0]
        matches = [line for line in section.splitlines() if line.startswith('- **4E-FD01 |')]
        self.assertEqual(len(matches), 1)
        self.line = matches[0]
        self.assertEqual(section.strip().splitlines()[-1], self.line)

    def test_header_and_scope(self):
        for anchor in ('Source: U.S. Food and Drug Administration', 'January 29, 2026 (United States)',
                       "summarized in this project's own words, not a reproduction of the document",
                       'nonbinding guidance', 'not a determination of this project',
                       'PDF p. 1, 4, 6, 13-15; 4E_FDA_CDS_2026.pdf'):
            self.assertIn(anchor, self.line)

    def test_body_anchors(self):
        for anchor in ('all of its statutory criteria', 'restrictions on medical images',
                       'examine the basis independently', 'prioritized or follow-up options',
                       'without directing or replacing professional judgment', 'intended use, professional user and patient population',
                       'required inputs and their quality', 'validation results and population-specific limitations',
                       'missing or unexpected inputs', 'accessible underlying sources',
                       'critical, time-sensitive task or decision'):
            self.assertIn(anchor, self.line)

    def test_body_and_notes(self):
        body = self.line.split(':**', 1)[1]
        self.assertIsNone(re.search(r'\d', body))
        self.assertEqual(body.count('['), 1)
        self.assertTrue(body.endswith(']'))
        self.assertIn('[Notes, not printed:', body)
        self.assertIn('does not establish compliance in Portugal or the European Union', body)
        self.assertIn('final human review gate', body)

    def test_source_sentences_not_reproduced(self):
        for phrase in ('This guidance represents the current thinking of the Food and Drug Administration',
                       'The software output provides the HCP user with relevant patient-specific information',
                       'FDA does not consider software functions intended for a critical, time-sensitive task'):
            self.assertNotIn(phrase.casefold(), self.line.casefold())


if __name__ == '__main__':
    unittest.main()
