"""Review-only care pathway for the closed candidate profiles: FAST reachability -> treatment resolver -> alerts -> discharge document.

Each stage reuses an existing component (coverage catalog, profile resolvers, discharge connection); nothing is re-implemented and
nothing is activated. A blocking code from the treatment stage stops the discharge stage; the discharge stage only returns a document
candidate bound to the digest of the plan the physician reviewed, and the physician decides (automatic discharge stays False).
"""
import hashlib
import json

import closure_review
import colchicine_gout_resolver as colchicine
import enoxaparin_stemi_stratum as enoxaparin
import pending_decision_resolvers as pending
import intl_profile_case_resolvers as profiles
import owner_decision_resolvers_20261130 as owner
import profile_integration_readiness
import protocol_coverage_catalog
import treatment_decision_resolvers as treatment

RESOLVERS = {
    "tx-syncope-ed-adult": lambda c: profiles.evaluate_syncope(c),
    "tx-pulmonary-embolism-dvt-adult": lambda c: profiles.evaluate_pe(c),
    "tx-ssti-cellulitis-abscess-adult": lambda c: profiles.evaluate_ssti(c),
    "tx-acute-asthma-exacerbation-adult": lambda c: owner.asthma_magnesium(**c),
    "tx-renal-colic-and-uti-adult": lambda c: owner.renal_tamsulosin(**c),
    "tx-pediatric-croup": lambda c: treatment.croup_dexamethasone(**c),
    "tx-cap-adult": lambda c: treatment.cap_clinical_stability(**c),
}
# Additional approved-decision resolvers per profile, selected by name (the first entry above is the default).
EXTRA_RESOLVERS = {
    ("tx-stemi-acute-phase-adult", "tenecteplase_elderly"): lambda c: pending.tenecteplase_stemi_elderly(**c),
    ("tx-stemi-acute-phase-adult", "enoxaparin_stratum"): lambda c: enoxaparin.resolve(**c),
    ("tx-cap-adult", "levofloxacin"): lambda c: pending.cap_levofloxacin(**c),
    ("tx-pediatric-croup", "adrenaline_nebulized"): lambda c: pending.croup_adrenaline_nebulized(**c),
    ("tx-acute-gout-flare-adult", "colchicine"): lambda c: colchicine.resolve(**c),
}
# Statuses that open no document: the decision stays with the physician.
NO_REGIMEN_STATUS = {"BLOCKED", "NOT_EVALUABLE_PRODUCT", "NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED", "OUT_OF_CONFIRMED_STRATUM", "BLOCKED_CRCL_METHOD",
                     "MISSING_OR_INVALID_INPUT", "NOT_APPLICABLE_NOT_SEVERE", "CONTEXT_NOT_COVERED", "WEIGHT_OUT_OF_APPROVED_RANGE", "NOT_RECOMMENDED_CRCL_BELOW_15"}
# A resolver result stops the discharge stage when it blocks any action or carries one of these statuses.
STOPPING_STATUS = NO_REGIMEN_STATUS | {"not_evaluable", "NOT_EVALUABLE_MISSING_DATA", "MISSING_SEVERITY", "MISSING_STRIDOR_ASSESSMENT", "NOT_STABLE"}


DISCHARGE_PROFILES = frozenset(pid for pid, _ in profile_integration_readiness.CANDIDATE_FILES_V6)


def _digest(result):
    return hashlib.sha256(json.dumps(result, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")).hexdigest()


def fast_link(profile_id, catalog=None):
    catalog = catalog or protocol_coverage_catalog.build()
    modules = protocol_coverage_catalog.PROFILE_MODULES.get(profile_id, ())
    rows = [m for m in catalog["modules"] if m["module_id"] in modules]
    reachable = sorted({x for m in rows for x in m["reachable_by_fast"]})
    return {"modules": list(modules), "reachable_by_fast": reachable, "connected": bool(reachable)}


def run(profile_id, case, country_code=None, catalog=None, resolver=None):
    if resolver is not None:
        if (profile_id, resolver) not in EXTRA_RESOLVERS:
            raise ValueError("unknown resolver for this profile")
        result = EXTRA_RESOLVERS[(profile_id, resolver)](case)
    elif profile_id in RESOLVERS:
        result = RESOLVERS[profile_id](case)
    else:
        raise ValueError("no treatment resolver for this profile")
    codes, blocks = list(result.get("codes", [])), list(result.get("blocks", []))
    stopped = bool(blocks) or result.get("status") in STOPPING_STATUS  # any blocked action keeps the discharge document closed
    stages = {"fast": fast_link(profile_id, catalog), "treatment": result,
              "alerts": {"codes": codes, "blocks": blocks}}
    if stopped:
        stages["discharge"] = {"status": "stopped_by_treatment_stage", "document": None}
    elif profile_id not in DISCHARGE_PROFILES:
        stages["discharge"] = {"status": "no_discharge_document_for_profile", "document": None}
    else:
        doc = closure_review.discharge_for_treatment(profile_id, _digest(result), country_code)
        stages["discharge"] = {"status": "document_candidate", "document": doc,
                               "outpatient_capable": doc["direct_ed_discharge_allowed"]}
    stages.update(review_only=True, automatic_discharge_allowed=False, physician_decides_discharge=True)
    return stages
