#!/usr/bin/env python3
"""Pediatric burn resuscitation arithmetic using 3 mL/kg/%TBSA modified Parkland.

Starting-rate steps follow the RCH modified Parkland diagram (April 2026): first half
minus IV fluid already given, over (8 - hours since burn), counting at most 7 h.
Every clinical input is explicit: nothing is assumed about time, prior fluid or age.
"""

from pediatric_numbers import positive as _positive, nonnegative, finite_result

MAX_ELAPSED_HOURS_USED = 7.0
FORMULA_WINDOW_HOURS = 24.0
MAX_MAINTENANCE_ML_DAY = 2400.0
MIN_MAINTENANCE_AGE_MONTHS = 1.0

WINDOW_ERROR = 'hours_since_burn is 24 h or more: the formula covers only the first 24 h; consult the burns service'
PRIOR_FLUID_ERROR = ('IV fluid already given reaches or exceeds the first-half volume: '
                     'no starting rate is calculated; consult the burns service')

@finite_result
def maintenance_ml_day(weight_kg):
    """100/50/20 formula, at most 2400 mL/day. Not for infants under 1 month."""
    w=_positive('weight_kg',weight_kg)
    if w <= 10: return 100*w
    if w <= 20: return 1000+50*(w-10)
    return min(1500+20*(w-20), MAX_MAINTENANCE_ML_DAY)

@finite_result
def burn_plan(weight_kg, tbsa_percent, *, hours_since_burn, prior_iv_fluid_ml, age_months):
    w=_positive('weight_kg',weight_kg); tbsa=_positive('tbsa_percent',tbsa_percent)
    if tbsa > 100: raise ValueError('tbsa_percent must be <=100')
    elapsed=nonnegative('hours_since_burn', hours_since_burn)
    prior=nonnegative('prior_iv_fluid_ml', prior_iv_fluid_ml)
    age=nonnegative('age_months', age_months)
    if elapsed >= FORMULA_WINDOW_HOURS: raise ValueError(WINDOW_ERROR)
    total=3.0*w*tbsa
    first=total/2.0; second=total/2.0
    remaining_volume=first-prior
    if remaining_volume <= 0: raise ValueError(PRIOR_FLUID_ERROR)
    hours_used=min(elapsed, MAX_ELAPSED_HOURS_USED)
    remaining_hours=8.0-hours_used
    maintenance=maintenance_ml_day(w) if age >= MIN_MAINTENANCE_AGE_MONTHS else None
    return {
      'resuscitation_24h_ml':total,
      'first_half_ml':first,
      'second_half_ml':second,
      'prior_iv_fluid_ml':prior,
      'first_phase_remaining_ml':remaining_volume,
      'hours_since_burn_used':hours_used,
      'first_phase_hours_remaining':remaining_hours,
      'first_phase_rate_ml_h':remaining_volume/remaining_hours,
      'elapsed_time_capped':elapsed > MAX_ELAPSED_HOURS_USED,
      'second_phase_rate_ml_h':second/16.0,
      'maintenance_ml_day':maintenance,
      'maintenance_ml_h':None if maintenance is None else maintenance/24.0,
      'urine_target_ml_h':w
    }
