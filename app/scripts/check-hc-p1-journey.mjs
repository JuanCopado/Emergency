// HC P1 (issue #208, order CIERRE EJECUTIVO P1 06/12/2026): real browser journey on the production build with the
// real Python API. Synthetic Antigravity batches only; no patient data, no external transmission.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';
import { chromiumPath } from './chromium.mjs';
import { clinicalTestSession } from './clinical-test-session.mjs';

const UI_PORT = 4191;
const appRoot = fileURLToPath(new URL('../', import.meta.url));
assert.ok(existsSync(join(appRoot, 'dist/index.html')), 'Run the current production build before this check');
const captures = process.env.UI_QA_SCREENSHOTS || fileURLToPath(new URL('../../docs/coordination/hc-p1-20261206/', import.meta.url));
mkdirSync(captures, { recursive: true });
const session = clinicalTestSession(UI_PORT);
const backend = spawn(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-u', '-c', session.python], {
  cwd: fileURLToPath(new URL('../../clinical/scripts/', import.meta.url)),
  env: session.environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
});
const baseUrl = `http://127.0.0.1:${UI_PORT}`;
const errors = [];
const log = [];
const pass = message => { log.push(`PASS ${message}`); console.log(`PASS ${message}`); };
let server, browser;

// Exact Antigravity batches (synthetic).
const BATCH_1 = [
  'Mulher 64 anos. Acude por disnea súbita y dolor torácico pleurítico desde hace 3 horas.',
  'HTA, DM2 en tratamiento con metformina 850 mg/12h. Tomaba apixabán el año pasado.',
  'Alergia a penicilina.',
  'Peso 78 kg.',
  'POCUS: ventrículo derecho dilatado, sin derrame pericárdico.',
  'Não se descarta tromboembolismo pulmonar. Iniciado O2 em cânula nasal 3 L/min, paracetamol 1 g EV.',
].join('\n');
const BATCH_2 = 'Nega alergia à dipirona.\nCorreção: peso real medido 80 kg (não 78 kg).';

async function overflow(page) {
  return page.evaluate(() => {
    const viewport = globalThis.window.innerWidth;
    const wide = [...globalThis.document.querySelectorAll('body *')]
      .map(element => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.right > viewport + 1 && rect.width > 0)
      .map(({ element, rect }) => ({ tag: element.tagName.toLowerCase(), testid: element.getAttribute('data-testid'), cls: String(element.className).slice(0, 80), right: Math.round(rect.right), width: Math.round(rect.width) }))
      .slice(0, 12);
    return { viewport, document: globalThis.document.documentElement.scrollWidth, body: globalThis.document.body.scrollWidth, wide };
  });
}

async function noHorizontalOverflow(page, label) {
  const dimensions = await overflow(page);
  assert.ok(dimensions.document <= dimensions.viewport + 1 && dimensions.body <= dimensions.viewport + 1,
    `${label}: horizontal overflow ${JSON.stringify(dimensions)}`);
}

async function shoot(page, name, widths = [1366, 390]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.waitForTimeout(150);
    await noHorizontalOverflow(page, `${name} ${width}px`);
    await page.screenshot({ path: join(captures, `${name}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1366, height: 900 });
}

try {
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Clinical API startup timeout')), 15000);
    let output = '';
    backend.stdout.on('data', data => {
      output += data.toString();
      if (/^\d+\r?\n/.test(output)) { clearTimeout(timeout); resolve(Number(output.trim())); }
    });
    backend.on('error', error => { clearTimeout(timeout); reject(error); });
    backend.on('exit', code => { clearTimeout(timeout); reject(new Error(`Clinical API exited: ${code}`)); });
  });
  server = process.env.HC_DEV ? await createServer({ root: appRoot, server: {
    host: '127.0.0.1', port: UI_PORT, strictPort: true,
    proxy: { '/api/clinical-note': session.proxy(process.env.HC_NO_API ? 9 : port) },
  }, logLevel: 'error' }).then(dev => dev.listen()) : await preview({ root: appRoot, preview: {
    host: '127.0.0.1', port: UI_PORT, strictPort: true,
    proxy: { '/api/clinical-note': session.proxy(process.env.HC_NO_API ? 9 : port) },
  }, logLevel: 'error' });
  const executablePath = process.env.CHROMIUM_PATH || (existsSync(chromium.executablePath()) ? chromium.executablePath() : chromiumPath());
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => localStorage.setItem('emergency.lang', 'es'));
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(`${baseUrl}/clinical-note?tab=text`);
  await page.getByTestId('hc-workspace').waitFor();
  await page.getByTestId('hc-input').fill(BATCH_1);
  await page.getByTestId('hc-add').click();
  await page.getByTestId('hc-input').fill(BATCH_2);
  await page.getByTestId('hc-add').click();
  await page.getByTestId('hc-recon').waitFor();
  if (process.env.HC_PROBE === 'ag') {
    // Antigravity sequence: wide viewport, two batches, Historia/Exportar and back, then 390×844.
    await page.setViewportSize({ width: 1320, height: 800 });
    for (const id of ['note-tab-history', 'note-tab-text', 'note-tab-export', 'note-tab-text']) { await page.getByTestId(id).click(); await page.waitForTimeout(200); }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const o = await overflow(page);
    const sections = await page.locator('section').evaluateAll(nodes => nodes.map(node => [node.getAttribute('data-testid') || node.className.slice(0, 60), Math.round(node.getBoundingClientRect().width)]));
    console.log(JSON.stringify({ ...o, sections }, null, 1));
    process.exit(0);
  }
  if (process.env.HC_PROBE === 'libre') {
    // Before/after evidence for HC-LIBRE-01: batches after Historia/Exportar and back.
    const count = () => page.getByTestId('hc-batch').count();
    const before = await count();
    for (const id of ['note-tab-history', 'note-tab-export', 'note-tab-text']) { await page.getByTestId(id).click(); await page.waitForTimeout(200); }
    await page.getByTestId('hc-workspace').waitFor();
    console.log(JSON.stringify({ batchesBeforeTour: before, batchesAfterTour: await count(), reconPanel: await page.getByTestId('hc-recon').count() }));
    process.exit(0);
  }
  if (process.env.HC_PROBE === 'long') {
    await page.getByTestId('hc-input').fill(`Informe adjunto ${'ABCDEFGHIJ'.repeat(30)} y referencia https://example.invalid/${'x'.repeat(200)}`);
    await page.getByTestId('hc-add').click();
    await page.waitForTimeout(400);
    for (const id of ['hc-structured', 'hc-final', 'hc-original']) { const t = page.getByTestId(id).first(); if (await t.count()) await t.click().catch(() => {}); }
    for (const id of ['note-tab-history', 'note-tab-text', 'note-tab-export']) { await page.getByTestId(id).click(); await page.waitForTimeout(250);
      const o = await overflow(page); console.log(id, o.document, JSON.stringify(o.wide.filter(entry => !String(entry.testid).startsWith('note-tab-') && !entry.cls.includes('min-w-max')).slice(0, 4))); }
    process.exit(0);
  }
  if (process.env.HC_PROBE === 'views') {
    const report = {};
    for (const id of ['hc-structured', 'hc-final', 'hc-original']) {
      const target = page.getByTestId(id).first();
      if (await target.count()) { await target.click().catch(() => {}); await page.waitForTimeout(250); }
      const o = await overflow(page);
      report[id] = { document: o.document, wide: o.wide.filter(entry => !String(entry.testid).startsWith('note-tab-') && !entry.cls.includes('min-w-max')).slice(0, 5) };
    }
    for (const source of await page.getByTestId('hc-source').all()) await source.click().catch(() => {});
    const o = await overflow(page);
    report.sources = { document: o.document, wide: o.wide.filter(entry => !String(entry.testid).startsWith('note-tab-') && !entry.cls.includes('min-w-max')).slice(0, 5) };
    console.log(JSON.stringify(report, null, 1));
    process.exit(0);
  }
  if (process.env.HC_PROBE) {
    const report = {};
    for (const id of await page.locator('[data-testid^="note-tab-"]').evaluateAll(nodes => nodes.map(node => node.dataset.testid))) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(300);
      const o = await overflow(page);
      report[id] = { document: o.document, wide: o.wide.filter(entry => !String(entry.testid).startsWith('note-tab-') && !entry.cls.includes('min-w-max')).slice(0, 4) };
    }
    console.log(JSON.stringify(report, null, 1));
    process.exit(0);
  }
  const text = async id => (await page.getByTestId(id).innerText()).replace(/\s+/g, ' ');
  const batches = () => page.getByTestId('hc-batch').count();
  const tour = async () => { for (const id of ['note-tab-history', 'note-tab-export', 'note-tab-text']) { await page.getByTestId(id).click(); await page.waitForTimeout(150); } await page.getByTestId('hc-workspace').waitFor(); };

  // HC-PLAN-01: 78 kg superseded, 80 kg only a candidate, calculation blocked until review.
  const weight = await text('hc-recon-weight');
  assert.match(weight, /78 kg \(sustituido\)/, weight);
  assert.match(weight, /pendiente/i, weight);
  const confirmButtons = await page.getByTestId('hc-recon-confirm-weight').allInnerTexts();
  assert.deepEqual(confirmButtons.map(value => value.trim()), ['Confirmar 80 kg'], `only 80 kg can be confirmed: ${confirmButtons}`);
  pass('HC-PLAN-01 two batches: 78 kg superseded, 80 kg pending confirmation, no way to confirm 78 kg');
  // HC-PT-01 / HC-CLASIF-01 / HC-LIBRE-02 in the rendered history.
  const finalDoc = await page.getByTestId('hc-final').inputValue();
  assert.match(finalDoc, /penicilina/i);
  assert.match(finalDoc, /negadas expresamente[^\n]*\n- Nega alergia à dipirona/i, 'specific denial kept as a denial');
  assert.doesNotMatch(finalDoc, /^(?!.*no equivale).*(?:sin alergias|sem alergias|no known allerg)/im, '«No consta»/denial never becomes «sin alergias»');
  assert.match(await text('hc-section-chief'), /Acude por disnea súbita y dolor torácico pleurítico desde hace 3 horas/i);
  assert.doesNotMatch(await text('hc-section-background'), /disnea/i, 'current illness is never past history');
  assert.match(await text('hc-section-assessment'), /Não se descarta tromboembolismo pulmonar/i);
  assert.match(await text('hc-section-assessment'), /no confirmado/i, 'suspicion, never ruled out');
  assert.match(await text('hc-section-evolution'), /Iniciado O2 em cânula nasal 3 L\/min/i);
  assert.doesNotMatch(finalDoc, /POCUS[^\n]*tromboembolismo/i, 'suspicion and treatments are not POCUS findings');
  pass('HC-PT-01/HC-CLASIF-01/HC-LIBRE-02: positive allergy and specific denial kept, no «sin alergias», presenting illness not antecedentes, TEP suspected, O2 as treatment given');
  await shoot(page, '01-texto-libre-dos-lotes');

  // HC-LIBRE-01: nothing is lost across tabs, at both widths.
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await tour();
    assert.equal(await batches(), 2, `batches kept after tab tour at ${width}px`);
    assert.match(await text('hc-recon-weight'), /78 kg \(sustituido\)/);
  }
  pass('HC-LIBRE-01 Texto libre → Historia → Exportar → Texto libre keeps both batches and the reconciliation (1366 and 390 px)');

  // Confirmation bound to the exact fingerprint; JSON contract v0.2.0-draft never authorises calculations.
  await page.getByTestId('hc-recon-confirm-weight').click();
  assert.match(await text('hc-recon-confirmed'), /80 kg/);
  await page.getByTestId('hc-reviewed').check();
  const download = page.waitForEvent('download');
  await page.getByTestId('hc-export-json').click();
  const file = await download;
  const jsonPath = join(captures, 'hc-plan-input-v0.2.0-draft.json');
  await file.saveAs(jsonPath);
  const payload = JSON.parse(readFileSync(jsonPath, 'utf8'));
  assert.equal(payload.contract.version, '0.2.0-draft');
  assert.equal(payload.contract.runtime_allowed, false);
  assert.equal(payload.contract.status, 'PROPOSED_PENDING_WORK_AND_CONSUMER_AGREEMENT');
  const critical = payload.critical.find(field => field.field === 'weight');
  assert.equal(critical.state, 'reconciled');
  assert.equal(critical.value, '80');
  assert.ok(critical.superseded_fact_ids.length > 0, 'superseded 78 kg kept with provenance');
  assert.equal(payload.receipt.reviewed, true);
  // Work 06/12: the receipt is bound to the pseudonymous episode, the exact version and the review hash.
  assert.match(payload.episode, /^ep-/);
  assert.equal(payload.receipt.episode, payload.episode);
  assert.equal(payload.receipt.history_version, payload.history_version);
  assert.equal(payload.receipt.review_hash, payload.review_hash);
  assert.equal(payload.receipt.rejection, null);
  assert.match(String(payload.content_hash), /^[0-9a-f]{6,}$/, 'payload carries the content hash the gate recomputes');
  assert.equal(payload.clinical_status, 'CLINICALLY_PENDING');
  pass('confirmation of 80 kg bound to the fingerprint; JSON v0.2.0-draft keeps 78 kg as superseded, runtime_allowed=false');
  await shoot(page, '02-peso-80-confirmado');

  // A later change invalidates confirmation and review.
  await page.getByTestId('hc-input').fill('Peso 82 kg.');
  await page.getByTestId('hc-add').click();
  assert.match(await text('hc-recon-weight'), /discordante/i);
  assert.equal(await page.getByTestId('hc-recon-confirmed').count(), 0);
  assert.equal(await page.getByTestId('hc-reviewed').isChecked(), false, 'review invalidated');
  assert.equal(await page.getByTestId('hc-export-json').isDisabled(), true);
  pass('new weight 82 kg: confirmation and review invalidated, export disabled until a new review');
  await shoot(page, '03-peso-cambiado-invalida');
  await tour();
  assert.equal(await batches(), 3);

  // New episode only through the explicit action; nothing carried over.
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Nueva nota', exact: true }).click();
  await page.getByTestId('note-tab-text').click();
  await page.getByTestId('hc-workspace').waitFor();
  assert.equal(await batches(), 0, 'new episode starts empty');
  assert.equal(await page.getByTestId('hc-recon').count(), 0);
  pass('Nueva nota (explicit, confirmed) starts an empty episode: no batches, no reconciliation carried over');
  await shoot(page, '04-nuevo-episodio-vacio');

  assert.deepEqual(errors, [], `Browser page errors: ${errors.join('; ')}`);
  pass('no page errors; synthetic data only; no external transmission (loopback API)');
  writeFileSync(join(captures, 'journey-log.txt'), `${log.join('\n')}\n`);
} finally {
  await browser?.close();
  if (server) await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
  backend.kill();
}
