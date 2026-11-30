"""Direct-answer contract for the formulas already connected to TESTS. No formula, unit rule or input contract is defined here:
the inputs come from therapeutic_test_calculations.SPECS and the arithmetic from clinical_calculator, both unchanged.

The physician types the values and sees them before the engine is asked; a result is always a derived arithmetic value.
"""
import hashlib
import json
import math
from pathlib import Path

from clinical_calculator import calculate as canonical_calculate, load_registry
from pediatric_numbers import finite_number
from therapeutic_test_calculations import SPECS as TESTS_SPECS, _f, revision as tests_revision

def _bad(message):
    raise ValueError(message)


# Bedside formulas of the canonical registry that have no report to read: their input contract (key, unit, choice) is
# declared here, in the same shape as the TESTS contract; the arithmetic is always clinical_calculator's.
BEDSIDE_SPECS = {
    "map": {"fields": [_f("SBP", "mmHg", nonzero=True, pattern=False), _f("DBP", "mmHg", nonzero=True, pattern=False)],
            "compute": lambda x: canonical_calculate("map", {"SBP": x["SBP"], "DBP": x["DBP"]}),
            "validate": lambda x: None if x["DBP"] <= x["SBP"] else _bad("DBP must not exceed SBP"),
            "notes": ["Estimate from one cuff reading; it does not replace an invasive or measured mean pressure."]},
    "shock-index-formula": {"fields": [_f("HR", "bpm", nonzero=True, pattern=False), _f("SBP", "mmHg", nonzero=True, pattern=False)],
            "compute": lambda x: canonical_calculate("shock-index-formula", {"HR": x["HR"], "SBP": x["SBP"]}),
            "notes": ["Heart rate over systolic pressure; interpretation thresholds are not evaluated here."]},
    "spo2-fio2": {"fields": [_f("SpO2", "%", nonzero=True, pattern=False), _f("FiO2", "fraction", nonzero=True, pattern=False)],
            "compute": lambda x: canonical_calculate("spo2-fio2", {"SpO2_percent": x["SpO2"], "FiO2_fraction": x["FiO2"]}),
            "validate": lambda x: None if 0 < x["SpO2"] <= 100 and 0.21 <= x["FiO2"] <= 1 else _bad("SpO2 must be a percentage up to 100 and FiO2 a fraction from 0.21 to 1; a percentage FiO2 is never converted silently"),
            "notes": ["Used when there is no PaO2; it is not interchangeable with PaO2/FiO2."]},
    "bmi": {"fields": [_f("weight_kg", "kg", nonzero=True, pattern=False), _f("height_m", "m", nonzero=True, pattern=False)],
            "compute": lambda x: canonical_calculate("bmi", {"weight_kg": x["weight_kg"], "height_m": x["height_m"]}),
            "validate": lambda x: None if 0.3 <= x["height_m"] <= 2.5 else _bad("height_m must be in metres, between 0.3 and 2.5; centimetres are never converted silently"),
            "notes": ["Height only in metres as written; use the measured weight and height, not estimates."]},
    "ibw-devine": {"fields": [_f("height_cm", "cm", nonzero=True, pattern=False), _f("sex", kind="choice", options=("female", "male"), pattern=False)],
            "compute": lambda x: canonical_calculate("ibw-devine", {"height_cm": x["height_cm"], "sex": x["sex"]}),
            "notes": ["Devine ideal body weight from height and sex as declared; not a dosing weight by itself."]},
    "bsa-mosteller": {"fields": [_f("height_cm", "cm", nonzero=True, pattern=False), _f("weight_kg", "kg", nonzero=True, pattern=False)],
            "compute": lambda x: canonical_calculate("bsa-mosteller", {"height_cm": x["height_cm"], "weight_kg": x["weight_kg"]}),
            "notes": ["Mosteller body surface area from measured height and weight."]},
}
for _spec in BEDSIDE_SPECS.values():
    _spec["keys"] = tuple(row["key"] for row in _spec["fields"])
    _spec["by_key"] = {row["key"]: row for row in _spec["fields"]}

# Subset offered to FAST. The legacy MELD-Na path needs an explicit acknowledgement and stays in TESTS only.
FORMULA_IDS = ("anion-gap", "albumin-corrected-anion-gap", "delta-ratio", "corrected-sodium-glucose", "calculated-osmolality",
               "effective-osmolality", "corrected-calcium", "winter-pco2", "cockcroft-gault", "ckd-epi-2021", "qtc-bazett",
               "qtc-fridericia", "pao2-fio2", "aa-gradient", "cao2", "free-water-deficit", "bedside-schwartz",
               *BEDSIDE_SPECS)
SPECS = {**{name: TESTS_SPECS[name] for name in FORMULA_IDS if name in TESTS_SPECS}, **BEDSIDE_SPECS}
assert set(SPECS) == set(FORMULA_IDS)


def _field(row):
    if row["kind"] == "choice":
        return {"key": row["key"], "label": row["key"], "type": "choice", "optional": False,
                "options": [{"value": option, "label": option} for option in row["options"]]}
    return {"key": row["key"], "label": row["key"], "type": "number", "unit": row["unit"], "minimum": None, "maximum": None,
            "integer": False, "optional": False, "nonzero": bool(row["nonzero"])}


def catalog():
    registry = {formula["id"]: formula for formula in load_registry()["formulas"]}
    scores = []
    for name in FORMULA_IDS:
        formula = registry[name]
        scores.append({"id": name, "name": formula["name"], "measures": formula.get("measures", ""), "use": formula.get("use", ""),
                       "source_url": formula["source_url"], "execution_note": " ".join(SPECS[name]["notes"]),
                       "fields": [_field(row) for row in SPECS[name]["fields"]]})
    digest = hashlib.sha256(tests_revision().encode() + json.dumps(scores, sort_keys=True).encode() + Path(__file__).read_bytes() + (Path(__file__).parents[1] / "calculators/registry.json").read_bytes())
    return {"revision": digest.hexdigest(), "scores": scores, "clinical_status": "CLINICALLY_PENDING"}


def calculate_request(payload):
    if not isinstance(payload, dict):
        raise ValueError("request must be an object")
    current = catalog()
    if payload.get("revision") != current["revision"]:
        raise ValueError("Formula catalog changed; reload the form")
    name = payload.get("score_id")
    if not isinstance(name, str) or name not in FORMULA_IDS:
        raise ValueError("Unsupported direct formula")
    values = payload.get("values")
    spec = SPECS[name]
    if not isinstance(values, dict) or set(values) != set(spec["keys"]):
        raise ValueError("values must contain exactly: " + ", ".join(spec["keys"]))
    inputs = {}
    for key in spec["keys"]:
        row, value = spec["by_key"][key], values[key]
        if row["kind"] == "choice":
            if type(value) is not str or value not in row["options"]:
                raise ValueError(f"{key} must be one of: " + ", ".join(row["options"]))
            inputs[key] = value
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError(f"{key}: finite number required")
        inputs[key] = finite_number(key, value)
        if row["nonzero"] and inputs[key] == 0:
            raise ValueError(f"{key} must not be zero")
    if spec.get("validate"):
        spec["validate"](inputs)
    value, unit = spec["compute"](inputs)
    result = {"id": name, "status": "complete", "value": value, "unit": unit, "notes": list(spec["notes"]),
              "warning": "Derived arithmetic result from the values entered, not a laboratory measurement; plausibility and interpretation are not evaluated."}
    if spec.get("intermediate"):
        result["intermediate"] = spec["intermediate"](inputs)
    json.dumps(result, allow_nan=False)
    return {"score_id": name, "inputs": inputs, "result": result, "revision": current["revision"], "clinical_status": "CLINICALLY_PENDING"}
