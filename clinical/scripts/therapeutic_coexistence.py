"""Coexisting-condition reconciliation status over the approved canon.

The registry (references/coexistence-rules.json) records, per rule, whether it is active, isolated or a draft and
the repository evidence that supports activation. A rule is active only while its evidence text is still present in
the canonical file; otherwise it is downgraded to isolated. Differential hypotheses are never merged, a missing trigger
is never read as safe, and no clinically distinct regimens are deduplicated.
"""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REGISTRY=ROOT/"references/coexistence-rules.json"
ACTIVE={"active_in_acute_calculator","active_as_reference_guard"}


def _evidence(items):
    """(contradicted, checked): contradicted when a canon file is present but no longer carries the text;
    checked is False when a file is not available in this installation (for example the app sources)."""
    checked=bool(items)
    for item in items:
        path=ROOT.parent/item["path"]
        if not path.is_file():
            checked=False;continue
        text=path.read_text(encoding="utf-8")
        if any(token not in text for token in item["contains"]):return True,True
    return False,checked


def registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def rule_status():
    """One entry per rule with its effective activation after re-checking the canon evidence."""
    out=[]
    for rule in registry()["rules"]:
        activation=rule["activation"];reason=rule["reason"]
        contradicted,checked=_evidence(rule["evidence"])
        if activation in ACTIVE and (contradicted or not rule["evidence"]):
            activation="isolated";reason="Canon evidence for this rule is no longer present; isolated until it is re-verified."
        out.append({"evidence_checked_here":checked,"conflict_id":rule["conflict_id"],"severity":rule["severity"],"activation":activation,"reason":reason,
            "coexisting_pair":rule["coexisting_pair"],"clinical_conflict_es":rule["clinical_conflict_es"],"required_action_es":rule["required_action_es"],
            "evidence_paths":[item["path"] for item in rule["evidence"]]})
    return out


def reconciliation(facts):
    """Status block for a flow request that declares additional established diagnoses; None otherwise."""
    coexisting=facts.get("coexisting_diagnoses") or []
    if not coexisting:return None
    return {"policy":registry()["policy"],"confirmed_coexisting":list(coexisting),"differential_hypotheses_merged":False,
        "evaluation_state":"not_evaluable_missing_data","rules":rule_status()}
