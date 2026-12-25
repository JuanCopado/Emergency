import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// Real HTTP journeys against the real clinical backend (authenticated loopback proxy), synthetic data only.
// Criteria are the independent-review labels used in the coordination reports; each probe records what was observed.
const report = { journeys: [], errors: [] };
const NOTE_FLAGS = { direct_identifiers_removed: true, free_text_screened: true, source_metadata_checked: true, burned_in_identifiers_checked: true };

await withClinicalApp(async ({ context, base, browser }) => {
  report.browser = browser.version();
  const post = async (path, data) => {
    const response = await context.request.post(`${base}${path}`, { data, failOnStatusCode: false });
    return { status: response.status(), body: await response.json().catch(() => null) };
  };
  const created = await post('/api/clinical-note/new', { age_years: 70, language: 'es-ES' });
  assert.equal(created.status, 200);
  const note = created.body.note ?? created.body;
  note.privacy = { ...note.privacy, ...NOTE_FLAGS };
  const flow = (query, facts = {}, context = { weight_kg: null, allergies_reviewed: false }) =>
    post('/api/clinical-note/therapy/flow', { note, intent: { query }, context, facts: { allergy_status: 'unknown', medication_status: 'unknown', ...facts } });

  // A06 / A07 / A08: FAST direct answer, no silent substitution.
  const asked = await flow('perfusion de isoprenalina bloqueo av completo');
  assert.equal(asked.body.blocked, true); assert.equal(asked.body.plan, null);
  assert.deepEqual(asked.body.flow.dose_to_confirm, { value: 5, unit: 'microgram/min', origin: 'emergency_initial' });
  assert.doesNotMatch(JSON.stringify(asked.body), /rate_ml_h/, 'nothing is calculated before the initial dose is confirmed');
  const confirmed = { infusion_proposal: { dose_mcg_min: 5 } };
  const iso = await flow('perfusion de isoprenalina bloqueo av completo', confirmed);
  assert.equal(iso.status, 200); assert.equal(iso.body.blocked, false);
  assert.equal(iso.body.flow.recognized.drug, 'isoprenaline');
  assert.equal(iso.body.flow.recognized.weight_kg, null, 'isoprenaline does not require a weight');
  report.journeys.push({ id: 'A06-isoprenaline', supported_flow: iso.body.flow.recognized.supported_flow, weight_not_required: 'PASS' });
  const notConnected = await flow('perfusion de noradrenalina 70 kg');
  assert.equal(notConnected.body.blocked, true);
  assert.ok(notConnected.body.issues.some(issue => issue.code === 'FLOW_KNOWN_DRUG_NOT_CONNECTED'));
  const unknown = await flow('perfusion de farmaco_inexistente_XYZ 10 mg/h');
  assert.equal(unknown.status, 200); assert.equal(unknown.body.blocked, true);
  assert.equal(unknown.body.plan?.sections?.length ?? 0, 0, 'no plan is invented for an unknown drug');
  const outOfScope = await flow('pauta de quimioterapia intratecal');
  assert.equal(outOfScope.body.blocked, true);
  report.journeys.push({ id: 'A08-unknown-and-out-of-scope', no_default_drug: 'PASS' });

  // A10: unknown allergies/medication are never read as safe.
  assert.equal(iso.body.plan.medication_safety.status, 'REVIEW_REQUIRED');
  assert.equal(iso.body.plan.medication_safety.actionable, false);
  report.journeys.push({ id: 'A10-not-evaluable', safety_status: iso.body.plan.medication_safety.status });

  // A09: allergy and interaction coverage never turns into a false clear, even with documented lists.
  const state = (response, code) => response.body.flow.alerts.find(alert => alert.code === code)?.state;
  for (const code of ['ALLERGY_COVERAGE', 'INTERACTION_COVERAGE']) assert.equal(state(iso, code), 'not_evaluable', code);
  const documented = await flow('perfusion de isoprenalina bloqueo av completo', { ...confirmed, allergy_status: 'documented', medication_status: 'documented' });
  for (const code of ['ALLERGY_COVERAGE', 'INTERACTION_COVERAGE']) assert.equal(state(documented, code), 'not_evaluable', `${code} stays not evaluable with documented lists`);
  assert.equal(documented.body.plan.medication_safety.actionable, false);
  report.journeys.push({ id: 'A09-no-false-clear', allergy: state(documented, 'ALLERGY_COVERAGE'), interaction: state(documented, 'INTERACTION_COVERAGE') });

  // A11: coexisting diagnoses are reconciled by rule, never merged.
  const co = await flow('perfusion de isoprenalina bloqueo av completo', { ...confirmed, coexisting_diagnoses: ['Diabetes mellitus'] });
  const reconciliation = co.body.flow.reconciliation;
  assert.equal(reconciliation.differential_hypotheses_merged, false);
  assert.equal(reconciliation.evaluation_state, 'not_evaluable_missing_data');
  assert.ok(reconciliation.rules.length >= 8);
  report.journeys.push({ id: 'A11-coexistence', rules: reconciliation.rules.length, merged: false });

  // A12: source status states the absence of automatic monitoring and mutates nothing.
  const life = await post('/api/clinical-note/guidelines/lifecycle', {});
  assert.equal(life.status, 200);
  assert.equal(life.body.monitoring.automatic_monitor_active, false);
  assert.equal(life.body.monitoring.state, 'monitoring_unavailable_or_not_run');
  assert.equal(life.body.last_checked_mutated, false);
  report.journeys.push({ id: 'A12-lifecycle', monitor: life.body.monitoring.state });

  // A13: strict input handling through the tests route (raw bodies, never a calculated value on rejection).
  for (const [id, raw] of [['boolean', '{"note":true}'], ['nan', '{"note":NaN}'], ['no-body-object', '[]']]) {
    const response = await context.request.post(`${base}/api/clinical-note/therapy/tests/calculate`, { data: Buffer.from(raw), headers: { 'content-type': 'application/json' }, failOnStatusCode: false });
    const body = await response.json().catch(() => null);
    assert.ok(response.status() >= 400 && response.status() < 500, `${id}: HTTP ${response.status()}`);
    assert.equal(body?.result ?? null, null, `${id}: no calculated value on rejection`);
  }
  report.journeys.push({ id: 'A13-rejections', result: 'PASS' });

  // A14: only canon-backed discharge lines are offered.
  const templates = await post('/api/clinical-note/discharge/templates', { language: 'es', module_id: 'anaphylaxis' });
  assert.equal(templates.status, 200);
  assert.equal(templates.body.templates.length, 3);
  report.journeys.push({ id: 'A14-discharge-templates', templates: templates.body.templates.length });
});

console.log(JSON.stringify(report, null, 2));
assert.deepEqual(report.errors, []);
