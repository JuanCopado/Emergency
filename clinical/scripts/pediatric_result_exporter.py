"""Canonical pediatric snapshot and existing document formats; no dose logic."""
import base64
import json
import re
import sys
import tempfile
from copy import deepcopy
from itertools import groupby
from pathlib import Path
from pediatric_outpatient_calculator import resolve_profile
from pediatric_catalog import build_catalog, ROOT, reference_decisions
from clinical_note_exporter import export_sections_docx, export_sections_pdf


def _human_result(snapshot):
    result = deepcopy(snapshot['result'])
    for owner, key in ((result, 'dose_mg'), (result.get('volume_per_dose'), 'exact_ml'),
                       (result, 'estimated_total_course_ml')):
        value = owner.get(key) if isinstance(owner, dict) else None
        if isinstance(value, float) and 1e-6 <= value < 1e9 and len(str(value)) >= 16:
            candidate = float(format(value, '.12g'))
            if abs(candidate - value) <= sys.float_info.epsilon * value:
                owner[key] = int(candidate) if candidate.is_integer() else candidate
    return result


def lines(value, prefix='', separator='.'):
    """Lossless field paths. Absent fields stay absent; explicit null stays null."""
    if isinstance(value, dict) and value:
        return [line for k, v in value.items() for line in lines(v, f'{prefix}.{k}' if prefix else k, separator)]
    if isinstance(value, list) and value:
        return [line for i, v in enumerate(value) for line in lines(v, f'{prefix}[{i}]', separator)]
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, allow_nan=False)
    if isinstance(value, float):
        text = text.replace('.', separator)
    return [f'{prefix}: {text}']


def build_report(payload, result, numeric_provenance=None):
    catalog = build_catalog()
    regimen = next(r for r in catalog['regimens'] if r['id'] == payload['regimen_id'])
    regimen = resolve_profile(regimen, payload["patient"])
    evidence = json.loads((ROOT/'references/evidence-registry.json').read_text(encoding='utf-8'))['modules']['pediatric-outpatient-medications']
    snapshot = {
        'clinical_status': 'CLINICALLY_PENDING',
        'evidence_status': evidence['status'],
        'source_revision': catalog['source_revision'],
        'inputs': {k: deepcopy(payload[k]) for k in ('regimen_id', 'patient', 'product', 'selected_dose_per_kg', 'selected_duration_days', 'selected_volume_ml') if k in payload},
        'safety': deepcopy(result['medication_safety']),
        'result': deepcopy(result),
        'regimen': deepcopy(regimen),
        'source': catalog['source'],
        'evidence': evidence,
    }
    if numeric_provenance:
        snapshot['numeric_provenance'] = deepcopy(numeric_provenance)
    limits = ['CLINICALLY_PENDING', 'Estado de las referencias: ' + evidence['status'].upper()]
    for decision in reference_decisions(evidence, catalog['regimens']):
        limits.append(f"{decision['id']} · Aceptación médica de {decision['count']} cambios en "
                      f"{decision['commit'][:8]}. La decisión excluye cambios posteriores y el uso asistencial.")
        if decision["source_revision"] != catalog["source_revision"]:
            limits.append("La versión del catálogo de este informe difiere de la revisada en esa decisión.")
            limits.append("La aceptación no cubre los cambios del motor de cálculo y alertas posteriores a la revisión.")
            if regimen['id'] in decision['changed_after_review']:
                limits.append(f"Ficha modificada tras la revisión: {regimen['id']}.")
    for key, review in evidence.items():
        if (key.startswith('focused_recheck_') and isinstance(review, dict)
                and review.get('status') == 'candidate_pending_clinical_review'
                and review.get('human_review_required') and review.get('finding_id')):
            limits.append(f"Cambios {review['finding_id']} pendientes de aceptación médica. La revisión anterior no los cubre.")
    limits.append('QA técnico ≠ validación clínica prospectiva. El cálculo no confirma indicación ni criterios de alta.')
    alert_lines = lines(snapshot['safety'])
    if snapshot['safety'].get('alerts'):
        alert_lines.insert(0, 'Alertas originales en inglés [en]. Traducción clínica pendiente.')
    sections = [
        ['Resultado pediátrico — apoyo aritmético', []],
        ['Estado y límites', limits],
        ['Alertas y revisión', alert_lines],
        ['Datos utilizados', lines(snapshot['inputs'])],
        ['Resultado canónico', lines(snapshot['result'])],
        ['Ficha canónica: indicación, instrucciones y precauciones', lines(regimen)],
        ['Fuente y evidencia', lines({'source': snapshot['source'], 'source_revision': snapshot['source_revision'], 'evidence': evidence})],
    ]
    if numeric_provenance:
        sections.insert(4, ['Representación numérica y procedencia', lines(numeric_provenance)])
    return {'snapshot': snapshot, 'sections': sections}


def _print_sections(sections, snapshot=None, separator='.'):
    """Keep consecutive fields of a single age/weight band together in PDF and Word."""
    def band(line):
        match = re.match(r'^([^:\n]*\bbands\[\d+\])\.', line)
        return match[1] if match else None

    if separator not in ('.', ','):
        raise ValueError("Unsupported decimal separator")
    for title, rows in sections:
        # Only re-render typed operands and results; never parse a source or a quote.
        if snapshot and title in ('Datos utilizados', 'Resultado canónico'):
            rows = lines(snapshot['inputs'] if title == 'Datos utilizados' else _human_result(snapshot), separator=separator)
        blocks = []
        for key, fields in groupby(rows, key=band):
            if key:
                blocks.append('\n'.join(fields))
            else:
                blocks.extend(fields)
        yield title, blocks


def export_request(payload):
    from pediatric_outpatient_api import calculate_request
    if not isinstance(payload, dict) or payload.get('format') not in ('json', 'pdf', 'docx'):
        raise ValueError('format must be json, pdf or docx')
    computed = calculate_request(payload.get('calculation'))
    if computed['blocked']:
        raise ValueError('Export blocked: medication safety STOP')
    if payload.get('expected_result') != computed['result']:
        raise ValueError('Calculation changed; calculate again before exporting')
    report = computed['export_report']
    fmt = payload['format']
    if fmt == 'json':
        data = (json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode('utf-8')
    else:
        with tempfile.TemporaryDirectory() as directory:
            filename, exporter = {'pdf': ('pediatric-result.pdf', export_sections_pdf),
                                  'docx': ('pediatric-result.docx', export_sections_docx)}[fmt]
            path = Path(directory) / filename
            exporter(list(_print_sections(report['sections'], report['snapshot'], payload.get('display_decimal', '.'))), path)
            data = path.read_bytes()
    mime = {'json': 'application/json', 'pdf': 'application/pdf', 'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[fmt]
    return {'filename': {'json': 'pediatric-result.json', 'pdf': 'pediatric-result.pdf', 'docx': 'pediatric-result.docx'}[fmt], 'mime_type': mime, 'content_base64': base64.b64encode(data).decode('ascii')}
