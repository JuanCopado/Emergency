"""The change log does not repeat an entry (review finding R-20).

An entry is a line that starts with a dd/mm/yyyy date, or a one-line paragraph
(a line between two blank lines). Equal lines inside different multi-line
paragraphs are not entries and are allowed.
"""

import collections
import sys
from pathlib import Path
import re
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import changelog_fragments

CHANGELOG = Path(__file__).resolve().parents[1] / "CHANGELOG.md"
DATED = re.compile(r"\d{2}/\d{2}/\d{4}")


def entries(text):
    lines = text.split("\n")

    def blank(index):
        return index < 0 or index >= len(lines) or not lines[index].strip()

    return [
        line
        for index, line in enumerate(lines)
        if line.strip() and (DATED.match(line) or (blank(index - 1) and blank(index + 1)))
    ]


def repeated(text):
    return sorted(line for line, count in collections.Counter(entries(text)).items() if count > 1)


class ChangelogEntriesAreUnique(unittest.TestCase):
    def test_no_entry_is_repeated(self):
        historical, fragments = changelog_fragments.load()
        found = repeated(changelog_fragments.render(historical, fragments))
        self.assertEqual(
            [],
            [line[:100] for line in found],
            "The changelog repeats an entry.",
        )

    def test_a_repeated_dated_line_is_found_even_inside_a_block(self):
        text = "25/12/2026 · A\n24/12/2026 · B\n\n24/12/2026 · B\n23/12/2026 · C\n"
        self.assertEqual(["24/12/2026 · B"], repeated(text))

    def test_a_repeated_one_line_paragraph_is_found(self):
        text = "25/12/2026 · A\n\nThe draft adds a note.\n\n24/12/2026 · B\n\nThe draft adds a note.\n"
        self.assertEqual(["The draft adds a note."], repeated(text))

    def test_equal_lines_inside_different_multi_line_paragraphs_are_not_entries(self):
        text = "First entry, first line\nsame closing line.\n\nSecond entry, first line\nsame closing line.\n"
        self.assertEqual([], repeated(text))

    def test_two_versions_of_an_entry_with_different_text_are_not_a_repeat(self):
        text = "22/12/2026 · Lot X: done.\n\n22/12/2026 · Lot X: done. One sentence corrected.\n"
        self.assertEqual([], repeated(text))


if __name__ == "__main__":
    unittest.main()
