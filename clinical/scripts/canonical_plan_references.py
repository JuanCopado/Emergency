"""Resolve bibliography transport IDs from server-owned catalogs, never client bodies."""
import json
from pathlib import Path
import re

TOKEN = re.compile(r"\[C44REF:([^\]\r\n]*)\]")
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
    ids = dict.fromkeys(match[1] for text in texts(note) for match in TOKEN.finditer(text))
    if any(key not in catalog for key in ids):
        raise ValueError("unknown canonical plan reference ID")
    return [(key, catalog[key]) for key in ids]


def bibliography_section(note):
    return ("Referencias canónicas / Canonical references", [f"{key} | {entry['title']} | {entry['url']}" for key, entry in references_in(note)])
