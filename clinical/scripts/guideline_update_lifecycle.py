"""Source-update lifecycle over the canon: states, transitions and honest monitoring status.

The registry (references/guideline-update-lifecycle.json) holds the allowed states and the dependency of modules and
rules on their sources. Nothing here edits clinical content, dates or validated plans: detecting a publication never
changes a dose, a contract, an alert or last_checked, and no automatic monitor exists, so the status never claims one.
Events are validated, not stored; this installation has no source-watching service.
"""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REGISTRY=ROOT/"references/guideline-update-lifecycle.json"
EVIDENCE=ROOT/"references/evidence-registry.json"
ACTION_STATES={"pertinent_change_under_review","update_incorporated"}


def registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def _states(reg):
    return {row["state"]:row for row in reg["lifecycle_states"]}


def validate_transition(event,new_state,reg=None):
    """Return the list of problems preventing `event` (in its current state) from moving to `new_state`; empty if allowed."""
    reg=reg or registry();states=_states(reg);problems=[]
    current=event.get("state") if isinstance(event,dict) else None
    if current not in states:return ["unknown current state"]
    if new_state not in states:return ["unknown target state"]
    if new_state not in states[current].get("allowed_next_states",[]):problems.append(f"transition {current} -> {new_state} is not allowed")
    for key in states[new_state].get("required_metadata",[]):
        if event.get(key) in (None,"",[]):problems.append("missing metadata: "+key)
    if states[new_state].get("requires_human_owner_approval_for_material_clinical_change") and not event.get("owner_decision_ref"):
        problems.append("missing owner clinical decision for a material clinical change")
    return problems


def _recorded_checks():
    """Documented checks only, copied from the evidence registry; nothing is generated or renewed here."""
    data=json.loads(EVIDENCE.read_text(encoding="utf-8"))
    dates=[m.get("last_checked") for m in data.get("modules",{}).values() if isinstance(m,dict) and m.get("last_checked")]
    return {"last_global_review":data.get("last_global_review"),"latest_module_check":max(dates) if dates else None,"modules_with_recorded_check":len(dates),"modules":set(data.get("modules",{}))}


def status(language="es"):
    reg=registry();checks=_recorded_checks()
    events=reg["events"];pending=[e for e in events if e.get("state") in ACTION_STATES]
    dependencies=[{**row,"module_in_evidence_registry":[m in checks["modules"] for m in row["affected_modules"]]} for row in reg["source_dependency_registry"]]
    return {"schema":reg["schema"],"clinical_status":reg["clinical_status"],"release_status":reg["release_status"],
        "monitoring":{**reg["monitoring"],"state":"monitoring_unavailable_or_not_run",
            "documented_checks":{k:v for k,v in checks.items() if k!="modules"}},
        "events":events,"pending_review_events":pending,"dependencies":dependencies,
        "states":[{"state":s["state"],"label_es":s["label_es"],"mutates_clinical_content":s["mutates_clinical_content"]} for s in reg["lifecycle_states"]],
        "hard_governance_rules":reg["hard_governance_rules"],"ui_contract":reg["ui_contract"],
        "clinical_content_mutated":False,"last_checked_mutated":False}


def modules_flagged(module_id):
    """Events in review whose affected modules include `module_id`: proposals for it need a new review, edits kept."""
    return [e for e in registry()["events"] if e.get("state") in ACTION_STATES and module_id in e.get("affected_modules",[])]
