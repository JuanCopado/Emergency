// Production UI connected to the actual Python calculator, using loopback only.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { chromiumPath } from './chromium.mjs';
import { clinicalTestSession } from './clinical-test-session.mjs';

const session = clinicalTestSession(4174);
const backend = spawn(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-u', '-c',
  session.python,
], { cwd: fileURLToPath(new URL('../../clinical/scripts/', import.meta.url)), env: session.environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let server, browser;
try {
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Pediatric API startup timeout')), 15000);
    let output = '';
    backend.stdout.on('data', (data) => {
      output += data.toString();
      if (/^\d+\r?\n/.test(output)) { clearTimeout(timeout); resolve(Number(output.trim())); }
    });
    backend.on('error', (error) => { clearTimeout(timeout); reject(error); });
    backend.on('exit', (code) => { clearTimeout(timeout); reject(new Error(`API exited: ${code}`)); });
  });
  server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true,
    proxy: { '/api/pediatric-outpatient': session.proxy(port) } }, logLevel: 'error' });
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  await page.addInitScript(() => localStorage.setItem('emergency.lang','es'));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4174/pediatrics');
  await page.getByRole('heading', { name: 'Pediatría ambulatoria' }).waitFor();
  await page.getByRole('button', { name: /pautas restantes/ }).click();
  assert.equal(await page.getByLabel('Pautas disponibles').getByRole('listitem').count(), 89);
  const choose = async (id) => { await page.goto(`http://127.0.0.1:4174/pediatrics?regimen=${id}`); await page.locator('form#pediatric-input').waitFor(); };
  const openDetails = () => page.evaluate(() => globalThis.document.querySelectorAll('form#pediatric-input details').forEach(d => { d.open = true; }));
  const tick = (name) => page.getByLabel(name, { exact: true }).check();
  const calculate = () => page.getByRole('button', { name: 'Comprobar y calcular' }).click();
  const result = () => page.getByRole('region', { name: 'Resultado pediátrico' });
  await choose('paracetamol-pain-fever-home');
  await page.getByLabel('Edad (meses)', { exact: true }).fill('120');
  await page.getByLabel('Peso real (kg)', { exact: true }).fill('55');
  await page.getByLabel('Peso ideal (kg)', { exact: true }).fill('35');
  await page.getByLabel('Duración elegida', { exact: false }).fill('2');
  await calculate(); await result().waitFor();
  assert.match(await result().innerText(), /Cálculo bloqueado/);
  console.log('PASS real API: missing home gate blocks paracetamol');
  await tick('home analgesia antipyresis appropriate'); await openDetails();
  await page.getByLabel('Concentración verificada (mg/mL)', { exact: true }).fill('24');
  await page.getByLabel('He verificado la concentración del producto exacto', { exact: true }).check();
  await calculate(); await result().waitFor();
  const text = await result().innerText();
  assert.match(text, /525/); assert.match(text, /21,9/); assert.match(text, /175/);
  assert.equal(await result().evaluate(el => el === el.ownerDocument.activeElement), true);
  if (process.env.UI_QA_SCREENSHOTS) {
    mkdirSync(process.env.UI_QA_SCREENSHOTS, { recursive: true });
    for (const width of [1366, 375]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 768 });
      await result().evaluate(el => el.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: join(process.env.UI_QA_SCREENSHOTS, `pediatric-result-${width}.webp`), type: 'webp', quality: 65 });
    }
  }
  console.log('PASS real API: paracetamol ideal-weight dose and complete course');
  // Use a valid synthetic weight so the request reaches the volume-rounding guard.
  await page.getByLabel('Peso ideal (kg)', {exact: true}).fill('1');
  await page.getByLabel('Concentración verificada (mg/mL)', {exact: true}).fill('1500');
  const exactProduct = page.getByLabel('He verificado la concentración del producto exacto', {exact: true});
  const externalProduct = page.getByLabel('Presentación externa al registro: ficha técnica comprobada', {exact: true});
  assert.equal(await exactProduct.isChecked(), false);
  assert.equal(await externalProduct.isChecked(), false);
  await externalProduct.check();
  assert.equal(await result().count(), 0);
  const isCalculation = url => url.endsWith('/api/pediatric-outpatient/calculate');
  let requests = 0;
  page.on('request', request => { if (isCalculation(request.url())) requests += 1; });
  // An altered concentration invalidates the exact-product verification.
  // An external technical-sheet confirmation alone must not send a calculation.
  await calculate();
  await page.getByRole('alert').filter({hasText: 'Confirma la presentación exacta antes de calcular mL'}).waitFor();
  assert.equal(requests, 0);
  assert.equal(await result().count(), 0);
  assert.equal(await page.getByRole('button', {name: /^Exportar /}).count(), 0);
  console.log('PASS client guard: changed concentration requires renewed exact-product verification');
  await exactProduct.check();
  assert.equal(await exactProduct.isChecked(), true);
  assert.equal(await externalProduct.isChecked(), true);
  const [roundedZero] = await Promise.all([
    page.waitForResponse(response => isCalculation(response.url()) && response.request().method() === 'POST'),
    calculate(),
  ]);
  assert.equal(requests, 1);
  assert.equal(roundedZero.status(), 422);
  await page.getByRole('alert').filter({hasText: 'Positive dose volume rounds to 0.0 mL at 0.1 mL precision'}).waitFor();
  assert.equal(await result().count(), 0);
  assert.equal(await page.getByRole('button', {name: /^Exportar /}).count(), 0);
  console.log('PASS real API: a positive dose rounded to zero removes the previous pediatric result and export actions');
  await choose('dexamethasone-croup-mild-moderate');
  await page.getByLabel('Edad (meses)', { exact: true }).fill('48');
  await page.getByLabel('Peso real (kg)', { exact: true }).fill('18');
  await tick('croup discharge criteria met'); await openDetails();
  await page.getByLabel('Concentración verificada (mg/mL)', { exact: true }).fill('0.4');
  await page.getByLabel('He verificado la concentración del producto exacto', { exact: true }).check();
  await calculate(); await result().waitFor();
  assert.match(await result().innerText(), /6,7[45]/);
  console.log('PASS real API: dexamethasone croup single-dose volume');
  await choose('rizatriptan-migraine-rch');
  await page.getByLabel('Edad (meses)', { exact: true }).fill('120');
  await page.getByLabel('Peso real (kg)', { exact: true }).fill('40');
  await tick('secondary headache red flags excluded');
  await calculate(); await page.getByRole('alert').filter({ hasText: 'no matching' }).waitFor();
  assert.equal(await result().count(), 0);
  console.log('PASS real API: unresolved 40 kg rizatriptan boundary remains blocked');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  if (server) await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
  backend.kill();
}
