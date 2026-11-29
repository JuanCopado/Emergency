"""Explicit projections of canonical content, not another dosing catalogue.

The manifest contains locations, exact source hashes and component coverage.
It never contains a duplicate dose/formula or obtains clinical acceptance from
the request. A new clinical regimen must enter the canonical source/governance
before an incorporated profile may declare its applicable components covered.
"""
import hashlib
import json
from pathlib import Path
import unicodedata

import load_module
from therapeutic_plan_sources import ROOT, _paragraphs, build_reference

REGISTRY = ROOT / "references/therapeutic-flow-projections.json"
FIELDS = ("initial_actions", "medication_selection", "medication_dose_unit_route",
          "medication_frequency_duration_or_stop", "preparation_administration",
          "monitoring", "reassessment_escalation", "disposition_followup")


def registry_revision():
    return hashlib.sha256(REGISTRY.read_bytes()).hexdigest()


def coverage_status(coverage, required_facts, facts):
    """Completitude is independent of having five nonempty display sections."""
    if set(coverage) != set(FIELDS):
        raise ValueError("coverage must account for every applicable component")
    for row in coverage.values():
        if row.get("state") not in {"source_bound", "not_applicable", "pending"}:
            raise ValueError("invalid component coverage state")
        if row["state"] == "not_applicable" and not row.get("reason"):
            raise ValueError("non-applicability requires an explicit reason")
    missing = [{"code":"COMPONENT_"+name.upper(), "field":name, "message":row["reason"]}
               for name,row in coverage.items() if row["state"]=="pending"]
    missing_facts=[]
    for field in required_facts:
        fact=facts.get(field)
        if not isinstance(fact,dict) or fact.get("state")!="confirmed" or fact.get("value") is None:
            missing_facts.append({"code":"FACT_"+field.upper(),"field":field,
                                  "message":"A confirmed value and its provenance are required for this profile component."})
    status="partial_coverage" if missing else ("missing_data" if missing_facts else "complete_for_scope")
    return status,missing+missing_facts


def compile_profile(module_id, population, parameters=None, diagnosis_label=None):
    registry=json.loads(REGISTRY.read_text(encoding="utf8"))
    profile=registry["profiles"].get(module_id)
    if not profile or population not in profile["populations"]:
        return None
    def normalized(value):
        return " ".join("".join(c for c in unicodedata.normalize("NFKD",value).casefold() if not unicodedata.combining(c)).split())
    if profile.get("diagnosis_labels") and (not isinstance(diagnosis_label,str) or normalized(diagnosis_label) not in {normalized(v) for v in profile["diagnosis_labels"]}):
        return None
    if profile["source_module"]!=module_id:
        raise ValueError("projection must identify its canonical diagnosis module")
    reference=build_reference(module_id,population)
    if len(reference["source_refs"])!=1 or reference["source_refs"][0]["sha256"]!=profile["source_file_sha256"]:
        raise ValueError("projection source changed; clinical component mapping needs review")
    text=load_module.load(ROOT,module_id)
    paragraphs=[p for p in _paragraphs(text.split("\n## "+module_id+"\n",1)[1]) if p.startswith("- ")]
    entries={}
    for key,entry in profile["entries"].items():
        paragraph=paragraphs[entry["paragraph_index"]]
        if hashlib.sha256(paragraph.encode("utf8")).hexdigest()!=entry["paragraph_sha256"]:
            raise ValueError("canonical projection paragraph changed")
        entries[key]=paragraph
    sections={}
    for section,keys in profile["sections"].items():
        sections[section]="\n\n".join(entries[key] for key in keys)
    for row in profile["coverage"].values():
        if row["state"] in {"source_bound","not_applicable"} and (not row.get("source_entries") or any(key not in entries for key in row["source_entries"])):
            raise ValueError("resolved component requires canonical source anchors")
    status,missing=coverage_status(profile["coverage"],profile["required_facts"],parameters or {})
    # A pending new clinical decision cannot be promoted by a client or merely
    # filling every display box. The config does not supersede owner decisions.
    if profile["clinical_scope"]!="incorporated_canonical":
        status="partial_coverage"
        missing.append({"code":"CLINICAL_SCOPE_PENDING","field":"coverage","message":"Clinical scope is not incorporated; a prepared proposal is not an accepted regimen."})
    return {"sections":sections,"coverage":profile["coverage"],"completeness":status,
            "missing":missing,"registry_revision":registry_revision(),
            "clinical_scope":profile["clinical_scope"],"required_facts":profile["required_facts"]}
