"""Lossless outpatient catalog projection; no clinical dose logic is duplicated."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / 'qa/pediatric-outpatient-medications.json'
RULES = ROOT / 'qa/pediatric-outpatient-alert-rules.json'


_STRENGTH = re.compile(r'\d++(?:\.\d++)?\s*+(?:%|mg|g\b|micrograms?\b)')


def _strip_strength(part):
    # Visit whitespace runs once; match the numeric token only at their end.
    # Avoid restarting an unanchored numeric/whitespace search at every byte.
    last_break = part.rfind("\n", 0, len(part) - int(part.endswith("\n")))
    for gap in re.finditer(r'\s+', part):
        match = _STRENGTH.match(part, gap.end())
        if match and match.end() > last_break:
            return part[:gap.start()]
    return part


def ingredients(label):
    # The registry spells the adrenaline synonym with a slash; it is one agent.
    label = label.replace('epinephrine/adrenaline auto-injector', 'epinephrine')
    parts = []
    for part in label.split(' + '):
        part = _strip_strength(part)
        parts.extend(part.replace(' paediatric sachet', '').strip().split('/'))
    return parts


def build_catalog():
    registry = json.loads(REGISTRY.read_text(encoding='utf-8'))
    rules = json.loads(RULES.read_text(encoding='utf-8'))
    entries = sorted(registry['entries'], key=lambda e: e['id'])
    if len({e['id'] for e in entries}) != len(entries):
        raise ValueError('duplicate regimen ID')
    drugs = {}
    regimens = []
    presentations = set()
    for entry in entries:
        if not entry.get('drug') or not entry.get('diagnosis'):
            raise ValueError('each regimen needs a drug and diagnosis')
        names = ingredients(entry['drug'])
        drug_id = re.sub(r'[^a-z0-9]+', '-', ' + '.join(names).lower()).strip('-')
        drug = drugs.setdefault(drug_id, {'id': drug_id, 'name': ' + '.join(names), 'components': names})
        if drug['components'] != names:
            raise ValueError('drug identity collision')
        regimens.append({**entry, 'drug_id': drug_id})
        # Count identifiable source descriptions, not inferred commercial SKUs.
        for item in entry.get('verified_concentrations', []):
            presentations.add((drug_id, entry.get('route'), 'concentration', json.dumps(item, sort_keys=True)))
        if entry.get('product_strength'):
            presentations.add((drug_id, entry.get('route'), 'strength', entry['product_strength']))
        for band in entry.get('bands', []):
            for field in ('device', 'alternative'):
                if band.get(field): presentations.add((drug_id, entry.get('route'), field, band[field]))
        if entry['dose_model'] == 'topical':
            presentations.add((drug_id, entry.get('route'), 'topical', entry['drug']))
    components = {p for d in drugs.values() for p in d['components']}
    unresolved = {'electrolytes', 'low-osmolarity oral rehydration solution'}
    canonical = json.dumps([registry, rules], sort_keys=True, ensure_ascii=False).encode('utf-8')
    return {
        'source': 'clinical/qa/pediatric-outpatient-medications.json',
        'source_revision': hashlib.sha256(canonical).hexdigest(),
        'status': registry['status'], 'safety_rules': registry['safety_rules'],
        'condition_rules': rules.get('condition_rules', []),
        'drugs': sorted(drugs.values(), key=lambda d: d['id']), 'regimens': regimens,
        'inventory': {
            'regimens': len(regimens), 'source_drug_labels': len({e['drug'] for e in entries}),
            'drug_groups': len(drugs), 'named_active_ingredients': len(components - unresolved),
            'unspecified_component_groups': sorted(components & unresolved),
            'diagnoses': len({e['diagnosis'] for e in entries}),
            'drug_diagnosis_pairs': len({(e['drug_id'], e['diagnosis']) for e in regimens}),
            'documented_presentation_descriptions': len(presentations),
            'verified_liquid_products': len({p for p in presentations if p[2] == 'concentration'}),
            'hidden_regimens': 0,
        },
    }


def _entry_digest(regimen):
    # drug_id belongs to the UI projection, not the registry entry hashed in the receipt.
    entry = {key: value for key, value in regimen.items() if key != 'drug_id'}
    payload = json.dumps(entry, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()


def _changed_sheets(review, regimens):
    """Use only the per-ID comparison tied to this decision, never a whole-catalog hash."""
    receipt = ROOT / 'qa/PEDIATRIC_OUTPATIENT_OWNER_ACCEPTANCE_2026-12-14.json'
    if review.get('owner_acceptance_record') != receipt.relative_to(ROOT).as_posix():
        return []
    record = json.loads(receipt.read_bytes())
    if (review['finding_id'], review['accepted_commit'], review['accepted_source_revision']) != (
            record['finding_id'], record['accepted_commit'], record['source_revision']):
        raise ValueError('Pediatric sheet comparison does not match the owner decision')
    comparison = json.loads((ROOT / 'qa/pediatric-outpatient-comparison-87f6aeb1.json').read_bytes())
    accepted = record['accepted_entry_sha256']
    other = comparison['comparison_only_sha256']
    if (comparison['commit'] != record['accepted_commit']
            or len(accepted) != record['accepted_regimen_count']
            or len(accepted) != review['changes_in_regimen_records']
            or accepted.keys() & other.keys()
            or len(accepted) + len(other) != record['regimens_screened']):
        raise ValueError('Incomplete or inconsistent pediatric comparison baseline')
    baseline = accepted | other
    return sorted(row['id'] for row in regimens if baseline.get(row['id']) != _entry_digest(row))


def reference_decisions(evidence, regimens=None):
    """Project version-specific owner decisions without affecting calculations or release."""
    decisions = []
    for key, review in evidence.items():
        if not key.startswith('focused_recheck_') or not isinstance(review, dict):
            continue
        if (review.get('status') != 'owner_accepted_reference_applied_release_pending'
                or review.get('owner_response') != 'SI' or review.get('human_review_required') is not False
                or review.get('runtime_allowed') is not False):
            continue
        commit = review.get('accepted_commit')
        revision = review.get('accepted_source_revision')
        count = review.get('changes_in_regimen_records')
        if (not re.fullmatch('[0-9a-f]{40}', str(commit)) or not re.fullmatch('[0-9a-f]{64}', str(revision))
                or type(count) is not int or count < 1 or not review.get('finding_id')):
            continue
        if regimens is None:
            regimens = build_catalog()['regimens']
        decisions.append({'id': review['finding_id'], 'commit': commit, 'source_revision': revision, 'count': count,
                          'changed_after_review': _changed_sheets(review, regimens)})
    return decisions


def serialize_catalog():
    catalog = build_catalog()
    evidence = json.loads((ROOT / 'references/evidence-registry.json').read_text(encoding='utf-8'))
    catalog['reference_decisions'] = reference_decisions(
        evidence['modules']['pediatric-outpatient-medications'], catalog['regimens'])
    return json.dumps(catalog, indent=2, ensure_ascii=False, allow_nan=False) + '\n'
