"""Fail-closed eligibility for weight-based pediatric antibiotic regimens.

Each guard only decides whether the stored regimen may be calculated. It never
selects another drug, dose or route, and passing it is not clinical approval.
Organ function, allergy, diluent, companion drugs and monitoring are not assessed.
No date of birth is returned or logged.
"""

from datetime import date
import re

from ceftriaxone_sepsis_safety import _add_calendar_months, assessment_date_problem


class RegimenGuardError(ValueError):
    """A stable reason code plus an explanation; never a dose fallback."""

    def __init__(self, code, explanation):
        self.code = code
        self.explanation = explanation
        super().__init__(f"{code}: {explanation}")


def _dates(context):
    values = []
    for key in ("birth_date", "assessment_date"):
        text = context.get(key)
        if not isinstance(text, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
            raise RegimenGuardError("AGE_CONTEXT_REQUIRED", f"{key} must be an explicit YYYY-MM-DD date.")
        try:
            values.append(date.fromisoformat(text))
        except ValueError:
            raise RegimenGuardError("INVALID_AGE_CONTEXT", f"{key} is not a valid calendar date.") from None
    birth, assessed = values
    if assessed < birth:
        raise RegimenGuardError("INVALID_AGE_CONTEXT", "Assessment cannot precede birth.")
    return birth, assessed


def _newborn(_weight, context):
    # NICE NG254 1.8.6: community-acquired sepsis in newborn babies under 28 days.
    birth, assessed = _dates(context)
    age_days = (assessed - birth).days
    if age_days >= 28:
        raise RegimenGuardError("OUTSIDE_VERIFIED_AGE_SCOPE", "This newborn regimen requires age below 28 days.")
    return age_days, "age <28 days"


def _neonatal_sepsis_ceftriaxone(weight, context):
    # NICE NG254: under 28 days, >40 weeks corrected, no IV calcium infusion.
    # AEMPS SmPC 64538 and 83903, 4.3: contraindicated in premature newborns up to 41 weeks of
    # postmenstrual age and, through day 28, with bilirubin risk or IV calcium required or expected.
    age_days, _ = _newborn(weight, context)
    postmenstrual = context.get("postmenstrual_age_days")
    if type(postmenstrual) is not int:
        raise RegimenGuardError("POSTMENSTRUAL_AGE_REQUIRED", "An integer postmenstrual_age_days is required for this newborn regimen.")
    if postmenstrual <= 280:
        raise RegimenGuardError("POSTMENSTRUAL_AGE_BELOW_LIMIT", "This regimen requires more than 40 weeks of corrected gestational age.")
    # Input consistency only: "395" typed for 39+5 weeks must not pass as 395 days.
    gestational_days_at_birth = postmenstrual - age_days
    if gestational_days_at_birth > 308:
        raise RegimenGuardError("POSTMENSTRUAL_AGE_INCONSISTENT", "postmenstrual_age_days implies birth after 44 weeks; enter total days, not weeks and days.")
    # Birth before 37 weeks (259 days) and age below 28 days always imply less than 41 weeks here.
    if gestational_days_at_birth < 259:
        raise RegimenGuardError("PREMATURITY_CONTRAINDICATED", "Ceftriaxone is excluded in premature newborns through 41 weeks of postmenstrual age.")
    calcium = context.get("calcium_iv_mode")
    if calcium not in ("none", "planned", "sequential", "simultaneous"):
        raise RegimenGuardError("CALCIUM_CONTEXT_REQUIRED", "calcium_iv_mode must be none, planned, sequential or simultaneous.")
    if calcium != "none":
        raise RegimenGuardError("NEONATAL_CALCIUM_CONTRAINDICATED", "Required or anticipated IV calcium excludes ceftriaxone in this newborn.")
    bilirubin_risk = context.get("neonatal_bilirubin_risk")
    if type(bilirubin_risk) is not bool:
        raise RegimenGuardError("CONTEXT_REVIEW_REQUIRED", "neonatal_bilirubin_risk requires an explicit true or false value.")
    if bilirubin_risk:
        raise RegimenGuardError("NEONATAL_BILIRUBIN_CONTRAINDICATED", "Hyperbilirubinaemia, jaundice, hypoalbuminaemia or acidosis excludes this regimen.")
    return age_days, "age <28 days, corrected gestational age >40 weeks, born at term, no IV calcium, no bilirubin risk"


def _pyelonephritis_ceftriaxone(weight, context):
    # NICE NG111: 50-80 mg/kg applies from 3 months to 11 years up to 50 kg. The fixed-dose bands
    # (9-11 years from 50 kg, 12-15 years) are not stored in this registry and are not inferred.
    birth, assessed = _dates(context)
    if not _add_calendar_months(birth, 3) <= assessed < _add_calendar_months(birth, 12 * 12):
        raise RegimenGuardError("OUTSIDE_VERIFIED_AGE_SCOPE", "The weight-based regimen requires age from 3 months to 11 years; no other band is calculated.")
    if weight > 50 or (weight == 50 and assessed >= _add_calendar_months(birth, 9 * 12)):
        raise RegimenGuardError("WEIGHT_BAND_REVIEW_REQUIRED", "The weight-based regimen applies up to 50 kg; at 9-11 years, exactly 50 kg falls in two bands.")
    return (assessed - birth).days, "age 3 months to 11 years, weight up to 50 kg"


def _intermittent_vancomycin(_weight, context):
    # RCH vancomycin guideline: through 90 days dosing is individualised, not 15 mg/kg every 6 h.
    # The RCH febrile neutropenia guideline states no age limit; this one is applied to it by inference.
    birth, assessed = _dates(context)
    age_days = (assessed - birth).days
    if age_days <= 90:
        raise RegimenGuardError("OUTSIDE_VERIFIED_AGE_SCOPE", "Through 90 days of age, vancomycin requires an individualised regimen.")
    return age_days, "age >90 days"


def _age_band(minimum_months, maximum_months_exclusive, label, *, strict_minimum=False):
    """Calendar-month age band; the source of each limit is noted where the band is defined.

    strict_minimum is for sources that say "over N months": the day that age is reached is excluded.
    """
    def guard(_weight, context):
        birth, assessed = _dates(context)
        youngest = _add_calendar_months(birth, minimum_months)
        too_young = assessed < youngest or (strict_minimum and assessed == youngest)
        too_old = maximum_months_exclusive is not None and assessed >= _add_calendar_months(birth, maximum_months_exclusive)
        if too_young or too_old:
            raise RegimenGuardError("OUTSIDE_VERIFIED_AGE_SCOPE", f"The stored regimen requires {label}; no other band is calculated.")
        return (assessed - birth).days, label
    return guard


# "2 months", "11 years" and "17 years" include the whole month or year of age.
# Limits come from the registry entries and their NICE tables unless noted. Meningitis and febrile
# neutropenia entries state no maximum age, so none is added here.
_FROM_2_MONTHS = _age_band(2, None, "age from 2 months")
# RCH antimicrobial table (October 2026): in neutropenia, every 8 h below 6 months, not the stored every 6 h.
_FROM_6_MONTHS = _age_band(6, None, "age from 6 months")
# No source states a minimum age for ciprofloxacin; the trial safety data in AEMPS SmPC 67554 start at 1 year.
_FROM_1_YEAR = _age_band(12, None, "age from 1 year")
_MONTHS_1_TO_2 = _age_band(1, 3, "age 1 to 2 months")
_MONTH_1_TO_YEAR_11 = _age_band(1, 12 * 12, "age 1 month to 11 years")
_MONTH_1_TO_YEAR_17 = _age_band(1, 18 * 12, "age 1 month to 17 years")
_MONTH_3_TO_YEAR_11 = _age_band(3, 12 * 12, "age 3 months to 11 years")
# NICE NG111 table 3 covers children from 3 months and people under 16 years.
_MONTH_3_TO_YEAR_15 = _age_band(3, 16 * 12, "age 3 months to 15 years")
_MONTH_3_TO_YEAR_17 = _age_band(3, 18 * 12, "age 3 months to 17 years")

GUARDS = {
    "sepsis-newborn-community-ceftriaxone": _neonatal_sepsis_ceftriaxone,
    "pyelonephritis-ceftriaxone": _pyelonephritis_ceftriaxone,
    "pyelonephritis-ceftriaxone-3m-11y": _pyelonephritis_ceftriaxone,
    "meningitis-vancomycin-pneumococcal-risk": _intermittent_vancomycin,
    "febrile-neutropenia-vancomycin-severe-allergy": _intermittent_vancomycin,
    "meningitis-ceftriaxone-ge2mo": _FROM_2_MONTHS,
    "meningitis-cefotaxime-ge2mo": _FROM_2_MONTHS,
    "meningitis-dexamethasone-ge2mo": _FROM_2_MONTHS,
    "cap-severe-coamoxiclav-iv-1to2mo": _MONTHS_1_TO_2,
    "cap-severe-coamoxiclav-iv-ge3mo": _MONTH_3_TO_YEAR_17,
    "cap-severe-coamoxiclav-iv-3m-17y": _MONTH_3_TO_YEAR_17,
    "cap-severe-clarithromycin-iv-1mto11y": _MONTH_1_TO_YEAR_11,
    "cap-severe-clarithromycin-iv-1m-11y": _MONTH_1_TO_YEAR_11,
    "cellulitis-coamoxiclav-iv-3m-17y": _MONTH_3_TO_YEAR_17,
    "lower-uti-trimethoprim-3m-11y": _MONTH_3_TO_YEAR_11,
    "lower-uti-nitrofurantoin-3m-11y": _MONTH_3_TO_YEAR_11,
    "lower-uti-cefalexin-3m-11y": _MONTH_3_TO_YEAR_11,
    "pyelonephritis-cefalexin-3m-11y": _MONTH_3_TO_YEAR_11,
    "sepsis-newborn-community-cefotaxime": _newborn,
    "pyelonephritis-coamoxiclav-iv": _MONTH_3_TO_YEAR_15,
    "pyelonephritis-gentamicin-initial": _MONTH_3_TO_YEAR_15,
    "pyelonephritis-amikacin-initial": _MONTH_3_TO_YEAR_15,
    "lower-uti-trimethoprim": _MONTH_3_TO_YEAR_11,
    "lower-uti-nitrofurantoin": _MONTH_3_TO_YEAR_11,
    "cellulitis-flucloxacillin-iv": _MONTH_1_TO_YEAR_17,
    "febrile-neutropenia-piptazo": _FROM_6_MONTHS,
    "febrile-neutropenia-cefepime": _FROM_2_MONTHS,
    "febrile-neutropenia-ciprofloxacin-severe-allergy": _FROM_1_YEAR,
}


def validate_regimen(entry_id, weight_kg, context, guards=GUARDS, *, today=None):
    """Validate before dose arithmetic; the caller has already checked the weight.

    Every guard derives the age from the two dates, so the assessment date is checked first:
    it must be today's or yesterday's (owner decision OP-07; see assessment_date_problem).
    """
    if not isinstance(context, dict):
        raise RegimenGuardError("CONTEXT_REQUIRED", "An explicit clinical context JSON object is required for this regimen.")
    _birth, assessed = _dates(context)
    problem = assessment_date_problem(assessed, today)
    if problem:
        raise RegimenGuardError(*problem)
    age_days, eligibility = guards[entry_id](weight_kg, context)
    return {
        "age_days": age_days,
        "eligibility": eligibility,
        "clinical_status": "CLINICAL_REVIEW_REQUIRED",
        "clinical_release_status": "CLINICALLY_PENDING",
    }
