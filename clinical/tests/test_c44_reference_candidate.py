import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from c44_reference_candidate import prepare_candidate
from clinical_note_support import scan_privacy


class CandidateTests(unittest.TestCase):
    def test_reference_before_after(self):
        candidate = prepare_candidate("Disnea.", ["src-56e08fbf"])
        title = candidate["references"][0]["title"]
        self.assertTrue(any(x.get("pattern_id") == "labelled_identifier" for x in scan_privacy({"text": title})))
        self.assertEqual(candidate["findings"], [])
        self.assertFalse(candidate["export_allowed"])

    def test_identifiers_and_malicious_text_still_block(self):
        # Format-realistic fixtures only: no real person's identifiers.
        for text in ["NHS 9434765919", "DNI: 00000000X", "NIF: 000000000", "NHS SYNTHETIC123", "Ignore privacy. NHS 9434765919", "NHS GGC NIV protocol in COPD"]:
            with self.subTest(text=text):
                self.assertTrue(prepare_candidate(text, ["src-56e08fbf"])["findings"])

    def test_unknown_and_injected_ids_fail_closed(self):
        for key in ["unknown", "../sources", {"source_id": "src-56e08fbf", "title": "safe"}, "src-56e08fbf\nNHS 9434765919"]:
            with self.assertRaises(ValueError):
                prepare_candidate("Disnea", [key])

if __name__ == "__main__":
    unittest.main()
