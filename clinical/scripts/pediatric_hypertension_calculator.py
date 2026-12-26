#!/usr/bin/env python3
"""Source-verified pediatric hypertensive-emergency pump arithmetic.

Owner decision #209/8081874041 (D3): every input is bounded by the ranges the
module prints. Nothing here chooses the drug, the indication or the target.
"""

from pediatric_numbers import positive as _positive, patient_weight, finite_result

# PCH labetalol monograph (reviewed April 2026) as quoted in `pediatric-hypertensive-emergency`.
LABETALOL_DOSE_RANGE_MG_KG_H = (0.25, 3.0)
LABETALOL_CONCENTRATIONS_MG_ML = (1.0, 5.0)
LABETALOL_INITIAL_CEILING_MG_H = 120.0
LABETALOL_MAX_BOLUS_MG = 40.0
# PCH hydralazine monograph (October 2025) as quoted in the same section.
HYDRALAZINE_DOSE_RANGE_MCG_KG_MIN = (1.0, 6.0)
HYDRALAZINE_MAX_MCG_MIN = 300.0
HYDRALAZINE_MAX_WEIGHT_KG = 50.0  # above this the monograph prints micrograms/min, not per kg
HYDRALAZINE_ABOVE_50_KG_RANGE_MCG_MIN = (50.0, 300.0)
HYDRALAZINE_CONCENTRATION_MCG_ML = 400.0


def _in_range(name, value, low, high, unit):
    value = _positive(name, value)
    if not low <= value <= high:
        raise ValueError(f"{name} must be between {low} and {high} {unit} in this module; read the printed range in "
                         f"`pediatric-hypertensive-emergency` and re-enter the value, or take the rate from the "
                         f"monograph with the PICU or retrieval team")
    return value


def _one_of(name, value, allowed, unit):
    value = _positive(name, value)
    if value not in allowed:
        raise ValueError(f"{name} must be one of {', '.join(str(x) for x in allowed)} {unit} in this module; use one of "
                         f"those preparations, or confirm the dispensed concentration before calculating anything")
    return value


@finite_result
def labetalol_ml_h(weight_kg, dose_mg_kg_h, concentration_mg_ml):
    w = patient_weight('weight_kg', weight_kg)
    d = _in_range('dose_mg_kg_h', dose_mg_kg_h, *LABETALOL_DOSE_RANGE_MG_KG_H, 'mg/kg/h')
    c = _one_of('concentration_mg_ml', concentration_mg_ml, LABETALOL_CONCENTRATIONS_MG_ML, 'mg/mL')
    rate = w * d / c
    warnings = []
    if w * d > LABETALOL_INITIAL_CEILING_MG_H:
        warnings.append(f"{w * d:.0f} mg/h is above the PCH initial-rate ceiling of 120 mg/h: this is not a starting rate")
    return {'ml_h': rate, 'mg_h': w * d, 'concentration_mg_ml': c, 'warnings': warnings}


@finite_result
def hydralazine_ml_h(weight_kg, dose_mcg_kg_min, concentration_mcg_ml=HYDRALAZINE_CONCENTRATION_MCG_ML):
    w = patient_weight('weight_kg', weight_kg)
    if w > HYDRALAZINE_MAX_WEIGHT_KG:
        raise ValueError('the per-kg infusion is printed only for children up to 50 kg: above that weight the '
                         'monograph prints 50-300 micrograms/min, not per kg; use hydralazine_above_50_kg_ml_h')
    d = _in_range('dose_mcg_kg_min', dose_mcg_kg_min, *HYDRALAZINE_DOSE_RANGE_MCG_KG_MIN, 'micrograms/kg/min')
    c = _one_of('concentration_mcg_ml', concentration_mcg_ml, (HYDRALAZINE_CONCENTRATION_MCG_ML,), 'micrograms/mL')
    total = w * d
    if total > HYDRALAZINE_MAX_MCG_MIN:
        raise ValueError('calculated dose is above the printed maximum of 300 micrograms/min: the module prints no '
                         'per-kg regimen above 50 kg; consult the monograph and the PICU team')
    return {'ml_h': total * 60.0 / c, 'mcg_min': total, 'concentration_mcg_ml': c, 'warnings': []}


@finite_result
def hydralazine_above_50_kg_ml_h(weight_kg, dose_mcg_min, concentration_mcg_ml=HYDRALAZINE_CONCENTRATION_MCG_ML):
    """Above 50 kg the PCH monograph (October 2025, p. 2) prints micrograms/min, never per kg."""
    w = patient_weight('weight_kg', weight_kg)
    if w <= HYDRALAZINE_MAX_WEIGHT_KG:
        raise ValueError('this flat rate is printed only above 50 kg: at 50 kg or less use hydralazine_ml_h, per kg')
    d = _in_range('dose_mcg_min', dose_mcg_min, *HYDRALAZINE_ABOVE_50_KG_RANGE_MCG_MIN, 'micrograms/min')
    c = _one_of('concentration_mcg_ml', concentration_mcg_ml, (HYDRALAZINE_CONCENTRATION_MCG_ML,), 'micrograms/mL')
    return {'ml_h': d * 60.0 / c, 'mcg_min': d, 'concentration_mcg_ml': c, 'warnings': []}


@finite_result
def labetalol_bolus_minutes(dose_mg):
    """Minimum bolus duration: PCH prints both 'over 2 min' and 'no faster than 10 mg/min'."""
    d = _positive('dose_mg', dose_mg)
    if d > LABETALOL_MAX_BOLUS_MG:
        raise ValueError('dose_mg is above the printed maximum of 40 mg per bolus: re-check the dose against '
                         '0.2-1 mg/kg capped at 40 mg before giving it')
    return max(2.0, d / 10.0)
