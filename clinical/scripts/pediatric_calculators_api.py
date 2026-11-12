"""Browser adapter for the existing pediatric engines."""
from importlib import import_module
from inspect import Parameter, signature

from pediatric_numbers import finite_number

# Only explicitly listed operations can be invoked by the client.
ENGINES = {
    "antibiotic": ("Antibióticos", "pediatric_antibiotic_calculator", "calculate"),
    "bolus": ("Bolos de medicación", "pediatric_bolus_calculator", "calculate calculate_with_selected_concentration"),
    "pump": ("Bombas de infusión", "pediatric_pump_table", "pump_table"),
    "fluid": ("Fluidoterapia", "pediatric_fluid_calculator", "maintenance_ml_day maintenance_ml_h shock_bolus ors_rehydration dehydration_deficit_ml generic_deficit_48h_plan gastroenteritis_iv_deficit hypernatremia_deficit_rate symptomatic_hyponatremia_bolus"),
    "emergency": ("Medicación de urgencias", "pediatric_emergency_calculator", "weight_based_total volume_for_dose infusion_per_kg_min_ml_h infusion_per_kg_hour_ml_h fluid_bolus_ml maintenance_ml_day maintenance_ml_h gastroenteritis_deficit_ml"),
    "burn": ("Quemaduras", "pediatric_burn_calculator", "burn_plan"),
    "blood": ("Hemoderivados", "pediatric_blood_product_calculator", "trauma_rbc_ml stable_rbc_ml stable_rbc_rate_ml_h platelets_ml ffp_range_ml cryoprecipitate_range_ml noncritical_component_rate_range_ml_h"),
    "dka": ("Cetoacidosis diabética", "pediatric_dka_calculator", "corrected_sodium insulin_ml_h cerebral_injury_rescue"),
    "hypertension": ("Hipertensión", "pediatric_hypertension_calculator", "labetalol_ml_h hydralazine_ml_h"),
    "respiratory": ("Soporte respiratorio", "pediatric_respiratory_support", "hfno_flow_l_min ventilation_rate_reference"),
}


def fields_for(module, function):
    fields = []
    for name, param in signature(function).parameters.items():
        if name == "path":
            continue  # Registry paths are server-owned.
        field = {"name": name, "kind": "number", "required": param.default is Parameter.empty}
        if param.default is not Parameter.empty:
            field["default"] = param.default
        if name in ("entry_id", "drug"):
            entries = module.load_registry()
            if function.__name__ == "calculate_with_selected_concentration":
                entries = {key: item for key, item in entries.items()
                           if not module.excludes_volume_conversion(
                               item.get("fixed_dose_unit") or item.get("dose_unit"))}
            field.update(kind="choice", options=sorted(entries))
        elif name in ("had_shock", "shocked", "receiving_iv_calcium"):
            field["kind"] = "boolean"
        if name == "age_months" and module.__name__ == "pediatric_antibiotic_calculator":
            field["required_for_entry"] = module.PYELONEPHRITIS_CEFTRIAXONE
        if name in ("postnatal_days", "corrected_weeks", "corrected_extra_days", "receiving_iv_calcium"):
            field["required_for_entry"] = module.NEONATAL_CEFTRIAXONE
        if name == "postnatal_days":
            field["required_for_entries"] = [module.NEONATAL_CEFTRIAXONE, module.MENINGITIS_VANCOMYCIN]
        fields.append(field)
    return fields


def catalog():
    result = []
    for key, (label, module_name, operations) in ENGINES.items():
        module = import_module(module_name)
        result.append({"id": key, "label": label, "operations": [
            {"name": name, "fields": fields_for(module, getattr(module, name))}
            for name in operations.split()
        ]})
    return result


def calculate_request(payload):
    engine = payload.get("calculator")
    operation = payload.get("operation")
    values = payload.get("inputs")
    if not isinstance(engine, str) or engine not in ENGINES or not isinstance(values, dict):
        raise ValueError("Calculadora o entradas no válidas")
    _, module_name, operations = ENGINES[engine]
    if operation not in operations.split():
        raise ValueError("Operación desconocida")
    module = import_module(module_name)
    function = getattr(module, operation)
    fields = fields_for(module, function)
    if values.keys() - {field["name"] for field in fields}:
        raise ValueError("Campo desconocido")
    for field in fields:
        name = field["name"]
        if name not in values:
            if field["required"]:
                raise ValueError(f"Falta {name}")
            continue
        value = values[name]
        if field["kind"] == "number":
            finite_number(name, value)
        elif field["kind"] == "choice" and value not in field["options"]:
            raise ValueError(f"Opción no válida: {name}")
        elif field["kind"] == "boolean" and not isinstance(value, bool):
            raise ValueError(f"Valor no válido: {name}")
    return {"result": function(**values)}
