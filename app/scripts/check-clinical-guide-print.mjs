// Run after npm run build. Uses an installed browser, and pypdf from
// clinical/requirements-test.txt via CLINICAL_QA_PYTHON (default: python).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { chromiumPath } from './chromium.mjs';

const guides = JSON.parse(await readFile(new URL('../src/data/generatedClinicalGuides.json', import.meta.url), 'utf8'));
const compact = (text) => text.replace(/\s+/g, '');
const pdfText = async (page) => {
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const extract = spawnSync(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-c',
    'import io,sys; from pypdf import PdfReader; sys.stdout.buffer.write("\\n".join(p.extract_text() for p in PdfReader(io.BytesIO(sys.stdin.buffer.read())).pages).encode("utf-8"))',
  ], { input: pdf, maxBuffer: 10 * 1024 * 1024 });
  assert.equal(extract.status, 0, extract.stderr?.toString());
  return extract.stdout.toString('utf8');
};
const server = await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
let browser;
try {
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  for (const [path, id] of [
    ['/clinical/airway-rsi', 'airway-rsi'],
    ['/guides/airway-rsi', 'airway-rsi'],
    ['/guides/vf-pvt', 'adult-cardiac-arrest'],
    ['/guides/clinical-scores-calculators', 'clinical-scores-calculators'],
  ]) {
    const guide = guides.find((item) => item.id === id);
    await page.emulateMedia({ media: 'screen' });
    await page.goto(`http://127.0.0.1:4173${path}`, { waitUntil: 'networkidle' });
    const body = page.locator('.canonical-body');
    const source = page.locator('details.guide-source').filter({ has: body });
    const summary = source.locator('summary');
    await summary.waitFor();
    assert.equal(await source.getAttribute('open'), null, `${path}: source must start closed`);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await source.isVisible(), false, `${path}: closed source should be excluded from print`);
    await page.emulateMedia({ media: 'screen' });
    await summary.click();
    await body.waitFor({ state: 'visible' });
    await page.emulateMedia({ media: 'print' });
    assert.equal(await body.isVisible(), true, `${path}: expanded source must be printable`);
    const text = compact(await pdfText(page));
    for (const raw of [guide.sharedPreamble, guide.sectionBody].filter(Boolean).join('\n\n').split('\n')) {
      const line = raw.trim().replace(/^#{1,4} |^- /, '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
      if (line) assert.ok(text.includes(compact(line)), `${path}: missing PDF text: ${line}`);
    }
    const sentinel = guide.sharedPreamble.split('\n').find((line) => line.startsWith('Shared gate:'));
    if (sentinel) assert.equal(text.split(compact(sentinel)).length - 1, 1, `${path}: duplicated safety preamble`);
    console.log(`PASS ${path}: canonical preamble and every body line extracted from browser PDF`);
  }

  // Calculator sheet: printed as the browser menu would, without touching the page's own button.
  await page.emulateMedia({ media: null });
  await page.goto('http://127.0.0.1:4173/calculator?drug=levosimendan', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('emergency.lang', 'en'));
  await page.reload({ waitUntil: 'networkidle' });
  const weight = page.getByTestId('calc-weight');
  await weight.waitFor();
  const noRate = compact('No infusion rate is printed');
  let text = compact(await pdfText(page));
  assert.ok(text.includes(noRate), 'calculator without weight: must say that no rate is printed');
  assert.ok(!/\dmL\/h/.test(text), 'calculator without weight: must not print a rate');
  await weight.fill('70');
  const rate = compact(`${await page.getByTestId('rate-display').textContent()} mL/h`);
  text = compact(await pdfText(page));
  for (const part of [rate, '70kg', 'Contraindications', 'Cautions', 'doesnotidentifythepatient']) assert.ok(text.includes(part), `calculator: missing PDF text: ${part}`);
  assert.ok(!text.includes(noRate), 'calculator with weight: rate expected');
  assert.equal(await page.locator('.calc-print-sheet').count(), 0, 'calculator sheet must be removed after printing');
  console.log('PASS /calculator: sheet with and without weight extracted from browser PDF');

  await page.goto('http://127.0.0.1:4173/drugs', { waitUntil: 'networkidle' });
  assert.match(compact(await pdfText(page)), /^Thisscreenisnotsetupforprinting\.[^.]*\.$/, '/drugs: only the notice must be printed');
  console.log('PASS /drugs: prints the notice instead of blank pages');
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
