"""Draft NICE NG38 imaging guidance; not clinical validation."""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from load_module import load  # noqa: E402


class NiceNg38Line(unittest.TestCase):
    def test_source_content_scope_and_section_end(self):
        bullets = [x[2:] for x in load(ROOT, 'musculoskeletal-xray').splitlines() if x.startswith('- ')]
        found = [x for x in bullets if x.startswith('**4A-NG01 |')]
        self.assertEqual(len(found), 1)
        text = found[0]
        self.assertEqual(bullets[-1], text)
        for anchor in ("National Institute for Health and Care Excellence", "NG38", "17 February 2016", "June 2025 (England)",
                       "summarized in this project's own words, not a reproduction of the document", "not a measure of this module's accuracy",
                       "PDF p. 1, 4-7, 21; IMP12_247_NICE.pdf", "adults aged sixteen or over", "Ottawa knee rules",
                       "Ottawa ankle and foot rules", "children under sixteen", "only above two years of age", "only above five years",
                       "thorough clinical examination", "consider MRI as the first imaging investigation", "radiologist, radiographer or other trained reporter",
                       "definitive written report", "Before discharge from the emergency department", "[Notes, not printed:"):
            self.assertIn(anchor, text)
        self.assertTrue(text.endswith(']'))
        self.assertEqual(text.count('['), 1)
        body = text.split(':**', 1)[1]
        self.assertIsNone(re.search(r'\d', body))
        for verbatim in ("Use the Ottawa knee rules to determine whether an X-ray is needed",
                         "Consider MRI for first-line imaging in people with suspected scaphoid fractures",
                         "A radiologist, radiographer or other trained reporter should deliver the definitive written report"):
            self.assertNotIn(verbatim.lower(), body.lower())


if __name__ == '__main__':
    unittest.main()
