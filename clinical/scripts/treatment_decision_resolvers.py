"""Owner-confirmed CAP duration and croup dexamethasone rules. Not wired to any route or profile."""
import math

from pediatric_numbers import MAX_PATIENT_WEIGHT_KG, MIN_PATIENT_WEIGHT_KG

CROUP_MAX_DOSE_MG = 12.0
CROUP_SEVERITIES = ("mild", "moderate", "severe")


def _weight(value):
    ok = isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)
    return float(value) if ok and MIN_PATIENT_WEIGHT_KG <= value <= MAX_PATIENT_WEIGHT_KG else None


def croup_dexamethasone(severity, stridor, weight_kg, stridor_history=False):
    """Dexamethasone only when indicated: barking cough alone, with no current or past stridor, gets none."""
    if severity not in CROUP_SEVERITIES:
        return {"status": "MISSING_SEVERITY", "dose_mg": None}
    if stridor is not True and stridor is not False:
        return {"status": "MISSING_STRIDOR_ASSESSMENT", "dose_mg": None}
    if stridor_history is not True and stridor_history is not False:
        return {"status": "MISSING_STRIDOR_HISTORY", "dose_mg": None}
    if severity == "moderate" and stridor is False:
        return {"status": "INCONSISTENT_SEVERITY_AND_STRIDOR", "dose_mg": None}
    if severity == "mild" and not stridor and not stridor_history:
        return {"status": "NOT_INDICATED_ISOLATED_BARKING_COUGH", "dose_mg": None}
    weight = _weight(weight_kg)
    if weight is None:
        return {"status": "WEIGHT_MISSING_OR_OUT_OF_APPROVED_RANGE", "dose_mg": None}
    if severity == "severe":
        return {"status": "INDICATED_SEVERE", "dose_mg": min(0.6 * weight, CROUP_MAX_DOSE_MG),
                "dose_mg_per_kg": 0.6, "routes": ["PO", "IM", "IV"], "max_mg": CROUP_MAX_DOSE_MG}
    return {"status": "INDICATED_MILD_MODERATE", "dose_mg": 0.15 * weight, "dose_mg_per_kg": 0.15, "routes": ["PO"]}


def cap_duration(severe, clinical_stability_documented, immunocompromised_or_complicated=False):
    """3-5 days only in non-severe CAP with documented clinical stability; severe keeps at least 5 days."""
    if severe is not True and severe is not False:
        return {"status": "MISSING_SEVERITY", "days": None}
    if severe:
        return {"status": "SEVERE_MINIMUM_5_DAYS", "days": {"min": 5, "max": None}}
    if immunocompromised_or_complicated is not False:
        return {"status": "EXCLUDED_IMMUNOCOMPROMISED_OR_COMPLICATED", "days": None}
    if clinical_stability_documented is not True:
        return {"status": "STABILITY_NOT_DOCUMENTED_NO_SHORTENING", "days": None}
    return {"status": "NON_SEVERE_STABLE_3_TO_5_DAYS", "days": {"min": 3, "max": 5}}


def cap_clinical_stability(temperature_c, heart_rate, respiratory_rate, systolic_bp, mental_normal,
                           spo2_room_air=None, pao2_room_air=None, baseline_oxygen_requirement=False):
    """ATS 2025 clinical stability (Table 6 of the guideline): all criteria must hold; a missing value is not stability.

    Temperature <= 37.8 C, heart rate < 100, respiratory rate < 24, systolic BP >= 90, normal mental status and
    SpO2 >= 90 % or PaO2 >= 60 mmHg on room air, or a baseline oxygen requirement. There is no oral-intake criterion.
    """
    def num(value):
        return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) else None
    t, hr, rr, sbp = num(temperature_c), num(heart_rate), num(respiratory_rate), num(systolic_bp)
    spo2, pao2 = num(spo2_room_air), num(pao2_room_air)
    if None in (t, hr, rr, sbp) or mental_normal not in (True, False) or baseline_oxygen_requirement not in (True, False):
        return {"status": "NOT_EVALUABLE_MISSING_DATA", "stable": None}
    oxygenation = baseline_oxygen_requirement or (spo2 is not None and spo2 >= 90) or (pao2 is not None and pao2 >= 60)
    if not baseline_oxygen_requirement and spo2 is None and pao2 is None:
        return {"status": "NOT_EVALUABLE_MISSING_DATA", "stable": None}
    failed = [name for name, ok in (("temperature", t <= 37.8), ("heart_rate", hr < 100), ("respiratory_rate", rr < 24),
              ("systolic_bp", sbp >= 90), ("mental_status", mental_normal is True), ("oxygenation", oxygenation)) if not ok]
    # Reconciled with the CAP profile (v4): the strict rule (HR < 100, RR < 24; Dinh 2021) stays the operational one, so an exact
    # HR == 100 or RR == 24 is never reported as stable. When that is the ONLY failure it still meets the Halm 1998 / ATS-IDSA 2007
    # standard (<= 100, <= 24), so the result is flagged for the clinician instead of reading as plainly unstable.
    borderline = bool(failed) and set(failed) <= {"heart_rate", "respiratory_rate"} \
        and ("heart_rate" not in failed or hr == 100) and ("respiratory_rate" not in failed or rr == 24)
    return {"status": "STABLE" if not failed else "NOT_STABLE", "stable": not failed, "failed": failed,
            "borderline_stability_verify_clinician": borderline}
