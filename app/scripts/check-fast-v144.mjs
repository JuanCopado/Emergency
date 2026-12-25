import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// Real browser journeys of the FAST screen against the real clinical backend (synthetic text only):
// the existing calculators named by the text open inline, detected data pre-fills only numeric boxes,
// a written dose or weight reaches the calculator only after explicit confirmation, and no screen touches the FAST URL.
const report = { journeys: [], errors: [] };
// The text is typed into the box, as a physician would: it never goes through the address bar.
const openFast = async (page, base, text) => {
  await page.goto(`${base}/fast`);
  await page.getByTestId('fast-input').fill(text);
  await page.getByTestId('fast-input').press('Enter');
};

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));

  // 1. Infusion calculator: drug from the text, weight and dose only after confirmation, result from the engine.
  await openFast(page, base, 'perfusion de noradrenalina 70 kg 0.1 mcg/kg/min');
  await page.getByTestId('fast-dose').waitFor();
  await page.getByTestId('fast-inline-calc:norepinephrine').click();
  const calculator = page.getByTestId('fast-inline-open');
  await calculator.waitFor();
  assert.equal(await calculator.locator('input[value="70"]').count(), 0, 'weight not applied before confirmation');
  await page.getByTestId('fast-weight-confirm-70').check();
  await calculator.locator('input[value="70"]').first().waitFor();
  assert.equal(await calculator.locator('input[value="0.1"]').count(), 0, 'dose not applied before confirmation');
  await page.getByTestId('fast-dose-confirm').check();
  await calculator.locator('input[value="0.1"]').first().waitFor();
  const rate = await calculator.getByTestId('rate-display').innerText();
  assert.match(rate, /\d/);
  assert.equal(new URL(page.url()).search, '', 'the address bar carries no case data');
  report.journeys.push({ id: 'infusion-calculator', weight_confirmed: 'PASS', dose_confirmed: 'PASS', rate });

  // 2. Accepted acute contract opened inline: the detected weight enters once confirmed; confirmations stay unset.
  await openFast(page, base, 'cetoacidosis 70 kg');
  await page.getByTestId('fast-acute').waitFor();
  await page.getByTestId('fast-acute-insulin-dka').click();
  const acute = page.getByTestId('fast-acute-inline');
  await acute.waitFor();
  await acute.locator('[data-field="weight_kg"]').waitFor();
  assert.equal(await acute.locator('[data-field="weight_kg"]').inputValue(), '', 'weight not applied before confirmation');
  await page.getByTestId('fast-weight-confirm-70').check();
  await acute.locator('[data-field="weight_kg"][value="70"]').waitFor();
  const weight = await acute.locator('[data-field="weight_kg"]').inputValue();
  assert.equal(weight, '70');
  const confirmations = await acute.locator('select[data-field]').evaluateAll(fields => fields.map(field => field.value));
  assert.equal(confirmations.every(value => value === ''), true, 'no confirmation pre-filled');
  report.journeys.push({ id: 'acute-contract', weight_after_confirmation: 'PASS', confirmations_unset: 'PASS' });

  // 3. Clinical score opened inline from the real catalogue.
  await openFast(page, base, 'calcular CURB-65');
  await page.getByTestId('fast-inline-score:curb65').click();
  const score = page.getByTestId('fast-inline-open');
  await score.getByRole('heading', { name: 'CURB-65' }).waitFor();
  assert.equal(await score.locator('[data-field]').count() > 0, true);
  assert.equal(new URL(page.url()).search, '', 'host URL untouched');
  report.journeys.push({ id: 'clinical-score', inline: 'PASS' });

  // 4. Pediatric catalogue: drug chosen from the text, confirmed age in months and weight pre-filled after the physician picks the regimen.
  await openFast(page, base, 'amoxicilina, 18 meses, 11 kg');
  await page.getByTestId('fast-weight-confirm-11').check();
  await page.getByTestId('fast-age-confirm').check();
  await page.getByTestId('fast-inline-ped:amoxicillin').click();
  const pediatric = page.getByTestId('fast-inline-open');
  const firstRegimen = pediatric.locator('[data-regimen-id]').first();
  await firstRegimen.waitFor();
  await firstRegimen.click();
  await pediatric.locator('input[value="11"]').first().waitFor();
  assert.equal(await pediatric.locator('input[value="18"]').count() > 0, true);
  assert.equal(await pediatric.locator('input[type="checkbox"]:checked').count(), 0, 'no confirmation pre-checked');
  report.journeys.push({ id: 'pediatric', age_months_and_weight_prefilled: 'PASS' });

  // 5. Aliases in four languages reach the same calculator; drafts stay blocked.
  for (const text of ['去甲肾上腺素输注', 'perfusão de noradrenalina', 'noradrenaline infusion']) {
    await openFast(page, base, text);
    await page.getByTestId('fast-inline-calc:norepinephrine').waitFor();
  }
  await openFast(page, base, 'EAP con disnea');
  const blocked = page.getByTestId('fast-family-FAM-09-EAP-ACUTE-PULMONARY-EDEMA');
  await blocked.waitFor();
  assert.match(await blocked.innerText(), /FAST_FAMILY_DRAFT_NOT_ADMITTED/);
  report.journeys.push({ id: 'aliases-and-blocked-drafts', result: 'PASS' });

  assert.deepEqual(report.errors, []);
});

console.log(JSON.stringify(report, null, 2));
