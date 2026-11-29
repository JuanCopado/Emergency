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
