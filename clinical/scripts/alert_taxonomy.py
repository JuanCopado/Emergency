"""Five-way classification of the reviewed safety-alert registry and its per-rule check state. Nothing is evaluated or activated.

kinds: contraindication, interaction, duplication, precaution, insufficient_data. A registry category may carry two kinds
(for example duplication + contraindication). A rule whose required facts are not all present is insufficient_data, never
clear; a rule with every fact present is still not evaluated here because no rule is admitted for runtime: the state is
rule_not_admitted, which is not safety. The kinds come from the registry text only; none is inferred from a drug name.
"""
from safety_alert_rules import registry

KINDS = ("contraindication", "interaction", "duplication", "precaution", "insufficient_data", "coexistence")
# Registry category -> kinds. Allergies are contraindication-type alerts for the culprit; incompatibilities are physical
# interactions of the same administration; both keep their original category in "basis".
_CATEGORY_KINDS = {
    "allergy": ("contraindication",),
    "interaction": ("interaction",),
    "interaction_incompatibility": ("interaction",),
    "incompatibility": ("interaction",),
    "incompatibility_and_interaction": ("interaction",),
    "duplication": ("duplication",),
    "duplication_contraindication": ("duplication", "contraindication"),
    "contraindication_and_interaction": ("contraindication", "interaction"),
    "contraindication": ("contraindication",),
    "duplication_and_interaction": ("duplication", "interaction"),
    # Administration errors (concentration, volume, rate) are cautions of the administration, not conflicts between drugs.
    "administration_safety": ("precaution",),
    # A conflict between two established diagnoses of the same patient (item 6 of the specification), not a drug pair.
    "coexistence": ("coexistence",),
}


def kinds_for_category(category):
    if category not in _CATEGORY_KINDS:
        raise ValueError("unknown alert category: " + str(category))
    return _CATEGORY_KINDS[category]


def classify(rule):
    return {"rule_id": rule["rule_id"], "basis": rule["category"], "kinds": list(kinds_for_category(rule["category"])),
            "primary_kind": kinds_for_category(rule["category"])[0]}


def classification():
    return [classify(rule) for rule in registry()["rules"]]


def check_state(rule_id, facts):
    """insufficient_data lists exactly the facts that are missing; unknown/None/empty strings count as missing."""
    rule = next((r for r in registry()["rules"] if r["rule_id"] == rule_id), None)
    if rule is None:
        raise ValueError("unknown rule")
    facts = facts or {}
    required = list(rule.get("required_facts") or [])
    missing = [name for name in required if facts.get(name) in (None, "", "unknown")]
    if missing:
        return {"rule_id": rule_id, "state": "insufficient_data", "kind": "insufficient_data", "missing_facts": missing,
                "missing_fact_behavior": rule.get("missing_fact_behavior"), "clear": False}
    return {"rule_id": rule_id, "state": "rule_not_admitted", "kind": None, "missing_facts": [],
            "reason": "no registry rule is admitted for runtime; the absence of a detected conflict is not safety", "clear": False}
