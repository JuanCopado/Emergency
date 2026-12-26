"""IMP-12 4A, first batch: ACR practice parameters for radiography of the extremities and of the chest.

Draft opened with the owner's yes of 26/12/2026 (issue #209, comment 8105440004). Fixes labels, limits and scope.
It is not clinical validation: CLINICALLY_PENDING.
"""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402

MSK, CXR = 'musculoskeletal-xray', 'chest-xray'


def bullets(module):
    return [x[2:] for x in load(ROOT, module).splitlines() if x.startswith('- ')]


def line(module, start):
    found = [x for x in bullets(module) if x.startswith(start)]
    assert len(found) == 1, (module, start, len(found))
    return found[0]


class AcrRadiographyLines(unittest.TestCase):
    def has(self, text, *anchors):
        for anchor in anchors:
            self.assertIn(anchor, text)

    def test_minimum_views_by_region(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, 'PDF p. 2-3; IMP12_250_ACR.pdf', 'revision year not read on these pages', 'in many instances expert opinion',
                 'wrist, hand and fingers PA, oblique and lateral',
                 'elbow, forearm, humerus, femur and tibia-fibula AP and lateral',
                 'one of which should be AP or Grashey', 'clavicle AP and AP angulated',
                 'hip AP of the affected hip or of the pelvis, and lateral',
                 'cross-table lateral recommended for trauma patients', 'ankle AP, oblique (mortise) and lateral',
                 'calcaneus lateral and axial', 'foot and toes AP, oblique and lateral')

    def test_views_are_expert_opinion_and_not_an_absolute_rule(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, 'little or no scientific evidence', 'opinions of the authors supported by expert opinion',
                 'not an absolute dictum', 'additional views may be warranted',
                 'radiologists and nonradiologist clinicians may rely on their knowledge and experience',
                 "not a measure of this module's accuracy", 'say which are missing rather than reading the study as complete')

    def test_children_and_weight_bearing(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, 'an oblique view of the tibia may be helpful', 'Weight-bearing radiographs should be considered, if feasible',
                 'contralateral bone or joint generally are not indicated', 'when imaging a symptomatic bone or joint',
                 'limited comparison views may be helpful to verify or exclude pathology after initial review of the symptomatic extremity in some children')

    def test_standard_chest_examination_and_coverage(self):
        text = line(CXR, '**4A-CX01 |')
        self.has(text, 'PDF p. 2-3; IMP12_251_ACR.pdf', 'erect PA and left lateral projection made during full inspiration',
                 'a single frontal view may be appropriate', 'a sitting AP view may be substituted for a PA view',
                 'both lung apices and the costophrenic sulci', 'vertebral column centered between the clavicles',
                 'state that the film is incomplete')

    def test_pneumothorax_views_and_routine_films(self):
        text = line(CXR, '**4A-CX01 |')
        self.has(text, 'Decubitus views can aid in detecting pneumothoraces',
                 'expiration views have limited utility in the detection of pneumothorax',
                 'should not replace chest CT as part of routine restaging',
                 'not necessary in children to ensure resolution, such as in uncomplicated pneumonia',
                 'routine preoperative chest x-rays are not appropriate',
                 'who have not had clinical change or movement in their support devices')

    def test_acquisition_factors_and_figures_are_not_copied(self):
        for module, start in ((MSK, '**4A-EX01 |'), (CXR, '**4A-CX01 |')):
            body = line(module, start).split(':**', 1)[1].replace('Table 1', '')
            self.assertIsNone(re.search(r'\d', body), start)
            for absent in ('msec', 'kVp', 'mGy', 'mAs'):
                self.assertNotIn(absent, body)

    def test_notes_are_labelled_and_lines_close_their_sections(self):
        for module, start in ((MSK, '**4A-EX01 |'), (CXR, '**4A-CX01 |')):
            text = line(module, start)
            self.assertEqual(text.count('['), 1, start)
            self.assertTrue(text.endswith(']'), start)
            self.assertIn('[Notes, not printed:', text)
            self.assertEqual(bullets(module)[-1], text)


if __name__ == '__main__':
    unittest.main()
