"""Source-bound calculations and faithful exports for acute medication workflows."""
import base64
import hashlib
import json
import re
import tempfile
from acid_base_hyperglycemia import calculate as hyperglycemia_calculate
from copy import deepcopy
from pathlib import Path
from clinical_numeric_input import structured_number

from acute_medication_contracts import (
    regimens, JBDS02_DOSE_ADVICE, JBDS02_ADVICE_PREFIX, JBDS06_WEIGHT_ADVICE, JBDS06_ADVICE_PREFIX,
    JBDS06_BAND_ADVICE, JBDS06_BAND_PREFIX, JBDS06_BAND_CONDITION,
)
from clinical_note_exporter import export_sections_pdf, export_sections_docx
from pediatric_numbers import finite_tree, finite_number, finite_result
import acute_reviewed_status
import acute_reviewed_anaphylaxis
import acute_reviewed_reversal

ROOT = Path(__file__).resolve().parents[1]
REVIEWED_WORKFLOWS = {
    'status': acute_reviewed_status,
    'anaphylaxis': acute_reviewed_anaphylaxis,
    'reversal': acute_reviewed_reversal,
}


def _section(bundle, module):
    content = (ROOT / 'modules' / bundle).read_text(encoding='utf-8')
    preamble = content.split('\n## ', 1)[0]
    marker = '\n## ' + module + '\n'
    if marker not in content:
        raise ValueError('Canonical module missing: ' + module)
    body = content.split(marker, 1)[1].split('\n## ', 1)[0].strip()
    return preamble, body


def _insulin_source_projection(body):
    """Replace superseded preparation with verbatim canonical safety extracts.

    The complete module stays unchanged on disk. Bind omitted paragraphs by hash
    so an edit there also invalidates prior calculations and confirmed exports.
    """
    bindings = (
        ('- For DKA or mixed DKA/HHS, use soluble/regular insulin IV',
         '- **Retained from the pre-existing DKA insulin line (preparation sentence excluded; wording otherwise verbatim):**',
         'A practical pump preparation is 100 units in a final volume of 100 mL compatible 0.9% saline = 1 unit/mL: the numeric units/h equals mL/h. '),
        ('- **Execution-isolation discrepancy (pending coordinator action):**',
         '- **Retained execution-isolation warning (wording verbatim):**', None),
        ('- **Source discrepancy (pre-existing line unchanged; owner decision required):** **Insulin — preserved unverified pump example:**',
         '- **Retained from the unverified pump example (preparation sentence excluded; wording otherwise verbatim):**', None),
    )
    lines = body.splitlines()
    omitted = []
    replacements = {}
    for old_prefix, retained_prefix, excluded_sentence in bindings:
        old = [line for line in lines if line.startswith(old_prefix)]
        retained = [line for line in lines if line.startswith(retained_prefix)]
        if len(old) != 1 or len(retained) != 1:
            raise ValueError('Canonical insulin preparation changed; reconcile source projection')
        if excluded_sentence is not None:
            if old[0].count(excluded_sentence) != 1:
                raise ValueError('Canonical insulin preparation sentence changed; reconcile source projection')
            expected = old[0][2:].replace(excluded_sentence, '', 1)
        elif old_prefix.startswith('- **Execution-isolation'):
            expected = old[0].rsplit('. ', 1)[1]
        else:
            expected = old[0].split('. ', 1)[1]
        if retained[0] != retained_prefix + ' ' + expected:
            raise ValueError('Canonical retained insulin wording changed; reconcile source projection')
        omitted.append(old[0])
        replacements[old[0]] = retained[0]
    verification_label = '**preparation not verified for execution**'
    label_line = '- **Retained verification label from the unverified pump example (wording verbatim):** ' + verification_label
    if verification_label not in omitted[-1] or lines.count(label_line) != 1:
        raise ValueError('Canonical insulin verification label changed; reconcile source projection')
    projected = [replacements.get(line, line) for line in lines if line not in replacements.values()]
    return '\n'.join(projected), {
        'kind': 'canonical_excerpts',
        'reason': 'Owner decision 2026-12-21: JBDS preparation; superseded preparation and governance remain in the canonical file; safety extracts replace them verbatim. Mixed JBDS and C24 paragraphs remain visible in full.',
        'full_body_sha256': hashlib.sha256(body.encode('utf-8')).hexdigest(),
        'omitted_paragraph_sha256': [hashlib.sha256(line.encode('utf-8')).hexdigest() for line in omitted],
    }


def _insulin_advice_reference(body):
    """Bind both source conditions; render them only in the applicable result.

    The projection's full-body hash still binds the complete canonical section.
    Neither the reference lines nor their unit discrepancy are dose algorithms.
    """
    lines = body.splitlines()
    for advice in JBDS02_DOSE_ADVICE:
        line = JBDS02_ADVICE_PREFIX + advice
        if lines.count(line) != 1:
            raise ValueError('Canonical JBDS 02 dose advice changed; reconcile contract')
        lines.remove(line)
    return '\n'.join(lines)


def _insulin_hhs_advice_reference(body):
    """Bind both HHS source grounds and activation, outside unconditional prose."""
    lines = body.splitlines()
    bindings = ([JBDS06_ADVICE_PREFIX + advice for advice in JBDS06_WEIGHT_ADVICE]
                + [JBDS06_BAND_PREFIX + advice for advice in JBDS06_BAND_ADVICE]
                + [JBDS06_BAND_CONDITION])
    for line in bindings:
        if lines.count(line) != 1:
            raise ValueError('Canonical JBDS 06 weight advice changed; reconcile contract')
        lines.remove(line)
    return '\n'.join(lines)


def _insulin_hhs_weight_warnings(weight):
    """Continuous boundary below the next printed, unstarred band (60-69)."""
    if 50 <= weight < 60:
        return {'warnings': list(JBDS06_BAND_ADVICE)}
    if weight < 50 or weight > 140:
        return {'warnings': list(JBDS06_WEIGHT_ADVICE)}
    return {}


def _insulin_dose_warnings(row, dose, inputs):
    if row['id'] in ('insulin-dka', 'insulin-mixed') and dose > 15:
        return {'warnings': list(JBDS02_DOSE_ADVICE)}
    if row['id'] == 'insulin-hhs':
        return _insulin_hhs_weight_warnings(inputs['weight_kg'])
    return {}


def _contract_source(row):
    """Canonical section for a contract; insulin contracts get the projection."""
    preamble, body = _section(row['bundle'], row['module'])
    if row['model'] != 'insulin':
        return preamble, body, {}
    body, projection = _insulin_source_projection(body)
    body = _insulin_advice_reference(body)
    body = _insulin_hhs_advice_reference(body)
    return preamble, body, {'projection': projection}


def catalog():
    evidence = json.loads((ROOT / 'references/evidence-registry.json').read_text(encoding='utf-8'))['modules']
    localization = json.loads((ROOT / 'qa/localization-portugal-azores.json').read_text(encoding='utf-8'))['items']
    acceptance_path = ROOT / 'references/acute-contract-owner-acceptance-2026-11-16.json'
    acceptance = json.loads(acceptance_path.read_text(encoding='utf-8'))
    rows = []
    contracts = regimens()
    reviewed_ids = {row['id'] for row in contracts if row.get('reviewed_workflow')}
    if reviewed_ids != set(acceptance['contract_ids']):
        raise ValueError('Reviewed release does not match the owner acceptance scope')
    for row in contracts:
        fields = {item['key']: item for item in row['fields']}
        if len(fields) != len(row['fields']):
            raise ValueError('Duplicate input field in contract: ' + row['id'])
        for item in row['fields']:
            condition = item.get('required_if')
            if condition is not None:
                driver = fields.get(condition.get('key')) if isinstance(condition, dict) else None
                if (not driver or driver['kind'] != 'choice' or driver.get('required_if')
                        or condition.get('equals') not in driver['options']
                        or set(condition) != {'key', 'equals'}):
                    raise ValueError('Invalid conditional input in contract: ' + row['id'])
        preamble, body, projected = _contract_source(row)
        for anchor in row['anchors']:
            if anchor not in body:
                raise ValueError('Canonical source changed; reconcile contract: ' + row['id'])
        local = next((x for x in localization if x['drug'] == row.get('localization_drug')), None)
        if row.get('product_anchor') and (local is None or row['product_anchor'] not in local['product_strength']):
            raise ValueError('Canonical product reference changed; reconcile contract: ' + row['id'])
        source = {'module': row['module'], 'path': 'clinical/modules/' + row['bundle'],
                  'preamble': preamble, 'body': body, 'evidence': evidence[row['module']], 'localization': local}
        source.update(projected)
        if row.get('reviewed_workflow'):
            if row['reviewed_workflow'] not in REVIEWED_WORKFLOWS:
                raise ValueError('Unknown reviewed workflow')
            if row['id'] not in acceptance['contract_ids'] or row.get('block_reason'):
                raise ValueError('Reviewed contract acceptance or release mismatch')
            reference = ROOT / row['review_reference']
            if reference.resolve().parent != (ROOT / 'references').resolve():
                raise ValueError('Review reference must be a canonical reference file')
            source['contract_review'] = {
                'path': 'clinical/' + row['review_reference'],
                'body': reference.read_text(encoding='utf-8'),
                'sha256': hashlib.sha256(reference.read_bytes()).hexdigest(),
                'owner_acceptance': acceptance,
            }
        rows.append({**row, 'source': source})
    serialized = json.dumps(rows, ensure_ascii=False, sort_keys=True, allow_nan=False).encode('utf-8')
    # A change in an imported calculation must invalidate snapshots and exports too.
    implementation = [Path(__file__), Path(__file__).with_name('acute_medication_contracts.py'),
                      Path(__file__).with_name('acid_base_hyperglycemia.py'),
                      Path(__file__).with_name('pediatric_numbers.py')]
    implementation.extend(Path(module.__file__) for module in REVIEWED_WORKFLOWS.values())
    for module in REVIEWED_WORKFLOWS.values():
        implementation.extend(Path(p) for p in getattr(module, 'IMPLEMENTATION_FILES', []))
    digest = hashlib.sha256(serialized)
    for path in sorted(set(implementation)):
        digest.update(path.name.encode('utf-8'))
        digest.update(path.read_bytes())
    revision = digest.hexdigest()
    return {'source_revision': revision, 'clinical_status': 'CLINICALLY_PENDING', 'regimens': rows}


def _alert(code, message):
    return {'severity': 'STOP', 'code': code, 'message': message}


def _is_finite(value):
    try:
        finite_number('value', value)
    except ValueError:
        return False
    return True


def _field_active(field, inputs):
    condition = field.get('required_if')
    return condition is None or inputs.get(condition['key']) == condition['equals']


def _validate(row, inputs):
    if not isinstance(inputs, dict):
        raise ValueError('inputs must be an object')
    unknown = set(inputs) - {f['key'] for f in row['fields']}
    if unknown:
        raise ValueError('Unsupported inputs: ' + ', '.join(sorted(unknown)))
    alerts = []
    for f in row['fields']:
        key, kind = f['key'], f['kind']
        value = inputs.get(key)
        if not _field_active(f, inputs):
            if value is not None:
                alerts.append(_alert(key, 'Dato no aplicable al modo seleccionado: ' + f['label'] + '. Retirar el valor anterior.'))
            continue
        invalid = value is None
        if kind == 'boolean':
            invalid |= type(value) is not bool
        elif kind == 'number':
            invalid |= type(value) not in (int, float) or not _is_finite(value)
            if not invalid:
                invalid |= f.get('positive', False) and value <= 0
                invalid |= 'minimum' in f and value < f['minimum']
                invalid |= 'maximum' in f and value > f['maximum']
                invalid |= 'exclusive_minimum' in f and value <= f['exclusive_minimum']
                invalid |= 'exclusive_maximum' in f and value >= f['exclusive_maximum']
                invalid |= f.get('integer', False) and value != int(value)
        elif kind == 'choice':
            invalid |= not isinstance(value, str) or value not in f['options']
        if 'expected' in f:
            invalid |= value != f['expected']
        if invalid:
            rule = ('; valor requerido: ' + str(f['expected'])) if 'expected' in f else ''
            alerts.append(_alert(key, 'Revisar ' + f['label'] + rule + '. No se cumple el contrato de esta pauta.'))
    if not alerts and row.get('sodium_correction'):
        ceiling = 8 if inputs['high_ods_risk'] or inputs['correction_window'] == 'subsequent24' else 10
        if inputs['sodium_current_mmol_l'] - inputs['sodium_start_mmol_l'] >= ceiling:
            alerts.append(_alert('sodium_correction', 'Límite de corrección alcanzado: no calcular otro bolo; revisión urgente de trayectoria y plan de parada/relowering.'))
    if row.get('block_reason'):
        alerts.append(_alert('CLINICAL_REVIEW_REQUIRED', row['block_reason']))
    if not alerts and row.get('reviewed_workflow'):
        module = REVIEWED_WORKFLOWS[row['reviewed_workflow']]
        alerts.extend(_alert(code, message) for code, message in module.validation_errors(row, inputs))
    if not alerts and row['model'] == 'adrenaline_im' and inputs['prior_im_doses'] == 1 and inputs['elapsed_min'] < 5:
        alerts.append(_alert('repeat_interval', 'Reevaluar; no se cumple el intervalo de 5 min de esta pauta IM.'))
    return alerts


@finite_result
def _calculate(row, inputs):
    if row.get('reviewed_workflow'):
        module = REVIEWED_WORKFLOWS[row['reviewed_workflow']]
        values = module.calculate(row, inputs)
        result = {
            'indication': row['label'], 'drug': row['drug'], 'route': row['route'],
            'dose': None, 'dose_unit': None, 'concentration': None, 'components': None,
            'withdrawal_ml': None, 'administration_volume_ml': None, 'pump_ml_h': None,
            'duration_min': None, 'amount_per_hour': None, 'amount_per_hour_unit': None,
            'maximum': row.get('maximum'), 'preparation': row.get('preparation'),
            'compatibility': row.get('compatibility'), 'stability': row.get('stability'),
            'administration': row.get('administration'), 'limitations': row.get('limitations', []),
            'result_kind': 'calculation', 'decision_support': None, 'next_actions': [],
            **values,
            'monitoring_and_warnings': row['source']['body'],
            'clinical_status': 'CLINICALLY_PENDING',
            'review_status': 'OWNER_VALIDATED_2026_11_16',
            'source': row['source'],
        }
        if result['result_kind'] == 'decision_support':
            if any(result.get(k) is not None for k in ('dose', 'dose_unit', 'withdrawal_ml', 'administration_volume_ml', 'pump_ml_h',
                                                  'components', 'concentration', 'duration_min', 'amount_per_hour',
                                                  'amount_per_hour_unit', 'maximum')):
                raise ValueError('A decision-support-only flow cannot silently issue a medication calculation')
        return result
    dose = row['dose']
    pump = None
    components = row.get('components')
    if row['model'] == 'weight_volume':
        dose *= inputs['weight_kg']
    if row['model'] == 'weight':
        coefficient = inputs[row['coefficient_field']] if row.get('coefficient_field') else row['dose']
        dose = min(coefficient * inputs['weight_kg'], row['maximum']['value'])
    if row['model'] == 'andexanet':
        high = inputs['last_dose_hours'] < 8 and inputs['last_dose_mg'] > row['threshold_mg']
        dose, rate = (800, 8) if high else (400, 4)
        components = {'bolus_mg': dose, 'infusion_mg_min': rate, 'infusion_duration_min': 120, 'infusion_total_mg': rate * 120}
    if row['model'] == 'ufh':
        dose = min(inputs['recent_ufh_units'] / 100, row['maximum']['value'])
    if row['model'] == 'enoxaparin':
        dose = min(dose * inputs['enoxaparin_mg'], row['maximum']['value'])
    if row['model'] in ('ufh', 'enoxaparin') and dose <= 0:
        raise ValueError('calculated protamine dose must remain positive')
    if row['model'] == 'insulin':
        reference = hyperglycemia_calculate({'weight_kg': inputs['weight_kg'],
            'insulin_concentration_units_ml': inputs['concentration']})['insulin_infusion_reference']
        dose = reference[row['insulin_key'] + '_units_h']
        pump = reference[row['insulin_key'] + '_ml_h']
    duration = row.get('duration_min', inputs.get('duration_min'))
    concentration = row.get('concentration')
    withdrawal = dose / concentration['value'] if concentration and concentration['role'] == 'stock' else None
    result = {'indication': row['label'], 'drug': row['drug'], 'route': row['route'],
            'dose': dose, 'dose_unit': row['dose_unit'], 'concentration': concentration, 'components': components,
            'withdrawal_ml': withdrawal, 'administration_volume_ml': dose if row['model'] in ('volume', 'weight_volume') else dose / 1000 / concentration['value'] if row['model'] == 'adrenaline_im' else None, 'pump_ml_h': pump,
            'duration_min': duration, 'amount_per_hour': dose * 60 / duration if duration else None,
            'amount_per_hour_unit': row['dose_unit'] + '/h' if duration else None,
            'correction_ceiling_mmol_l': (8 if inputs['high_ods_risk'] or inputs['correction_window'] == 'subsequent24' else 10) if row.get('sodium_correction') else None,
            'maximum': row['maximum'], 'preparation': row['preparation'],
            'compatibility': row['compatibility'], 'stability': row['stability'],
            'administration': row['administration'],
            'monitoring_and_warnings': row['source']['body'],
            'limitations': row['limitations'], 'clinical_status': 'CLINICALLY_PENDING',
            'review_status': 'CLINICAL_REVIEW_REQUIRED', 'source': row['source']}
    result.update(_insulin_dose_warnings(row, dose, inputs))
    return result


_SOURCE_PROSE = {'monitoring_and_warnings', 'source.body', 'source.preamble', 'source.contract_review.body'}
_STRONG = re.compile(r'(?<![\w*])\*\*(?=\S)([^*\r\n]+?)(?<!\s)\*\*(?!\*)')
_INLINE_LITERAL = re.compile(r'(`[^`\r\n]*`|\\.|(?<=\]\()[^\s]+|https?://[^\s<>]+)')


def _report_prose(source):
    """Render the source's simple prose syntax; keep unsupported markup verbatim."""
    lines = []
    fence = ''
    for line in source.splitlines(keepends=True):
        marker = re.match(r'^ {0,3}(`{3,}|~{3,})', line)
        if fence:
            if marker and marker[1].startswith(fence) and not line[marker.end():].strip():
                fence = ''
        elif marker:
            fence = marker[1]
        elif not line.startswith(('    ', '\t', '>')) and '***' not in line:
            line = re.sub(r'^( {0,3})#{1,6}[ \t]+', r'\1', line)
            line = re.sub(r'^( {0,3})[-*][ \t]+(?=\S)', r'\1• ', line)
            # Code, escapes and reference targets retain their source spelling.
            parts = _INLINE_LITERAL.split(line)
            line = ''.join(part if index % 2 else _STRONG.sub(r'\1', part)
                           for index, part in enumerate(parts))
        lines.append(line)
    return ''.join(lines)


def _lines(value, prefix=''):
    if isinstance(value, dict) and value:
        return [line for k, v in value.items() for line in _lines(v, f'{prefix}.{k}' if prefix else k)]
    if isinstance(value, list) and value:
        return [line for i, v in enumerate(value) for line in _lines(v, f'{prefix}[{i}]')]
    if prefix in _SOURCE_PROSE and isinstance(value, str):
        value = _report_prose(value)
    return [prefix + ': ' + (value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, allow_nan=False))]


# Persisted in every report so the preview, print, JSON, PDF and DOCX carry the same language status; a label is not a translation.
REPORT_LANGUAGE_NOTICE = ('IDIOMA · LANGUAGE: original mixto ES/EN — encabezados en español, contenido clínico en el original inglés. '
                          'TRADUCCIÓN CLÍNICA PENDIENTE; no es una traducción. · Mixed ES/EN original: Spanish headings, clinical content '
                          'in the English source. CLINICAL TRANSLATION PENDING; not a translation.')


REPORT_RUNNING_HEADER = 'BORRADOR NO VALIDADO · Farmacología aguda · CLINICALLY_PENDING · no es una orden médica'

_CAPABILITY_LABELS = {'dose_and_time': 'dosis y tiempo', 'product_withdrawal': 'volumen a retirar del producto',
                      'pump_setting': 'velocidad de bomba', 'specialist_escalation': 'escalada especializada',
                      'anaesthetic_regimen': 'pauta anestésica'}

_RESULT_LABELS = {
    'calculation': [('indication', 'Indicación'), ('drug', 'Fármaco'), ('route', 'Vía'), ('dose', 'Dosis'),
                    ('components', 'Componentes y secuencia (no intercambiables)'),
                    ('correction_ceiling_mmol_l', 'Límite acumulado de corrección de Na (mmol/L; no objetivo)'),
                    ('concentration', 'Concentración y función'), ('withdrawal_ml', 'Volumen extraído del producto (mL)'),
                    ('administration_volume_ml', 'Volumen de administración (mL)'), ('pump_ml_h', 'Velocidad de bomba (mL/h)'),
                    ('duration_min', 'Duración (min)'), ('amount_per_hour', 'Cantidad por hora'), ('maximum', 'Máximo'),
                    ('preparation', 'Preparación / dilución'), ('compatibility', 'Compatibilidad'), ('stability', 'Estabilidad'),
                    ('administration', 'Administración')],
    'decision_support': [('indication', 'Situación evaluada'), ('drug', 'Fármaco'), ('route', 'Vía'),
                         ('decision_support', 'Orientación clínica')],
}
_REVIEW_LABELS = {'CLINICAL_REVIEW_REQUIRED': 'requiere revisión clínica', 'OWNER_VALIDATED_2026_11_16': 'validación del propietario registrada 16/11/2026, condicionada a los datos y controles de este caso'}
_ROLE_LABELS = {'stock': 'producto (no dilución final)', 'final': 'concentración final'}
_DECISION_LABELS = {'stage': 'Fase', 'refractory_status_supported_by_entered_state': 'Estatus refractario coherente con los datos introducidos',
                    'priority': 'Prioridad', 'current_state': 'Situación actual', 'previous_second_line_agent': 'Segunda línea ya administrada',
                    'resource_gaps': 'Carencias de recursos declaradas', 'anaesthetic_treatment_authorized': 'Tratamiento anestésico autorizado por este flujo'}
_DECISION_VALUES = {'refractory_status': 'estatus refractario', 'persistent_impaired_consciousness_requires_eeg': 'alteración de conciencia persistente: requiere EEG',
                    'urgent': 'urgente'}


def _number(value):
    """Exact value, without a spurious trailing .0; never rounded."""
    if isinstance(value, bool):
        return 'Sí' if value else 'No'
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def _decision_lines(value, row):
    """Structured decision support in clinical words; unknown keys keep their literal name rather than being dropped."""
    options = {}
    for f in row.get('fields', []):
        options.update(f.get('option_labels') or {})
    def word(v):
        if isinstance(v, list):
            return ', '.join(word(x) for x in v) if v else 'ninguna'
        if isinstance(v, str):
            return str(_DECISION_VALUES.get(v, options.get(v, v)))
        return _number(v)
    return [f'{_DECISION_LABELS.get(k, k)}: {word(v)}' for k, v in value.items()]


def _value(key, value, result):
    if key == 'dose':
        return f"{_number(value)} {result.get('dose_unit') or ''}".strip()
    if key == 'amount_per_hour':
        return f"{_number(value)} {result.get('amount_per_hour_unit') or ''}".strip()
    if isinstance(value, dict) and 'value' in value and 'unit' in value:
        role = _ROLE_LABELS.get(value.get('role'), value.get('role'))
        rest = [f'{k}: {_number(v)}' for k, v in value.items() if k not in ('value', 'unit', 'role') and v is not None]
        return ' · '.join([f"{_number(value['value'])} {value['unit']}", *([role] if role else []), *rest])
    if isinstance(value, dict):
        return ' · '.join(f'{k}: {_number(v)}' for k, v in value.items() if v is not None)
    if isinstance(value, list):
        return '\n'.join(_value(key, v, result) for v in value)
    return _number(value)


def _prose_paragraphs(text):
    """Split source prose at top-level bullets so long sources flow across A4 pages; text is unchanged."""
    parts, current = [], []
    for line in text.split('\n'):
        if line.startswith('• ') and current:
            parts.append('\n'.join(current))
            current = []
        current.append(line)
    if current:
        parts.append('\n'.join(current))
    return [p for p in parts if p.strip()] or [text]


def _empty(value):
    return value is None or value == [] or value == {} or value == ''


def _report_status(result, evidence):
    status = ['BORRADOR NO VALIDADO · No es una orden médica: el profesional verifica cada dato y decide.',
              f"Estado clínico: {result.get('clinical_status', 'CLINICALLY_PENDING')} · revisión: "
              f"{_REVIEW_LABELS.get(result.get('review_status'), result.get('review_status'))}.",
              'La validación funcional no constituye validación clínica prospectiva.',
              REPORT_LANGUAGE_NOTICE]
    if evidence.get('status'):
        status.append(f"Estado de la evidencia de la fuente: {evidence['status']} (cotejo de la referencia). "
                      'No equivale a aprobación de este cálculo ni del uso en este caso.')
    return status


def _report_case(row, inputs, result):
    fields_by_key = {f['key']: f for f in row.get('fields', [])}

    def shown(k, v):
        options = (fields_by_key.get(k) or {}).get('option_labels') or {}
        return str(options.get(v, v)) if isinstance(v, str) else _number(v)
    case = ['Pauta seleccionada: ' + ' · '.join(str(result[k]) for k in ('indication', 'drug', 'route') if not _empty(result.get(k)))]
    case += [f"{(fields_by_key.get(k) or {}).get('label', k)}: {shown(k, v)}" for k, v in inputs.items() if not _empty(v)]
    return case


def _report_outcome(row, result, fields):
    outcome = []
    for k, label in fields:
        v = result.get(k)
        if _empty(v):
            continue
        if k == 'decision_support' and isinstance(v, dict):
            outcome += _decision_lines(v, row)
        else:
            outcome.append(f'{label}: {_value(k, v, result)}')
    # Explicit scope of this output (C33): what the flow did and did not calculate is printed, never implied.
    if isinstance(result.get('treatment_calculated'), bool):
        outcome.append(f"Tratamiento calculado por este flujo: {_number(result['treatment_calculated'])}")
    if isinstance(result.get('capabilities'), dict) and result['capabilities']:
        outcome.append('Alcance de esta salida: ' + ' · '.join(
            f"{_CAPABILITY_LABELS.get(k, k.replace('_', ' '))}: {_number(v)}" for k, v in result['capabilities'].items()))
    return outcome


def _report_sources(source, evidence):
    refs = []
    if evidence.get('primary_source'):
        parts = []
        for x in (evidence['primary_source'], evidence.get('stored_version'), evidence.get('primary_source_url')):
            if x and str(x) not in parts:  # a version identical to the source name is not repeated
                parts.append(str(x))
        refs.append(' · '.join(parts))
    if evidence.get('last_checked'):
        refs.append(f"Última comprobación de la fuente: {evidence['last_checked']}")
    if source.get('module'):
        refs.append(f"Módulo canónico: {source['module']} ({source.get('path', '')})".replace(' ()', ''))
    local = source.get('localization') or {}
    local_bits = [str(local[k]) for k in ('status', 'product_strength', 'source') if local.get(k)]
    if local_bits:
        refs.append('Adaptación local: ' + ' · '.join(local_bits))
    return refs


def _report_audit(row, source, source_revision, snapshot):
    fingerprint = hashlib.sha256(json.dumps(snapshot, ensure_ascii=False, sort_keys=True, allow_nan=False).encode('utf-8')).hexdigest()
    audit = [f"Identificador de pauta: {row['id']}", f'Revisión de la fuente: {source_revision}',
             f'Huella SHA-256 del registro íntegro (entradas, resultado y fuente): {fingerprint}',
             'El registro íntegro, con todos los campos internos y la evidencia completa, está en la exportación JSON.',
             'El cuerpo de la fuente canónica es el texto de «Vigilancia y advertencias»; no se repite aquí.']
    if source.get('projection'):
        audit.append('Fuente presentada como extractos canónicos: la receta histórica sustituida y el metatexto de gobernanza se excluyen por la decisión del propietario del 21/12/2026; '
                     'las frases de seguridad se conservan literalmente y los párrafos mixtos JBDS/C24 permanecen íntegros. '
                     f"El archivo canónico {source['path']} los conserva; la proyección y sus huellas constan en el JSON.")
    if source.get('preamble'):
        audit.append('Preámbulo de la fuente (original en inglés):\n' + _report_prose(source['preamble']))
    review = source.get('contract_review') or {}
    if review.get('body'):
        audit.append(f"Revisión de la pauta y alcance de la aceptación: {review['path']} · SHA-256 {review['sha256']}. "
                     'Texto íntegro (original en inglés) en la exportación JSON; no se reproduce en este informe.')
    return audit


def _human_report(row, inputs, result, source_revision, snapshot):
    """Human clinical document plus an audit annex: no null fields, no technical keys and no duplicated source block.

    The full snapshot (inputs, result and source with every field) is unchanged in the JSON export; doses, units, guards
    and the calculated result are only rendered, never altered. monitoring_and_warnings is the source body, so the body is
    printed once and the annex points to it instead of repeating it.
    """
    kind = result.get('result_kind') or 'calculation'
    decision = kind == 'decision_support'
    source = result.get('source') or {}
    evidence = source.get('evidence') or {}
    heading = 'Farmacología aguda — apoyo de decisión' if decision else 'Farmacología aguda — cálculo condicionado'
    status = _report_status(result, evidence)
    case = _report_case(row, inputs, result)
    fields = [(k, l) for k, l in _RESULT_LABELS[kind] if not (k == 'correction_ceiling_mmol_l' and not row.get('sodium_correction'))]
    outcome = _report_outcome(row, result, fields)
    # A decision-support flow has no route by design: it is not listed as missing.
    missing = [label for k, label in fields if _empty(result.get(k)) and not (decision and k in ('drug', 'route'))]
    sections = [[heading, []], ['Estado del documento', status], ['Caso confirmado (datos introducidos)', case],
                ['Orientación clínica' if decision else 'Resultado', outcome]]
    if result.get('warnings'):
        sections.append(['Avisos del resultado · original en inglés', result['warnings']])
    if result.get('next_actions'):
        sections.append(['Siguientes pasos', [_value('next_actions', a, result) for a in result['next_actions']]])
    if result.get('limitations'):
        sections.append(['Límites declarados', [str(t) for t in result['limitations']]])
    if missing:
        sections.append(['No especificado en la fuente · requiere verificación profesional', [' · '.join(missing)]])
    if result.get('monitoring_and_warnings'):
        sections.append(['Vigilancia y advertencias · texto de la fuente (original en inglés)',
                         _prose_paragraphs(_report_prose(result['monitoring_and_warnings']))])
    refs = _report_sources(source, evidence)
    if refs:
        sections.append(['Fuentes', refs])
    sections.append(['Registro técnico de auditoría', _report_audit(row, source, source_revision, snapshot)])
    return sections


def _numeric_field_contract(field):
    weight = field['key'] == 'weight_kg'
    lower = [(field.get('minimum'), False), (field.get('exclusive_minimum'), True)]
    upper = [(field.get('maximum'), False), (field.get('exclusive_maximum'), True)]
    lower += [(1, False)] if weight else ([(0, True)] if field.get('positive') else [])
    upper += [(180, False)] if weight else []
    lows, highs = [v for v, _ in lower if v is not None], [v for v, _ in upper if v is not None]
    low, high = max(lows) if lows else None, min(highs) if highs else None
    match = re.search(r'\(([^()]*)\)$', field['label'])
    return dict(unit='kg' if weight else match[1] if match else '',
                minimum=low, maximum=high, signed=low is not None and low < 0,
                exclusive_minimum=any(strict and value == low for value, strict in lower),
                exclusive_maximum=any(strict and value == high for value, strict in upper),
                integer=field.get('integer', False))


def _numeric_inputs(row, inputs):
    if not isinstance(inputs, dict):
        raise ValueError('inputs must be an object')
    normalized, provenance = deepcopy(inputs), {}
    for field in row['fields']:
        key = field['key']
        if field['kind'] != 'number' or key not in inputs:
            continue
        value = inputs[key]
        if isinstance(value, dict):
            normalized[key] = structured_number(value, **_numeric_field_contract(field))
            provenance[key] = deepcopy(value)
        elif isinstance(value, str):
            raise ValueError('Numeric text requires validated structured transport')
    return normalized, provenance


def _numeric_provenance_lines(row, provenance):
    labels = {field['key']: field['label'] for field in row['fields']}
    lines = []
    for key, entry in provenance.items():
        canonical = entry['whole'] + ('.' + entry['fraction'] if entry['fraction'] else '')
        origin = entry['origin']
        detail = 'Introducción estructurada de parte entera y fraccionaria'
        if 'raw' in origin:
            detail = 'Original: ' + origin['raw']
        if origin['kind'] == 'explicit_choice':
            detail += ' · lectura elegida: ' + ('decimal' if origin['interpretation'] == 'decimal' else 'entera')
        lines.append(labels[key] + ': ' + canonical + ' ' + entry['unit'] + ' · ' + detail)
    return lines


def calculate_request(payload):
    if not isinstance(payload, dict) or set(payload) != {'regimen_id', 'source_revision', 'inputs'}:
        raise ValueError('Required contract: regimen_id, source_revision, inputs')
    current = catalog()
    if payload['source_revision'] != current['source_revision']:
        raise ValueError('Source revision changed; reload the catalog and calculate again')
    row = next((r for r in current['regimens'] if r['id'] == payload['regimen_id']), None)
    if row is None:
        raise ValueError('Unsupported indication/regimen')
    inputs, provenance = _numeric_inputs(row, payload['inputs'])
    alerts = _validate(row, inputs)
    if alerts:
        return {'blocked': True, 'alerts': alerts, 'clinical_status': 'CLINICALLY_PENDING'}
    result = _calculate(row, inputs)
    if provenance:
        result['numeric_input_revision'] = hashlib.sha256(json.dumps(provenance, sort_keys=True, allow_nan=False).encode()).hexdigest()
    finite_tree(result)
    snapshot = {'clinical_status': 'CLINICALLY_PENDING', 'regimen_id': row['id'],
                'source_revision': current['source_revision'], 'inputs': inputs, 'result': result,
                **({'numeric_provenance': provenance} if provenance else {})}
    report = {'snapshot': snapshot, 'sections': _human_report(row, inputs, result, current['source_revision'], snapshot),
              'running_header': REPORT_RUNNING_HEADER}
    if provenance:
        report['sections'].insert(3, ['Procedencia de las cantidades', _numeric_provenance_lines(row, provenance)])
    return {'blocked': False, 'alerts': [], 'result': result, 'report': report}


def _same_result(a, b):
    """JSON numbers survive JS/Python round trips; booleans remain a distinct type."""
    if type(a) in (int, float) and type(b) in (int, float):
        return _is_finite(a) and _is_finite(b) and a == b
    if type(a) is not type(b):
        return False
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(_same_result(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(_same_result(x, y) for x, y in zip(a, b))
    return a == b


def export_request(payload):
    if not isinstance(payload, dict) or payload.get('confirmed') is not True:
        raise ValueError('Confirm the complete result before export')
    fmt = payload.get('format')
    if fmt not in ('json', 'pdf', 'docx'):
        raise ValueError('Unsupported export format')
    calculated = calculate_request(payload.get('calculation'))
    if calculated['blocked']:
        raise ValueError('Export blocked by clinical safety gates')
    if not _same_result(payload.get('expected_result'), calculated['result']):
        raise ValueError('Result changed; calculate and confirm again')
    report = calculated['report']
    if fmt == 'json':
        data = (json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + '\n').encode('utf-8')
    else:
        with tempfile.TemporaryDirectory() as directory:
            filename, exporter = {'pdf': ('acute-medication.pdf', export_sections_pdf),
                                  'docx': ('acute-medication.docx', export_sections_docx)}[fmt]
            path = Path(directory) / filename
            exporter(report['sections'], path, running_header=REPORT_RUNNING_HEADER)
            data = path.read_bytes()
    mime = {'json': 'application/json', 'pdf': 'application/pdf', 'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}
    return {'filename': {'json': 'acute-medication.json', 'pdf': 'acute-medication.pdf', 'docx': 'acute-medication.docx'}[fmt], 'mime_type': mime[fmt], 'content_base64': base64.b64encode(data).decode('ascii')}
