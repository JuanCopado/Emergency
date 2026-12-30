"""IMP-12 3W Portugal summaries: documentary draft, not clinical validation."""
import hashlib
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
        # Exact V4 numeric tokens, including identifiers, dates and source locators.
        expected_numbers = {
            '3W-PT02': '3 02 015 2013 3 2013 4 2015 3 1 6 14 1 3 1 2 3 4 6 8 9 10 2 10 12 5 16 5 17 11 7 7 16',
            '3W-PT03': '3 03 007 2019 16 2019 3 1 2 7 1 1 2 2 3 3 6 7 7 7 7 7 3 3 3 7 3 6 8 46',
        }
        lines = []
        for identifier, numbers in expected_numbers.items():
            found = [line for line in bullets if line.startswith('- **' + identifier + ' |')]
            self.assertEqual(len(found), 1)
            line = found[0]
            lines.append(line)
            for anchor in ('Portugal · DGS,', 'Editorial selection for adult', '[Editorial limits —',
                           'were not reviewed.'):
                self.assertIn(anchor, line)
            self.assertTrue(line.endswith(']'))
            self.assertEqual(re.findall(r'\d+', line), numbers.split())
        self.assertEqual(bullets[-2:], lines)
        for anchor in ('Norma 015/2013, 3 October 2013, updated 4 November 2015', '3W_PT_Consentimento.pdf pp. 1–6',
                       'Editorial selection for adults able to decide', 'The health professional must check understanding',
                       'Document and justify the information and consent process in the clinical record (§6)',
                       'in duplicate so the person can keep a copy', 'withdrawn at any time without formalities',
                       'second signature by a physician of equal or higher professional grade',
                       'This selection does not determine when written consent is mandatory',
                       'representation, urgency and presumed consent (I–J) are outside this extract',
                       'Review current law and local practice separately'):
            self.assertIn(anchor, lines[0])
        for anchor in ('Norma 007/2019, 16 October 2019', '3W_PT_Maos.pdf pp. 1–2, 7',
                       'adult care only, with no age restriction stated on these pages',
                       'five reference moments are before patient contact (IB), before a clean or aseptic procedure (IB)',
                       'Where those surroundings cannot be defined, implement four moments',
                       'after risk of exposure to body fluids (IA) and after patient contact (IB) (§2.a–b)',
                       'before preparing or administering medicines', 'before putting on gloves (IB)',
                       'immediately after removing sterile (II) or non-sterile gloves (IB)',
                       'Gloves do not replace hand hygiene (IB)', 'visibly clean hands (IA, §3.a)',
                       'soap and water are mandatory, namely for visibly dirty hands (IB)',
                       'suspected or confirmed Clostridium difficile infection (IB)',
                       'material potentially contaminated with Bacillus anthracis (IA, §7.a)',
                       'direct access to safety and use sheets for all products used in the unit',
                       'type of procedure (§7.f.i, category II)', 'Section 7.f.ii (category IB)',
                       'Only §3.a–b are included from §3. The remainder of §3 was not reviewed.',
                       'Consult the full standard and current local requirements'):
            self.assertIn(anchor, lines[1])
        for literal in ('O processo de informação e consentimento informado deve ficar registado',
                        'O consentimento é revogável a todo o tempo',
                        'o uso de luvas não dispensa a higiene das mãos'):
            self.assertNotIn(literal, '\n'.join(lines))
        # Both approved V4 lines in order, UTF-8 with LF and final newline.
        approved_block = ('\n'.join(lines) + '\n').encode('utf-8')
        self.assertEqual(hashlib.sha256(approved_block).hexdigest(),
                         '049af8def45ec880aebad06a92e2c29776fbefe9a0353e645af037173783f6c1')


if __name__ == '__main__':
    unittest.main()
