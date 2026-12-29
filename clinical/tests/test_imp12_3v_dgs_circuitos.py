"""IMP-12 3V: Portuguese DGS routing criteria (Norma 001/2023, annexes II and III). Draft, pending human clinical review."""
import hashlib
import re
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'modules' / 'special-populations.md'
SECTION = MODULE.read_text(encoding='utf-8').split('## obstetric-emergencies\n', 1)[1].split('\n## ', 1)[0]
IDS = ('3V-PT01', '3V-PT02', '3V-PT03')
LINES = [x for x in SECTION.splitlines() if x.startswith(tuple('- **' + i + ' |' for i in IDS))]


class DgsRoutingCriteria(unittest.TestCase):
    def test_three_lines_in_order_with_audited_fingerprint(self):
        self.assertEqual([x[4:11] for x in LINES], list(IDS))
        joined = '\n\n'.join(LINES) + '\n'
        self.assertEqual(hashlib.sha256(joined.encode('utf-8')).hexdigest()[:16], '6661fc77e77c807a')

    def test_headers_scope_and_no_damaged_characters(self):
        for line, level in zip(LINES, ('Emergent', 'Urgent', 'Consulta aberta')):
            self.assertIn('Source: Direção-Geral da Saúde (Portugal), Norma 001/2023', line)
            self.assertIn('27/01/2023, updated 23/03/2026', line)
            self.assertIn(level + ': Portuguese national routing criteria; not a local hospital protocol', line)
            self.assertIn('3V_PT_DGS001_2026.pdf:**', line)
            self.assertIn('Equality and overlap are not defined in the source and are presented without resolution.', line)
            self.assertTrue(line.endswith(']'))
            self.assertNotIn('?', line)
            self.assertNotIn('\ufffd', line)

    def test_overlaps_are_kept_unresolved_and_no_doses(self):
        urgent, open_clinic = LINES[1], LINES[2]
        self.assertIn('>1500 UI/L', urgent)
        self.assertIn('<1500 UI/L', open_clinic)
        for line in (urgent, open_clinic):
            self.assertIn('equality or overlap not defined in the source', line)
        self.assertNotIn('1500 UI/L or more', urgent + open_clinic)
        self.assertIn('Monitoring of ectopic pregnancy under methotrexate therapy', open_clinic)
        self.assertIn('no loss of ≥3 kg since pregnancy began', open_clinic)
        for line in LINES:
            self.assertIsNone(re.search(r'\d\s*(mg|mcg|micrograms|IU)\b', line))


if __name__ == '__main__':
    unittest.main()
