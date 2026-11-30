import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// Contract regression journeys CTR-01,02,05,15,16,17,18 (OpenCode reconstruction). They are NOT the acceptance criteria A01-A18 of the
// functional specification (GUIA_MAESTRA, section 10); see docs/coordination/A01_A18_CORRESPONDENCE_20261130.md.
const report = { journeys: [], gaps: [], note: 'Contract regression journeys; not the A01-A18 acceptance criteria of the functional specification.' };
const NOTE_FLAGS = { direct_identifiers_removed: true, free_text_screened: true, source_metadata_checked: true, burned_in_identifiers_checked: true };

await withClinicalApp(async ({ context, base, browser }) => {
  report.browser = browser.version();
  const post = async (path, data) => {
    const response = await context.request.post(`${base}${path}`, { data, failOnStatusCode: false });
    return { status: response.status(), body: await response.json().catch(() => null), headers: response.headers() };
  };

  // A01 - note creation returns synthetic clinical note with privacy/review defaults.
  const created = await post('/api/clinical-note/new', { age_years: 45, language: 'es-ES' });
  assert.equal(created.status, 200);
  const note = created.body.note ?? created.body;
  assert.ok(note && typeof note === 'object');
  assert.equal(note.clinician_validation?.reviewed, false);
  report.journeys.push({ id: 'CTR-01-note-create', status: 'PASS', reviewed_default: note.clinician_validation?.reviewed });

  // A02 - analyze accepts synthetic note and returns canonical assessment structure without block.
  note.history = { ...(note.history || {}), present_illness: 'Dolor torácico opresivo de inicio agudo.' };
  note.privacy = { ...note.privacy, ...NOTE_FLAGS };
  const analyzed = await post('/api/clinical-note/analyze', { note });
  assert.equal(analyzed.status, 200);
  assert.equal(analyzed.body.blocked, false);
  const assessment = analyzed.body.assessment || {};
  for (const key of ['likely_diagnoses', 'must_not_miss', 'suggested_tests', 'treatment_suggestions']) {
    assert.ok(Array.isArray(assessment[key]), `assessment.${key} array`);
  }
  report.journeys.push({ id: 'CTR-02-analyze-structure', status: 'PASS', blocked: analyzed.body.blocked });

  // A05 - therapy flow for known weight-based drug requires/uses context and does not invent unknown drug.
  const flow = (query, facts = {}, ctx = { weight_kg: 70, allergies_reviewed: false }) =>
    post('/api/clinical-note/therapy/flow', { note: analyzed.body.note ?? note, intent: { query }, context: ctx, facts: { allergy_status: 'unknown', medication_status: 'unknown', ...facts } });
  const nora = await flow('perfusion de noradrenalina 70 kg');
  assert.equal(nora.status, 200);
  // Known drug may be blocked as not connected or return flow; either way must not invent default dosing without recognized flow.
  if (nora.body.blocked) {
    const codes = (nora.body.issues || []).map(i => i.code);
    assert.ok(codes.length > 0);
    report.journeys.push({ id: 'CTR-05-known-drug-no-invention', status: 'PASS', blocked: true, codes });
  } else {
    assert.ok(nora.body.flow?.recognized);
    report.journeys.push({ id: 'CTR-05-known-drug-no-invention', status: 'PASS', blocked: false, drug: nora.body.flow.recognized.drug });
  }

  // A15 - export gate: unreviewed note blocked for export validation.
  const exportBlocked = await post('/api/clinical-note/export', { note: analyzed.body.note ?? note, format: 'json' });
  assert.ok([400, 403, 409, 422].includes(exportBlocked.status), `export blocked status ${exportBlocked.status}`);
  report.journeys.push({ id: 'CTR-15-export-gate-unreviewed', status: 'PASS', http_status: exportBlocked.status });

  // A16 - review invalidation: context edit invalidates prior review before export.
  const reviewed = structuredClone(analyzed.body.note ?? note);
  reviewed.privacy = { ...reviewed.privacy, ...NOTE_FLAGS };
  reviewed.clinician_validation = { ...(reviewed.clinician_validation || {}), reviewed: true, reviewer_role: 'treating_clinician', reviewed_at: '2026-11-30T00:00:00Z' };
  reviewed.history = { ...(reviewed.history || {}), present_illness: (reviewed.history?.present_illness || '') + '\nCambio de contexto.' };
  const staleExport = await post('/api/clinical-note/export', { note: reviewed, format: 'json' });
  assert.ok([400, 403, 409, 422].includes(staleExport.status), `stale export status ${staleExport.status}`);
  report.journeys.push({ id: 'CTR-16-stale-review-invalidates-export', status: 'PASS', http_status: staleExport.status });

  // A17 - therapy tests/calculate rejects invalid raw body with no calculated value.
  const badCalc = await context.request.post(`${base}/api/clinical-note/therapy/tests/calculate`, {
    data: Buffer.from('{"note":NaN}'), headers: { 'content-type': 'application/json' }, failOnStatusCode: false,
  });
  const badBody = await badCalc.json().catch(() => null);
  assert.ok(badCalc.status() >= 400 && badCalc.status() < 500);
  assert.equal(badBody?.result ?? null, null);
  report.journeys.push({ id: 'CTR-17-calc-rejects-invalid-raw', status: 'PASS', http_status: badCalc.status() });

  // A18 - lifecycle/source status reports no automatic monitoring and does not mutate last_checked.
  const life = await post('/api/clinical-note/guidelines/lifecycle', {});
  assert.equal(life.status, 200);
  assert.equal(life.body.monitoring?.automatic_monitor_active, false);
  assert.equal(life.body.last_checked_mutated, false);
  report.journeys.push({ id: 'CTR-18-lifecycle-no-auto-mutation', status: 'PASS', monitor: life.body.monitoring?.state });
});

console.log(JSON.stringify(report, null, 2));
