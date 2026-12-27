"""IMP-12 3W Portugal summaries: documentary draft, not clinical validation."""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402


class PortugueseProcedureReferences(unittest.TestCase):
    def test_references(self):
        section = load(ROOT, 'emergency-procedures')
        bullets = [line for line in section.splitlines() if line.startswith('- ')]
        identifiers = ('3W-PT02', '3W-PT03')
        lines = []
        for identifier in identifiers:
            found = [line for line in bullets if line.startswith('- **' + identifier + ' |')]
            self.assertEqual(len(found), 1)
            line = found[0]
            lines.append(line)
            for anchor in ('Source: Direção-Geral da Saúde', 'Portugal',
                           "summarized in this project's own words, not a reproduction of the document",
                           'not a universal legal rule' if identifier == '3W-PT02' else 'not a complete technique protocol',
                           '[Notes, not printed:'):
                self.assertIn(anchor, line)
            self.assertTrue(line.endswith(']'))
            self.assertIsNone(re.search(r'\d', line.split(':**', 1)[1]))
        self.assertEqual(bullets[-2:], lines)
        for anchor in ('Norma 015/2013', 'updated 4 November 2015', 'PDF p. 1, 3-6; 3W_PT_Consentimento.pdf',
                       'check the person’s understanding', 'recorded and justified', 'made in duplicate',
                       'withdrawn at any time without formalities', 'adapted to age and maturity'):
            self.assertIn(anchor, lines[0])
        for anchor in ('Norma 007/2019', '16 October 2019', 'PDF p. 1-2, 7; 3W_PT_Maos.pdf',
                       'before patient contact and clean or aseptic procedures', 'after a risk of exposure to body fluids',
                       'four moments that omit the surrounding environment', 'before putting on gloves',
                       'immediately after their removal', 'visibly clean', 'visibly dirty',
                       'suspected or confirmed Clostridium difficile infection',
                       'material potentially contaminated with Bacillus anthracis'):
            self.assertIn(anchor, lines[1])
        for literal in ('O processo de informação e consentimento informado deve ficar registado',
                        'O consentimento é revogável a todo o tempo',
                        'o uso de luvas não dispensa a higiene das mãos'):
            self.assertNotIn(literal, '\n'.join(lines))


if __name__ == '__main__':
    unittest.main()
