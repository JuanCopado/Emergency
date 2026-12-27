#!/usr/bin/env python3
"""Deterministic pediatric dose/fluid arithmetic.

This module performs arithmetic only. It does not select a drug, dose, concentration,
route or indication. Those inputs must come from a verified clinical/local source.
"""

from pediatric_numbers import positive as _positive, finite_result

@finite_result
def weight_based_total(dose_per_kg, weight_kg, max_dose=None):
    dose = _positive("dose_per_kg", dose_per_kg)
    weight = _positive("weight_kg", weight_kg)
    total = _positive("calculated dose", dose * weight)
    capped = False
    if max_dose is not None:
        maximum = _positive("max_dose", max_dose)
        if total > maximum:
            total = maximum
            capped = True
    return {"total_dose": total, "capped": capped}

@finite_result
def volume_for_dose(total_dose, concentration_per_ml):
    total = _positive("total_dose", total_dose)
    concentration = _positive("concentration_per_ml", concentration_per_ml)
    return total / concentration

@finite_result
def infusion_per_kg_min_ml_h(dose_per_kg_min, weight_kg, concentration_per_ml):
    dose = _positive("dose_per_kg_min", dose_per_kg_min)
    weight = _positive("weight_kg", weight_kg)
    concentration = _positive("concentration_per_ml", concentration_per_ml)
    return dose * weight * 60.0 / concentration

@finite_result
def infusion_per_kg_hour_ml_h(dose_per_kg_hour, weight_kg, concentration_per_ml):
    dose = _positive("dose_per_kg_hour", dose_per_kg_hour)
    weight = _positive("weight_kg", weight_kg)
    concentration = _positive("concentration_per_ml", concentration_per_ml)
    return dose * weight / concentration

@finite_result
def fluid_bolus_ml(weight_kg, ml_per_kg=10):
    weight = _positive("weight_kg", weight_kg)
    factor = _positive("ml_per_kg", ml_per_kg)
    return weight * factor

@finite_result
def maintenance_ml_day(weight_kg):
    """Holliday-Segar daily maintenance for children/young people, at most 2400 mL/day (RCH, January 2026)."""
    weight = _positive("weight_kg", weight_kg)
    if weight <= 10:
        return 100.0 * weight
    if weight <= 20:
        return 1000.0 + 50.0 * (weight - 10.0)
    return min(1500.0 + 20.0 * (weight - 20.0), 2400.0)

@finite_result
def maintenance_ml_h(weight_kg):
    return maintenance_ml_day(weight_kg) / 24.0

@finite_result
def gastroenteritis_deficit_ml(weight_kg, had_shock):
    """NICE CG84 IV deficit reference: 100 mL/kg after shock, 50 mL/kg otherwise."""
    return fluid_bolus_ml(weight_kg, 100 if had_shock else 50)
