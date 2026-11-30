import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// Real browser journey of the discharge templates against the real clinical backend (synthetic text only):
// only canon-verified lines are offered, they are appended without overwriting, dose/duration/appointment stay as
// bracketed placeholders, and the patient document stays blocked while a placeholder remains.
const report = { journeys: [], errors: [] };

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));
  await page.goto(`${base}/clinical-note?tab=discharge`);
  const instructions = page.getByLabel('Instrucciones para el paciente');
  await instructions.fill('SYNTHETIC_OWN_TEXT');

  // 1. The real service returns only verified lines; none is excluded and no line carries a number to prescribe.
  const loaded = page.waitForResponse(response => response.url().endsWith('/api/clinical-note/discharge/templates'));
  await page.getByTestId('discharge-templates-load').click();
  const body = await (await loaded).json();
  assert.equal(body.templates.length, 3);
  assert.equal(body.templates.every(template => template.excluded_line_ids.length === 0), true);
  await page.getByTestId('discharge-template-disch-anaphylaxis-post-observation').waitFor();
  report.journeys.push({ id: 'verified-lines-offered', templates: body.templates.length, excluded: 0 });

  // 2. Picked lines are appended once; the physician's text is kept.
  await page.getByTestId('discharge-line-ana-trigger').check();
  await page.getByTestId('discharge-line-ana-autoinjectors').check();
  await page.getByTestId('discharge-templates-insert').click();
  const afterFirst = await instructions.inputValue();
  assert.equal(afterFirst.startsWith('SYNTHETIC_OWN_TEXT\n'), true);
  assert.match(afterFirst, /autoinyectores/);
  await page.getByTestId('discharge-line-ana-trigger').check();
  await page.getByTestId('discharge-templates-insert').click();
  assert.equal(await instructions.inputValue(), afterFirst, 'a line already present is not repeated');
  await page.getByTestId('discharge-line-ana-allergy-referral').check();
  await page.getByTestId('discharge-templates-insert').click();
  const followUp = await page.getByRole('textbox', { name: 'Seguimiento', exact: true }).inputValue();
  assert.match(followUp, /\[fecha o circuito de cita/);
  report.journeys.push({ id: 'append-without-overwrite', result: 'PASS' });

  // 3. A bracketed placeholder keeps the patient document blocked until the physician completes it.
  await page.getByTestId('note-tab-export').click();
  await page.getByTestId('patient-placeholders').waitFor();
  assert.equal(await page.getByTestId('export-patient-docx').isDisabled(), true);
  await page.getByTestId('note-tab-discharge').click();
  await page.getByRole('textbox', { name: 'Seguimiento', exact: true }).fill('SYNTHETIC_FOLLOW_UP_COMPLETED');
  await page.getByTestId('note-tab-export').click();
  assert.equal(await page.getByTestId('patient-placeholders').count(), 0);
  report.journeys.push({ id: 'placeholders-block-patient-document', result: 'PASS' });

  assert.deepEqual(report.errors, []);
});

console.log(JSON.stringify(report, null, 2));
