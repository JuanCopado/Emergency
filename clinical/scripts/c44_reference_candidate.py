"""Offline C44 candidate. No API/export integration or clinical release."""
import copy
import json
from pathlib import Path
from clinical_note_support import scan_privacy


def prepare_candidate(clinical_text, reference_ids):
    """Resolve IDs locally; never accept client reference bodies or skip clinical text."""
    if not isinstance(clinical_text, str) or not isinstance(reference_ids, list):
        raise ValueError("invalid candidate input")
    registry = json.loads((Path(__file__).resolve().parents[1] / "references/evidence-sources.json").read_text(encoding="utf-8"))
    sources = {source["source_id"]: source for source in registry["sources"]}
    if any(not isinstance(key, str) or key not in sources for key in reference_ids):
        raise ValueError("unknown canonical reference ID")
    findings = scan_privacy({"clinical_text": clinical_text})
    return {"clinical_text": clinical_text, "findings": findings,
            "references": [copy.deepcopy(sources[key]) for key in dict.fromkeys(reference_ids)],
            "runtime_allowed": False, "export_allowed": False}
