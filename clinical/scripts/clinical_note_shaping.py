"""Local shaping for mixed Korean, Devanagari and Arabic clinical lines."""
from functools import lru_cache
from itertools import groupby
from pathlib import Path
import re
import unicodedata

from bidi.algorithm import get_base_level, get_display
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont, shapeStr
from reportlab.platypus import Flowable


@lru_cache(maxsize=4)
def _font(script, bold):
    name = "Emergency" + script
    family = name + ("Bold" if bold else "")
    file = name + ("-Bold.ttf" if bold else "-Regular.ttf")
    font = TTFont(family, str(Path(__file__).resolve().parents[1] / "assets" / "fonts" / file))
    pdfmetrics.registerFont(font)
    return font


def _face(char, bold, fonts):
    code = ord(char)
    suffix = "Bold" if bold else ""
    if 0x900 <= code <= 0x97F:
        font = _font("Devanagari", bold)
    elif 0xAC00 <= code <= 0xD7AF or 0x1100 <= code <= 0x11FF or 0x3130 <= code <= 0x318F:
        font = _font("KR", bold)
    else:
        font = fonts()["EmergencySans" + suffix]
        if not font.face.charToGlyph.get(code):
            font = fonts(cjk=True)["EmergencyCJK" + suffix]
    if not font.face.charToGlyph.get(code):
        raise ValueError(f"PDF font does not support Unicode code point: U+{code:04X}")
    return font


def _runs(text, rtl, bold, size, fonts):
    # Resolve punctuation and numeric runs at line level. HarfBuzz needs Arabic
    # letters in logical order and returns positioned glyphs in visual order.
    if "\u200e" in text:
        raise ValueError("PDF cannot preserve an explicit direction override")
    for ch in set(text):
        _face(ch, bold, fonts)
    # Keep parenthesized Latin measurements together in right-to-left text.
    logical = re.sub(r"\((?=[^()]*[A-Za-z0-9])[\x20-\x7e]*?\)", lambda m: "\u200e"+m[0]+"\u200e", text) if rtl else text
    visual = get_display(logical, base_dir="R" if rtl else "L").replace("\u200e", "")

    def key(ch):
        return _face(ch, bold, fonts).fontName, unicodedata.bidirectional(ch) in {"AL", "NSM"} and 0x600 <= ord(ch) <= 0x6FF

    for (name, arabic), group in groupby(visual, key):
        run = "".join(group)
        if arabic or name.startswith("EmergencyDevanagari"):
            if not pdfmetrics.getFont(name).shapable:
                raise ValueError("PDF shaping requires HarfBuzz")
            run = shapeStr(run[::-1] if arabic else run, name, size, force=True)
            width = sum(pos.x_advance for pos in run.__shapeData__) * size / 1000
        else:
            width = pdfmetrics.stringWidth(run, name, size)
        yield name, run, width


class _Line(Flowable):
    def __init__(self, text, runs, style, rtl):
        super().__init__()
        self.original = text
        self.runs = runs
        self.size = style.fontSize
        self.height = max(style.leading, self.size * 1.55)
        self.width = sum(run[2] for run in runs)
        self.hAlign = "RIGHT" if rtl else "LEFT"
        self.keepWithNext = getattr(style, "keepWithNext", False)

    def draw(self):
        # Preserve logical text for compliant PDF readers, including conjuncts.
        encoded = self.original.encode("utf-16-be").hex()
        self.canv.addLiteral(f"/Span << /ActualText <FEFF{encoded}> >> BDC")
        x = 0
        for name, text, width in self.runs:
            self.canv.setFont(name, self.size)
            self.canv.drawString(x, self.size * .42, text)
            x += width
        self.canv.addLiteral("EMC")


def shaped_lines(line, style, fonts):
    rtl = bool(get_base_level(line))
    bold = style.fontName.endswith("Bold")
    size = style.fontSize
    # Same page and margins as export_sections_pdf. Break before BiDi reordering.
    max_width = 595 - 2 * (50 + 6)
    pending = ""
    runs = []
    for token in re.findall(r"\s+|\S+", line.expandtabs(8)):
        trial = list(_runs(pending + token, rtl, bold, size, fonts))
        if sum(run[2] for run in trial) > max_width:
            if pending:
                yield _Line(pending, runs, style, rtl)
                pending = ""
            trial = list(_runs(token, rtl, bold, size, fonts))
            if sum(run[2] for run in trial) > max_width:
                raise ValueError("PDF text cannot be wrapped safely")
        pending += token
        runs = trial
    if pending:
        yield _Line(pending, runs, style, rtl)
