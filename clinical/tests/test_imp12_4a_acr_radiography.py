"""IMP-12 4A, first batch: ACR practice parameters for radiography of the extremities and of the chest.

Draft opened with the owner's yes of 26/12/2026 (issue #209, comment 8105440004) and rewritten in the project's own words by the owner's decision of the same day (comment 8107053326),
because the ACR does not authorize reproduction of its practice parameters. Fixes labels, limits and scope.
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

    def test_lines_are_a_summary_in_own_words_with_the_source_named(self):
        for module, start in ((MSK, '**4A-EX01 |'), (CXR, '**4A-CX01 |')):
            self.has(line(module, start), 'Source: ACR', "summarized in this project's own words, not a reproduction of the document",
                     'revision year not read on these pages', "not a measure of this module's accuracy")

    def test_sentences_of_the_acr_text_are_not_reproduced(self):
        ex, cx = line(MSK, '**4A-EX01 |'), line(CXR, '**4A-CX01 |')
        for verbatim in ('Table 1', 'Minimum Recommended Routine Views', 'is not an absolute dictum',
                         'there is little or no scientific evidence in the literature',
                         'Weight-bearing radiographs should be considered, if feasible',
                         'generally are not indicated'):
            self.assertNotIn(verbatim, ex)
        for verbatim in ('A standard chest examination should include', 'made during full inspiration',
                         'Expiration views have limited utility', 'expiration views have limited utility',
                         'Routine preoperative chest x-rays are not appropriate', 'routine preoperative chest x-rays are not appropriate',
                         'should not replace chest CT (computed tomography)'):
            self.assertNotIn(verbatim, cx)

    def test_view_sets_keep_the_clinical_data(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, 'PDF p. 2-3; IMP12_250_ACR.pdf',
                 'at least an AP and a lateral projection for the upper arm, forearm, thigh and lower leg and for the elbow and knee',
                 'the wrist, hand and fingers (PA, oblique and lateral)', 'the ankle, foot and toes (AP, oblique and lateral)',
                 'at the ankle the oblique is the mortise view', 'two projections with an AP or a Grashey view among them',
                 'an AP view and a second, angled AP view', 'an AP view of the affected hip or of the pelvis, together with a lateral',
                 'the heel a lateral and an axial view', 'After knee trauma the lateral is preferably taken with a horizontal beam')

    def test_view_sets_are_expert_opinion_and_a_guide(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, 'in many instances expert opinion', 'often rest on expert opinion because there is little or no scientific evidence',
                 'a guide and not a fixed rule', 'more views can be justified',
                 'radiologists and other clinicians can use their knowledge and experience to ask for fewer',
                 'say which are missing rather than reading the study as complete')

    def test_children_and_weight_bearing(self):
        text = line(MSK, '**4A-EX01 |')
        self.has(text, "An oblique view of the tibia can show a toddler's fracture that the AP and lateral views miss",
                 'films taken standing should be considered when feasible',
                 'When a child has one symptomatic bone or joint, the opposite side is generally not filmed as a routine',
                 'in some children a restricted film of the other side, taken after looking at the first images, can settle whether a lesion is present')

    def test_usual_chest_study_and_what_a_complete_film_shows(self):
        text = line(CXR, '**4A-CX01 |')
        self.has(text, 'PDF p. 2-3; IMP12_251_ACR.pdf', 'two films taken upright at full inspiration, a back-to-front frontal film and a left lateral',
                 'One frontal film alone can be enough in some patients, for instance in pregnancy or in a child',
                 'cannot stand or is at risk of falling can be filmed front-to-back while seated',
                 'A frontal film should show the top of both lungs and both costophrenic angles', 'the spine midway between the clavicles',
                 'state that the film is incomplete')

    def test_pneumothorax_films_and_routine_films(self):
        text = line(CXR, '**4A-CX01 |')
        self.has(text, 'Decubitus films help to show a pneumothorax and to tell free pleural fluid from loculated fluid',
                 'a film in expiration adds little for detecting a pneumothorax',
                 'should not take the place of chest CT in the routine restaging of a tumour',
                 'unnecessary in children to confirm that an uncomplicated pneumonia has cleared', 'routine pre-operative films as inappropriate',
                 'patients with cardiac or respiratory symptoms and a significant chance of chest disease',
                 'daily films be limited in patients on life-support devices whose clinical state has not changed and whose devices have not moved')

    def test_acquisition_factors_and_figures_are_not_copied(self):
        for module, start in ((MSK, '**4A-EX01 |'), (CXR, '**4A-CX01 |')):
            body = line(module, start).split(':**', 1)[1]
            self.assertIsNone(re.search(r'\d', body), start)
            for absent in ('msec', 'kVp', 'mGy', 'mAs'):
                self.assertNotIn(absent, body)

    def test_notes_are_labelled_and_lines_close_their_sections(self):
        for module, start in ((MSK, '**4A-EX01 |'), (CXR, '**4A-CX01 |')):
            text = line(module, start)
            self.assertEqual(text.count('['), 1, start)
            self.assertTrue(text.endswith(']'), start)
            self.assertIn('[Notes, not printed:', text)
            if module == MSK:
                self.assertEqual(bullets(module)[-2], text)
                self.assertTrue(bullets(module)[-1].startswith('**4A-NG01 |'))
            else:
                self.assertEqual(bullets(module)[-1], text)


if __name__ == '__main__':
    unittest.main()
