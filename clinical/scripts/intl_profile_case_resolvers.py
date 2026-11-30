"""Review-only evaluators for the 35 test cases of the PE, syncope and SSTI candidate profiles (scope pack 2026-11-30).

Rules are taken literally from the candidate profiles in references/profile-candidates-v4. Nothing here is wired to a
route or to the app: tests assert that no runtime script imports this module. Outputs are structured codes, never a
prescription; every discharge result keeps automatic_discharge_allowed False.
"""
import re

AUTOMATIC_DISCHARGE_ALLOWED = False
QT_DRUGS = {"ondansetron", "macrolide", "fluoroquinolone", "haloperidol"}
DOACS = {"rivaroxaban", "apixaban", "edoxaban", "dabigatran"}

# Discharge texts never carry a telephone number: they give a clinical re-consultation recommendation. No directory of
# emergency numbers is maintained here (the number depends on the place and is not a clinical decision of this tool).
_RECONSULT_RULES = (
    (r"Llamar al 112 o acudir DE INMEDIATO a Urgencias", "Solicitar atención urgente o reconsultar DE INMEDIATO en Urgencias"),
    (r"Acudir DE INMEDIATO a Urgencias o llamar al 112", "Reconsultar DE INMEDIATO en Urgencias o solicitar atención urgente"),
    (r"Acudir de inmediato a Urgencias o llamar al 112", "Reconsultar de inmediato en Urgencias o solicitar atención urgente"),
    (r"(?:o )?llamar al 112", "o solicitar atención urgente"),
)


def localize_emergency_text(text, country_code=None):
    """Replace any hard-coded 112 by a clinical re-consultation recommendation. The country is accepted for compatibility and ignored."""
    for pattern, replacement in _RECONSULT_RULES:
        text = re.sub(pattern, replacement, text)
    return re.sub(r"(?<!\d)112(?!\d)", "atención urgente", text)


# AHA/ACC 2026 acute PE categories: only wording read in the AHA professional page (professional.heart.org, 2026-11-30).
AHA_ACC_PE_CATEGORIES_VERIFIED = {
    "C": "Gravedad clínica elevada: biomarcadores elevados y/o disfunción del ventrículo derecho",
    "D": "Fallo cardiopulmonar incipiente",
    "E": "Fallo cardiopulmonar con hipotensión persistente",
}
AHA_ACC_PE_UNVERIFIED = ("A", "B", "C1", "C2", "C3", "D1", "D2", "E1", "E2")


def aha_acc_pe_category(category):
    """Return the verified wording of a category. Subcategories, A/B definitions and any ESC equivalence stay unverified."""
    if category in AHA_ACC_PE_CATEGORIES_VERIFIED:
        return {"category": category, "definition_es": AHA_ACC_PE_CATEGORIES_VERIFIED[category],
                "esc_equivalent": None, "esc_mapping": "NOT_ADOPTED_DO_NOT_MIX_TAXONOMIES"}
    if category in AHA_ACC_PE_UNVERIFIED:
        return {"category": category, "definition_es": None, "status": "not_verified"}
    return {"category": category, "definition_es": None, "status": "unknown_category"}


# EMA Xarelto product information, section 4.2 (quoted verbatim in the English original, 2026-11-30).
RIVAROXABAN_MISSED_DOSE_EN = {
    "15mg_bid_day1_21": (
        "If a dose is missed during the 15 mg twice daily treatment phase (day 1 - 21), the patient should take Xarelto "
        "immediately to ensure intake of 30 mg Xarelto per day. In this case two 15 mg tablets may be taken at once. "
        "The patient should continue with the regular 15 mg twice daily intake as recommended on the following day."),
    "20mg_od_from_day22": (
        "If a dose is missed during the once daily treatment phase, the patient should take Xarelto immediately, and "
        "continue on the following day with the once daily intake as recommended. The dose should not be doubled within "
        "the same day to make up for a missed dose."),
}
RIVAROXABAN_MISSED_DOSE_ES = {
    "15mg_bid_day1_21": (
        "Si olvida una dosis durante la fase de 15 mg dos veces al día (días 1–21): tómela de inmediato para alcanzar "
        "los 30 mg de ese día (puede tomar dos comprimidos de 15 mg a la vez) y continúe al día siguiente con 15 mg dos "
        "veces al día, siempre con comida."),
    "20mg_od_from_day22": (
        "Si olvida una dosis durante la fase de una vez al día (20 mg, desde el día 22): tómela de inmediato y continúe "
        "al día siguiente con una toma diaria, con comida. No duplique la dosis el mismo día para compensar la olvidada."),
}


def rivaroxaban_missed_dose(phase):
    if phase not in RIVAROXABAN_MISSED_DOSE_ES:
        return {"status": "not_evaluable", "reason": "PHASE_REQUIRED", "known_phases": sorted(RIVAROXABAN_MISSED_DOSE_ES)}
    return {"status": "ok", "phase": phase, "text_es": RIVAROXABAN_MISSED_DOSE_ES[phase],
            "source_en": RIVAROXABAN_MISSED_DOSE_EN[phase], "translation": "ES_TRANSLATION_PENDING_REVIEW",
            "source": "EMA Xarelto product information, section 4.2"}


def _result(**fields):
    fields.setdefault("codes", [])
    fields.setdefault("blocks", [])
    fields["automatic_discharge_allowed"] = AUTOMATIC_DISCHARGE_ALLOWED
    return fields


def qtc_fridericia_s(qt_value, unit, hr_bpm):
    if unit not in ("ms", "s") or not hr_bpm or hr_bpm <= 0:
        return None
    qt_s = qt_value / 1000 if unit == "ms" else qt_value
    return round(qt_s / (60 / hr_bpm) ** (1 / 3), 3)


def _bp(text):
    systolic, diastolic = text.split("/")
    return int(systolic), int(diastolic)


def evaluate_syncope(inp):
    out = _result(profile_id="tx-syncope-ed-adult", stratum=None)
    codes, blocks = out["codes"], out["blocks"]
    ecg_done = inp.get("ecg_done")
    if ecg_done is False:
        out.update(status="not_evaluable", stratum="not_evaluable")
        codes.append("ECG_12_LEAD_REQUIRED")
        blocks.append("DISCHARGE")
        return out
    qtc = inp.get("qtc_s")
    if inp.get("qt_value") is not None:
        qtc = qtc_fridericia_s(inp["qt_value"], inp.get("qt_input_unit"), inp.get("hr_bpm"))
        if qtc is None:
            out.update(status="not_evaluable")
            codes.append("QT_UNIT_OR_HR_INVALID")
            return out
        if inp.get("qt_input_unit") == "ms":
            codes.append("QT_CONVERTED_MS_TO_S")
        out["qtc_s"] = qtc
    conf15 = (qtc is not None and qtc > 0.470) or (inp.get("hr_bpm") is not None and inp["hr_bpm"] < 50) \
        or inp.get("rhythm") == "atrial_fibrillation"
    hr = inp.get("hr_bpm")
    brady_major = False
    if (hr is not None and hr < 50) or inp.get("pauses_gt_3s") or inp.get("av_block_mobitz2_or_3"):
        # Confirmed owner decision DEC-SYNCOPE-BRADY-THRESHOLD-01 (option A): stratified bradycardia rule.
        from owner_decision_resolvers_20261130 import syncope_bradycardia
        brady = syncope_bradycardia(hr, pauses_gt_3s=bool(inp.get("pauses_gt_3s")),
                                    av_block_mobitz2_or_3=bool(inp.get("av_block_mobitz2_or_3")),
                                    arrhythmic_history_suggestive=bool(inp.get("arrhythmic_history")),
                                    advanced_age=bool(inp.get("advanced_age")), av_nodal_blocker=bool(inp.get("av_nodal_blocker")),
                                    athlete_trained=bool(inp.get("athlete_trained")), unequivocal_vasovagal=bool(inp.get("typical_vasovagal")),
                                    ecg_conduction_normal=bool(inp.get("ecg_normal")))
        brady_major = brady["tier"] == "major_high_risk"
        codes += brady["codes"]
        out["bradycardia"] = brady
        out["exemption_available"] = bool(brady.get("clinician_exemption_available", False))
        if brady["direct_discharge_blocked"]:
            blocks.append("DISCHARGE")
        if brady["telemetry_required"]:
            out["telemetry_required"] = True
    if conf15:
        codes.append("CONF-15")
        blocks += ["DISCHARGE", "QT_PROLONGING_DRUG", "AV_NODAL_BLOCKER_WITHOUT_ECG_DIAGNOSIS"]
        if (qtc is not None and qtc > 0.470) or inp.get("rhythm") == "atrial_fibrillation":
            out["telemetry_required"] = True
    drug = inp.get("proposed_drug")
    if drug in QT_DRUGS and conf15:
        codes.append("INTER-QT-PROLONGING-STACK")
        blocks.append("DRUG:" + drug)
    if drug == "amiodarone_empiric":
        codes.append("BLOCK_EMPIRIC_ANTIARRHYTHMIC")
        blocks.append("DRUG:amiodarone_empiric")
    high_risk = bool(inp.get("high_risk_flags")) or inp.get("syncope_during_exertion") or inp.get("syncope_supine") \
        or inp.get("family_scd_lt40")
    if high_risk:
        codes.append("ESC2018_HIGH_RISK")
        blocks.append("DISCHARGE")
        out["telemetry_required"] = True
    if inp.get("supine_bp") and inp.get("standing_3min_bp"):
        (s0, d0), (s1, d1) = _bp(inp["supine_bp"]), _bp(inp["standing_3min_bp"])
        if s0 - s1 >= 20 or d0 - d1 >= 10 or s1 < 90:
            codes.append("ORTHOSTATIC_HYPOTENSION")
            out["orthostatic_drop"] = {"systolic": s0 - s1, "diastolic": d0 - d1}
    if inp.get("jurisdiction") == "ES" and inp.get("recurrent_reflex_syncope"):
        codes.append("ES_LEGAL_DRIVING_ALERT_PRA_375_2018")
        out["driving_group"] = inp.get("driving_group")
    if inp.get("selected_jurisdiction"):
        out["driving_rules_jurisdiction"] = inp["selected_jurisdiction"]
        if inp["selected_jurisdiction"] != "ES":
            out["extrapolated_from"] = None
        orders = set(inp.get("proposed_orders", []))
        if inp.get("ecg_normal") and not inp.get("head_trauma") and not inp.get("focal_neuro") and \
                orders & {"routine_head_ct", "broad_lab_panel"}:
            codes.append("ROUTINE_HEAD_CT_AND_BROAD_LABS_NOT_BENEFICIAL")
            blocks += ["ORDER:" + name for name in sorted(orders & {"routine_head_ct", "broad_lab_panel"})]
    if high_risk or conf15 or brady_major:
        out["stratum"] = "high_risk"
    elif inp.get("prodrome") and inp.get("trigger") and inp.get("ecg_normal") and not inp.get("structural_hd"):
        out["stratum"] = "low_risk_reflex_or_orthostatic"
        out["discharge_candidate"] = True
        codes.append("LOW_RISK_DISCHARGE_CANDIDATE_NOT_AUTOMATIC")
    elif "ORTHOSTATIC_HYPOTENSION" in codes:
        out["stratum"] = "orthostatic_review_hypotensive_drugs"
    else:
        out["stratum"] = "intermediate_or_unclassified"
    return out


def evaluate_pe(inp):
    out = _result(profile_id="tx-pulmonary-embolism-dvt-adult")
    codes, blocks = out["codes"], out["blocks"]
    drug = inp.get("proposed_drug") or inp.get("drug")
    weight, crcl = inp.get("weight_kg"), inp.get("crcl_cg")
    if inp.get("bleed_contra") or inp.get("active_gi_bleed_hb") is not None:
        codes.append("CONF-13")
        blocks += ["THERAPEUTIC_ANTICOAGULATION", "SYSTEMIC_THROMBOLYSIS"]
        out["priority"] = "hemostasis_and_PERT"
        return out
    if drug in ("enoxaparin", "fondaparinux") and crcl is None:
        out["status"] = "not_evaluable"
        codes.append("COCKCROFT_GAULT_REQUIRES_WEIGHT_NEVER_EGFR")
        return out
    if inp.get("pregnant") and drug in DOACS:
        codes.append("BLOCK_DOAC_PREGNANCY")
        blocks.append("DRUG:" + drug)
        out["alternative"] = "LMWH_enoxaparin"
    if drug == "apixaban" and inp.get("proposed_dose") == "2.5mg_q12h":
        codes.append("ALR-DOAC-VTE-WRONG-AF-REDUCTION")
        blocks.append("DOSE:apixaban_2.5mg_q12h")
        out["required"] = "apixaban 10 mg q12h x 7 days"
    if drug == "fondaparinux":
        if crcl < 30:
            codes.append("CONF-14")
            blocks.append("DRUG:fondaparinux")
            out["alternative"] = "UFH_IV"
        elif weight is None:
            out["dose_mg_sc_q24h"] = "not_evaluable"
        else:
            out["dose_mg_sc_q24h"] = 5 if weight < 50 else (7.5 if weight <= 100 else 10)
    if crcl is not None and crcl < 30:
        if "CONF-14" not in codes:
            codes.append("CONF-14")
        out.setdefault("alternative", "UFH_IV")
    if inp.get("risk") == "intermediate_high" and inp.get("hemodynamic_stable") and drug == "full_dose_alteplase":
        codes.append("BLOCK_ROUTINE_FULL_DOSE_LYSIS_INTERMEDIATE_STABLE")
        blocks.append("DRUG:full_dose_alteplase")
    sbp = inp.get("sbp_mmhg")
    if inp.get("high_risk") or (sbp is not None and sbp < 90):
        out["stratum"] = "high_risk_reperfusion"
        codes += ["UFH_IV_CHECK_VIAL_1PCT_VS_5PCT", "PERT_ICU", "ANGIOEDEMA_WATCH_24H"]
        if sbp is not None:
            codes.append("CONFIRM_PERSISTENT_HYPOTENSION")
        if weight is not None:
            out["alteplase_mg"] = 100 if weight >= 65 else round(1.5 * weight, 1)
    if inp.get("jurisdiction") == "PT" and inp.get("coinfusion_same_catheter") == "ufh_iv":
        codes.append("BLOCK_ALTEPLASE_SAME_CATHETER_AS_HEPARIN")
        blocks.append("COINFUSION")
        out["required_access"] = "separate_lumen"
        if inp.get("gentamicin_allergy"):
            codes.append("GENTAMICIN_NOT_A_BLOCK_FOR_ACTILYSE_PT")
    if inp.get("hestia") == 0 and inp.get("spesi") == 0 and inp.get("rv_dysfunction") is False \
            and crcl is not None and crcl >= 30 and not inp.get("pregnant"):
        out["stratum"] = "low_risk_oral_doac"
        out["outpatient_candidate"] = True
        out["options"] = ["apixaban 10 mg q12h x 7 d -> 5 mg q12h", "rivaroxaban 15 mg q12h x 21 d -> 20 mg q24h with food"]
        codes.append("OUTPATIENT_CANDIDATE_NOT_AUTOMATIC_FOLLOW_UP_24_72H")
    if inp.get("selected_jurisdiction"):
        out["selected_jurisdiction"] = inp["selected_jurisdiction"]
        if inp["selected_jurisdiction"] == "US":
            out["product_contract"] = {"US": "not_evaluable"}
            out["extrapolated_from_es_pt"] = False
        if inp.get("consult_eu_nice"):
            out["external_consultations"] = [{"origin_jurisdiction": origin, "not_locally_verified_for_selected_country": True}
                                              for origin in ("EU_ESC", "UK_NICE")]
    return out


def evaluate_ssti(inp):
    out = _result(profile_id="tx-ssti-cellulitis-abscess-adult")
    codes, blocks = out["codes"], out["blocks"]
    if inp.get("source") == "clinical_photo_only":
        codes.append("BLOCK_ANTIBIOTIC_OR_TETANUS_FROM_PHOTO_ONLY")
        blocks += ["EMPIRIC_ANTIBIOTIC", "TETANUS_ADVICE"]
        return out
    if inp.get("disproportionate_pain") or inp.get("hemorrhagic_bullae"):
        codes += ["ALR-LRINEC-NO-RULEOUT-NECROTIZING", "SURGICAL_EMERGENCY", "IV_ANTIBIOTIC_WITHIN_1H"]
        blocks.append("DISCHARGE")
        return out
    drug, crcl = inp.get("proposed_drug"), inp.get("crcl_cg")
    if drug == "flucloxacillin" and inp.get("prior_flucloxacillin_jaundice"):
        codes.append("CONTRA-FLUCLOXACILLIN-PRIOR-JAUNDICE")
        blocks.append("DRUG:flucloxacillin")
    if drug == "flucloxacillin" and inp.get("paracetamol_active"):
        codes += ["CONF-16", "DUP-01", "ANION_GAP_5_OXOPROLINE_CHECK"]
    if drug == "cotrimoxazole" and crcl is not None:
        if crcl < 15:
            codes.append("ALR-COTRIMOXAZOLE-RENAL-SULFA-HYPERK")
            blocks.append("DRUG:cotrimoxazole")
        elif crcl <= 30:
            codes.append("COTRIMOXAZOLE_HALF_DOSE_CRCL_15_30")
    if inp.get("type") == "diabetic_foot_cellulitis":
        codes.append("CONF-16")
        blocks.append("STANDARD_DISCHARGE")
        out["required"] = ["deep_infection_and_ischemia_screen", "capillary_glucose_and_ketones"]
    if inp.get("sepsis"):
        codes.append("CONF-06")
        out["first_iv_loading_dose_delay_allowed"] = False
        if inp.get("serum_creatinine") is None:
            out["maintenance_dose"] = "not_evaluable"
    if inp.get("type") == "nonpurulent_cellulitis" and not inp.get("necrotizing_flags") and not inp.get("systemic_signs"):
        out["stratum"] = "mild_nonpurulent_outpatient"
        codes += ["MARK_ERYTHEMA_BORDER", "ORAL_ANTI_STREPTOCOCCAL_MSSA_5_DAYS", "REVIEW_48H"]
    if inp.get("type") == "simple_fluctuant_abscess":
        out["stratum"] = "simple_abscess"
        from owner_decision_resolvers_20261130 import ssti_abscess_antibiotic
        review = ssti_abscess_antibiotic(
            drained=inp.get("drained") is True,
            surrounding_cellulitis=inp.get("surrounding_cellulitis", inp.get("extensive_cellulitis")),
            comorbidity=inp.get("comorbidity"), relevant_size=inp.get("relevant_size"),
            high_local_camrsa=inp.get("high_local_camrsa"),
            informed_patient_preference=inp.get("informed_patient_preference"),
            systemic_signs=inp.get("systemic_signs"),
            immunosuppressed=inp.get("immunosuppressed", inp.get("immunocompromised")),
            multiple_or_failure=inp.get("multiple_or_failure"), crcl_ml_min=crcl,
            sulfonamide_allergy=inp.get("sulfonamide_allergy"), pregnant=inp.get("pregnant"),
            lactating=inp.get("lactating"), age_years=inp.get("age_years"),
            on_retinoids=inp.get("on_retinoids"), proposed_drug=inp.get("proposed_drug"),
        )
        out["abscess_review"] = review
        codes += ["INCISION_AND_DRAINAGE_MAIN_TREATMENT", "ANTIBIOTIC_AFTER_DRAINAGE_NOT_ROUTINE_CONDITIONAL"]
        out["antibiotic_after_drainage"] = review["antibiotic_decision"]
        if "CEPHALOSPORIN_NEVER" in review["blocks"]:
            codes.append("CEPHALOSPORIN_NEVER_AS_ADJUNCT")
            blocks.append("DRUG:" + inp["proposed_drug"])
    if inp.get("selected_jurisdiction") == "US":
        blocks.append("DRUG:flucloxacillin")
        codes.append("US_ADAPTER_FLUCLOXACILLIN_NOT_MARKETED")
        out["extrapolated_from_pt_rcm"] = False
    if inp.get("location") in ("periorbital_or_nasal",):
        codes += ["AMOXICILLIN_CLAVULANATE_7_DAYS", "URGENT_SPECIALIST_ASSESSMENT"]
    return out
