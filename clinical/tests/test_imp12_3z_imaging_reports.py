"""IMP-12 3Z, first batch: RCR reporting standard (3rd ed., 2025) and ACR-AAPM-SIIM electronic practice standard (2022, amended 2023).

Owner said yes to a draft with these three lines on 26/12/2026 (issue #209, comment 8099725598) and to the five audit corrections C1-C5 (comment 8100772711) and to O1-O3 (comment 8101540567). Fixes labels, limits and the
frozen RAG source. It is not clinical validation: CLINICALLY_PENDING.
"""
import hashlib
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402

CT = 'ct-mri-screenshot'
RAG_SOURCE_SHA256 = 'ec1e12141ee3cdc864f1c2e1071a1877dd859634ac1157bf882448db1167780a'


def bullets(module):
    return [x[2:] for x in load(ROOT, module).splitlines() if x.startswith('- ')]


def line(module, start):
    found = [x for x in bullets(module) if x.startswith(start)]
    assert len(found) == 1, (module, start, len(found))
    return found[0]


class ImagingReportAndTransmissionLines(unittest.TestCase):
    def has(self, text, *anchors):
        for anchor in anchors:
            self.assertIn(anchor, text)

    def test_ai_content_is_labelled_and_a_named_human_approves(self):
        text = line(CT, '**3Z-RP01 |')
        self.has(text, 'third edition, October 2025 (United Kingdom)', 'printed p. 5-6, 9 / PDF p. 5-6, 9; IMP12_233_RCR.pdf',
                 "summarized in this project's own words, not a reproduction of the document",
                 'be labelled there as AI output', 'a named human author check, verify and sign off every AI contribution and answer for the final report',
                 'must not suggest more scrutiny than the study actually received',
                 'together with the need to repeat the study or to qualify the report')
        for verbatim in ('clearly identified as such within the report', 'reviewed, verified and approved by a named human author',
                         'imply a degree of scrutiny that has not taken place'):
            self.assertNotIn(verbatim, text)

    def test_the_standard_is_not_presented_as_a_measure_of_accuracy(self):
        text = line(CT, '**3Z-RP01 |')
        self.has(text, "not a measure of this module's accuracy", 'never the formal report',
                 'No diagnostic-accuracy figure for AI is printed on the pages read')

    def test_a_partial_capture_cannot_meet_the_complete_reading_standard(self):
        text = line(CT, '**3Z-RP02 |')
        self.has(text, 'printed p. 8-9 / PDF p. 8-9; IMP12_233_RCR.pdf', "summarized in this project's own words, not a reproduction of the document",
                 'For patient safety the whole acquisition has to be reviewed', 'takes in the planning (scout) images and the areas outside the target',
                 'how the likely sensitivity or specificity of the study is limited', "instead of stock phrases such as 'clinical correlation advised'",
                 'can prevent omitted negatives, substituted words and the wrong side being named',
                 "outside the reporter's scope of practice, further review by a radiologist should be sought; if that earlier imaging cannot be obtained",
                 'usually does not contain all images acquired; unless it is shown to, a reading made from it cannot meet this standard',
                 'and then suggest further tests or actions',
                 'see the first line of this section (R54)', 'State what was not supplied')
        self.assertEqual(bullets(CT)[0], 'Isolated CT/MRI screenshots or incomplete series do not replace a complete evaluation.')

    def test_lossy_compression_has_no_general_amount_and_a_capture_cannot_be_checked(self):
        text = line(CT, '**3Z-AC01 |')
        self.has(text, 'revised 2022, amended 2023 (United States)', 'PDF p. 6-7, 10; IMP12_234_ACR.pdf', 'not written for photographs or screenshots',
                 "summarized in this project's own words, not a reproduction of the document",
                 'only when the compressed image is still good enough for the clinical task in hand',
                 'the standard declines to name a general method or amount',
                 "may be used under a qualified physician's direction and must not lower clinical diagnostic performance",
                 'an FDA requirement that a displayed image carry a notice saying whether lossy compression was applied and roughly at what ratio (and/or quality factor)',
                 'accurate linear measurements and pixel-value determinations, in the values proper to each modality',
                 'the name or type of the compression scheme should be shown as well',
                 'The FDA restriction on lossy compression of digital mammograms, stated on the pages read, is not covered in this section.',
                 'be calculated and displayed whenever those data exist and can be calibrated against the acquisition device',
                 'earlier lossy compression (with its ratio), processing or cropping be shown',
                 'orientation labels remain right for the patient after an image is turned or flipped',
                 'whenever those data exist and can be calibrated against the acquisition device',
                 'unless such a record is supplied, these conditions cannot be checked',
                 'do not state that a screenshot or a secondary capture of CT or MRI is acceptable for diagnosis',
                 '"secondary capture" appears only for breast tomosynthesis')

    def test_acr_sentences_are_not_reproduced(self):
        text = line(CT, '**3Z-AC01 |')
        for verbatim in ('only if the quality of the result is sufficient to reliably perform the clinical task',
                         'make no general statement on the type or amount', 'Rotating or flipping',
                         'must preserve the correct patient orientation labels'):
            self.assertNotIn(verbatim, text)

    def test_notes_that_are_not_in_the_sources_are_labelled(self):
        for start, label in (('**3Z-RP01 |', '[Notes, not printed:'), ('**3Z-RP02 |', '[Safety note, not printed:'), ('**3Z-AC01 |', '[Safety notes, not printed:')):
            text = line(CT, start)
            self.assertEqual(text.count('['), 1, start)
            self.assertTrue(text.endswith(']'), start)
            self.assertIn(label, text)

    def test_no_dose_and_no_reading_room_figure_is_copied(self):
        for start in ('**3Z-RP01 |', '**3Z-RP02 |', '**3Z-AC01 |'):
            body = line(CT, start).split(':**', 1)[1].replace('(R54)', '')
            self.assertIsNone(re.search(r'\d', body), start)
            self.assertIsNone(re.search(r'\b(?:mg|mcg|mL|lux|cm|minutes?)\b', body), start)

    def test_three_original_lines_and_two_technical_references_in_order(self):
        section = bullets(CT)
        self.assertEqual([x[2:9] for x in section[11:14]], ['3Z-RP01', '3Z-RP02', '3Z-AC01'])
        self.assertEqual(len(section), 16)
        self.assertEqual([x[2:9] for x in section[14:]], ['3Z-CT01', '3Z-MR01'])
        self.assertTrue(section[10].startswith('When hemorrhage and mass effect coexist'))

    def test_the_frozen_rag_source_is_untouched(self):
        raw = (ROOT / 'modules/clinical-images.md').read_bytes().replace(b'\r\n', b'\n')
        self.assertEqual(hashlib.sha256(raw).hexdigest(), RAG_SOURCE_SHA256)
        self.assertNotIn('3Z-', raw.decode('utf-8'))


if __name__ == '__main__':
    unittest.main()
