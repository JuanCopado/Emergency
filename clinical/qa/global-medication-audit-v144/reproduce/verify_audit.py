"""Verify audit data/provenance only; never modify medication data or runtime code."""
import ast
import collections
import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = next(p for p in Path(__file__).resolve().parents if (p / 'CODEX.md').is_file())
OUT = ROOT / 'clinical/qa/global-medication-audit-v144'

def load(name):
    return json.loads((OUT / name).read_text(encoding='utf-8'))

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True, encoding='utf-8').strip()

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def verify():
    checks = []
    def check(name, condition, details=None):
        checks.append({'check': name, 'pass': bool(condition), 'details': details})

    counts = load('counts.json')
    baseline = load('baseline.json')
    entities, regimens = load('entity-inventory.json'), load('regimens.json')
    products, preparations = load('products.json'), load('preparations.json')
    findings, queue = load('findings.json'), load('review-queue.json')
    manifest = load('source-manifest.json')
    check('branch_and_head', git('branch', '--show-current') == baseline['branch'] and git('rev-parse', 'HEAD') == baseline['head'])
    current_refs = {name: git('rev-parse', name) for name in baseline['protected_refs']}
    check('protected_refs_unchanged', current_refs == baseline['protected_refs'], current_refs)
    check('evidence_registry_unchanged', sha(ROOT / 'clinical/references/evidence-registry.json') == baseline['evidence_registry_sha256'])

    allowed = {'clinical/CURRENT_STATE.md', 'clinical/CHANGELOG.md'}
    changed = [x['path'] for x in manifest if sha(ROOT / x['path']) != x['sha256']]
    check('no_existing_runtime_or_catalog_change', set(changed) <= allowed, changed)
    for p in changed:
        original = subprocess.check_output(['git', 'show', baseline['head'] + ':' + p], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        current = (ROOT / p).read_text(encoding='utf-8').replace('\r\n', '\n')
        check('historical_document_preserved:' + p, current.endswith(original))

    for name, rows in [('entities', entities), ('regimens', regimens), ('products', products), ('preparations', preparations), ('review_queue', queue)]:
        check('unique_ids:' + name, len({x['id'] for x in rows}) == len(rows))
    entity_names = {e['name'] for e in entities}
    regimen_ids = {r['id'] for r in regimens}
    product_ids = {p['id'] for p in products}
    prep_ids = {p['id'] for p in preparations}
    check('all_regimen_entity_links_resolve', all(set(r['entities']) <= entity_names for r in regimens))
    check('all_product_and_preparation_links_resolve', all(set(r['product_ids']) <= product_ids and set(r['preparation_ids']) <= prep_ids for r in regimens))
    check('all_queue_regimen_links_resolve', all(set(q['regimen_records']) <= regimen_ids for q in queue))
    check('all_sources_exist', all((ROOT / r['source_path']).is_file() for r in regimens))
    check('combination_components_named', all(set(c['components']) <= entity_names for c in load('combinations.json')))
    check('all_records_clinically_pending', all(r['clinical_status'] == 'CLINICALLY_PENDING' for r in regimens))
    check('47_preparation_references_not_47_local_recipes', len(preparations) == 47 and all(p['local_protocol'] == 'NOT_DOCUMENTED' for p in preparations))

    recomputed = {
        'named_active_substances': sum(e['kind'] == 'NAMED_ACTIVE_SUBSTANCE' for e in entities),
        'all_named_entities': len(entities),
        'unresolved_or_complex_entities': sum(e['kind'] != 'NAMED_ACTIVE_SUBSTANCE' for e in entities),
        'explicit_fixed_combinations': len(load('combinations.json')),
        'source_regimen_records': len(regimens),
        'adult_source_records': sum(r['population'] == 'adult' for r in regimens),
        'pediatric_source_records': sum(r['population'] == 'pediatric' for r in regimens),
        'product_records': len(products),
        'named_regulatory_product_profiles': sum(p['kind'] == 'NAMED_REGULATORY_PRODUCT_PROFILE' for p in products),
        'product_descriptors_without_exact_identity': sum(p['product_identity'] == 'NOT_DOCUMENTED' for p in products),
        'preparation_source_records': len(preparations),
        'source_records_with_functional_ui_evidence': sum(r['coverage']['ui'].startswith('BROWSER_PASS') for r in regimens),
        'source_records_with_functional_export_evidence': sum('PASS' in r['coverage']['export'] for r in regimens),
        'source_records_with_individual_automated_evidence': sum(bool(r['coverage']['test_evidence_ids']) for r in regimens),
        'source_records_with_stop_case_evidence': sum(r['coverage']['gate'] == 'STOP_CASES_VERIFIED' for r in regimens),
        'entities_queued_pharmacy_review': len(queue),
        'entities_queued_medical_review': len(queue),
        'source_file_count': len(manifest),
        'binary_files': sum(x['binary'] for x in manifest),
        'clinical_modules_md': sum(x['path'].startswith('clinical/modules/') and x['path'].endswith('.md') for x in manifest),
        'procedure_json': sum(x['path'].startswith('clinical/data/procedures/') and x['path'].endswith('.json') for x in manifest),
        'narrative_statements': len(load('narrative-statements.json')),
        'narrative_product_preparation_candidates': len(load('narrative-product-preparation-candidates.json')),
        'calculator_entry_files': len(load('calculator-manifest.json')['files']),
        'generic_pharmacology_formula_ids': len(load('calculator-manifest.json')['generic_formula_ids']),
        'findings_by_priority': {p: sum(f['priority'] == p for f in findings) for p in ['P0', 'P1', 'P2', 'P3']},
        'regimen_records_reproducing_unit_discrepancy': sum(isinstance(p.get('returned'), dict) and '/kg' in p['returned'].get('dose_unit', '') for p in load('probes.json')['probes']),
        'adult_preparation_arithmetic_pass': sum(isinstance(p['arithmetic'], dict) and p['arithmetic']['match'] is True for p in preparations),
        'adult_preparation_arithmetic_not_determined': sum(isinstance(p['arithmetic'], dict) and p['arithmetic']['match'] is not True for p in preparations),
    }
    check('counts_reproduce_from_ledgers', all(counts[k] == v for k, v in recomputed.items()), recomputed)
    check('unknown_atomic_total_not_fabricated', counts['unique_atomic_regimens_global'] == 'NOT_DETERMINABLE')
    check('no_local_approval_claim', counts['locally_confirmed_products'] == 0 and counts['complete_local_documentary_evidence_records'] == 0)
    check('source_revisions_match_previous_browser_evidence', all(x['match'] for x in load('probes.json')['evidence_revisions'].values()))

    previous_head = json.loads((ROOT / 'clinical/qa/product-reconciliation-v144/BASELINE.json').read_text(encoding='utf-8'))['initial_head']
    dependency_paths = ['app/src', 'clinical/scripts', 'app/scripts']
    dependency_trees = {p: {'evidence_head': git('rev-parse', previous_head + ':' + p), 'audit_head': git('rev-parse', baseline['head'] + ':' + p)} for p in dependency_paths}
    check('browser_dependency_trees_unchanged_since_evidence_baseline', all(x['evidence_head'] == x['audit_head'] for x in dependency_trees.values()), dependency_trees)

    required = ['V1.44_GLOBAL_MEDICATION_INVENTORY.md', 'V1.44_MEDICATION_REGIMEN_MATRIX.md', 'V1.44_PRODUCT_PREPARATION_REGISTRY.md', 'V1.44_MEDICATION_SAFETY_GATES.md', 'V1.44_PHARMACY_CLINICAL_REVIEW_QUEUE.md']
    check('five_required_reports_exist', all((ROOT / 'clinical/qa' / p).is_file() for p in required))
    check('no_original_requested_report_overwritten', not ({'clinical/qa/' + p for p in required} & {m['path'] for m in manifest}))
    for p in (OUT / 'reproduce').glob('*.py'):
        ast.parse(p.read_text(encoding='utf-8'))
    check('audit_method_python_syntax', True)
    result = {'recorded_at_utc': datetime.now(timezone.utc).isoformat(), 'clinical_status': 'CLINICALLY_PENDING', 'checks': checks, 'passed': sum(c['pass'] for c in checks), 'failed': sum(not c['pass'] for c in checks)}
    (OUT / 'integrity-verification.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'passed': result['passed'], 'failed': result['failed'], 'failed_checks': [x['check'] for x in checks if not x['pass']]}, ensure_ascii=False))
    return result['failed']

if __name__ == '__main__':
    raise SystemExit(1 if verify() else 0)
