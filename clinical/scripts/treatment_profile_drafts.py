"""Review-only treatment/discharge profile drafts: reject any activation or loss of the discharge guards."""
import json
from pathlib import Path

REFERENCE = Path(__file__).resolve().parents[1] / "references/treatment-profile-drafts-20261129.json"
EXPECTED_PROFILES = 11
CONFIRMED_DECISIONS = {"DEC-ENOX-STEMI-75-RENAL-01", "DEC-CAP-DURATION-ATS2025-01", "DEC-PED-CROUP-DEXA-01", "DEC-COLCHICINE-EU-US-01",
                       "DEC-PED-CROUP-ADR-NEB-01", "DEC-CAP-LEVO-EU-US-01", "DEC-STEMI-TNK-HALFDOSE-75-01"}


def validate(document):
    errors = []
    if document.get("admission_status") != "REVIEW_ONLY_NOT_RUNTIME" or document.get("runtime_profiles_activated") != 0:
        errors.append("document is not review-only")
    if document.get("clinical_status") != "CLINICALLY_PENDING" or document.get("release_status") != "NO_GO_CLINICAL_RELEASE":
        errors.append("clinical or release status changed")
    profiles = document.get("profiles", [])
    if len(profiles) != EXPECTED_PROFILES or len({p.get("profile_id") for p in profiles}) != EXPECTED_PROFILES:
        errors.append("profile count or identifiers changed")
    for profile in profiles:
        name = profile.get("profile_id", "?")
        if profile.get("runtime_allowed_in_pr152") is not False or profile.get("repository_status") != "DRAFT_REVIEW_ONLY":
            errors.append(name + ": activated")
        if "NOT_ADMITTED" not in str(profile.get("admission_tier")):
            errors.append(name + ": admission tier no longer states not admitted")
        if profile.get("automatic_discharge_allowed") is not False or profile.get("iv_to_home_promotion_allowed") is not False:
            errors.append(name + ": discharge guard flag changed")
        if len({r.get("id") for r in profile.get("linked_references", [])}) != len(profile.get("linked_references", [])):
            errors.append(name + ": duplicated reference")
        if not profile.get("complete_blocks", {}).get("tx") or not profile.get("complete_blocks", {}).get("discharge"):
            errors.append(name + ": treatment or discharge block missing")
    if document.get("reference_reconciliation", {}).get("activated_by_this_reconciliation") != 0:
        errors.append("reconciliation activated a rule")
    boundary = document.get("owner_decisions_boundary", {})
    if boundary.get("pending_owner_explicit_approval") != [] or set(boundary.get("confirmed_locked_not_activated_in_runtime", [])) != CONFIRMED_DECISIONS:
        errors.append("the seven confirmed decisions changed")
    invariants = " ".join(document.get("global_discharge_invariants", []))
    for needle in ("automatic_discharge_allowed = false", "A14", "plan_version"):
        if needle not in invariants:
            errors.append("discharge invariant lost: " + needle)
    return errors


def load():
    return json.loads(REFERENCE.read_text(encoding="utf-8"))
