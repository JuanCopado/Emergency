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
LOWEST_TABLE_WEIGHT_KG = 3.0
MIN_RESUSCITATION_TBSA_PERCENT = 10.0

WINDOW_ERROR = ('hours_since_burn is 24 h or more: the formula covers only the first 24 h. '
                'This is not an instruction to stop fluids; consult the burns service')
PRIOR_FLUID_ERROR = ('IV fluid already given reaches or exceeds the first-half volume: '
                     'no starting rate is calculated; consult the burns service now. '
                     'This is not an instruction to stop fluids; do not delay a bolus for '
                     'haemodynamic instability or maintenance fluid')

@finite_result
def _maintenance_ml_day(weight_kg):
    """100/50/20 formula, at most 2400 mL/day. burn_plan() never calls it under 1 month."""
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
    # Rounded so that a fluid volume equal to the first half always blocks, whatever the binary residue.
    remaining_volume=round(first-prior, 6)
    if remaining_volume <= 0: raise ValueError(PRIOR_FLUID_ERROR)
    hours_used=min(elapsed, MAX_ELAPSED_HOURS_USED)
    remaining_hours=8.0-hours_used
    rate=remaining_volume/remaining_hours
    second_rate=second/16.0
    maintenance=_maintenance_ml_day(w) if age >= MIN_MAINTENANCE_AGE_MONTHS else None
    warnings=[]
    if tbsa < MIN_RESUSCITATION_TBSA_PERCENT:
        warnings.append('TBSA under 10%: RCH starts formal IV resuscitation from 10%; '
                        'do not prescribe this rate as burn resuscitation without burns service advice')
    if elapsed >= MAX_ELAPSED_HOURS_USED:
        warnings.append('7 h or more since the burn: all the remaining first-half volume is put into 1 h '
                        f'({rate/w:.1f} mL/kg/h); discuss it with the burns service, without delaying fluids if perfusion is poor')
    if elapsed >= 8.0:
        warnings.append('the first 8 h have passed: second_phase_rate_ml_h spreads the second half over 16 h '
                        'and is not adjusted to the time left until 24 h')
    if rate < second_rate:
        warnings.append('the rate is below the second-phase rate because of the fluid already given: '
                        'not an instruction to stop or slow fluids; consult the burns service')
    if maintenance is None:
        warnings.append('under 1 month: maintenance is not calculated and is still needed; use the neonatal fluid plan')
    elif w < LOWEST_TABLE_WEIGHT_KG:
        warnings.append('under 3 kg: below the lowest weight of the maintenance table used; check maintenance by hand')
    return {
      'resuscitation_24h_ml':total,
      'first_half_ml':first,
      'second_half_ml':second,
      'prior_iv_fluid_ml':prior,
      'first_phase_remaining_ml':remaining_volume,
      'hours_since_burn_used':hours_used,
      'first_phase_hours_used':remaining_hours,
      'first_phase_rate_ml_h':rate,
      'elapsed_time_capped':elapsed > MAX_ELAPSED_HOURS_USED,
      'second_phase_rate_ml_h':second_rate,
      'maintenance_ml_day':maintenance,
      'maintenance_ml_h':None if maintenance is None else maintenance/24.0,
      'urine_target_ml_h':w,
      'warnings':warnings
    }
