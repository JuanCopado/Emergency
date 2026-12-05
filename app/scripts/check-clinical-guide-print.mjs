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
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  const port = server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  for (const [path, id, locale = 'es'] of [
    ['/clinical/airway-rsi', 'airway-rsi'],
    ['/guides/airway-rsi', 'airway-rsi'],
    ['/guides/vf-pvt', 'adult-cardiac-arrest'],
    ['/guides/clinical-scores-calculators', 'clinical-scores-calculators'],
    ['/clinical/pediatric-airway-rsi', 'pediatric-airway-rsi', 'pt'],
    ['/clinical/non-coronary-chest-pain', 'non-coronary-chest-pain', 'ar'],
    ['/guides/hypertensive-emergencies', 'hypertensive-emergencies', 'en'],
  ]) {
    const guide = guides.find((item) => item.id === id);
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.addInitScript(language => localStorage.setItem('emergency.lang', language), locale);
    await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle' });
    const lesson = page.getByTestId('guide-learning');
    await lesson.waitFor();
    const steps = lesson.getByTestId('guide-learning-steps').locator(':scope > li');
    const count = await steps.count();
    assert.ok(count > 1, `${path}: missing learning sequence`);
    const references = lesson.getByTestId('guide-learning-references');
    assert.equal(await references.count(), 1, `${path}: missing references`);
    const expectedSteps = await steps.evaluateAll(items => items.flatMap(item => {
      const parts = Array.from(item.querySelectorAll(':scope > strong, :scope > p'));
      return (parts.length ? parts : [item]).map(part => {
        const copy = part.cloneNode(true);
        for (const marker of copy.querySelectorAll('sup, [aria-hidden="true"]')) marker.remove();
        return copy.textContent.trim();
      });
    }));
    assert.equal(await page.locator('.canonical-body').count(), 0);
    await page.emulateMedia({ media: 'print' });
    const approvalNotice = await page.getByTestId('printed-clinical-status').innerText();
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const extract = spawnSync(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-c',
      'import io,sys; from pypdf import PdfReader; sys.stdout.buffer.write("\\n".join(p.extract_text() for p in PdfReader(io.BytesIO(sys.stdin.buffer.read())).pages).encode("utf-8"))',
    ], { input: pdf, maxBuffer: 10 * 1024 * 1024 });
    assert.equal(extract.status, 0, extract.stderr?.toString());
    const text = compact(extract.stdout.toString('utf8'));
    // PDF readers can reorder bidirectional runs separated by the middle dot.
    const noticeSegments = approvalNotice.normalize('NFKC').split('·').map(compact).filter(Boolean);
    assert.ok(noticeSegments.length && noticeSegments.every(part => text.normalize('NFKC').includes(part)), path + ': missing clinical status in PDF');
    for (const step of expectedSteps) {
      assert.ok(step && text.includes(compact(step)), `${path}: learning step missing from PDF: ${step}`);
    }
    for (const alternative of await lesson.locator('.learning-branches details p').allTextContents()) {
      assert.ok(text.includes(compact(alternative)), `${path}: missing conditional branch in print`);
    }
    const reference = await references.locator('a,code').first().textContent();
    assert.ok(reference?.trim() && text.includes(compact(reference)), `${path}: reference missing from PDF`);
    // Guard against a source dump even if a future component uses different CSS classes.
    const longestLine = guide.sectionBody.split('\n').sort((a, b) => b.length - a.length)[0]
      .replace(/^#+ |^- /, '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    for (const output of [text, compact(await page.locator('body').textContent())]) {
      assert.ok(!output.includes(compact(longestLine)), `${path}: reproduced an entire source passage`);
    }
    console.log(`PASS ${locale} ${path}: ${count} learning steps and provenance printed without the source text`);
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
