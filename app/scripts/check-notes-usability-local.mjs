import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { chromiumPath } from './chromium.mjs';

// Actual local API, PDF parser, browser and export transport. Only synthetic text.
const root = fileURLToPath(new URL('../../', import.meta.url));
const evidence = path.join(process.env.EMERGENCY_NOTES_QA_DIR || path.join(root, '.local-review'), `notes-usability-${new Date().toISOString().replace(/[:.]/g, '-')}`);
const python = process.env.CLINICAL_QA_PYTHON || path.join(root, '.venv-local-review', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const base = 'http://127.0.0.1:5193';
const copy = JSON.parse(await readFile(new URL('../src/clinical-note/integrationCopy.locales.json', import.meta.url), 'utf8')).es;
await mkdir(evidence, { recursive: true });

function syntheticPdf(lines) {
  const escaped = lines.map(line => line.replace(/([\\()])/g, '\\$1'));
  const stream = `BT /F1 12 Tf 40 780 Td 18 TL ${escaped.map(line => `(${line}) Tj T*`).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

const fixture = path.join(evidence, 'INFORME_SINTETICO.pdf');
await writeFile(fixture, syntheticPdf([
  'Antecedentes: asma sintetica',
  'Tratamiento habitual: medicacion de prueba sin pauta',
  'Motivo de consulta: tos sintetica',
  'Enfermedad actual: tos de dos dias para prueba',
  'Analitica: hemoglobina 13 g/dL',
  'Evolucion: observacion sintetica sin incidencias documentadas',
]));

let launchOutput = '';
const launcher = spawn(python, ['-u', 'scripts/run_local_review.py', '--notes-only', '--score-review', '--ui-port', '5193', '--clinical-port', '8785', '--evidence-dir', path.join(evidence, 'launcher')], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
launcher.stdout.on('data', chunk => { launchOutput += chunk; });
launcher.stderr.on('data', chunk => { launchOutput += chunk; });
const report = { browser: null, journeys: [], errors: [], synthetic: true, windows_tested: false, evidence };
let browser;
let context;
let page;
let failure;
try {
  await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error(`Launcher timeout: ${launchOutput}`)), 60000);
    const ready = chunk => { if (String(chunk).includes('Ctrl+C')) { clearTimeout(deadline); resolve(); } };
    launcher.stdout.on('data', ready);
    launcher.once('error', error => { clearTimeout(deadline); reject(error); });
    launcher.once('exit', code => { clearTimeout(deadline); reject(new Error(`Launcher exited ${code}: ${launchOutput}`)); });
  });
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  report.browser = browser.version();
  context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => localStorage.setItem('emergency.lang', 'es'));
  page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.goto(`${base}/clinical-note?tab=text`);
  await page.getByTestId('free-text-original').waitFor();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: copy.addFiles, exact: true }).first().click(),
  ]);
  await chooser.setFiles(fixture);
  await page.getByTestId('integration-docs').locator('strong').filter({ hasText: 'INFORME_SINTETICO.pdf' }).waitFor();
  await page.getByTestId('integration-extract').click();
  assert.equal(await page.getByTestId('integration-apply').isDisabled(), true);
  await page.getByTestId('live-review-routine').click();
  const integrated = page.getByTestId('integration-report');
  await integrated.waitFor();
  const extracted = await integrated.inputValue();
  for (const literal of ['asma sintetica', 'medicacion de prueba sin pauta', 'tos sintetica', 'hemoglobina 13 g/dL']) assert.ok(extracted.includes(literal), `missing PDF literal: ${literal}`);
  report.journeys.push({ id: 'shortcut-real-pdf-parser', result: 'PASS' });

  await page.getByTestId('live-toggle-sources').click();
  await page.getByTestId('free-text-original').fill('Motivo de consulta: revision del texto pegado');
  assert.equal(await page.getByTestId('integration-apply').isDisabled(), true);
  assert.equal(await page.getByTestId('integration-copy').isDisabled(), true);
  await page.getByTestId('integration-extract').click();
  await page.getByTestId('live-review-routine').click();
  assert.ok((await integrated.inputValue()).includes('revision del texto pegado'));
  await page.getByTestId('integration-apply').click();
  await page.getByTestId('integration-apply').click();
  await page.getByTestId('note-tab-history').click();
  const history = await page.locator('textarea').evaluateAll(elements => elements.map(element => element.value));
  assert.equal(history.filter(value => value.includes('asma sintetica')).length, 1);
  assert.equal(history.find(value => value.includes('asma sintetica')).split('asma sintetica').length - 1, 1);
  assert.equal(history.filter(value => value.includes('revision del texto pegado')).length, 1);
  assert.equal(history.find(value => value.includes('revision del texto pegado')).split('revision del texto pegado').length - 1, 1);
  report.journeys.push({ id: 'pending-paste-and-apply-without-duplication', result: 'PASS' });

  await page.getByTestId('note-tab-export').click();
  const pdfButton = page.getByRole('button', { name: 'PDF', exact: true }).first();
  assert.equal(await pdfButton.isDisabled(), true, 'export needs explicit review');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  for (const [label, name, signature] of [['PDF', 'nota-sintetica.pdf', '%PDF'], ['Word (.docx)', 'nota-sintetica.docx', 'PK']]) {
    const [result, response] = await Promise.all([
      page.waitForEvent('download'),
      page.waitForResponse(response => response.url() === `${base}/api/clinical-note/export` && response.request().method() === 'POST'),
      page.getByRole('button', { name: label, exact: true }).first().click(),
    ]);
    assert.equal(response.status(), 200);
    assert.equal(await result.failure(), null);
    const destination = path.join(evidence, name);
    await result.saveAs(destination);
    assert.ok((await readFile(destination)).subarray(0, signature.length).toString() === signature);
    const returned = await response.json();
    assert.deepEqual(await readFile(destination), Buffer.from(returned.content_base64, 'base64'));
    execFileSync(python, ['-c', `import sys, zipfile, xml.etree.ElementTree as ET
from pypdf import PdfReader
p=sys.argv[1]
if p.endswith('.pdf'):
 text=' '.join(page.extract_text() or '' for page in PdfReader(p).pages)
else:
 with zipfile.ZipFile(p) as z:
  text=' '.join(ET.fromstring(z.read('word/document.xml')).itertext())
text=' '.join(text.split())
for literal in ['asma sintetica', 'revision del texto pegado', 'medicacion de prueba sin pauta', 'hemoglobina 13 g/dL', 'observacion sintetica sin incidencias documentadas']:
 assert literal in text, (p, literal)
`, destination]);
    report.journeys.push({ id: `real-backend-${name}`, result: 'PASS' });
  }

  await page.getByTestId('note-tab-text').click();
  await page.getByTestId('integration-note').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(evidence, 'nota-estructurada-escritorio.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('integration-note').scrollIntoViewIfNeeded();
  const dimensions = await page.evaluate(() => ({ width: globalThis.innerWidth, content: globalThis.document.documentElement.scrollWidth }));
  assert.ok(dimensions.content <= dimensions.width + 1, `horizontal overflow ${JSON.stringify(dimensions)}`);
  await page.screenshot({ path: path.join(evidence, 'nota-estructurada-movil.png') });
  report.journeys.push({ id: '390px-no-horizontal-overflow', result: 'PASS' });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Nueva nota', exact: true }).click();
  await page.getByTestId('note-tab-text').click();
  await page.getByTestId('free-text-original').fill('Motivo de consulta: texto original sintetico');
  await page.getByTestId('integration-extract').click();
  let item = page.getByTestId('integration-item');
  assert.equal(await item.count(), 1);
  await item.locator('summary').filter({ hasText: copy.quickEntry.edit }).click();
  await item.getByRole('textbox').fill('texto corregido sintetico');
  await item.getByRole('button', { name: copy.deleteItem, exact: true }).click();
  assert.equal(await page.getByTestId('integration-item').count(), 0);
  await page.getByRole('button', { name: copy.restoreItem, exact: true }).click();
  item = page.getByTestId('integration-item');
  await item.locator('summary').filter({ hasText: copy.quickEntry.edit }).click();
  assert.equal(await item.getByRole('textbox').inputValue(), 'texto corregido sintetico');
  await item.getByRole('button', { name: new RegExp(copy.consult) }).click();
  assert.ok((await page.getByTestId('integration-quote').innerText()).includes('texto original sintetico'));
  report.journeys.push({ id: 'restore-last-fragment-and-original-quote', result: 'PASS' });

  await page.getByTestId('live-toggle-sources').click();
  await page.getByTestId('note-advanced-text').locator('summary').click();
  await page.getByTestId('free-text-structure').click();
  await page.getByTestId('free-text-generate').click();
  const final = await page.getByTestId('free-text-final').inputValue();
  await page.getByTestId('free-text-original').fill('Motivo de consulta: nuevo original sintetico');
  await page.getByTestId('free-text-final').fill(`${final}\nCorreccion manual para conservar.`);
  assert.equal(await page.getByTestId('free-text-use-final').isDisabled(), true);
  assert.equal(await page.getByTestId('free-text-copy').isDisabled(), true);
  await page.getByTestId('note-tab-history').click();
  await page.getByTestId('note-tab-text').click();
  assert.equal(await page.getByTestId('free-text-use-final').isDisabled(), true);
  assert.ok((await page.getByTestId('free-text-final').inputValue()).includes('Correccion manual para conservar.'));
  await page.getByTestId('free-text-acknowledge-source').click();
  assert.equal(await page.getByTestId('free-text-use-final').isDisabled(), false);
  report.journeys.push({ id: 'stale-generated-final-retains-edits-and-needs-review', result: 'PASS' });
  assert.deepEqual(report.errors, []);
} catch (error) {
  failure = error;
  if (page) {
    await writeFile(path.join(evidence, 'failure-screen.txt'), await page.locator('body').innerText().catch(() => 'unavailable'));
    await page.screenshot({ path: path.join(evidence, 'failure.png') }).catch(() => {});
  }
} finally {
  await browser?.close().catch(error => { failure ??= error; });
  launcher.kill('SIGINT');
  try {
    if (launcher.exitCode === null && launcher.signalCode === null) await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Launcher did not stop within 10 seconds')), 10000);
      launcher.once('exit', () => { clearTimeout(timeout); resolve(); });
    });
    assert.equal(launcher.exitCode, 0);
    report.shutdown = JSON.parse(await readFile(path.join(evidence, 'launcher', 'STOP.json'), 'utf8'));
  } catch (error) { failure ??= error; }
  report.result = failure ? 'FAIL' : 'PASS';
  if (failure) report.failure = String(failure);
  await writeFile(path.join(evidence, 'browser-results.json'), JSON.stringify(report, null, 2));
  await writeFile(path.join(evidence, 'launcher-console.log'), launchOutput);
  console.log(JSON.stringify(report, null, 2));
}
if (failure) throw failure;
