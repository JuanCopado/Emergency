"""Local shaping for mixed Korean, Devanagari and Arabic clinical lines."""
from functools import lru_cache
from itertools import groupby
from pathlib import Path
import re
import unicodedata

from bidi import algorithm as bidi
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


def _visual_order(logical, rtl):
    # Preserve source offsets through the same Unicode BiDi stages as get_display.
    state = bidi.get_empty_storage()
    state.update(base_level=int(rtl), base_dir="R" if rtl else "L")
    bidi.get_embedding_levels(logical, state)
    for offset, item in enumerate(state["chars"]):
        item["offset"] = offset
    bidi.explicit_embed_and_overrides(state)
    bidi.resolve_weak_types(state)
    bidi.resolve_neutral_types(state, False)
    bidi.resolve_implicit_levels(state, False)
    bidi.reorder_resolved_levels(state, False)
    bidi.apply_mirroring(state, False)
    return [item for item in state["chars"] if item["ch"] != "\u200e"]


def _runs(text, rtl, bold, size, fonts, *, source_order=False):
    # Resolve punctuation and numeric runs at line level. HarfBuzz needs Arabic
    # letters in logical order and returns positioned glyphs in visual order.
    if "\u200e" in text:
        raise ValueError("PDF cannot preserve an explicit direction override")
    for ch in set(text):
        _face(ch, bold, fonts)
    # Keep parenthesized Latin measurements together in right-to-left text.
    logical = re.sub(r"\((?=[^()]*[A-Za-z0-9])[\x20-\x7e]*?\)", lambda m: "\u200e"+m[0]+"\u200e", text) if rtl else text
    if source_order:
        visual = _visual_order(logical, rtl)
    else:
        visual = ({"ch": ch} for ch in get_display(logical, base_dir="R" if rtl else "L") if ch != "\u200e")

    def key(item):
        ch = item["ch"]
        arabic = unicodedata.bidirectional(ch) in {"AL", "NSM"} and 0x600 <= ord(ch) <= 0x6FF
        # Keep RTL punctuation and Arabic-Indic digits addressable in source
        # order even when adjacent to runs of a different embedding level.
        boundary = item["level"] if source_order else None
        if source_order and not arabic and (item["level"] % 2 or unicodedata.bidirectional(ch) == "AN"):
            boundary = -item["offset"] - 1
        return _face(ch, bold, fonts).fontName, arabic, boundary

    for (name, arabic, _), group in groupby(visual, key):
        items = list(group)
        run = "".join(item["ch"] for item in items)
        mirrored = source_order and len(run) == 1 and run != logical[items[0]["offset"]]
        if arabic or mirrored or name.startswith("EmergencyDevanagari"):
            if not pdfmetrics.getFont(name).shapable:
                raise ValueError("PDF shaping requires HarfBuzz")
            original = run
            run = shapeStr(run[::-1] if arabic else run, name, size, force=True)
            if source_order or not arabic:
                run.search_text = logical[items[0]["offset"]] if mirrored else original
            width = sum(pos.x_advance for pos in run.__shapeData__) * size / 1000
        else:
            width = pdfmetrics.stringWidth(run, name, size)
        if source_order:
            yield min(item["offset"] for item in items), name, run, width
        else:
            yield name, run, width


class _OutlinePen:
    """Draw the positioned glyph without exposing synthetic HarfBuzz character codes."""

    def __init__(self, path):
        self.path = path

    def moveTo(self, point):
        self.point = point
        self.path.moveTo(*point)

    def lineTo(self, point):
        self.point = point
        self.path.lineTo(*point)

    def curveTo(self, first, second, end):
        self.point = end
        self.path.curveTo(*first, *second, *end)

    def qCurveTo(self, control, end):
        # PDF paths use cubic Beziers, TrueType outlines use quadratic ones.
        def handle(point):
            return tuple((a + 2 * b) / 3 for a, b in zip(point, control, strict=True))

        self.curveTo(handle(self.point), handle(end), end)

    def closePath(self):
        self.path.close()


def _draw_positioned(canvas, name, run, size, width, x, y):
    # ActualText alone is ignored by some readers. Use the very same run for
    # positioned outlines and a single searchable Unicode layer.
    font = pdfmetrics.getFont(name)
    hb = font.hbFont(size)
    logical = run.search_text
    advance = pdfmetrics.stringWidth(logical, name, size)
    canvas.saveState()
    try:
        text = canvas.beginText(x, y)
        text.setFont(name, size)
        text.setTextRenderMode(3)
        if advance and width:
            text.setHorizScale(100 * width / advance)
        text.textOut(logical)
        canvas.drawText(text)
        canvas.translate(x, y)
        canvas.scale(size / 1000, size / 1000)
        for char, pos in zip(run, run.__shapeData__, strict=True):
            canvas.saveState()
            try:
                canvas.translate(pos.x_offset, pos.y_offset)
                canvas.scale(1000 / hb.scale[0], 1000 / hb.scale[1])
                path = canvas.beginPath()
                hb.draw_glyph_with_pen(font.face.charToGlyph[ord(char)], _OutlinePen(path))
                canvas.drawPath(path, stroke=0, fill=1, fillMode=1)
            finally:
                canvas.restoreState()
            canvas.translate(pos.x_advance, 0)
    finally:
        canvas.restoreState()


class _Line(Flowable):
    def __init__(self, text, runs, style, rtl, arabic_document):
        super().__init__()
        self.arabic = arabic_document
        self.original = text
        self.runs = runs
        self.size = style.fontSize
        self.height = max(style.leading, self.size * 1.55)
        self.width = sum(run[-1] for run in runs)
        self.hAlign = "RIGHT" if rtl else "LEFT"
        self.keepWithNext = getattr(style, "keepWithNext", False)

    def draw(self):
        # Preserve logical text for compliant PDF readers, including conjuncts.
        if not self.arabic:
            encoded = self.original.encode("utf-16-be").hex()
            self.canv.addLiteral(f"/Span << /ActualText <FEFF{encoded}> >> BDC")
        x = 0
        # Resolve positions in visual order, then emit in reading order.
        # A line-wide ActualText makes some readers reorder Arabic twice.
        positioned = []
        for offset, name, text, width in self.runs:
            positioned.append((offset, x, name, text, width))
            x += width
        for _, x, name, text, width in sorted(positioned, key=lambda item: item[0]):
            self.canv.setFont(name, self.size)
            if hasattr(text, "search_text"):
                _draw_positioned(self.canv, name, text, self.size, width, x, self.size * .42)
            else:
                self.canv.drawString(x, self.size * .42, text)
        if not self.arabic:
            self.canv.addLiteral("EMC")


def shaped_lines(line, style, fonts, *, arabic_document=False):
    rtl = bool(get_base_level(line))
    bold = style.fontName.endswith("Bold")
    size = style.fontSize
    # Same page and margins as export_sections_pdf. Break before BiDi reordering.
    max_width = 595 - 2 * (50 + 6)

    def make_line(pending, runs):
        arabic = arabic_document and any(0x600 <= ord(c) <= 0x6ff for c in pending)
        if arabic:
            runs = list(_runs(pending, rtl, bold, size, fonts, source_order=True))
        else:
            runs = [(i, *run) for i, run in enumerate(runs)]
        return _Line(pending, runs, style, rtl, arabic)

    pending = ""
    runs = []
    for token in re.findall(r"\s+|\S+", line.expandtabs(8)):
        trial = list(_runs(pending + token, rtl, bold, size, fonts))
        if sum(run[2] for run in trial) > max_width:
            if pending:
                yield make_line(pending, runs)
                pending = ""
            trial = list(_runs(token, rtl, bold, size, fonts))
            if sum(run[2] for run in trial) > max_width:
                raise ValueError("PDF text cannot be wrapped safely")
        pending += token
        runs = trial
    if pending:
        yield make_line(pending, runs)
