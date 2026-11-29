"""Integration readiness of the six candidate profiles (pack V3). Reads files only; activates nothing.

A profile is never reported as ready while clinical adjudication or a recorded finding is open.
"""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CANDIDATES = ROOT / "references/profile-candidates-v3"
INDEX = ROOT / "references/profile-admission-ready-index-20261129.json"
DECISIONS = ROOT / "references/owner-decisions-2026-11-29.json"
REGISTRY = ROOT / "calculators/registry.json"
# File names are fixed here and never read from the index: the index only supplies hashes and linked decisions.
CANDIDATE_FILES = (
    ("tx-cap-adult", "profile_admission_ready_tx_cap_adult_v1.json"),
    ("tx-pediatric-croup", "profile_admission_ready_tx_pediatric_croup_v1.json"),
    ("tx-acute-asthma-exacerbation-adult", "profile_admission_ready_tx_acute_asthma_adult_v1.json"),
    ("tx-copd-exacerbation-adult", "profile_admission_ready_tx_copd_exacerbation_adult_v1.json"),
    ("tx-stemi-acute-phase-adult", "profile_admission_ready_tx_stemi_adult_v1.json"),
    ("tx-eap-acute-pulmonary-edema-adult", "profile_admission_ready_tx_eap_adult_v1.json"),
)
REQUIRED_SECTIONS = ("required_inputs", "treatment_and_pharmacological_preparation",
                     "monitoring_reassessment_and_disposition", "discharge_patient_instructions", "test_cases")


def _json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _ids(node, found):
    if isinstance(node, dict):
        if "id" in node:
            found.add(node["id"])
        for value in node.values():
            _ids(value, found)
    elif isinstance(node, list):
        for value in node:
            _ids(value, found)
    return found


def assess(index=None, decisions=None, registry_ids=None, directory=CANDIDATES):
    index = index or _json(INDEX)
    decisions = decisions or _json(DECISIONS)
    registry_ids = registry_ids if registry_ids is not None else _ids(_json(REGISTRY), set())
    confirmed = {d["decision_id"] for d in decisions["decisions"] if d.get("approval_status") == "CONFIRMED_BY_OWNER"}
    findings_by_profile = {}
    for item in index.get("contradictions_not_adopted", []):
        findings_by_profile.setdefault(item["profile_id"], []).append(item.get("topic") or item.get("where"))
    report = []
    entries = {item.get("profile_id"): item for item in index["profiles_candidate_for_independent_adjudication"]}
    for profile_id, filename in CANDIDATE_FILES:
        entry = entries.get(profile_id)
        if entry is None:
            report.append({"profile_id": profile_id, "structural_problems": ["MISSING_FROM_INDEX"], "open_gates": [],
                           "decisions_confirmed": [], "structurally_consistent": False, "ready_for_activation": False})
            continue
        raw = (Path(directory) / filename).read_bytes()
        profile = json.loads(raw.decode("utf-8"))
        problems = []
        if hashlib.sha256(raw).hexdigest() != entry["sha256"]:
            problems.append("HASH_MISMATCH")
        if profile.get("runtime_allowed_in_pr152") is not False:
            problems.append("RUNTIME_FLAG_NOT_FALSE")
        if profile.get("automatic_discharge_allowed") is not False or profile.get("iv_to_home_promotion_allowed") is not False:
            problems.append("DISCHARGE_GUARD_CHANGED")
        problems += ["MISSING_SECTION:" + name for name in REQUIRED_SECTIONS if not profile.get(name)]
        used = {c["id"] for c in profile.get("canonical_calculators_and_scales_reused", [])}
        unknown = sorted(used - registry_ids)
        if unknown:
            problems.append("UNKNOWN_CALCULATOR_IDS:" + ",".join(unknown))
        referenced = entry.get("decisions_referenced_now_confirmed", [])
        unconfirmed = [d for d in referenced if d not in confirmed]
        if unconfirmed:
            problems.append("DECISION_NOT_CONFIRMED:" + ",".join(unconfirmed))
        gates = []
        if profile.get("remaining_external_gates"):
            gates.append("CLINICAL_ADJUDICATION_PENDING")
        gates += ["FINDING:" + str(f) for f in findings_by_profile.get(entry["profile_id"], [])]
        if entry["profile_id"] == "tx-stemi-acute-phase-adult" and index.get("stemi_time_windows", {}).get("required_before_adjudication"):
            gates.append("FINDING:stemi_onset_window_not_declared_separately")
        report.append({"profile_id": entry["profile_id"], "structural_problems": problems, "open_gates": gates,
                       "decisions_confirmed": referenced, "structurally_consistent": not problems,
                       "ready_for_activation": False})
    return report
