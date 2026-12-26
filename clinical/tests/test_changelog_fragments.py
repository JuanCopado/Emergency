"""Tests for changelog fragment validation and consolidation."""
from contextlib import redirect_stderr, redirect_stdout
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

    def test_invalid_dates_and_date_mismatch(self):
        self.fragment("20261340-a.md", "40/13/2026 · Entry\n")
        with self.assertRaisesRegex(ValueError, "Invalid fragment date"):
            changelog.load(self.root)
        (self.root / "changelog.d" / "20261340-a.md").unlink()
        self.fragment("20261225-a.md", "40/13/2026 · Entry\n")
        with self.assertRaisesRegex(ValueError, "Invalid entry date"):
            changelog.load(self.root)
        for entry_date in ("24/12/2026", "26/12/2026"):
            self.fragment("20261225-a.md", entry_date + " · Entry\n")
            with self.assertRaisesRegex(ValueError, "differs from filename"):
                changelog.load(self.root)

    def test_uppercase_or_malformed_slug_and_non_ascii_digits(self):
        for name in ("20261225-Slug.md", "20261225-a.MD", "20261225--a.md", "20261225-a-.md", "20261225.md", "２０２６１２２５-a.md"):
            path = self.root / "changelog.d" / name
            path.write_text("25/12/2026 · Entry\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Invalid fragment name"):
                changelog.load(self.root)
            path.unlink()

    def test_two_entries_in_one_fragment(self):
        self.fragment("20261225-a.md", "25/12/2026 · One\n25/12/2026 · Two\n")
        with self.assertRaisesRegex(ValueError, "one entry"):
            changelog.load(self.root)

    def run_main(self, flag):
        out, err = io.StringIO(), io.StringIO()
        with patch.object(changelog, "CLINICAL", self.root), patch.object(sys, "argv", ["changelog", flag]), redirect_stdout(out), redirect_stderr(err):
            code = changelog.main()
        return code, out.getvalue(), err.getvalue()

    def test_check_and_render_from_the_command_line(self):
        self.fragment("20261225-b.md", "25/12/2026 · Newer\n")
        self.assertEqual((0, "Changelog OK: 1 fragments.\n", ""), self.run_main("--check"))
        self.assertEqual((0, "25/12/2026 · Newer\n\n01/01/2020 · Historical\n", ""), self.run_main("--render"))
        self.fragment("20200101-a.md", "01/01/2020 · Historical\n")
        code, out, err = self.run_main("--check")
        self.assertEqual((1, ""), (code, out))
        self.assertIn("Repeated changelog entries", err)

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
        after = (self.root / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertEqual(3, len(changelog.entries(after)))
        self.assertEqual(3, len(set(changelog.entries(after))))
        self.assertEqual([], [p.name for p in self.root.iterdir() if p.name.endswith(".fold-tmp")])
        changelog.load(self.root)


if __name__ == "__main__":
    unittest.main()
