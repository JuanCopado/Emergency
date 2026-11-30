"""Review-only care pathway for the closed candidate profiles: FAST reachability -> treatment resolver -> alerts -> discharge document.

Each stage reuses an existing component (coverage catalog, profile resolvers, discharge connection); nothing is re-implemented and
nothing is activated. A blocking code from the treatment stage stops the discharge stage; the discharge stage only returns a document
candidate bound to the digest of the plan the physician reviewed, and the physician decides (automatic discharge stays False).
"""
import hashlib
import json

import closure_review
import intl_profile_case_resolvers as profiles
import owner_decision_resolvers_20261130 as owner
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
# A resolver result stops the discharge stage when it blocks any action or carries one of these statuses.
STOPPING_STATUS = {"not_evaluable", "NOT_EVALUABLE_MISSING_DATA", "MISSING_SEVERITY", "MISSING_STRIDOR_ASSESSMENT", "NOT_STABLE"}


def _digest(result):
    return hashlib.sha256(json.dumps(result, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")).hexdigest()


def fast_link(profile_id, catalog=None):
    catalog = catalog or protocol_coverage_catalog.build()
    modules = protocol_coverage_catalog.PROFILE_MODULES.get(profile_id, ())
    rows = [m for m in catalog["modules"] if m["module_id"] in modules]
    reachable = sorted({x for m in rows for x in m["reachable_by_fast"]})
    return {"modules": list(modules), "reachable_by_fast": reachable, "connected": bool(reachable)}


def run(profile_id, case, country_code=None, catalog=None):
    if profile_id not in RESOLVERS:
        raise ValueError("no treatment resolver for this profile")
    result = RESOLVERS[profile_id](case)
    codes, blocks = list(result.get("codes", [])), list(result.get("blocks", []))
    stopped = bool(blocks) or result.get("status") in STOPPING_STATUS  # any blocked action keeps the discharge document closed
    stages = {"fast": fast_link(profile_id, catalog), "treatment": result,
              "alerts": {"codes": codes, "blocks": blocks}}
    if stopped:
        stages["discharge"] = {"status": "stopped_by_treatment_stage", "document": None}
    else:
        doc = closure_review.discharge_for_treatment(profile_id, _digest(result), country_code)
        stages["discharge"] = {"status": "document_candidate", "document": doc,
                               "outpatient_capable": doc["direct_ed_discharge_allowed"]}
    stages.update(review_only=True, automatic_discharge_allowed=False, physician_decides_discharge=True)
    return stages
