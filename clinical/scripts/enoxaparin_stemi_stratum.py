"""Owner-confirmed enoxaparin stratum (DEC-ENOX-STEMI-75-RENAL-01). Not wired to any route."""
import math

STRATUM_AGE_YEARS = 75
CRCL_MIN, CRCL_MAX = 15, 30
REGIMEN = {"dose_mg_per_kg": 1.0, "route": "SC", "interval_h": 24, "iv_bolus": False}


def _number(value):
    ok = isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)
    return float(value) if ok else None


def resolve(age_years, crcl_ml_min, weight_kg, crcl_method=None):
    """Return a structured outcome; a dose only inside the confirmed stratum."""
    age, crcl, weight = _number(age_years), _number(crcl_ml_min), _number(weight_kg)
    if age is None or age <= 0 or crcl is None or crcl <= 0 or weight is None or weight <= 0:
        return {"status": "MISSING_OR_INVALID_INPUT", "dose_mg": None}
    if crcl_method != "cockcroft-gault":
        return {"status": "BLOCKED_CRCL_METHOD", "dose_mg": None}
    if crcl < CRCL_MIN:
        return {"status": "NOT_RECOMMENDED_CRCL_BELOW_15", "dose_mg": None}
    if age < STRATUM_AGE_YEARS or crcl > CRCL_MAX:
        return {"status": "OUT_OF_CONFIRMED_STRATUM", "dose_mg": None}
    return {"status": "OWNER_CONFIRMED_STRATUM", "dose_mg": weight * REGIMEN["dose_mg_per_kg"],
            "regimen": dict(REGIMEN), "rounding": "UNDEFINED_PENDING_OWNER"}
