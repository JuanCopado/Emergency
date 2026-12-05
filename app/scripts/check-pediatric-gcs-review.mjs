import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { chromiumPath } from './chromium.mjs';
import { clinicalTestSession } from './clinical-test-session.mjs';

// Synthetic opt-in review only, in a separate Node process. Never enable this in an individual installation.
assert.notEqual(process.env.EMERGENCY_INDIVIDUAL_BUILD, '1');
const uiPort = 4181;
const base = `http://127.0.0.1:${uiPort}`;
Object.assign(process.env, {
  EMERGENCY_LOCAL_REVIEW: '1', EMERGENCY_SCORE_REVIEW: '1',
  EMERGENCY_LOCAL_REVIEW_NOTES_ONLY: '1', EMERGENCY_LOCAL_REVIEW_PORT: String(uiPort),
});
const session = clinicalTestSession(uiPort);
const api = spawn(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-u', '-c', session.python], {
  cwd: fileURLToPath(new URL('../../clinical/scripts/', import.meta.url)),
  env: session.environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
});
let server, browser;
const errors = [];
try {
  const port = await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('GCS review API startup timeout')), 15000);
    api.stdout.on('data', data => {
      output += data;
      if (/^\d+\r?\n/.test(output)) { clearTimeout(timeout); resolve(Number(output.trim())); }
    });
    api.stderr.on('data', () => {});
    api.on('error', error => { clearTimeout(timeout); reject(error); });
    api.on('exit', code => { clearTimeout(timeout); reject(new Error(`GCS review API exited ${code}`)); });
  });
  process.env.EMERGENCY_LOCAL_CLINICAL_PORT = String(port);
  server = await createServer({ logLevel: 'error' });
  await server.listen();
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  const context = await browser.newContext({ serviceWorkers: 'block', extraHTTPHeaders: session.headers });
  await context.addInitScript(() => { localStorage.setItem('emergency.lang', 'es'); });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  const requests = [];
  page.on('request', request => {
    if (request.url().endsWith('/api/clinical-scores/calculate')) requests.push(request.postDataJSON());
  });
  const field = key => page.locator(`[data-field="${key}"]`);
  const result = page.getByRole('region', { name: 'Resultado e interpretación' });
  const calculate = page.getByRole('button', { name: 'Calcular', exact: true });
  const original = page.locator('pre');
  const eye = 'Apertura ocular: 4 · Espontánea';
  const older = 'Respuesta motora: 6 · Obedece órdenes verbales';
  const younger = 'Respuesta motora: 6 · Movimiento espontáneo u obedece órdenes verbales';
  const motorId = JSON.stringify('obeys_or_normal_spontaneous');
  const submit = async (values, total, status) => {
    const before = requests.length;
    const pending = page.waitForResponse(response => response.url().endsWith('/api/clinical-scores/calculate'));
    await calculate.click();
    const response = await pending;
    const body = await response.json();
    assert.equal(response.status(), 200, JSON.stringify(body));
    assert.equal(requests.length, before + 1);
    assert.equal(requests[before].score_id, 'pediatric-gcs');
    assert.deepEqual(requests[before].values, values);
    assert.deepEqual(body.inputs, values);
    assert.equal(body.result.total, total);
    assert.equal(body.result.status, status);
    assert.equal(body.clinical_status, 'CLINICALLY_PENDING');
    await result.waitFor();
  };
  const blocked = async (name) => {
    const before = requests.length;
    await calculate.click();
    await page.getByRole('alert').filter({ hasText: name }).waitFor();
    assert.equal(requests.length, before);
    assert.equal(await result.count(), 0);
  };
  await page.goto(`${base}/scores?score=pediatric-gcs&mode=document`);
  await field('age_years').waitFor();
  assert.equal(await page.locator('meta[name="emergency-local-review"]').getAttribute('content'), 'synthetic-only');
  const conflictingAge = ['Edad (años): 18', 'Edad (años): 5', eye,
    'Respuesta verbal: 1 · Sin respuesta al dolor', 'Respuesta motora: No evaluable (NT)'].join('\n');
  await page.locator('textarea').fill(conflictingAge);
  assert.equal(await field('age_years').inputValue(), '');
  assert.equal(await field('motor').inputValue(), JSON.stringify('nt'));
  assert.equal(await original.textContent(), conflictingAge);
  await blocked('Edad');
  await field('age_years').fill('5');
  await submit({ age_years: 5, eye: 'spontaneous', verbal: 'none', motor: 'nt' }, null, 'not_testable_component_present');
  assert.equal(await original.textContent(), conflictingAge);
  console.log('PASS pediatric-gcs review: unresolved source age, manual choice, canonical NT/null total');
  const ocularConflict = ['Edad (años): 5', eye, 'Apertura ocular: No abre los ojos',
    'Respuesta verbal: 5 · Orientado y conversa', older].join('\n');
  await page.locator('textarea').fill(ocularConflict);
  assert.equal(await field('eye').inputValue(), '');
  assert.equal(await field('motor').inputValue(), motorId);
  await blocked('Apertura ocular');
  await field('eye').selectOption(JSON.stringify('none'));
  await submit({ age_years: 5, eye: 'none', verbal: 'oriented', motor: 'obeys_or_normal_spontaneous' }, 12, 'complete');
  assert.equal(await original.textContent(), ocularConflict);
  console.log('PASS pediatric-gcs review: conflicting eye literals, blocked calculation, explicit manual resolution');

  for (const conflict of [younger, 'Respuesta motora: No obedece órdenes verbales']) {
    const source = ['Edad (años): 5', eye, 'Respuesta verbal: 5 · Orientado y conversa', conflict, older].join('\n');
    await page.locator('textarea').fill(source);
    assert.equal(await field('age_years').inputValue(), '5');
    assert.equal(await field('motor').inputValue(), '');
    assert.equal(await original.textContent(), source);
    await blocked('Respuesta motora');
    await field('motor').selectOption(motorId);
    await submit({ age_years: 5, eye: 'spontaneous', verbal: 'oriented', motor: 'obeys_or_normal_spontaneous' }, 15, 'complete');
    await field('age_years').fill('3');
    assert.equal(await field('eye').inputValue(), JSON.stringify('spontaneous'));
    assert.equal(await field('verbal').inputValue(), '');
    assert.equal(await field('motor').inputValue(), '');
    await blocked('Respuesta verbal');
    await field('verbal').selectOption(JSON.stringify('alert_babbles_coos_words_usual'));
    await field('motor').selectOption(motorId);
    await submit({ age_years: 3, eye: 'spontaneous', verbal: 'alert_babbles_coos_words_usual', motor: 'obeys_or_normal_spontaneous' }, 15, 'complete');
    assert.equal(await original.textContent(), source);
    console.log(`PASS pediatric-gcs review: ${conflict}, manual resolution, age-band reconfirmation`);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS pediatric-gcs review: Chromium ${browser.version()}, ${requests.length} real calculation requests; no export tested`);
} finally {
  await browser?.close();
  await server?.close();
  api.kill();
}
