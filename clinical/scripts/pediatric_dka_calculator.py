#!/usr/bin/env python3
"""Deterministic pediatric DKA arithmetic; does not select treatment."""

from pediatric_numbers import positive as _positive, finite_result

@finite_result
def corrected_sodium(measured_na, glucose_mmol_l):
    """ISPAD 2026, supplementary material 5, corrected sodium (both inputs in mmol/L)."""
    glucose = _positive("glucose_mmol_l", glucose_mmol_l)
    return _positive("measured_na", measured_na) + 1.6 * ((glucose - 5.6) / 5.6)

@finite_result
def insulin_ml_h(weight_kg, units_per_kg_h, concentration_units_ml):
    w=_positive('weight_kg',weight_kg); d=_positive('units_per_kg_h',units_per_kg_h); c=_positive('concentration_units_ml',concentration_units_ml)
    return w*d/c

@finite_result
def cerebral_injury_rescue(weight_kg):
    """ISPAD 2026 §7.2.1. Alternative volumes for review, never a selected or combined dose."""
    w = _positive("weight_kg", weight_kg)
    return {
        "mannitol_20_percent_ml": {"min": 0.5 * w / 0.2, "max": 1.0 * w / 0.2},
        "hypertonic_3_percent_ml": {"min": 2.5 * w, "max": 5.0 * w},
        "duration_min": {"min": 10, "max": 15},
    }
