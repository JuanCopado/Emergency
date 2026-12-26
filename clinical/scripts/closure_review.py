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


# Registry v12 reissued the discharge matrix (v3, a78ff0e8…dbf166); Claude Code matrix v4 moved the renal-colic pointer to v7_claude and v5 moves STEMI, AF and PE to their number-format revisions (OP-06). No stale pointer is tolerated.
STALE_MATRIX_POINTERS_V9 = frozenset()


def unexpected_matrix_problems(report):
    """Matrix problems left after discounting only the documented stale pointers of the v9 reissue."""
    out = []
    for item in report["profiles"]:
        problems = [x for x in item["problems"]
                    if not (x == "MATRIX_POINTS_TO_ANOTHER_PROFILE_VERSION" and item["profile_id"] in STALE_MATRIX_POINTERS_V9)]
        if problems:
            out.append((item["profile_id"], problems))
    return out



def discharge_matrix_report(directory=CANDIDATES_V5, files=None):
    from profile_integration_readiness import CANDIDATE_FILES_V6
    files = CANDIDATE_FILES_V6 if files is None else files  # current versions; the matrix follows them (rev2)
    matrix = _json(PACK / "individualized_discharge_matrix_11_profiles_v5_claude.json")
    problems = []
    inv = matrix["global_invariants"]
    if inv.get("automatic_discharge_allowed") is not False or inv.get("iv_to_home_promotion_allowed") is not False:
        problems.append("GLOBAL_DISCHARGE_GUARD_CHANGED")
    if matrix.get("runtime_allowed_in_pr152") is not False:
        problems.append("RUNTIME_FLAG_NOT_FALSE")
    rows = {row["profile_id"]: row for row in matrix["profiles"]}
    expected = {pid for pid, _ in files}
    if set(rows) != expected:
        problems.append("PROFILE_SET_MISMATCH")
    per_profile = []
    for pid, filename in files:
        row = rows.get(pid)
        if row is None:
            continue
        profile = _json(Path(directory) / filename)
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


def alerts_closure_report(filename="coexistence_and_alerts_primary_evidence_closure_v4.json"):
    closure = _json(PACK / filename)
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


def discharge_for_treatment(profile_id, plan_digest, country_code=None):
    """Review-only connection of the individualised discharge payload to a reviewed treatment version.

    The payload is bound to the digest of the plan the physician reviewed; the emergency number follows the declared country and
    is never guessed. It returns a document candidate, never a discharge decision: automatic_discharge_allowed stays False and an
    inpatient-only profile returns its hand-over block marked not applicable. Nothing here is called by a route.
    """
    from intl_profile_case_resolvers import localize_emergency_text
    matrix = _json(PACK / "individualized_discharge_matrix_11_profiles_v5_claude.json")
    row = next((r for r in matrix["profiles"] if r["profile_id"] == profile_id), None)
    if row is None:
        raise ValueError("unknown profile")
    if not isinstance(plan_digest, str) or len(plan_digest) != 64 or any(c not in "0123456789abcdef" for c in plan_digest):
        raise ValueError("plan_digest must be the lowercase sha256 of the reviewed plan")
    payload = json.loads(localize_emergency_text(json.dumps(row["discharge_payload"], ensure_ascii=False), country_code))
    return {"profile_id": profile_id, "bound_plan_digest": plan_digest, "country_code": country_code, "review_only": True,
            "direct_ed_discharge_allowed": row["direct_ed_discharge_allowed"], "automatic_discharge_allowed": False,
            "iv_to_home_promotion_allowed": False, "payload": payload, "physician_decides_discharge": True}


# ---- contrast of the five additional alerts and the four closed coexistence rules with the repository canon (English text) ----
_CANON_FILES = ("clinical/modules/*.md", "app/src/clinical-guides/*.json", "app/src/data/drugs.json")
# Tokens are the product-specific facts each rule asserts. A rule is canon_backed only when every token is in the canon; otherwise
# the evidence is the product label alone and the rule stays review-only (activation needs the canon sentence first).
_ALERT_TOKENS = {
    "ALR-SALBUTAMOL-BENZALKONIUM-HYPOKALEMIA": ("benzalkonium", "salbutamol", "hypokal", "lactic acidosis"),
    "ALR-IPRATROPIUM-GLAUCOMA-AND-MONOTHERAPY": ("ipratropium", "glaucoma"),
    "ALR-LEVOFLOXACIN-TENDON-EPILEPSY-RENAL-MYOCLONUS": ("levofloxacin", "tendon", "epilep", "myoclon"),
    "ALR-METOPROLOL-BELOKEN-AMI-AND-DIGOXIN-EXCIPIENTS": ("metoprolol", "digoxin", "excipient", "sorbitol"),
    "ALR-PREDNISONE-DIVISIBILITY-AND-PPT": ("prednisone", "scored", "divisib"),
}
_CONF_TOKENS = {"CONF-04-BRADYCARDIA-ISO-PLUS-ACS-ARRHYTHMIA": ("isoprenaline", "bradycardia", "arrhythmia"),
                "CONF-08-GLOBAL-SUBSTANCE-DEDUPLICATION": ("deduplicat", "same active substance")}


def _canon_texts():
    import glob
    texts = {}
    for pattern in _CANON_FILES:
        for path in glob.glob(str(ROOT.parent / pattern)):
            text = Path(path).read_text(encoding="utf-8", errors="ignore").lower()
            texts.update(_sections(Path(path).name, text) if path.endswith(".md") else {Path(path).name: text})
    return texts


def _sections(name, text):
    """One entry per `## ` section: a bundle holds many unrelated modules, so sharing a file is not sharing a rule."""
    head, *rest = text.split("\n## ")
    return {name: head, **{f"{name}#{part.split(chr(10), 1)[0].strip()}": part for part in rest}}


def canon_contrast():
    texts = _canon_texts()

    def where(token):
        return sorted(name for name, text in texts.items() if token in text)

    alerts = {}
    for rule_id, tokens in _ALERT_TOKENS.items():
        found = {token: where(token) for token in tokens}
        same_file = set.intersection(*(set(v) for v in found.values())) if all(found.values()) else set()
        # All the tokens must sit in one canonical section: the same words scattered over unrelated modules are not the rule.
        alerts[rule_id] = {"tokens_missing_in_canon": [t for t, v in found.items() if not v], "files_with_all_tokens": sorted(same_file),
                           "status": "canon_backed" if same_file else "label_evidence_only_not_canon_backed"}
    coexistence = {}
    registry = {r["conflict_id"]: r for r in _json(COEXISTENCE)["rules"]}
    for rule_id in ("CONF-04-BRADYCARDIA-ISO-PLUS-ACS-ARRHYTHMIA", "CONF-05-DKA-HHS-INSULIN-PLUS-HYPOKALEMIA",
                    "CONF-07-HYPERTENSIVE-IV-PLUS-BRADYCARDIA-OR-ASTHMA", "CONF-08-GLOBAL-SUBSTANCE-DEDUPLICATION"):
        repo = registry[rule_id]["activation"]
        entry = {"repository_activation": repo}
        if rule_id in _CONF_TOKENS:
            missing = [t for t in _CONF_TOKENS[rule_id] if not where(t)]
            entry["tokens_missing_in_canon"] = missing
            entry["status"] = "anchor_outside_repository" if rule_id.startswith("CONF-08") else (
                "partially_in_canon_not_activated" if missing or repo == "isolated" else "canon_backed")
        else:
            entry["status"] = "already_active_in_repository"
        coexistence[rule_id] = entry
    return {"alerts": alerts, "coexistence": coexistence}


P1_BATCH1 = PACK / "p1_scientific_continuation_next_pathologies_e1cd4d8a.json"


# Names used by the package -> the identifiers already in the registry (the existing calculators are reused, not recreated).
CALCULATOR_ALIASES = {"corrected-sodium": "corrected-sodium-glucose", "serum-osmolality": "calculated-osmolality"}


def p1_batch1_report(path=P1_BATCH1):
    """Review-only check of the four next pathologies (gout, upper GI bleeding, anaphylaxis, DKA/HHS) and their four alerts.

    Reuses the existing contracts: calculators must exist in the registry and the approved colchicine decisions stay in force.
    Contradictions are reported as findings, never adopted or silently corrected; nothing here is called by a route.
    """
    import re
    from profile_integration_readiness import REGISTRY, _ids
    data = _json(path)
    registry = _ids(_json(REGISTRY), set())
    findings = []
    if data.get("runtime_allowed") is not False or data.get("admission_status") != "REVIEW_ONLY_NOT_RUNTIME":
        findings.append("RUNTIME_FLAG_NOT_FALSE")
    rows = []
    for profile in data["next_acute_pathologies_review_only"]:
        reused = [CALCULATOR_ALIASES.get(c, c) for c in profile.get("canonical_calculators_reused", [])]
        problems = [f"UNKNOWN_CALCULATOR:{c}" for c in reused if c not in registry]
        aliased = {c: CALCULATOR_ALIASES[c] for c in profile.get("canonical_calculators_reused", []) if c in CALCULATOR_ALIASES}
        blob = json.dumps(profile, ensure_ascii=False)
        if profile["profile_id"] == "tx-acute-gout-flare-adult" and re.search(r"PT\s*`?med_id=2073`?[^;]*`?1 mg`?", blob):
            # Approved (DEC-PT-RCM-03/04): PT colchicine is blocked at CrCl < 30 and no Portuguese regimen has been decided.
            problems.append("PT_COLCHICINE_REGIMEN_CONTRADICTS_APPROVED_BLOCK (DEC-PT-RCM-03: bloqueo ClCr < 30, pauta PT no decidida)")
        if profile["profile_id"] == "tx-dka-hhs-adult" and re.search(r"20\s*[–-]\s*40\s*mEq/h", blob):
            # ADA/EASD/JBDS/AACE/DTS 2024: K+ < 3.5 mmol/L at presentation -> replacement starts at 10 mmol/h (read in the CCJM summary and
            # the consensus excerpt, 2026-11-30); the package gives 20-40 mEq/h, 2-4 times higher.
            problems.append("DKA_POTASSIUM_REPLACEMENT_RATE_CONTRADICTS_ADA_2024 (10 mmol/h at K+ < 3.5)")
        rows.append({"profile_id": profile["profile_id"], "problems": problems, "calculator_aliases": aliased, "runtime_enabled": False})
    return {"runtime_enabled": False, "findings": findings, "profiles": rows, "alerts": len(data["new_pharmacological_alerts_non_duplicated"]),
            "alerts_runtime_enabled": [a["alert_id"] for a in data["new_pharmacological_alerts_non_duplicated"] if a.get("runtime_allowed") is not False]}


# ---- Gemini P1 profiles (PR157 batches 1-4): structural review, hash pins and unverified-claim detectors. Review-only. ----
P1_BATCHES = tuple(sorted(int(p.name.split("batch")[1].split("-")[0]) for p in (ROOT / "references").glob("profile-adjudication-prep-p1-batch*-20261130.json")))  # every delivered batch is reviewed
P1_REQUIRED_FLAGS = (("runtime_allowed_in_pr152", False), ("automatic_discharge_allowed", False), ("iv_to_home_promotion_allowed", False),
                     ("cross_country_smpc_extrapolation_allowed", False))
_PHONE = None


def _p1_paths(batch):
    return (ROOT / f"references/profile-adjudication-prep-p1-batch{batch}-20261130.json", ROOT / f"references/profile-candidates-p1-batch{batch}")


def p1_profile_review(profile, registry):
    """Problems and unverified claims read from one P1 profile; never edits and never adopts."""
    import re
    from intl03_layers import conformance
    from profile_integration_readiness import REQUIRED_SECTIONS, detect_defects
    problems = [f"FLAG_NOT_{expected}:{name}" for name, expected in P1_REQUIRED_FLAGS if profile.get(name, False) is not expected]
    problems += [f"MISSING_SECTION:{name}" for name in REQUIRED_SECTIONS if not profile.get(name)]
    reused = [CALCULATOR_ALIASES.get(c["id"], c["id"]) for c in profile.get("canonical_calculators_and_scales_reused", [])]
    problems += [f"UNKNOWN_CALCULATOR:{c}" for c in reused if c not in registry]
    blob = json.dumps(profile, ensure_ascii=False)
    if re.search(r"(?<!\d)(112|911|999)(?!\d)|llamar al \d{3}", json.dumps(profile.get("discharge_patient_instructions", {}), ensure_ascii=False)):
        problems.append("EMERGENCY_NUMBER_HARDCODED")
    blockers = list(detect_defects(profile))
    intl = {rule: found for rule, found in conformance(profile)["findings"].items() if found}
    blockers += [f"{rule}:{item}" for rule, found in intl.items() for item in found]
    pid = profile["profile_id"]
    if pid == "tx-acute-gout-flare-adult" and re.search(r"PT\s*`?med_id=2073`?[^;\"]*`?1 mg`?", blob):
        blockers.append("PT_COLCHICINE_REGIMEN_CONTRADICTS_APPROVED_BLOCK (DEC-PT-RCM-03/04)")
    if pid == "tx-dka-hhs-adult" and re.search(r"K\+ ?< ?3,5[^\"]{0,160}\b(10|20)\s*[–-]\s*40\s*mEq/h", blob):
        blockers.append("DKA_POTASSIUM_RATE_ABOVE_ADA_2024_START_RATE (ADA 2024 read: start 10 mmol/h with K+ < 3.5; citation of the primary table needed)")
    return problems, blockers, intl


def p1_batches_report(batches=P1_BATCHES):
    import hashlib
    from profile_integration_readiness import REGISTRY, UNIVERSAL_BLOCKER, _ids
    registry = _ids(_json(REGISTRY), set())
    rows = []
    for batch in batches:
        prep_path, directory = _p1_paths(batch)
        prep = _json(prep_path)
        if prep.get("runtime_enabled") is not False:
            rows.append({"batch": batch, "profile_id": None, "structural_problems": ["PREP_RUNTIME_NOT_FALSE"]})
        for entry in prep["profiles"]:
            raw = (directory / entry["file"]).read_bytes()
            problems = []
            if hashlib.sha256(raw).hexdigest() != entry["sha256"] or len(raw) != entry["bytes"]:
                problems.append("HASH_MISMATCH")
            profile = json.loads(raw.decode("utf-8"))
            if profile.get("profile_id") != entry["profile_id"]:
                problems.append("PROFILE_ID_MISMATCH")
            more, blockers, intl = p1_profile_review(profile, registry)
            rows.append({"batch": batch, "profile_id": entry["profile_id"], "file": entry["file"], "structural_problems": problems + more,
                         "material_blockers": [UNIVERSAL_BLOCKER] + blockers, "intl_findings": intl,
                         "pending_owner_decisions": list(profile.get("pending_owner_medical_decisions", [])),
                         "ready_for_activation": False, "runtime_enabled": False})
    return {"runtime_enabled": False, "profiles": rows}
