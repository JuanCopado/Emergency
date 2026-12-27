"""IMP-12 3W: source summaries, pending human clinical review."""
import re
import unittest
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / 'modules' / 'procedures-pharmacology.md'


class ProcedureSafetyLines(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        text = MODULE.read_text(encoding='utf-8')
        cls.section = text.split('## emergency-procedures\n', 1)[1].split('\n## ', 1)[0]
        cls.lines = cls.section.splitlines()

    def line(self, key):
        matches = [line for line in self.lines if line.startswith('- **' + key + ' |')]
        self.assertEqual(len(matches), 1)
        return matches[0]

    def test_headers_and_end_of_section(self):
        rc, pt = self.line('3W-RC01'), self.line('3W-PT01')
        tail = [x for x in self.lines if x.strip()]
        self.assertEqual(tail[-4:-2], [rc, pt])
        self.assertTrue(tail[-2].startswith('- **3W-PT02 |'))
        self.assertTrue(tail[-1].startswith('- **3W-PT03 |'))
        for line, source, pdf in ((rc, 'The Royal College of Emergency Medicine', '3W_RCEM_Invasive.pdf'),
                                  (pt, 'Direção-Geral da Saúde', '3W_PT_ID.pdf')):
            for part in ('Source: ' + source, "summarized in this project's own words, not a reproduction of the document", 'PDF p.', pdf, '[Notes, not printed:'):
                self.assertIn(part, line)
            self.assertEqual(line.count('['), 1)
            self.assertTrue(line.endswith(']'))
            self.assertIsNone(re.search(r'\d', line.split(':**', 1)[1]))

    def test_rcem_content(self):
        line = self.line('3W-RC01')
        for part in ('adults and children', 'verbal or written consent', 'two healthcare practitioners', 'ST four', 'independently agree the site or side', 'contingency for complications', 'subsequent monitoring', 'time out', 'accounting for items', 'record the reasons', 'continuing care afterwards'):
            self.assertIn(part, line)
        for phrase in ('The use of checklists is strongly encouraged', 'clinicians should, therefore, document their rationale for noncompliance', 'Repeat Time Out if any changes to team or patient'):
            self.assertNotIn(phrase, line)

    def test_portuguese_content(self):
        line = self.line('3W-PT01')
        for part in ('Portugal', 'at least two', 'first and last name', 'date of birth', 'unique clinical record number', 'Do not perform the act', 'room and bed numbers', 'Ask the patient to state their name', 'complements verbal identification', 'chronic psychiatric inpatient care is excluded', 'Desconhecido', 'provisional unique record number', 'patient’s signature', 'alternative safety measures'):
            self.assertIn(part, line)
        for phrase in ('Não se consideram dados de identificação fidedignos', 'O uso de uma pulseira de identificação não significa o abandono da identificação verbal', 'Se não for possível determinar com segurança a identificação do doente não realize o ato'):
            self.assertNotIn(phrase, line)


if __name__ == '__main__':
    unittest.main()
