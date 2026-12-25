"""Thin API boundary for the existing pediatric outpatient calculator."""
from copy import deepcopy
import hashlib
import json
from clinical_numeric_input import structured_number
from pediatric_catalog import build_catalog
from pediatric_outpatient_calculator import calculate, MedicationSafetyStop


PATIENT_UNITS = {'age_months': 'months', 'actual_weight_kg': 'kg', 'ideal_weight_kg': 'kg',
                 'adjusted_weight_kg': 'kg', 'egfr_mL_min': 'mL/min'}
SELECTED_UNITS = {'selected_dose_per_kg': 'mg/kg', 'selected_duration_days': 'days',
                  'selected_volume_ml': 'mL'}
PRODUCT_UNITS = {'concentration_mg_per_ml': 'mg/mL', 'mg_per_drop': 'mg/drop',
                 'drops_per_ml': 'drops/mL'}


def _decode_fields(target, units, prefix, provenance, zero=False):
    for field, unit in units.items():
        value = target.get(field)
        if isinstance(value, str):
            raise ValueError(f'{prefix}.{field}: numeric text requires structured decimal')
        if not isinstance(value, dict):
            continue
        weight = unit == 'kg'
        target[field] = structured_number(value, unit=unit, minimum=1 if weight else 0,
                                         maximum=180 if weight else None,
                                         exclusive_minimum=not weight and not zero)
        provenance[f'{prefix}.{field}'] = deepcopy(value)


def _numeric_payload(payload):
    normalized, provenance = deepcopy(payload), {}
    patient = normalized.get('patient')
    if isinstance(patient, dict):
        _decode_fields(patient, PATIENT_UNITS, 'patient', provenance, zero=True)
    product = normalized.get('product')
    if isinstance(product, dict):
        _decode_fields(product, PRODUCT_UNITS, 'product', provenance)
    _decode_fields(normalized, SELECTED_UNITS, 'selection', provenance)
    return normalized, provenance


def calculate_request(payload):
    if not isinstance(payload, dict):
        raise ValueError('request must be an object')
    if payload.get('source_revision') != build_catalog()['source_revision']:
        raise ValueError('Pediatric catalog changed; rebuild/reload the frontend before calculating')
    if not isinstance(payload.get('regimen_id'), str):
        raise ValueError('regimen_id must be a string')
    patient = payload.get('patient')
    if not isinstance(patient, dict):
        raise ValueError('patient must be an object')
    for field in ('allergies', 'active_medications'):
        if field in patient and (not isinstance(patient[field], list) or
                                any(not isinstance(x, (str, dict)) for x in patient[field])):
            raise ValueError(f'{field} must be a list of names or structured records')
    payload, provenance = _numeric_payload(payload)
    patient = payload['patient']
    try:
        result = calculate(payload['regimen_id'], patient, payload.get('product'),
                           selected_dose_per_kg=payload.get('selected_dose_per_kg'),
                           selected_duration_days=payload.get('selected_duration_days'),
                           selected_volume_ml=payload.get('selected_volume_ml'))
        if provenance:
            result['numeric_input_revision'] = hashlib.sha256(json.dumps(provenance, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode('utf-8')).hexdigest()
        from pediatric_result_exporter import build_report
        return {'blocked': False, 'result': result, 'safety': result['medication_safety'],
                'export_report': build_report(payload, result, provenance)}
    except MedicationSafetyStop as exc:
        return {'blocked': True, 'safety': exc.alert_result}
