"""Contracts for the three decisions confirmed by the owner on 29/11/2026 at 22:01 UTC, each inside its exact scope.

DEC-PED-CROUP-ADR-NEB-01, DEC-CAP-LEVO-EU-US-01 and DEC-STEMI-TNK-HALFDOSE-75-01: every resolver answers
PENDING_OWNER_CONFIRMATION unless the record in owner-decisions-2026-11-29.json says CONFIRMED_BY_OWNER.
Confirmation does not activate any profile: nothing here is wired to a route, profile or screen.
"""
import json
import math
from pathlib import Path

from pediatric_numbers import MAX_PATIENT_WEIGHT_KG, MIN_PATIENT_WEIGHT_KG

RECORD = Path(__file__).resolve().parents[1] / "references/owner-decisions-2026-11-29.json"
ADR_ID, LEVO_ID = "DEC-PED-CROUP-ADR-NEB-01", "DEC-CAP-LEVO-EU-US-01"
TNK_ID = "DEC-STEMI-TNK-HALFDOSE-75-01"
PENDING = {"status": "PENDING_OWNER_CONFIRMATION"}


def decision_confirmed(decision_id):
    record = json.loads(RECORD.read_text(encoding="utf-8"))
    for item in record.get("open_decisions", []) + record.get("decisions", []):
        if item.get("decision_id") == decision_id:
            return item.get("approval_status") == "CONFIRMED_BY_OWNER"
    return False


def _num(value):
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) else None


def croup_adrenaline_nebulized(severity, weight_kg, confirmed=None):
    """Option SI of DEC-PED-CROUP-ADR-NEB-01: 0.5 mL/kg of 1:1000 (1 mg/mL), at most 5 mL (5 mg), in severe croup."""
    if not (decision_confirmed(ADR_ID) if confirmed is None else confirmed):
        return dict(PENDING, dose_ml=None)
    if severity != "severe":
        return {"status": "NOT_APPLICABLE_NOT_SEVERE", "dose_ml": None}
    weight = _num(weight_kg)
    if weight is None or not MIN_PATIENT_WEIGHT_KG <= weight <= MAX_PATIENT_WEIGHT_KG:
        return {"status": "BLOCKED_WEIGHT_MISSING_OR_OUT_OF_RANGE", "dose_ml": None}
    dose = min(0.5 * weight, 5.0)
    return {"status": "RESOLVED", "dose_ml": dose, "dose_mg": dose, "concentration_mg_ml": 1.0, "route": "nebulized",
            "dilute_with_saline_to_ml": "4-5 if the volume is small", "observation_hours_min": 3,
            "alerts": [{"code": "ALERT_SULFITES", "kind": "precaution"}, {"code": "BLOCK_IV_ROUTE", "kind": "contraindication"}]}


LEVO_500_RENAL = {  # CIMA 75614 section 4.2, creatinine clearance < 50 mL/min, after the initial dose
    "500_q24": [(20, "250 mg/24 h"), (10, "125 mg/24 h"), (0, "125 mg/24 h")],
    "500_q12": [(20, "250 mg/12 h"), (10, "125 mg/12 h"), (0, "125 mg/24 h")],
}


def cap_levofloxacin(presentation, crcl_cg, confirmed=None):
    """Option SI of DEC-CAP-LEVO-EU-US-01, conditioned on the tablet that exists (500 mg ES/PT, 750 mg elsewhere)."""
    if not (decision_confirmed(LEVO_ID) if confirmed is None else confirmed):
        return dict(PENDING, regimen=None)
    crcl = _num(crcl_cg)
    if crcl is None or crcl <= 0:
        return {"status": "NOT_EVALUABLE_MISSING_CRCL", "regimen": None}
    if presentation == "ES_PT_500MG":
        out = {"status": "RESOLVED", "regimen": {"dose_mg": 500, "interval_h_options": [12, 24]},
               "interval_choice": "physician (label: once or twice daily)", "label_duration_days": "7-14",
               "duration_note": "The label duration differs from the ATS 2025 short course; the physician decides."}
        if crcl < 50:
            def row(key):
                return next(text for floor, text in LEVO_500_RENAL[key] if crcl >= floor)
            out["renal_adjustment"] = {"initial": "500 mg", "q24": row("500_q24"), "q12": row("500_q12")}
        return out
    if presentation == "750MG":
        if crcl < 50:
            return {"status": "NOT_EVALUABLE_RENAL_ADJUSTMENT_750", "regimen": None}
        return {"status": "RESOLVED", "regimen": {"dose_mg": 750, "interval_h_options": [24]}}
    return {"status": "NOT_EVALUABLE_PRESENTATION", "regimen": None}


# Metalyse (EMA, section 4.2, read 29/11/2026): full dose by weight band; 1 mL of reconstituted solution = 5 mg.
TNK_FULL_DOSE_BANDS_MG = ((60, 30.0), (70, 35.0), (80, 40.0), (90, 45.0), (float("inf"), 50.0))
TNK_MG_PER_ML = 5.0
TNK_AGE_YEARS = 75
TNK_SMPC_ONSET_WINDOW_H = 6


def _tnk_full_dose_mg(weight):
    return next(dose for ceiling, dose in TNK_FULL_DOSE_BANDS_MG if weight < ceiling)


def tenecteplase_stemi_elderly(age_years, weight_kg, product="metalyse", confirmed=None):
    """Option SI of DEC-STEMI-TNK-HALFDOSE-75-01: Metalyse in STEMI fibrinolysis at age >= 75 years, 50 % of the weight band.

    The result always carries the label full dose and the discrepancy notice; below 75 years nothing is proposed here.
    """
    if not (decision_confirmed(TNK_ID) if confirmed is None else confirmed):
        return dict(PENDING, dose_mg=None)
    age, weight = _num(age_years), _num(weight_kg)
    if age is None or age <= 0 or weight is None or weight <= 0:
        return {"status": "MISSING_OR_INVALID_INPUT", "dose_mg": None}
    if product != "metalyse":
        return {"status": "PRODUCT_NOT_COVERED", "dose_mg": None}
    if not MIN_PATIENT_WEIGHT_KG <= weight <= MAX_PATIENT_WEIGHT_KG:
        return {"status": "WEIGHT_OUT_OF_APPROVED_RANGE", "dose_mg": None}
    if age < TNK_AGE_YEARS:
        return {"status": "OUT_OF_CONFIRMED_STRATUM", "dose_mg": None}
    full = _tnk_full_dose_mg(weight)
    half = full / 2
    return {"status": "OWNER_CONFIRMED_STRATUM", "dose_mg": half, "volume_ml": half / TNK_MG_PER_ML,
            "reference_full_dose_mg": full, "full_dose_volume_ml": full / TNK_MG_PER_ML,
            "basis": "ESC 2023 class IIa B (STREAM)", "smpc_onset_window_hours": TNK_SMPC_ONSET_WINDOW_H,
            "alerts": [{"code": "DISCREPANCY_SMPC_EMA_METALYSE_4_2", "kind": "discrepancy",
                        "text": "Mitad de dosis fuera de la tabla literal de la ficha EMA de Metalyse (4.2); la ficha indica precaucion en >= 75 anos y no recoge dosis reducida."},
                       {"code": "WINDOW_SMPC_6H_FROM_ONSET", "kind": "precaution"}]}
