"""Tests for changelog fragment validation and consolidation."""
from contextlib import redirect_stdout
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import changelog_fragments as changelog


class FragmentTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "changelog.d").mkdir()
        (self.root / "CHANGELOG.md").write_text("01/01/2020 · Historical\n", encoding="utf-8")

    def fragment(self, name, text):
        (self.root / "changelog.d" / name).write_text(text, encoding="utf-8")

    def test_invalid_name_and_empty_fragment(self):
        self.fragment("bad.md", "01/01/2026 · Entry\n")
        with self.assertRaisesRegex(ValueError, "Invalid fragment name"):
            changelog.load(self.root)
        (self.root / "changelog.d" / "bad.md").unlink()
        self.fragment("20260101-empty.md", "")
        with self.assertRaisesRegex(ValueError, "Empty fragment"):
            changelog.load(self.root)

    def test_duplicate_across_fragments(self):
        self.fragment("20260101-a.md", "01/01/2026 · Same\n")
        self.fragment("20260101-b.md", "01/01/2026 · Same\n")
        with self.assertRaisesRegex(ValueError, "Repeated"):
            changelog.load(self.root)

    def test_duplicate_with_history(self):
        self.fragment("20200101-a.md", "01/01/2020 · Historical\n")
        with self.assertRaisesRegex(ValueError, "Repeated"):
            changelog.load(self.root)

    def test_render_newest_first(self):
        self.fragment("20260101-a.md", "01/01/2026 · Older\n")
        self.fragment("20261225-b.md", "25/12/2026 · Newer\n")
        output = changelog.render(*changelog.load(self.root))
        self.assertEqual("25/12/2026 · Newer\n\n01/01/2026 · Older\n\n01/01/2020 · Historical\n", output)

    def test_fold_preserves_entries_and_deletes_fragments(self):
        self.fragment("20260101-a.md", "01/01/2026 · Older\n")
        self.fragment("20261225-b.md", "25/12/2026 · Newer\n")
        before = changelog.render(*changelog.load(self.root))
        with patch.object(changelog, "CLINICAL", self.root), patch.object(sys, "argv", ["changelog", "--fold"]), redirect_stdout(io.StringIO()):
            self.assertEqual(0, changelog.main())
        self.assertEqual(before, (self.root / "CHANGELOG.md").read_text(encoding="utf-8"))
        self.assertEqual([], list((self.root / "changelog.d").iterdir()))
        self.assertEqual(3, len(changelog.entries(before)))
        self.assertEqual(3, len(set(changelog.entries(before))))
        changelog.load(self.root)


if __name__ == "__main__":
    unittest.main()
