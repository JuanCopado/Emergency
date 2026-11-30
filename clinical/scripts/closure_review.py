"""Review-only validation of the discharge matrix and of the coexistence/alerts closure (pack 2026-11-30). Nothing is activated.

Both files are candidates from Gemini (self-review). This module only checks that they are internally consistent, that they
agree with the candidate profiles and the repository registries, and reports what is new; it emits no alert and edits no registry.
"""
import json
from pathlib import Path

from alert_taxonomy import kinds_for_category
from profile_integration_readiness import CANDIDATES_V5, CANDIDATE_FILES_V5

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "references/closure-pack-20261130"
ALERT_REGISTRY = ROOT / "references/safety-alert-rules-v4.json"
COEXISTENCE = ROOT / "references/coexistence-rules.json"
DISCHARGE_FIELDS = ("tratamiento_domiciliario", "cuidados_y_recomendaciones", "seguimiento", "signos_de_alarma", "criterios_de_reconsulta")


def _json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def discharge_matrix_report():
    matrix = _json(PACK / "individualized_discharge_matrix_11_profiles_v1.json")
    problems = []
    inv = matrix["global_invariants"]
    if inv.get("automatic_discharge_allowed") is not False or inv.get("iv_to_home_promotion_allowed") is not False:
        problems.append("GLOBAL_DISCHARGE_GUARD_CHANGED")
    if matrix.get("runtime_allowed_in_pr152") is not False:
        problems.append("RUNTIME_FLAG_NOT_FALSE")
    rows = {row["profile_id"]: row for row in matrix["profiles"]}
    expected = {pid for pid, _ in CANDIDATE_FILES_V5}
    if set(rows) != expected:
        problems.append("PROFILE_SET_MISMATCH")
    per_profile = []
    for pid, filename in CANDIDATE_FILES_V5:
        row = rows.get(pid)
        if row is None:
            continue
        profile = _json(CANDIDATES_V5 / filename)
        item = {"profile_id": pid, "outpatient": row["direct_ed_discharge_allowed"], "problems": []}
        if row.get("profile_file") != filename:
            item["problems"].append("MATRIX_POINTS_TO_ANOTHER_PROFILE_VERSION")
        if row.get("automatic_discharge_allowed") is not False or row.get("iv_to_home_promotion_allowed") is not False:
            item["problems"].append("ROW_DISCHARGE_GUARD_CHANGED")
        payload = row.get("discharge_payload") or {}
        profile_block = profile.get("discharge_patient_instructions", {})
        if row["direct_ed_discharge_allowed"]:
            if not payload:
                item["problems"].append("OUTPATIENT_WITHOUT_PAYLOAD")
            else:
                for field in DISCHARGE_FIELDS:
                    if payload.get(field) != profile_block.get(field):
                        item["problems"].append("PAYLOAD_DIFFERS_FROM_PROFILE:" + field)
        elif payload.get("direct_ed_discharge_allowed") is not False or not str(payload.get("template_id", "")).startswith("NOT_APPLICABLE"):
            item["problems"].append("INPATIENT_ONLY_PAYLOAD_NOT_MARKED_NOT_APPLICABLE")
        per_profile.append(item)
    outpatient = sum(1 for r in rows.values() if r["direct_ed_discharge_allowed"])
    if (outpatient, len(rows) - outpatient) != (inv.get("outpatient_capable_profiles_count"), inv.get("inpatient_transfer_only_profiles_count")):
        problems.append("OUTPATIENT_COUNTS_DISAGREE")
    return {"problems": problems, "profiles": per_profile, "outpatient": outpatient, "inpatient_only": len(rows) - outpatient}


def alerts_closure_report():
    closure = _json(PACK / "coexistence_and_alerts_primary_evidence_closure_v4.json")
    problems = []
    if closure.get("runtime_allowed_in_pr152") is not False or closure.get("new_rule_activations_authorized") != 0:
        problems.append("ACTIVATION_AUTHORIZED")
    registry_ids = {r["rule_id"] for r in _json(ALERT_REGISTRY)["rules"]}
    conflict_ids = {r["conflict_id"] for r in _json(COEXISTENCE)["rules"]}
    refs = closure["references"]
    kinds = {}
    for rule_id, rule in refs.items():
        if rule.get("runtime_allowed_in_pr152") is not False:
            problems.append("RUNTIME_NOT_FALSE:" + rule_id)
        if not rule.get("missing_data_policy"):
            problems.append("NO_MISSING_DATA_POLICY:" + rule_id)
        if not rule.get("sources"):
            problems.append("NO_SOURCES:" + rule_id)
        kinds[rule_id] = list(kinds_for_category(rule["category"]))
    extra = closure["additional_pending_alerts_completed_from_cima_audit"]
    for alert in extra:
        if alert.get("runtime_allowed_in_pr152") is not False:
            problems.append("RUNTIME_NOT_FALSE:" + alert["alert_id"])
    closed = closure["canonical_backed_coexistence_rules_closed"]
    return {"problems": problems, "references": len(refs), "already_in_alert_registry": sorted(set(refs) & registry_ids),
            "new_candidates": sorted(set(refs) - registry_ids), "kinds": kinds, "additional_alerts": [a["alert_id"] for a in extra],
            "coexistence_closed_ids": [c["id"] for c in closed], "coexistence_closed_not_in_repo": sorted(c["id"] for c in closed if c["id"] not in conflict_ids)}
