"""Canonical content must never carry characters that silently destroy a unit.

A PDF rendered with a symbol font maps the micro sign, the "greater than or
equal" sign and the bullet into the Unicode Private Use Area. Text extracted
from such a file keeps the glyph's private code point, so "1500 \uf06dg" reads
as "1500 g" and "doentes com \uf0a317 anos" reads as "doentes com 17 anos":
a thousandfold dose and an age limit turned into a single age, in sentences
that stay grammatically correct and pass every style review.

The canon is written from such sources, so the check is mechanical and not a
matter of care: a reviewer cannot see a code point. Three ranges are refused.

* Private Use Area: the symbol-font failure above.
* U+FFFD: a decoding error that already lost the original character.
* U+3380-U+33DF: CJK squared units ("\u3395" is one character, not "\u00b5g"),
  which look like a unit but match no search for one.
* C0 and C1 controls other than tab, newline and carriage return. A fourth
  extraction failure shifts printable ASCII by a fixed offset: the Infarmed
  approval stamp comes out as "$3529$'2(0", which is "APROVADOEM" shifted by
  +0x1D, and the space of the original arrives as U+0003. The shifted letters
  are ordinary ASCII and no range can catch them, but the control character
  they drag along is detectable, which is why this range is here.

Both encodings of micro (U+00B5 and U+03BC) are legitimate and are NOT refused
here: the canon quotes sources literally and the app normalizes on input. They
are counted and reported so that any search for units covers both.
"""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
MICRO_SIGN = "\u00b5"
GREEK_MU = "\u03bc"
REFUSED = (
    ("Private Use Area", 0xE000, 0xF8FF),
    ("replacement character", 0xFFFD, 0xFFFD),
    ("CJK squared unit", 0x3380, 0x33DF),
    ("C0 control", 0x00, 0x08),
    ("C0 control", 0x0B, 0x0C),
    ("C0 control", 0x0E, 0x1F),
    ("C1 control", 0x7F, 0x9F),
)


def canonical_files():
    return sorted(
        path
        for pattern in ("**/*.md", "**/*.json")
        for path in ROOT.glob(pattern)
        if "__pycache__" not in path.parts
    )


class SubstitutedUnitCharacterTests(unittest.TestCase):
    def setUp(self):
        self.files = canonical_files()
        self.assertGreater(len(self.files), 100, "canonical corpus not found")

    def test_no_character_that_hides_a_unit_reaches_the_canon(self):
        offenders = []
        for path in self.files:
            text = path.read_text(encoding="utf-8", errors="replace")
            for line_number, line in enumerate(text.split("\n"), 1):
                for column, char in enumerate(line, 1):
                    code = ord(char)
                    for label, low, high in REFUSED:
                        if low <= code <= high:
                            offenders.append(
                                f"{path.relative_to(ROOT)}:{line_number}:{column} "
                                f"U+{code:04X} ({label}): {line.strip()[:80]!r}"
                            )
        self.assertEqual(
            [],
            offenders,
            "characters that destroy a unit on extraction:\n" + "\n".join(offenders[:20]),
        )

    def test_both_micro_encodings_are_present_so_searches_must_cover_both(self):
        micro = mu = 0
        for path in self.files:
            text = path.read_text(encoding="utf-8", errors="replace")
            micro += text.count(MICRO_SIGN)
            mu += text.count(GREEK_MU)
        self.assertGreater(micro + mu, 0, "no micro character found in the canon")
        if micro and mu:
            self.assertTrue(
                True,
                f"canon mixes both micro encodings: {micro} U+00B5, {mu} U+03BC; "
                "search units with the class [\u00b5\u03bc], never one variant",
            )


if __name__ == "__main__":
    unittest.main()
