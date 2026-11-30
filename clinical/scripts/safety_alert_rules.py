"""Verifiable safety-alert registry V4: review-only infrastructure, no rule is evaluated or activated.

The registry (references/safety-alert-rules-v4.json) holds the reconciled rule texts with their sources and the
facts each rule needs. This module only loads and validates it, states what blocks activation, and derives the
three-way medication/allergy data state. Nothing here emits an alert, suppresses an order, merges orders or changes
a dose: absence of a detected conflict is never read as safety, and a rule without its facts is not_evaluable.
"""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REGISTRY=ROOT/"references/safety-alert-rules-v4.json"
GATE=("canon_binding","exact_product_and_jurisdiction","label_date_or_version","positive_negative_boundary_tests","material_clinical_adjudication")
DATA_STATES=("unknown","confirmed_absent_with_provenance","reviewed_list")


def registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def validate(reg=None):
    """Problems that would make the registry unsafe to carry; empty when it is a clean review-only registry."""
    reg=reg or registry();problems=[]
    if reg.get("admission_status")!="REVIEW_ONLY_NOT_RUNTIME":problems.append("registry is not review-only")
    if reg.get("new_rule_activations_authorized")!=0:problems.append("registry authorises activations")
    if reg.get("release_status")!="NO_GO_CLINICAL_RELEASE" or reg.get("clinical_status")!="CLINICALLY_PENDING":problems.append("release status changed")
    seen=set()
    for rule in reg.get("rules",[]):
        rid=rule.get("rule_id")
        if not rid or rid in seen:problems.append(f"missing or duplicate rule id: {rid}")
        seen.add(rid)
        if rule.get("runtime_allowed_in_pr152") is not False:problems.append(f"{rid}: runtime activation is not false")
        if not rule.get("sources"):problems.append(f"{rid}: no sources")
        if not rule.get("required_facts") and not rule.get("subrules"):problems.append(f"{rid}: no required facts")
        if not rule.get("missing_fact_behavior"):problems.append(f"{rid}: no missing-fact behaviour")
    return problems


def data_state(entry):
    """Allergy or medication information: unknown, absence confirmed with provenance, or a reviewed list.
    An empty list without an attestation is unknown, never absence."""
    if not isinstance(entry,dict):return "unknown"
    items=entry.get("items");attested=entry.get("reviewed") is True
    if items and attested:return "reviewed_list"
    if not items and attested and entry.get("provenance"):return "confirmed_absent_with_provenance"
    return "unknown"


def safety_check_status(allergies,medications):
    """not_evaluable unless both are known; and even then a missing conflict is not global safety."""
    known=data_state(allergies)!="unknown" and data_state(medications)!="unknown"
    return {"safety_check_status":"reviewed_data_available" if known else "not_evaluable",
            "allergies":data_state(allergies),"medications":data_state(medications),
            "absence_of_conflict_is_not_global_safety":True}


def activation_blockers(rule_id):
    """Every activation gate is unmet in this repository; the list is what must still be shown for a rule."""
    rule=next((r for r in registry()["rules"] if r["rule_id"]==rule_id),None)
    if rule is None:raise ValueError("unknown rule")
    return list(GATE)


def _kinds(category):
    from alert_taxonomy import kinds_for_category
    return list(kinds_for_category(category))


def status():
    reg=registry()
    return {"schema":reg["schema"],"admission_status":reg["admission_status"],"clinical_status":reg["clinical_status"],"release_status":reg["release_status"],
        "active_rules":0,"review_only_rules":[{"rule_id":r["rule_id"],"category":r["category"],"audit_disposition":r["audit_disposition"],
            "runtime_allowed":False,"alert_kinds":_kinds(r["category"]),"required_facts":r.get("required_facts",[]),"missing_fact_behavior":r["missing_fact_behavior"],"activation_blockers":list(GATE)} for r in reg["rules"]],
        "global_guards":reg["global_guards"],"problems":validate(reg),"alerts_emitted":False}
