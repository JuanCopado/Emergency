"""Direct-answer contract for the formulas already connected to TESTS. No formula, unit rule or input contract is defined here:
the inputs come from therapeutic_test_calculations.SPECS and the arithmetic from clinical_calculator, both unchanged.

The physician types the values and sees them before the engine is asked; a result is always a derived arithmetic value.
"""
import hashlib
import json
import math
from pathlib import Path

from clinical_calculator import load_registry
from pediatric_numbers import finite_number
from therapeutic_test_calculations import SPECS, revision as tests_revision

# Subset offered to FAST. The legacy MELD-Na path needs an explicit acknowledgement and stays in TESTS only.
FORMULA_IDS = ("anion-gap", "albumin-corrected-anion-gap", "delta-ratio", "corrected-sodium-glucose", "calculated-osmolality",
               "effective-osmolality", "corrected-calcium", "winter-pco2", "cockcroft-gault", "ckd-epi-2021", "qtc-bazett",
               "qtc-fridericia", "pao2-fio2", "aa-gradient", "free-water-deficit", "bedside-schwartz")
assert all(name in SPECS for name in FORMULA_IDS)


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
    digest = hashlib.sha256(tests_revision().encode() + json.dumps(scores, sort_keys=True).encode() + Path(__file__).read_bytes())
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
