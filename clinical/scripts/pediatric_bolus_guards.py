"""Fail-closed age and weight eligibility for pediatric bolus entries.

Each limit is the one already written in the entry's `indication`, except the last
six, whose source is noted beside them. Entries not listed here keep calculating
from weight: no source reviewed prints an age limit that changes their dose. Passing
a guard is not clinical approval, and cautions, organ function and previous doses
are not assessed.
"""

from pediatric_antibiotic_guards import RegimenGuardError, _age_band, validate_regimen

# "5 years" and "11 months" include the whole year or month of age.
_from_1_year = _age_band(12, None, "age from 1 year")
_YEAR_1_TO_YEAR_11 = _age_band(1 * 12, 12 * 12, "age 1 to 11 years")


def _intranasal_fentanyl(weight, context):
    age_days, label = _from_1_year(weight, context)
    if weight < 10:
        raise RegimenGuardError("WEIGHT_BELOW_DECLARED_MINIMUM", "The stored regimen requires a weight of at least 10 kg.")
    return age_days, label + ", weight from 10 kg"


BOLUS_GUARDS = {
    "acute-asthma-magnesium": _age_band(24, None, "age from 2 years"),
    "pain-paracetamol-po": _age_band(1, None, "age over 1 month", strict_minimum=True),
    "pain-ibuprofen-po": _age_band(3, None, "age over 3 months", strict_minimum=True),
    "pain-fentanyl-intranasal": _intranasal_fentanyl,
    "asthma-discharge-salbutamol-pmdi": _age_band(0, 6 * 12, "age up to 5 years"),
    "gastroenteritis-ors-rehydration": _age_band(0, 5 * 12, "age under 5 years"),
    "asthma-prednisolone-lt2": _age_band(0, 2 * 12, "age under 2 years"),
    "asthma-prednisolone-2to5": _age_band(2 * 12, 6 * 12, "age 2 to 5 years"),
    "asthma-prednisolone-6to11": _age_band(6 * 12, 12 * 12, "age 6 to 11 years"),
    "urticaria-cetirizine-6to11mo": _age_band(6, 12, "age 6 to 11 months"),
    "gastroenteritis-ondansetron-single-dose": _age_band(6, None, "age from 6 months"),
    # ERC PLS 2025 p. 9: 125-250 micrograms at 1 month to 5 years, 250 at 6-11 years, 500 at 12-17 years.
    "acute-asthma-ipratropium": _age_band(1, 12 * 12, "age 1 month to 11 years"),
    # AEMPS SmPC 84088: 2 mg/kg below 1 year, 1-2 mg/kg at 1-12 years, 1 mg/kg over 12 years.
    # At 12 years the two bands meet; 1 mg/kg is within both.
    "rsi-succinylcholine-lt1": _age_band(1, 12, "age 1 to 11 months"),
    "rsi-succinylcholine": _YEAR_1_TO_YEAR_11,
    "rsi-succinylcholine-12to17": _age_band(12 * 12, 18 * 12, "age 12 to 17 years"),
    # RCH croup 2024: below 6 months consider another diagnosis; same minimum as the outpatient entry.
    "croup-dexamethasone-severe": _age_band(6, None, "age from 6 months"),
    # Same ages as the outpatient entry; GINA 2026 gives adolescents prednisolone instead.
    "asthma-dexamethasone": _YEAR_1_TO_YEAR_11,
}


def validate_bolus(entry_id, weight_kg, context, *, today=None):
    return validate_regimen(entry_id, weight_kg, context, guards=BOLUS_GUARDS, today=today)
