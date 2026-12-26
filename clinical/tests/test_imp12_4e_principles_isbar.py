"""IMP-12 4E, first batch: emergency medicine Statement of Principles on AI (approved July 2026) and DGS Norma 001/2017 (ISBAR handover).

Draft opened on the owner's indication of 26/12/2026 (issue #209, comment 8103121772). Fixes labels, limits and scope.
It is not clinical validation: CLINICALLY_PENDING.
"""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402

NOTE, GATE = 'clinical-note-diagnostic-support', 'final-human-review-gate'


def line(module, start):
    found = [x[2:] for x in load(ROOT, module).splitlines() if x.startswith('- ' + start)]
    assert len(found) == 1, (module, start, len(found))
    return found[0]


class PrinciplesAndHandoverLines(unittest.TestCase):
    def has(self, text, *anchors):
        for anchor in anchors:
            self.assertIn(anchor, text)

    def test_physician_keeps_authority_and_deployment_needs_independent_validation(self):
        text = line(GATE, '**4E-EM01 |')
        self.has(text, 'approved July 2026 (United States, per the download site; no country is printed on the page)', 'single page; 4E_EM_AI_v2_2026.pdf',
                 'emergency physicians retaining authority for patient care decisions (human-in-the-loop)',
                 'AI must enhance, not replace, clinical judgment', 'physician-led governance framework',
                 'is a prerequisite to deployment',
                 'independent validation, real-world performance monitoring and continuous quality improvement',
                 'shared accountability among clinicians, vendors and institutions')

    def test_statement_is_not_presented_as_evidence_or_as_validation(self):
        text = line(GATE, '**4E-EM01 |')
        self.has(text, 'not evidence of performance of any tool', 'names no signing organization',
                 'prints no accuracy or performance figure', 'does not validate this project')
        self.assertNotIn('ACEP', text)

    def test_isbar_is_portugal_only_and_does_not_validate_a_generated_note(self):
        text = line(NOTE, '**4E-PT01 |')
        self.has(text, 'Norma n.º 001/2017 de 08/02/2017', '(Portugal only)', 'PDF p. 1, 8; 4E_DGS_001_2017.pdf',
                 'it does not mention software or AI-generated notes',
                 'ISBAR technique (Identify, Situation, Background, Assessment, Recommendation)',
                 'unequivocally identified (name, category and role)', 'without interruptions, using the Annex I model',
                 'it does not validate a generated note', 'still needs human review against the original record before use',
                 'Pages 4 to 7 (supporting text) were not read')

    def test_annex_lists_keep_allergy_absence_and_advance_directives(self):
        text = line(NOTE, '**4E-PT01 |')
        self.has(text, 'advance directives', 'known allergies or their absence', 'outpatient therapy and adherence to it', 'under Despacho n.º 2784/2013 de 11 de fevereiro',
                 'foci of attention, diagnoses and active interventions', 'complementary diagnostic and therapeutic procedures (MCDT)',
                 'healthcare-associated colonisation or infection and measures to implement',
                 'drug and non-drug therapy started', 'needs of the informal caregiver', 'caregiver training (capacitação do cuidador)')

    def test_notes_are_labelled_and_no_dose_is_added(self):
        for module, start in ((GATE, '**4E-EM01 |'), (NOTE, '**4E-PT01 |')):
            text = line(module, start)
            self.assertEqual(text.count('['), 1, start)
            self.assertTrue(text.endswith(']'), start)
            self.assertIn('[Notes, not printed:', text)
            self.assertIsNone(re.search(r'\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|mL|g|%)\b', text), start)

    def test_audit_instrument_is_not_copied(self):
        text = line(NOTE, '**4E-PT01 |')
        for absent in ('conformidade', 'compliance index', 'audit instrument'):
            self.assertNotIn(absent, text)


if __name__ == '__main__':
    unittest.main()
