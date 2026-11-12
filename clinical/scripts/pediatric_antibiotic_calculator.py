#!/usr/bin/env python3
"""Syndrome-specific pediatric antibiotic dose calculator.

Selection must occur upstream from the relevant syndrome/guideline.
This tool performs arithmetic only and never substitutes a dose from another syndrome.
"""

import json
from pathlib import Path
from pediatric_numbers import positive, finite_result, finite_number

ROOT = Path(__file__).parents[1]
DEFAULT_REGISTRY = ROOT / "qa" / "pediatric-antibiotics.json"

def load_registry(path=DEFAULT_REGISTRY):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return {x["id"]: x for x in data["entries"]}

FINAL_DOSE_UNITS = {
    "mg/kg": "mg por toma",
    "mg/kg piperacillin component": "mg de piperacilina por toma",
}


def final_dose_unit(item):
    unit = item.get("dose_unit")
    if unit not in FINAL_DOSE_UNITS:
        raise ValueError(f"unsupported weight-based antibiotic dose unit: {unit}")
    return FINAL_DOSE_UNITS[unit]


PYELONEPHRITIS_CEFTRIAXONE = "pyelonephritis-ceftriaxone"


MENINGITIS_VANCOMYCIN = "meningitis-vancomycin-pneumococcal-risk"
NEONATAL_CEFTRIAXONE = "sepsis-newborn-community-ceftriaxone"


def whole_number(label, value):
    number = finite_number(label, value)
    if not number.is_integer() or number < 0:
        raise ValueError(f"{label}: introduce un entero no negativo")
    return int(number)


def check_neonatal_ceftriaxone(postnatal_days, corrected_weeks, corrected_extra_days, receiving_iv_calcium):
    days = whole_number("Edad posnatal", postnatal_days)
    if days >= 28:
        raise ValueError("La pauta neonatal requiere una edad posnatal inferior a 28 días")
    weeks = whole_number("Semanas corregidas", corrected_weeks)
    extra = whole_number("Días adicionales", corrected_extra_days)
    if extra > 6:
        raise ValueError("Días adicionales: introduce un valor de 0 a 6")
    if (weeks, extra) <= (40, 0):
        raise ValueError("La edad gestacional corregida debe superar 40 semanas exactas")
    if receiving_iv_calcium is not False:
        raise ValueError("Se requiere confirmar la ausencia de perfusión IV de calcio en curso")


def ceftriaxone_band(age_months, weight):
    if age_months is None:
        raise ValueError("Se requiere la edad en meses cumplidos")
    months = finite_number("age_months", age_months)
    if not months.is_integer() or not 3 <= months < 192:
        raise ValueError("Edad fuera de pauta: introducir de 3 a 191 meses cumplidos")
    if months >= 144:
        return "fixed"
    if months >= 108 and weight == 50:
        raise ValueError("A los 9–11 años y 50 kg coinciden dos bandas de NG111. Requiere revisión clínica.")
    if weight <= 50:
        return "weight"
    if months >= 108:
        return "fixed"
    raise ValueError("Peso superior a 50 kg antes de los 9 años: NG111 no define una banda pediátrica")


@finite_result
def calculate(entry_id, weight_kg, path=DEFAULT_REGISTRY, *, age_months=None, postnatal_days=None,
              corrected_weeks=None, corrected_extra_days=None, receiving_iv_calcium=None):
    weight = positive("weight_kg", weight_kg)
    item = load_registry(path).get(entry_id)
    if not item:
        raise ValueError(f"unknown antibiotic entry: {entry_id}")
    if item.get("dose_automation") is False or item.get("status") in {"agent_verified_dose_external", "source_verified_selection_dose_external"}:
        raise ValueError(f"{entry_id}: agent is verified but pediatric dose remains delegated to an external dose source")
    result = {
        "id": entry_id,
        "syndrome": item.get("syndrome"),
        "drug": item.get("drug"),
        "weight_kg": weight,
        "route": item.get("route"),
        "frequency": item.get("frequency"),
    }
    if entry_id == MENINGITIS_VANCOMYCIN:
        if whole_number("Edad posnatal", postnatal_days) <= 90:
            raise ValueError("Hasta los 90 días inclusive, la vancomicina requiere una pauta individualizada.")
    if entry_id == NEONATAL_CEFTRIAXONE:
        check_neonatal_ceftriaxone(postnatal_days, corrected_weeks, corrected_extra_days, receiving_iv_calcium)
    if entry_id == PYELONEPHRITIS_CEFTRIAXONE:
        band = ceftriaxone_band(age_months, weight)
        result["age_months"] = age_months
        result["dose_band"] = band
        if band == "fixed":
            result["dose_range"] = list(item["fixed_dose_range_mg"])
            result["dose_unit"] = final_dose_unit(item)
            return result
    if item.get("dose_per_kg") is not None:
        dose = positive("calculated dose", positive("dose_per_kg", item["dose_per_kg"]) * weight)
        if item.get("max_dose") is not None:
            dose = min(dose, positive("max_dose", item["max_dose"]))
        result["dose"] = dose
        result["dose_unit"] = final_dose_unit(item)
        conc = item.get("source_concentration_per_ml")
        if conc is not None:
            result["volume_ml"] = dose / positive("source_concentration_per_ml", conc)
        return result
    if item.get("dose_per_kg_min") is not None and item.get("dose_per_kg_max") is not None:
        low = positive("calculated dose", positive("dose_per_kg_min", item["dose_per_kg_min"]) * weight)
        high = positive("calculated dose", positive("dose_per_kg_max", item["dose_per_kg_max"]) * weight)
        if item.get("max_dose") is not None:
            cap = positive("max_dose", item["max_dose"])
            low = min(low, cap)
            high = min(high, cap)
        result["dose_range"] = [low, high]
        result["dose_unit"] = final_dose_unit(item)
        return result
    raise ValueError(f"{entry_id}: no arithmetic dose stored")

if __name__ == "__main__":
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument("entry_id")
    p.add_argument("weight_kg", type=float)
    p.add_argument("--registry", default=str(DEFAULT_REGISTRY))
    p.add_argument("--age-months", type=int)
    p.add_argument("--postnatal-days", type=int)
    p.add_argument("--corrected-weeks", type=int)
    p.add_argument("--corrected-extra-days", type=int)
    p.add_argument("--receiving-iv-calcium", action=argparse.BooleanOptionalAction, default=None)
    args=p.parse_args()
    print(json.dumps(calculate(args.entry_id,args.weight_kg,args.registry,age_months=args.age_months,
                               postnatal_days=args.postnatal_days, corrected_weeks=args.corrected_weeks,
                               corrected_extra_days=args.corrected_extra_days, receiving_iv_calcium=args.receiving_iv_calcium), indent=2))
