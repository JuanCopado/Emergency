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


# ---- 11 profiles (pack 2026-11-30). File names are fixed here; the prep file only supplies hashes and blockers. ----
CANDIDATES_V4 = ROOT / "references/profile-candidates-v4"
PREP_V4 = ROOT / "references/profile-adjudication-prep-20261130.json"
CANDIDATE_FILES_V4 = (
    ("tx-cap-adult", "profile_admission_ready_tx_cap_adult_v2.json"),
    ("tx-pediatric-croup", "profile_admission_ready_tx_pediatric_croup_v2.json"),
    ("tx-acute-asthma-exacerbation-adult", "profile_admission_ready_tx_acute_asthma_adult_v1.json"),
    ("tx-copd-exacerbation-adult", "profile_admission_ready_tx_copd_exacerbation_adult_v1.json"),
    ("tx-stemi-acute-phase-adult", "profile_admission_ready_tx_stemi_adult_v3.json"),
    ("tx-eap-acute-pulmonary-edema-adult", "profile_admission_ready_tx_eap_adult_v2.json"),
    ("tx-atrial-fibrillation-rvr-adult", "profile_admission_ready_tx_atrial_fibrillation_rvr_adult_v1.json"),
    ("tx-renal-colic-and-uti-adult", "profile_admission_ready_tx_renal_colic_uti_adult_v3.json"),
    ("tx-pulmonary-embolism-dvt-adult", "profile_admission_ready_tx_pulmonary_embolism_dvt_adult_v3.json"),
    ("tx-syncope-ed-adult", "profile_admission_ready_tx_syncope_ed_adult_v2.json"),
    ("tx-ssti-cellulitis-abscess-adult", "profile_admission_ready_tx_ssti_cellulitis_abscess_adult_v2.json"),
)
INTL_LAYERS = ("international_clinical_core", "national_pharmacological_and_regulatory_adapters")


def assess_v4(prep=None, registry_ids=None, directory=CANDIDATES_V4):
    """Readiness of the latest version of the 11 profiles. Never ready: the human validation gate is universal."""
    prep = prep or _json(PREP_V4)
    registry_ids = registry_ids if registry_ids is not None else _ids(_json(REGISTRY), set())
    entries = {item["profile_id"]: item for item in prep["profiles"]}
    report = []
    for profile_id, filename in CANDIDATE_FILES_V4:
        entry = entries.get(profile_id)
        if entry is None:
            report.append({"profile_id": profile_id, "structural_problems": ["MISSING_FROM_PREP"], "material_blockers": [],
                           "structurally_consistent": False, "ready_for_activation": False})
            continue
        raw = (Path(directory) / filename).read_bytes()
        profile = json.loads(raw.decode("utf-8"))
        problems = []
        if hashlib.sha256(raw).hexdigest() != entry["sha256"]:
            problems.append("HASH_MISMATCH")
        if profile.get("profile_id") != profile_id:
            problems.append("PROFILE_ID_MISMATCH")
        if profile.get("runtime_allowed_in_pr152") is not False:
            problems.append("RUNTIME_FLAG_NOT_FALSE")
        if profile.get("automatic_discharge_allowed") is not False or profile.get("iv_to_home_promotion_allowed") is not False:
            problems.append("DISCHARGE_GUARD_CHANGED")
        if profile.get("cross_country_smpc_extrapolation_allowed", False) is not False:
            problems.append("SMPC_EXTRAPOLATION_ENABLED")
        problems += ["MISSING_SECTION:" + name for name in REQUIRED_SECTIONS if not profile.get(name)]
        unknown = sorted({c["id"] for c in profile.get("canonical_calculators_and_scales_reused", [])} - registry_ids)
        if unknown:
            problems.append("UNKNOWN_CALCULATOR_IDS:" + ",".join(unknown))
        missing_layers = [name for name in INTL_LAYERS if name not in profile]
        from intl03_layers import derive
        derived = derive(profile)
        wanted = [t.strip() for t in str(profile.get("discharge_template_id", "")).split("+") if t.strip().startswith("disch-")]
        from discharge_templates import registry as discharge_registry
        known = {t["template_id"] for t in discharge_registry()["templates"]}
        report.append({"profile_id": profile_id, "structural_problems": problems,
                       "intl03_layers_present": not missing_layers, "intl03_core_pending": derived["core_pending"],
                       "discharge_templates_missing_in_repo": [t for t in wanted if t not in known],
                       "discharge_not_applicable": not wanted,
                       "intl03_national_adapters_derived": {j: v["status"] for j, v in derived["national_adapters"].items()}, "material_blockers": entry["material_blockers"],
                       "structurally_consistent": not problems, "ready_for_activation": False})
    return report


# ---- latest versions (closure pack 2026-11-30): blockers are computed from each profile's content, never typed by hand ----
CANDIDATES_V5 = ROOT / "references/profile-candidates-v5"
PREP_V5 = ROOT / "references/profile-adjudication-prep-20261130-v5.json"
CANDIDATE_FILES_V5 = (
    ("tx-cap-adult", "profile_admission_ready_tx_cap_adult_v4.json"),
    ("tx-pediatric-croup", "profile_admission_ready_tx_pediatric_croup_v3.json"),
    ("tx-acute-asthma-exacerbation-adult", "profile_admission_ready_tx_acute_asthma_adult_v2.json"),
    ("tx-copd-exacerbation-adult", "profile_admission_ready_tx_copd_exacerbation_adult_v2.json"),
    ("tx-stemi-acute-phase-adult", "profile_admission_ready_tx_stemi_adult_v4.json"),
    ("tx-eap-acute-pulmonary-edema-adult", "profile_admission_ready_tx_eap_adult_v3.json"),
    ("tx-atrial-fibrillation-rvr-adult", "profile_admission_ready_tx_atrial_fibrillation_rvr_adult_v3.json"),
    ("tx-renal-colic-and-uti-adult", "profile_admission_ready_tx_renal_colic_uti_adult_v4.json"),
    ("tx-pulmonary-embolism-dvt-adult", "profile_admission_ready_tx_pulmonary_embolism_dvt_adult_v4.json"),
    ("tx-syncope-ed-adult", "profile_admission_ready_tx_syncope_ed_adult_v3.json"),
    ("tx-ssti-cellulitis-abscess-adult", "profile_admission_ready_tx_ssti_cellulitis_abscess_adult_v3.json"),
)
UNIVERSAL_BLOCKER = "INDEPENDENT_HUMAN_CLINICAL_VALIDATION"


def _discharge_text(profile):
    return json.dumps(profile.get("discharge_patient_instructions", {}), ensure_ascii=False)


def detect_defects(profile):
    """Known defects found by reading the profile text. Each one stays reported until the text itself no longer shows it."""
    import re
    found = []
    pid = profile["profile_id"]
    if re.search(r"(?<!\d)(112|911|999)(?!\d)|llamar al \d{3}", _discharge_text(profile)):
        found.append("EMERGENCY_NUMBER_HARDCODED_112")
    blob = json.dumps(profile, ensure_ascii=False)
    if re.search(r"Monuril[^\"]{0,200}(SIN sulfitos|no declara sulfitos)", blob):
        found.append("MONURIL_PT_SULFITE_CONTRADICTION")  # the direct Infomed RCM (id5725) declares sulfites in section 2
    if pid == "tx-pulmonary-embolism-dvt-adult":
        if not re.search(r"olvid|dosis perdida|dosis omitida|missed dose", _discharge_text(profile), re.I):
            found.append("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE")
        if re.search(r"C1\s*[–-]\s*E1", blob):
            found.append("PE_AHA_ACC_SUBCATEGORY_CLAIM_UNVERIFIED (C1–E1 / Clase I B-R)")
        if re.search(r"C\s*[–-]\s*D[^.]{0,40}incipiente", blob):
            found.append("PE_AHA_ACC_C_AND_D_FUSED")
    if pid == "tx-stemi-acute-phase-adult":
        if any("Wellens" in str(item) and re.search(r"OMI|reperfus", str(item)) and not re.search(r"Wellens[^.;]{0,60}\bNO es un equivalente", str(item)) for item in profile.get("required_inputs", [])):
            found.append("WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS")
    thresholds = profile.get("treatment_and_pharmacological_preparation", {}).get("duration_and_clinical_stability_rule", {}).get("verified_stability_thresholds", {})
    if pid == "tx-cap-adult" and "oral_intake_maintained" in thresholds:
        # The repository evaluator has no oral-intake criterion (ATS 2025 as read in the open summary); the primary Table 6 was not read by
        # either side, so the criterion stays an unresolved discrepancy rather than an adopted rule.
        found.append("CAP_ORAL_INTAKE_CRITERION_UNVERIFIED (el perfil la lista bajo ATS 2025 Tabla 6; el evaluador del repositorio no la usa; tabla primaria no leída)")
    if pid == "tx-stemi-acute-phase-adult" and re.search(r"coronariograf[ií]a urgente|SCASEST de muy alto riesgo", json.dumps(profile.get("required_inputs", []), ensure_ascii=False)):
        found.append("WELLENS_URGENT_ANGIOGRAPHY_CLAIM_UNVERIFIED (calificarlo de muy alto riesgo con coronariografía urgente: fuente primaria no leída)")
    if re.search(r"[Ff]enito[ií]na s[óo]dica\s*`?20 mg/kg`?\s*IV[^.]{0,40}m[áa]x\s*`?1\.?500 mg", blob):
        # Owner acceptance reconfirmed 2026-11-16 (module neurologic): adult phenytoin loading 20 mg/kg IV, maximum 2 g. The 1,500 mg
        # ceiling belongs to fosphenytoin (mg PE); carrying it over to phenytoin contradicts the approved decision.
        found.append("PHENYTOIN_ADULT_CEILING_BELOW_OWNER_APPROVED_2G (perfil: máx 1.500 mg; aceptación del propietario 2026-11-16: 2 g; el 1.500 mg es de fosfenitoína en mg PE)")
    # DEC-PED-SE-PROTOCOL-01 / DEC-PED-DKA-PROTOCOL-01 (owner, 2026-11-30): the canonical pediatric modules (HSE 2025, RCH 2025) rule; a profile
    # that still carries the pediatric ESETT 2020 / ISPAD 2022 figures stays blocked until Gemini reissues it aligned. Matched by content, not by id.
    if re.search(r"ESETT pedi[áa]trico[^\n]{0,160}Levetiracetam\s*`?60 mg/kg", blob):
        found.append("PEDIATRIC_SE_PROFILE_NOT_ALIGNED_WITH_OWNER_DECISION_HSE_2025 (DEC-PED-SE-PROTOCOL-01: perfil levetiracetam 60 mg/kg ESETT; vigente 40 mg/kg máx 3 g)")
    if re.search(r"CAD pedi[áa]trica[^\n]{0,120}K\+\s*<\s*3,3[–-]3,5", blob):
        found.append("PEDIATRIC_DKA_PROFILE_NOT_ALIGNED_WITH_OWNER_DECISION_RCH_2025 (DEC-PED-DKA-PROTOCOL-01: perfil umbral K+ 3,3–3,5 ISPAD; vigente < 3,0)")
    # DEC-ADULT-DKA-K-ESCALATION-01 (owner, 2026-12-01): the numeric "up to 40 mmol/h" potassium tier leaves the adult DKA/HHS profile.
    if re.search(r"hasta\s*`?40 mmol/h", blob):
        found.append("DKA_POTASSIUM_ESCALATION_TIER_NOT_REMOVED (DEC-ADULT-DKA-K-ESCALATION-01: el propietario decidió quitar el escalón de hasta 40 mmol/h; vigente 10 mmol/h)")
    # DEC-V11-THYROID-STEROID-01 (owner, 2026-12-01): the thyroid-storm profile shows the 2026 consensus hydrocortisone regimen, not ATA 2016.
    if re.search(r"Hidrocortisona\s*`?100 mg`?\s*IV c/8 h", blob):
        found.append("THYROID_STORM_PROFILE_STILL_ATA_2016_HYDROCORTISONE (DEC-V11-THYROID-STEROID-01: el propietario decidió el consenso 2026, 100 mg + 50 mg c/6 h; ATA 2016 solo citada)")
    if pid == "tx-cap-adult":
        rule = profile.get("treatment_and_pharmacological_preparation", {}).get("duration_and_clinical_stability_rule", {})
        # Reconciled: the profile keeps the repository's strict rule as operational and states the exact-boundary policy
        # (`operational_boundary_policy`), which `cap_clinical_stability` mirrors with `borderline_stability_verify_clinician`.
        if "verified_stability_thresholds" not in rule and "operational_boundary_policy" not in rule:
            found.append("CAP_STABILITY_THREE_FRAMEWORKS_NOT_THE_REPOSITORY_RULE (ATS 2025 Tabla 6: FC<100, FR<24; el perfil deja la frontera como borderline_verify_clinician)")
    return found


def assess_v5(prep=None, registry_ids=None, directory=CANDIDATES_V5, candidate_files=CANDIDATE_FILES_V5,
              approved_decisions=frozenset()):
    prep = prep or _json(PREP_V5)
    registry_ids = registry_ids if registry_ids is not None else _ids(_json(REGISTRY), set())
    entries = {item["profile_id"]: item for item in prep["profiles"]}
    from discharge_templates import registry as discharge_registry
    from intl03_layers import derive
    known_templates = {t["template_id"] for t in discharge_registry()["templates"]}
    report = []
    for profile_id, filename in candidate_files:
        entry = entries.get(profile_id)
        if entry is None:
            report.append({"profile_id": profile_id, "structural_problems": ["MISSING_FROM_PREP"], "material_blockers": [],
                           "structurally_consistent": False, "ready_for_activation": False})
            continue
        raw = (Path(directory) / filename).read_bytes()
        profile = json.loads(raw.decode("utf-8"))
        problems = []
        if hashlib.sha256(raw).hexdigest() != entry["sha256"]:
            problems.append("HASH_MISMATCH")
        if profile.get("profile_id") != profile_id:
            problems.append("PROFILE_ID_MISMATCH")
        if profile.get("runtime_allowed_in_pr152") is not False:
            problems.append("RUNTIME_FLAG_NOT_FALSE")
        if profile.get("automatic_discharge_allowed") is not False or profile.get("iv_to_home_promotion_allowed") is not False:
            problems.append("DISCHARGE_GUARD_CHANGED")
        if profile.get("cross_country_smpc_extrapolation_allowed", False) is not False:
            problems.append("SMPC_EXTRAPOLATION_ENABLED")
        if not all(name in profile for name in INTL_LAYERS):
            problems.append("INTL03_LAYERS_MISSING")
        problems += ["MISSING_SECTION:" + name for name in REQUIRED_SECTIONS if not profile.get(name)]
        unknown = sorted({c["id"] for c in profile.get("canonical_calculators_and_scales_reused", [])} - registry_ids)
        if unknown:
            problems.append("UNKNOWN_CALCULATOR_IDS:" + ",".join(unknown))
        declared = profile.get("profile_version")
        if declared != entry.get("profile_version_declared"):
            problems.append("DECLARED_VERSION_CHANGED")
        wanted = [t.strip() for t in str(profile.get("discharge_template_id", "")).split("+") if t.strip().startswith("disch-")]
        blockers = [UNIVERSAL_BLOCKER] + detect_defects(profile) + ["OWNER_DECISION_PENDING:" + d for d in entry.get("owner_questions_pending", [])]
        derived = derive(profile)
        decision_issues = decision_field_issues(
            profile, entry.get("owner_questions_pending", []), approved_decisions,
            entry.get("owner_decisions_confirmed_incorporated", []),
        )
        report.append({"profile_id": profile_id, "file": filename, "structural_problems": problems, "decision_field_issues": decision_issues,
                       "file_name_version_vs_declared": (filename.rsplit("_", 1)[-1][:-5], declared),
                       "intl03_core_pending": derived["core_pending"], "material_blockers": blockers,
                       "discharge_templates_missing_in_repo": [t for t in wanted if t not in known_templates],
                       "discharge_not_applicable": not wanted,
                       "remaining_external_gates_declared_by_profile": profile.get("remaining_external_gates", []),
                       "structurally_consistent": not problems, "ready_for_activation": False})
    return report


PREP_V6 = ROOT / "references/profile-adjudication-prep-20261130-v6.json"
CANDIDATE_FILES_V6 = tuple(
    (profile_id, {
        "tx-ssti-cellulitis-abscess-adult": "profile_admission_ready_tx_ssti_cellulitis_abscess_adult_v5.json",
        "tx-acute-asthma-exacerbation-adult": "profile_admission_ready_tx_acute_asthma_adult_v4.json",  # Gemini registry v12 reissue
        "tx-renal-colic-and-uti-adult": "profile_admission_ready_tx_renal_colic_uti_adult_v7_claude.json",  # Claude Code revision (Monuril contradiction); Gemini v6 stays as history
        "tx-syncope-ed-adult": "profile_admission_ready_tx_syncope_ed_adult_v4.json",
        # Gemini registry v9 reissue (31 profiles, manifest old_sha256 -> new_sha256); earlier versions stay in the repository.
        "tx-cap-adult": "profile_admission_ready_tx_cap_adult_v6.json",  # Gemini registry v12 reissue; the Claude Code revision (v6_claude) and Gemini v5 stay as history
        "tx-copd-exacerbation-adult": "profile_admission_ready_tx_copd_exacerbation_adult_v4.json",  # Gemini registry v12 reissue
        "tx-stemi-acute-phase-adult": "profile_admission_ready_tx_stemi_adult_v6_claude.json",  # Claude Code: number format only (OP-06); Gemini v5 stays as history
        "tx-atrial-fibrillation-rvr-adult": "profile_admission_ready_tx_atrial_fibrillation_rvr_adult_v4_claude.json",  # idem
        "tx-pulmonary-embolism-dvt-adult": "profile_admission_ready_tx_pulmonary_embolism_dvt_adult_v5_claude.json",  # idem
    }.get(profile_id, filename)) for profile_id, filename in CANDIDATE_FILES_V5
)


def assess_v6():
    """Assess the eleven latest review-only candidates without changing their runtime admission."""
    from intl03_layers import conformance
    report = assess_v5(prep=_json(PREP_V6), candidate_files=CANDIDATE_FILES_V6, approved_decisions=frozenset(PENDING_FOUR))
    files = dict(CANDIDATE_FILES_V6)
    for row in report:
        findings = conformance(_json(CANDIDATES_V5 / files[row["profile_id"]]))["findings"]
        row["intl_conformance_findings"] = findings
        row["material_blockers"].extend(
            f"{rule}:{finding}" for rule, items in findings.items() for finding in items
        )
    return report


PENDING_FOUR = ("DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01")
LOCKED_SEVEN = ("DEC-ENOX-STEMI-75-RENAL-01", "DEC-CAP-DURATION-ATS2025-01", "DEC-PED-CROUP-DEXA-01", "DEC-COLCHICINE-EU-US-01",
                "DEC-PED-CROUP-ADR-NEB-01", "DEC-CAP-LEVO-EU-US-01", "DEC-STEMI-TNK-HALFDOSE-75-01")


def decision_field_issues(profile, expected_pending, approved_decisions=frozenset(), confirmed_incorporated=()):
    """Inconsistencies between the decision fields of one profile and the decisions the owner dossier says are pending for it.

    The authority is the dossier (owner_questions_proposed): the profile files are kept byte for byte, so the disagreement is
    reported for the author to fix; it is never silently resolved in either direction.
    """
    issues = []
    declared = set(profile.get("pending_owner_medical_decisions", []))
    blob = json.dumps(profile, ensure_ascii=False)
    approved_decisions = set(approved_decisions)
    mentioned = {d for d in PENDING_FOUR if d in blob} - approved_decisions
    expected = set(expected_pending)
    if declared != expected:
        issues.append("PENDING_FIELD_DIFFERS_FROM_DOSSIER:" + ",".join(sorted(declared ^ expected)))
    if mentioned - expected - declared:
        issues.append("PENDING_DECISION_MENTIONED_BUT_NOT_THIS_PROFILE'S:" + ",".join(sorted(mentioned - expected - declared)))
    if expected and profile.get("new_material_decisions_required") == []:
        issues.append("NEW_MATERIAL_DECISIONS_FIELD_EMPTY_WHILE_DECISION_PENDING")
    gates_text = " ".join(profile.get("remaining_external_gates", []))
    for decision in expected:
        if decision not in gates_text:
            issues.append("REMAINING_GATES_DO_NOT_MENTION:" + decision)
    incorporated = {item.get("decision_id") for item in profile.get("owner_decisions_incorporated_locked", [])}
    for decision in confirmed_incorporated:
        if decision not in incorporated:
            issues.append("CONFIRMED_DECISION_NOT_INCORPORATED:" + decision)
    open_fields = list(profile.get("pending_owner_medical_decisions", [])) + list(profile.get("new_material_decisions_required") or [])
    for locked in LOCKED_SEVEN + (PENDING_FOUR if confirmed_incorporated else ()):
        if any(locked in str(item) for item in open_fields):
            issues.append("LOCKED_DECISION_LISTED_AS_OPEN:" + locked)
    return issues
