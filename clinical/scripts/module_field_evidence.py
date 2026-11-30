"""Field-level evidence audit of the canonical modules: which dose statements are cited and which are really pending evidence.

A protocol is never blocked as a whole because one field lacks support: this lists, per module, each bullet that states a dose,
rate, threshold or interval and says whether the same bullet carries a primary reference (inline link, DOI, PMID or a named guideline
with year). Reads the module text only; creates no clinical content and activates nothing.
"""
import json
import re
from pathlib import Path

import load_module
import therapeutic_plan_sources

ROOT = Path(__file__).resolve().parents[1]
STORED = ROOT / "references/module-field-evidence-20261130.json"
DOSE = re.compile(r"(?<![\w.])\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*(?:mg/kg(?:/h|/min|/day|/d)?|mcg/kg(?:/min|/h)?|µg/kg(?:/min)?|mg/h|mcg/min|µg/min|mg|mcg|µg|g|mL/kg|mL/h|mL|IU|units?|U/kg|mEq|mmol|J/kg|J|%|mm\s?Hg|bpm|min|h|hours?|days?|d)\b", re.I)
CITATION = re.compile(r"\]\(https?://|doi\.org/|\bPMID\b|\bPMC\d+|\b(?:SSC|ATS|IDSA|ESC|AHA|ACC|ERC|NICE|EAACI|ADA|ACR|EULAR|KDIGO|ESICM|SCCM|WHO|ILCOR|EAU|ESGE|ACEP|AAP|NCS|AAN)[\s/-]*(?:\w+[\s/-]*)?(?:19|20)\d{2}", re.I)
UNIT_ONLY_PERCENT = re.compile(r"^\s*\d+\s*%\s*$")


def _bullets(text, module_id):
    inside, out = False, []
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line[3:].strip() == module_id or line[3:].strip().startswith(module_id + ":")
            continue
        if inside and line.lstrip().startswith(("- ", "* ")):
            out.append(line.strip()[2:])
    return out


def _registry(root):
    return json.loads((Path(root) / "references/evidence-registry.json").read_text(encoding="utf-8"))["modules"]


def audit_module(root, module_id, mapping, registry=None):
    registry = _registry(root) if registry is None else registry
    entry = registry.get(module_id, {})
    base = {"module_id": module_id, "registry_primary_source": entry.get("primary_source"), "registry_status": entry.get("status")}
    if module_id not in mapping:
        return {**base, "bullets": 0, "dose_statements": 0, "cited": 0, "pending_evidence_fields": [], "field_support": "no_module_text"}
    bullets = _bullets(load_module.load(root, module_id), module_id)
    dose = [b for b in bullets if DOSE.search(b)]
    cited = [b for b in dose if CITATION.search(b)]
    pending = [b[:220] for b in dose if not CITATION.search(b)]
    # Field support: in-bullet reference > module-level primary source from the evidence registry > no source at all.
    support = "no_dose_statements" if not dose else ("all_cited_in_bullet" if not pending else
                                                     "module_primary_source_only" if entry.get("primary_source") else "NO_SOURCE")
    return {**base, "bullets": len(bullets), "dose_statements": len(dose), "cited": len(cited), "pending_evidence_fields": pending, "field_support": support}


def build(root=ROOT):
    mapping = load_module.manifest(root)
    registry = _registry(root)
    rows = [audit_module(root, m["id"], mapping, registry) for m in therapeutic_plan_sources.catalog()["modules"]]
    return {"schema": "emergency.module-field-evidence.v1", "clinical_status": "CLINICALLY_PENDING", "release_status": "NO_GO_CLINICAL_RELEASE",
            "method": "same-bullet citation heuristic over canonical module text; a pending field is a dose-like statement without an inline primary reference, not a proven error",
            "totals": {"modules": len(rows), "with_dose_statements": sum(1 for r in rows if r["dose_statements"]),
                       "dose_statements": sum(r["dose_statements"] for r in rows), "cited": sum(r["cited"] for r in rows),
                       "pending_fields": sum(len(r["pending_evidence_fields"]) for r in rows),
                       "by_support": {k: sum(1 for r in rows if r["field_support"] == k) for k in sorted({r["field_support"] for r in rows})}},
            "modules": rows}


if __name__ == "__main__":
    report = build()
    STORED.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(report["totals"]))
