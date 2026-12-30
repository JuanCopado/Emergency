/* global document -- evaluated inside the browser page */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withClinicalApp } from './functional-harness.mjs';

// Real browser + real backend: fixed-dose isoprenaline infusion proposal, x1/x2/x4 concentration, validation and
// invalidation after a change, with exports. Expected mL/h values are hand-computed:
//   rate_mL_h = dose_mcg_min * 60 / (amount_mg * 1000 / volume_mL)
const copy = JSON.parse(readFileSync(new URL('../src/clinical-note/therapyCopy.locales.json', import.meta.url), 'utf8')).es;
const report = { journeys: [], errors: [] };

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));
  await page.goto(`${base}/clinical-note?tab=plan`);
  await page.getByLabel(copy.flowQuery).fill('perfusión de isoprenalina bloqueo AV completo');
  await page.getByTestId('note-tab-history').click();
  await page.getByLabel('Edad', { exact: true }).fill('70');
  await page.getByTestId('note-tab-plan').click();
  await page.getByLabel('He revisado las alergias de este caso', { exact: true }).check();
  await page.getByRole('radio', { name: 'Establecido por el médico', exact: true }).check();
  await page.getByLabel('He retirado identificadores', { exact: false }).check();
  await page.getByRole('button', { name: copy.flowRun, exact: true }).click();
  const proposal = page.getByTestId('flow-infusion-proposal').first();
  // The fixed initial dose is offered beside the request; nothing is calculated before it is confirmed.
  await page.getByTestId('flow-dose-confirm').getByText(copy.flowDoseInitial.replace('{dose}', '5'), { exact: true }).waitFor();
  assert.equal(await page.getByTestId('flow-dose-quote').innerText(), '«perfusión de isoprenalina bloqueo AV completo»');
  assert.equal(await proposal.count(), 0, 'no infusion before the confirmation');
  assert.doesNotMatch(await page.locator('main').innerText(), /\d mL\/h/);
  await page.getByRole('button', { name: copy.flowDoseConfirm.replace('{dose}', '5'), exact: true }).click();
  await proposal.waitFor();
  const option = async volume => {
    await proposal.getByRole('button', { name: new RegExp(`^${volume} mL`) }).waitFor();
    return proposal.getByRole('button', { name: new RegExp(`^${volume} mL`) });
  };
  const rate250 = async () => (await (await option(250)).innerText()).replace(/\s+/g, ' ');
  // x1: 5 mcg/min = 300 mcg/h; 1 mg / 250 mL = 4 mcg/mL; 300 / 4 = 75 mL/h.
  assert.match(await rate250(), /75 mL\/h · 4 mcg\/mL/);
  await (await option(250)).click();
  await proposal.getByRole('button', { name: '×2', exact: true }).click();
  // x2: 2 mg / 250 mL = 8 mcg/mL; 300 / 8 = 37.5 mL/h.
  await page.waitForFunction(() => /37,5 mL\/h · 8 mcg\/mL/.test(document.body.innerText));
  await proposal.getByRole('button', { name: '×4', exact: true }).click();
  // x4: 4 mg / 250 mL = 16 mcg/mL; 300 / 16 = 18.75 mL/h.
  await page.waitForFunction(() => /18,75 mL\/h · 16 mcg\/mL/.test(document.body.innerText));
  report.journeys.push({ id: 'isoprenaline-x1-x2-x4', x1: '75 mL/h', x2: '37.5 mL/h', x4: '18.75 mL/h', source: 'engine, hand-checked' });
  // Dose change recalculates through the engine: 7.5 mcg/min = 450 mcg/h; x1 over 250 mL (4 mcg/mL) = 112.5 mL/h.
  await proposal.getByRole('button', { name: '×1', exact: true }).click();
  await page.waitForFunction(() => /75 mL\/h · 4 mcg\/mL/.test(document.body.innerText));
  await proposal.getByLabel(copy.infusionDoseInput).fill('7.5');
  const privacy = page.getByLabel('He retirado identificadores', { exact: false });
  assert.equal(await privacy.isChecked(), false);
  await privacy.check();
  await proposal.getByRole('button', { name: copy.infusionRecalculate ?? 'Recalcular con estos valores' }).click();
  await page.waitForFunction(() => /112,5 mL\/h · 4 mcg\/mL/.test(document.body.innerText));
  report.journeys.push({ id: 'isoprenaline-dose-change', value: '112.5 mL/h' });
  assert.equal(await proposal.getByRole('button', { name: '×1', exact: true }).getAttribute('aria-pressed'), 'true');

  // Validation, edit preservation and invalidation after a concentration change (A03/A04).
  const MARKER = 'EDIT_MARKER_A03_KEEP_CLINICIAN_TEXT';
  await page.getByRole('button', { name: 'Editar pauta', exact: true }).click();
  const section = page.getByRole('textbox', { name: 'Reevaluación', exact: true });
  await section.fill(MARKER);
  await page.getByLabel('He retirado identificadores', { exact: false }).check();
  await page.getByLabel('He revisado el caso actual y la pauta completa', { exact: false }).check();
  await page.getByLabel('He aplicado la seguridad farmacológica central', { exact: false }).check();
  await page.getByRole('button', { name: /^(?:Validar pauta|Validar cambios)$/ }).click();
  await page.getByRole('button', { name: 'Pauta validada', exact: true }).waitFor();
  assert.match(await page.getByTestId('therapy-review-state').innerText(), /Revisión médica vigente/);
  report.journeys.push({ id: 'A03-validated-with-edit', review: 'current' });
  await proposal.getByRole('button', { name: '×2', exact: true }).click();
  // 7.5 mcg/min = 450 mcg/h over 8 mcg/mL = 56.25 mL/h.
  await page.waitForFunction(() => /56,25 mL\/h · 8 mcg\/mL/.test(document.body.innerText));
  assert.doesNotMatch(await page.getByTestId('therapy-review-state').innerText(), /Revisión médica vigente/, 'review must not stay current after a concentration change');
  assert.equal(await page.evaluate(marker => document.body.innerText.includes(marker) || [...document.querySelectorAll('textarea,input')].some(field => field.value.includes(marker)), MARKER), true, 'clinician edit preserved');
  report.journeys.push({ id: 'A04-x2-invalidates-review-keeps-edit', result: 'PASS' });
});

console.log(JSON.stringify(report, null, 2));
assert.deepEqual(report.errors, []);
