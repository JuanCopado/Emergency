"""Resolve bibliography transport IDs from server-owned catalogs, never client bodies."""
import json
from pathlib import Path
import re

TOKEN = re.compile(r"\[C44REF:([A-Za-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,80})\]")


def reference_ids(text):
    """Single forward scan; bounded marker grammar, malformed markers fail closed."""
    cursor = 0
    while True:
        at = text.find("[C44REF:", cursor)
        if at < 0:
            return
        match = TOKEN.match(text, at)
        if match is None:
            raise ValueError("malformed canonical plan reference ID")
        yield match[1]
        cursor = match.end()
ROOT = Path(__file__).resolve().parents[2] / "app/src/treatment-plans"


def references_in(note):
    catalog = {}
    for family, filename in (("frequent", "frequentEvidence.json"), ("acute", "acuteEvidence.json"), ("four", "fourPlanEvidence.json")):
        data = json.loads((ROOT / filename).read_text(encoding="utf-8"))
        catalog.update({family+":"+key: value for key, value in data["sources"].items()})
    def texts(value):
        if isinstance(value, str):
            yield value
        elif isinstance(value, dict):
            for item in value.values():
                yield from texts(item)
        elif isinstance(value, list):
            for item in value:
                yield from texts(item)
    ids = dict.fromkeys(key for text in texts(note) for key in reference_ids(text))
    if any(key not in catalog for key in ids):
        raise ValueError("unknown canonical plan reference ID")
    return [(key, catalog[key]) for key in ids]


def bibliography_section(note):
    return ("Referencias canónicas / Canonical references", [f"{key} | {entry['title']} | {entry['url']}" for key, entry in references_in(note)])


def render_references(sections):
    """Turn transport markers into readable citations within this output only."""
    refs = references_in({"sections": [lines for _, lines in sections]})
    if not refs:
        return sections
    numbers = {key: index for index, (key, _) in enumerate(refs, 1)}
    def render(text):
        return TOKEN.sub(lambda match: f"[{numbers[match[1]]}]", text)
    result = [(title, [render(line) for line in lines]) for title, lines in sections]
    title, lines = bibliography_section({"sections": [lines for _, lines in sections]})
    return result + [(title, [f"[{index}] {line}" for index, line in enumerate(lines, 1)])]
