"""Deterministic resolvers for the four owner decisions confirmed on 2026-11-30 (option A). Review-only: no route or script imports this.

Each function applies exactly the approved wording of references/closure-pack-20261130/owner_11_decisions_locked_7bb4924a_20261130_v2.json.
Where the approved wording leaves a number open (abscess size, local CA-MRSA prevalence, the 5 mm boundary) the resolver returns
not_evaluable or states the choice it made; it never invents a threshold. Output is a structured result, never a prescription.
"""

PT_MGSO4_PERCENT = (10, 20, 25, 50)  # concentrations listed in the approved decision; any other value is not_evaluable
ES_MGSO4_MG_PER_ML = 150.0  # CIMA 78350/23622: 1.5 g/10 mL (15 %)


def _result(decision_id, **fields):
    fields.setdefault("codes", [])
    fields.setdefault("blocks", [])
    return {"decision_id": decision_id, "runtime_enabled": False, **fields}


# --- DEC-SYNCOPE-BRADY-THRESHOLD-01 -----------------------------------------------------------------------------
def syncope_bradycardia(hr_bpm, awake=True, pauses_gt_3s=False, av_block_mobitz2_or_3=False, arrhythmic_history_suggestive=False,
                        advanced_age=False, av_nodal_blocker=False, athlete_trained=False, unequivocal_vasovagal=False, ecg_conduction_normal=False):
    out = _result("DEC-SYNCOPE-BRADY-THRESHOLD-01", tier=None, direct_discharge_blocked=False, telemetry_required=False)
    if pauses_gt_3s or av_block_mobitz2_or_3 or (awake and hr_bpm is not None and hr_bpm < 40):
        out.update(tier="major_high_risk", direct_discharge_blocked=True, telemetry_required=True, admission_required=True)
        out["codes"].append("ESC2018_MAJOR_BRADYCARDIA_HARD_BLOCK")
        return out
    if awake and hr_bpm is not None and 40 <= hr_bpm < 50:
        out.update(tier="minor_high_risk", direct_discharge_blocked=True)
        out["codes"].append("ESC2018_MINOR_BRADYCARDIA_40_49_DIRECT_DISCHARGE_BLOCKED")
        if arrhythmic_history_suggestive or advanced_age or av_nodal_blocker:
            out["telemetry_required"] = True
            out["codes"].append("TELEMETRY_OR_OBSERVATION_REQUIRED")
        # The exemption needs all three conditions together and is a clinician's motivated decision, never automatic.
        if athlete_trained and unequivocal_vasovagal and ecg_conduction_normal:
            out["clinician_exemption_available"] = True
            out["codes"].append("MOTIVATED_CLINICIAN_EXEMPTION_AVAILABLE_NOT_APPLIED")
        else:
            out["clinician_exemption_available"] = False
        return out
    if hr_bpm is None:
        out["codes"].append("NOT_EVALUABLE_HEART_RATE_MISSING")
        out["tier"] = "not_evaluable"
    return out


# --- DEC-ASTHMA-MGSO4-OFFLABEL-01 -------------------------------------------------------------------------------
def asthma_magnesium(severe_or_life_threatening, no_response_after_1h, jurisdiction, concentration_percent=None, crcl_ml_min=None,
                     av_block_or_severe_arrhythmia=None, myasthenia_gravis=None):
    out = _result("DEC-ASTHMA-MGSO4-OFFLABEL-01", off_label_label_required=True, dose_g=2, infusion_minutes=20, single_dose=True)
    if not (severe_or_life_threatening or no_response_after_1h):
        out["codes"].append("NOT_PROPOSED_ONLY_SEVERE_OR_NO_RESPONSE_AFTER_1H")
        out["proposed"] = False
        return out
    unknowns = [name for name, value in (("crcl", crcl_ml_min), ("av_block_or_severe_arrhythmia", av_block_or_severe_arrhythmia), ("myasthenia_gravis", myasthenia_gravis)) if value is None]
    if crcl_ml_min is not None and crcl_ml_min < 30:
        out["blocks"].append("CRCL_LT_30")
    if av_block_or_severe_arrhythmia:
        out["blocks"].append("AV_BLOCK_OR_SEVERE_ARRHYTHMIA")
    if myasthenia_gravis:
        out["blocks"].append("MYASTHENIA_GRAVIS")
    if jurisdiction == "ES":
        out["volume_ml"] = round(2000 / ES_MGSO4_MG_PER_ML, 2)  # 13.33 mL of 1.5 g/10 mL
        out["codes"].append("ES_CONCENTRATION_15_PERCENT_ASSUMED_FROM_CIMA_78350_23622")
        product_ready = True
    elif jurisdiction == "PT":
        if concentration_percent not in PT_MGSO4_PERCENT:
            out["volume_ml"] = "not_evaluable"
            out["codes"].append("PT_CONCENTRATION_REQUIRED")
            product_ready = False
        else:
            out["volume_ml"] = round(2000 / (concentration_percent * 10), 2)
            product_ready = True
    else:
        out["volume_ml"] = "not_evaluable"
        out["codes"].append("NO_VERIFIED_PRODUCT_CONTRACT_FOR_JURISDICTION")
        product_ready = False
    out["proposed"] = not out["blocks"] and product_ready
    if unknowns:
        out["codes"].append("SAFETY_DATA_MISSING:" + ",".join(unknowns))
        out["proposed"] = False
    out["antidote_note"] = "calcium gluconate 1 g IV available"
    return out


# --- DEC-RENAL-TAMSULOSIN-OFFLABEL-01 ---------------------------------------------------------------------------
def renal_tamsulosin(stone_location, stone_size_mm, imaging_confirmed, red_flags_conf10, pregnant, severe_orthostatic_hypotension,
                     sex=None, on_dutasteride=False):
    out = _result("DEC-RENAL-TAMSULOSIN-OFFLABEL-01", off_label_label_required=True, dose_mg_q24h=0.4, max_weeks=4)
    if not imaging_confirmed or stone_size_mm is None or stone_location is None:
        out.update(proposed=False)
        out["codes"].append("NOT_PROPOSED_SIZE_OR_LOCATION_NOT_CONFIRMED_BY_IMAGING")
        return out
    # The approved wording says 5-10 mm while EAU writes "> 5 mm". Keep the exact boundary visible for adjudication.
    if stone_location == "distal_ureter" and stone_size_mm == 5:
        out.update(proposed=False, status="not_evaluable")
        out["codes"].append("EXACT_5_MM_BOUNDARY_REQUIRES_CLINICIAN_REVIEW")
        return out
    eligible = stone_location == "distal_ureter" and 5 < stone_size_mm <= 10
    if not eligible:
        out.update(proposed=False)
        out["codes"].append("NOT_PROPOSED_OUTSIDE_DISTAL_5_10_MM")
        return out
    if red_flags_conf10 or pregnant or severe_orthostatic_hypotension:
        out.update(proposed=False)
        out["codes"].append("NOT_PROPOSED_RED_FLAG_PREGNANCY_OR_ORTHOSTATIC_HYPOTENSION")
        return out
    if on_dutasteride:
        out.update(proposed=False)
        out["blocks"].append("DUTASTERIDE_COMBINATION")
        return out
    out["proposed"] = True
    out["codes"].append("IFIS_WARNING_BEFORE_EYE_SURGERY")
    if sex == "female":
        out["codes"].append("FEMALE_NOT_AUTHORISED_BY_CIMA_67217_LABEL_WARNING")
    elif sex is None:
        out["codes"].append("SEX_MISSING_LABEL_WARNING_FOR_WOMEN_UNEVALUATED")
    return out


# --- DEC-SSTI-ABSCESS-ABX-01 --------------------------------------------------------------------------------------
def ssti_abscess_antibiotic(drained, surrounding_cellulitis, comorbidity, relevant_size, high_local_camrsa, informed_patient_preference,
                            systemic_signs, immunosuppressed, multiple_or_failure, crcl_ml_min=None, sulfonamide_allergy=None,
                            pregnant=None, lactating=None, age_years=None, on_retinoids=None, proposed_drug=None):
    out = _result("DEC-SSTI-ABSCESS-ABX-01", incision_and_drainage_mandatory=True, routine_automatic_antibiotic=False)
    if proposed_drug and proposed_drug.startswith(("cef", "ceph")):
        out["blocks"].append("CEPHALOSPORIN_NEVER")
    triggers = {"surrounding_cellulitis": surrounding_cellulitis, "comorbidity": comorbidity, "relevant_size": relevant_size,
                "high_local_camrsa": high_local_camrsa, "informed_patient_preference": informed_patient_preference,
                "systemic_signs": systemic_signs, "immunosuppressed": immunosuppressed, "multiple_or_failure": multiple_or_failure}
    unknown = sorted(k for k, v in triggers.items() if v is None)
    active = sorted(k for k, v in triggers.items() if v)
    out["triggers_active"] = active
    if not drained:
        out["codes"].append("DRAINAGE_FIRST_NO_ANTIBIOTIC_DECISION_YET")
        out["antibiotic_decision"] = "not_applicable_until_drained"
        return out
    if active:
        out["antibiotic_decision"] = "conditional_shared_decision"
    elif unknown:
        out["antibiotic_decision"] = "not_evaluable"
        out["codes"].append("TRIGGER_DATA_MISSING:" + ",".join(unknown))  # size and local prevalence have no numeric threshold in the decision
    else:
        out["antibiotic_decision"] = "omit_by_default"
    if out["antibiotic_decision"] == "conditional_shared_decision":
        # preferred TMP-SMX; doxycycline or clindamycin as alternatives; checks against the product restrictions cited by the decision
        tmp = []
        if crcl_ml_min is not None and crcl_ml_min < 15:
            tmp.append("TMP_SMX_AVOID_CRCL_LT_15")
        elif crcl_ml_min is not None and crcl_ml_min <= 30:
            tmp.append("TMP_SMX_HALF_DOSE_CRCL_15_30")
        elif crcl_ml_min is None:
            tmp.append("TMP_SMX_RENAL_FUNCTION_MISSING")
        if sulfonamide_allergy:
            tmp.append("TMP_SMX_CONTRAINDICATED_SULFONAMIDE_ALLERGY")
        elif sulfonamide_allergy is None:
            tmp.append("TMP_SMX_ALLERGY_STATUS_MISSING")
        doxy = []
        if pregnant or lactating or (age_years is not None and age_years < 8) or on_retinoids:
            doxy.append("DOXYCYCLINE_CONTRAINDICATED")
        elif pregnant is None or lactating is None or age_years is None or on_retinoids is None:
            doxy.append("DOXYCYCLINE_DATA_MISSING")
        out["preferred"] = {"drug": "trimethoprim_sulfamethoxazole", "flags": tmp}
        out["alternatives"] = [{"drug": "doxycycline", "flags": doxy}, {"drug": "clindamycin", "note": "less preferred: more diarrhoea / C. difficile"}]
        out["source_note"] = "BMJ 2018 names TMP-SMX or clindamycin; doxycycline is in the approved option A but not in that recommendation text"
    return out
