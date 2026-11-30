"""Individualisable discharge instruction lines, kept only where the repository canon states the same content.

The registry proposes lines; each line's evidence text is re-checked in the canonical file (optionally inside one
module section) every time. A line whose evidence is missing is excluded and reported, never shown. Nothing here
prescribes: dose, duration, product, appointment and time thresholds stay as explicit placeholders for the physician.
"""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REGISTRY=ROOT/"references/discharge-instruction-lines.json"
LANGUAGES=("es","en","pt","zh")
FIELDS=("instructions","follow_up","warning_signs")


def registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def _canon_text(evidence):
    """Canonical text for one evidence item, or None when this installation does not carry the file."""
    path=ROOT.parent/evidence["path"]
    if not path.is_file():return None
    text=path.read_text(encoding="utf-8")
    section=evidence.get("section")
    if section:
        marker="\n## "+section+"\n"
        if marker not in text:return ""
        text=text.split(marker,1)[1].split("\n## ",1)[0]
    return text


def verified(line):
    text=_canon_text(line["evidence"])
    return text is not None and all(token in text for token in line["evidence"]["contains"])


def templates(language="es",module_id=None):
    """Templates with their verified lines; excluded lines are listed by id only."""
    if language not in LANGUAGES:raise ValueError("language must be one of: "+", ".join(LANGUAGES))
    out=[]
    for template in registry()["templates"]:
        lines=[];excluded=[]
        for line in template["lines"]:
            if line["field"] not in FIELDS:raise ValueError("invalid discharge field")
            if verified(line):lines.append({"line_id":line["line_id"],"field":line["field"],"text":line["text"][language],"evidence_path":line["evidence"]["path"]})
            else:excluded.append(line["line_id"])
        out.append({"template_id":template["template_id"],"label":template["label"][language],"module_ids":template["module_ids"],
            "lines":lines,"excluded_line_ids":excluded,"suggested":bool(module_id and module_id in template["module_ids"])})
    return {"policy":registry()["policy"],"language":language,"templates":out}
