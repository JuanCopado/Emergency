import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withClinicalApp } from './functional-harness.mjs';

// Real browser journeys of the TESTS tab against the real clinical backend (synthetic reports only):
// connected canonical formulas run through review, reviewer-only fields stay blocked until the physician enters
// them, an unsupported unit is never converted, and nothing is calculated without the explicit confirmation.
const copy = JSON.parse(readFileSync(new URL('../src/clinical-note/therapyCopy.locales.json', import.meta.url), 'utf8')).es;
const fields = JSON.parse(readFileSync(new URL('../src/clinical-note/testsFields.locales.json', import.meta.url), 'utf8')).es;
const report = { journeys: [], errors: [] };
const REPORT = 'Na 140 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L\nAlbumina 2 g/dL\nCr 1.2 mg/dL\nGlucosa 27.7 mmol/L';

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));
  await page.goto(`${base}/clinical-note?tab=mcdt`);
  await page.getByRole('button', { name: '+ Analítica' }).click();
  await page.getByLabel('Nombre de la prueba').fill('Analítica SYNTHETIC');
  await page.locator('textarea').first().fill(REPORT);
  await page.getByRole('button', { name: 'Crear tarjeta para revisión' }).click();
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await page.getByTestId('note-tab-export').click();
  await page.getByRole('checkbox').first().check();
  await page.getByTestId('note-tab-mcdt').click();

  const panel = page.getByTestId('tests-calculation-panel');
  const review = page.getByTestId('tests-calc-review');
  const choose = async calculator => {
    await page.getByTestId('tests-calc-calculator').selectOption(calculator);
    await panel.getByRole('button', { name: copy.testsCalcOriginal }).first().click();
    await review.waitFor();
  };
  const run = panel.getByRole('button', { name: copy.testsCalcRun });
  const confirm = review.getByRole('checkbox');

  // 1. Albumin-corrected anion gap: every value read from the original report, review gate, result from the engine.
  await choose('albumin-corrected-anion-gap');
  assert.equal(await run.isDisabled(), true, 'cannot run before the explicit confirmation');
  await confirm.check();
  await run.click();
  const result = page.getByTestId('tests-calc-result');
  await result.waitFor().catch(async error => { console.log(await panel.innerText()); throw error; });
  const text = await result.innerText();
  assert.match(text, /25/);
  assert.match(text, /mmol\/L/);
  assert.match(text, new RegExp(fields.calculators['albumin-corrected-anion-gap']));
  report.journeys.push({ id: 'albumin-corrected-anion-gap', value: '25 mmol/L', review_gate: 'PASS' });

  // 2. Cockcroft-Gault: age, weight and sex are reviewer-only; the run stays blocked until the physician enters them.
  await choose('cockcroft-gault');
  await confirm.check();
  assert.equal(await run.isDisabled(), true, 'reviewer-only fields missing');
  assert.equal(await review.getByText(fields.reviewerOnly).count(), 3);
  const inputs = review.locator('input[inputmode="decimal"]');
  // Order of the declared fields: creatinine (read), age, weight.
  await inputs.nth(1).fill('60');
  await inputs.nth(2).fill('70');
  await review.getByRole('combobox').selectOption('male');
  await confirm.check();
  await run.click();
  await page.getByTestId('tests-calc-result').filter({ hasText: /64\.81/ }).waitFor();
  report.journeys.push({ id: 'cockcroft-gault', reviewer_only_fields_blocked_then_entered: 'PASS', value: '64.81 mL/min' });

  // 3. Corrected sodium: glucose reported in mmol/L is never converted; the formula stays blocked.
  await choose('corrected-sodium-glucose');
  await confirm.check();
  assert.equal(await run.isDisabled(), true, 'glucose in mmol/L is not accepted as mg/dL');
  report.journeys.push({ id: 'corrected-sodium-glucose', unit_not_converted: 'PASS' });

  // 4. The derived results are recorded in the note as calculations, never as laboratory reports.
  await page.getByTestId('note-tab-mcdt').click();
  assert.equal(await panel.getByText('calculated_result').count() >= 2, true);
  report.journeys.push({ id: 'derived-results-recorded', result: 'PASS' });

  assert.deepEqual(report.errors, []);
});

console.log(JSON.stringify(report, null, 2));
