"""Contracts for the two open owner decisions of 29/11/2026. Nothing is returned until the owner confirms them.

DEC-PED-CROUP-ADR-NEB-01 and DEC-CAP-LEVO-EU-US-01 are OPEN: both resolvers answer PENDING_OWNER_CONFIRMATION
unless the record in owner-decisions-2026-11-29.json says CONFIRMED_BY_OWNER. Not wired to any route or profile.
"""
import json
import math
from pathlib import Path

from pediatric_numbers import MAX_PATIENT_WEIGHT_KG, MIN_PATIENT_WEIGHT_KG

RECORD = Path(__file__).resolve().parents[1] / "references/owner-decisions-2026-11-29.json"
ADR_ID, LEVO_ID = "DEC-PED-CROUP-ADR-NEB-01", "DEC-CAP-LEVO-EU-US-01"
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
