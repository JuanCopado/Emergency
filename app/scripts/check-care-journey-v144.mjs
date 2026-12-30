/* global document -- evaluated inside the browser page */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { withClinicalApp } from './functional-harness.mjs';

// Complete assistive journey on new synthetic cases, real browser and real backend:
// FAST -> NOTE -> TESTS -> TREATMENT -> DISCHARGE -> export. Every step is read back from the exported documents.
const copy = JSON.parse(readFileSync(new URL('../src/clinical-note/therapyCopy.locales.json', import.meta.url), 'utf8')).es;
const report = { journeys: [], errors: [] };
const MARK = { chief: 'SYNTH_CHIEF_BRADYCARDIA_001', hpi: 'SYNTH_HPI_BRADYCARDIA_001', plan: 'SYNTH_PLAN_EDIT_001', follow: 'SYNTH_FOLLOWUP_001', instr: 'SYNTH_PATIENT_INSTRUCTIONS_001', rep: 'SYNTH_DISCHARGE_REPORT_001', warn: 'SYNTH_WARNING_SIGNS_001', treat: 'SYNTH_DISCHARGE_TREATMENT_001' };
const LAB = 'Na 140 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L\nAlbumina 2 g/dL';

const textOf = (path, format) => {
  const result = spawnSync(process.env.CLINICAL_QA_PYTHON || 'python', ['-B', '-c',
    'import sys,zipfile; from xml.etree import ElementTree; from pypdf import PdfReader; p,f=sys.argv[1:]; print("\\n".join(x.extract_text() for x in PdfReader(p).pages) if f=="pdf" else "".join(ElementTree.fromstring(zipfile.ZipFile(p).read("word/document.xml")).itertext()))',
    path, format], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));
  // Every address the browser visits (what reaches the history) is recorded and checked at the end.
  const visited = [];
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) visited.push(frame.url()); });

  // 1. FAST: direct answer from the existing engine, then continue into the note without retyping.
  await page.goto(`${base}/fast`);
  await page.getByTestId('fast-input').fill('70 años 80 kg alérgico a penicilina perfusión de isoprenalina bloqueo av completo');
  await page.getByTestId('fast-input').press('Enter');
  await page.getByTestId('fast-weight-confirm-80').check();
  await page.getByTestId('fast-age-confirm').check();
  await page.getByRole('checkbox', { name: /no contiene datos identificativos/ }).check();
  await page.getByTestId('fast-engine-run').click();
  // The fixed initial dose is confirmed beside the whole request; nothing is calculated before.
  await page.getByTestId('fast-engine-blocked').waitFor();
  assert.equal(await page.getByTestId('flow-dose-quote').innerText(), '«70 años 80 kg alérgico a penicilina perfusión de isoprenalina bloqueo av completo»');
  assert.equal(await page.getByTestId('fast-engine-proposal').count(), 0, 'no infusion before the confirmation');
  await page.getByRole('button', { name: copy.flowDoseConfirm.replace('{dose}', '5'), exact: true }).click();
  await page.getByTestId('fast-engine-proposal').waitFor();
  await page.getByTestId('fast-engine-continue').waitFor().catch(async () => { console.log((await page.locator('main').innerText()).slice(0, 1200)); throw new Error('no continue link'); });
  await page.getByTestId('fast-engine-continue').click();
  await page.waitForURL(/clinical-note/);
  report.journeys.push({ id: 'fast-to-note', url: new URL(page.url()).search });
  assert.equal(await page.getByLabel(copy.flowQuery).inputValue(), '70 años 80 kg alérgico a penicilina perfusión de isoprenalina bloqueo av completo', 'FAST text reaches the note without retyping');

  // 2. NOTE: demographics and history typed by the physician are kept through every later step.
  // Data written in FAST is not typed again: confirmed age and weight and the named allergen arrive in the empty fields.
  assert.equal(await page.getByLabel('Peso (kg)', { exact: true }).inputValue(), '80', 'weight handed over from FAST');
  await page.getByTestId('note-tab-history').click();
  assert.equal(await page.getByLabel('Edad', { exact: true }).first().inputValue(), '70', 'age handed over from FAST');
  assert.match(await page.getByLabel('Alergias', { exact: false }).first().inputValue(), /penicilina \[\?\]/, 'named allergen handed over, marked unconfirmed');
  await page.getByLabel('Motivo de consulta', { exact: true }).fill(MARK.chief);
  report.journeys.push({ id: 'fast-data-not-retyped', age: '70', weight: '80', allergen: 'penicilina [?]' });

  // 3. TESTS: analytic report -> reviewed calculation recorded as a derived result.
  await page.getByTestId('note-tab-mcdt').click();
  await page.getByRole('button', { name: '+ Analítica' }).click();
  await page.getByLabel('Nombre de la prueba').fill('Analítica SYNTHETIC CARE');
  await page.locator('textarea').first().fill(LAB);
  await page.getByRole('button', { name: 'Crear tarjeta para revisión' }).click();
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await page.getByTestId('note-tab-export').click();
  await page.getByRole('checkbox').first().check();
  await page.getByTestId('note-tab-mcdt').click();
  const panel = page.getByTestId('tests-calculation-panel');
  await page.getByTestId('tests-calc-calculator').selectOption('albumin-corrected-anion-gap');
  await panel.getByRole('button', { name: copy.testsCalcOriginal }).first().click();
  const review = page.getByTestId('tests-calc-review');
  await review.waitFor();
  await review.getByRole('checkbox').check();
  await panel.getByRole('button', { name: copy.testsCalcRun }).click();
  await page.getByTestId('tests-calc-result').filter({ hasText: /25/ }).waitFor();
  report.journeys.push({ id: 'tests-calculation', albumin_corrected_anion_gap: '25 mmol/L' });
  // 4. TREATMENT: the flow prefilled from FAST prepares the isoprenaline proposal; the physician edits and validates it.
  await page.getByTestId('note-tab-plan').click();
  await page.getByLabel('He revisado las alergias de este caso', { exact: true }).check();
  await page.getByRole('radio', { name: 'Establecido por el médico', exact: true }).check();
  await page.getByLabel('He retirado identificadores', { exact: false }).check();
  assert.match(await page.getByTestId('flow-tests-facts').innerText(), /25 mmol\/L/);
  await page.getByRole('button', { name: copy.flowRun, exact: true }).click();
  const proposal = page.getByTestId('flow-infusion-proposal').first();
  await page.getByRole('button', { name: copy.flowDoseConfirm.replace('{dose}', '5'), exact: true }).click();
  await proposal.waitFor();
  await proposal.getByRole('button', { name: /^250 mL/ }).click();
  await page.waitForFunction(() => /75 mL\/h · 4 mcg\/mL/.test(document.body.innerText));
  await page.getByRole('button', { name: 'Editar pauta', exact: true }).click();
  await page.getByRole('textbox', { name: 'Reevaluación', exact: true }).fill(MARK.plan);
  await page.getByLabel('He retirado identificadores', { exact: false }).check();
  await page.getByLabel('He revisado el caso actual y la pauta completa', { exact: false }).check();
  await page.getByLabel('He aplicado la seguridad farmacológica central', { exact: false }).check();
  await page.getByRole('button', { name: /^(?:Validar pauta|Validar cambios)$/ }).click();
  await page.getByRole('button', { name: 'Pauta validada', exact: true }).waitFor();
  report.journeys.push({ id: 'treatment-validated', infusion: '75 mL/h at 4 mcg/mL (x1, 250 mL)', edit_kept: MARK.plan });

  // Nothing typed earlier was lost by moving through the tabs.
  await page.getByTestId('note-tab-history').click();
  assert.ok((await page.locator('textarea,input').evaluateAll(fields => fields.map(field => field.value))).includes(MARK.chief), 'chief complaint survives navigation');
  await page.getByTestId('note-tab-mcdt').click();
  assert.ok(await page.getByTestId('tests-calc-result').count() >= 1, 'calculation survives navigation');
  report.journeys.push({ id: 'no-data-loss-across-tabs', result: 'PASS' });

  // 5. DISCHARGE: physician-written documents.
  await page.getByTestId('note-tab-discharge').click();
  // Coherence with the validated diagnosis: a canon line for another diagnosis is flagged, not silently accepted.
  await page.getByTestId('discharge-templates-load').click();
  await page.getByTestId('discharge-line-ana-trigger').check();
  await page.getByTestId('discharge-template-mismatch').waitFor();
  await page.getByTestId('discharge-line-ana-trigger').uncheck();
  assert.equal(await page.getByTestId('discharge-template-mismatch').count(), 0);
  report.journeys.push({ id: 'discharge-template-coherence', mismatch_flagged: 'PASS' });
  await page.getByRole('textbox', { name: 'Informe de alta', exact: true }).fill(MARK.rep);
  await page.getByLabel('Instrucciones para el paciente').fill(MARK.instr);
  await page.getByRole('textbox', { name: 'Tratamiento al alta', exact: true }).fill(MARK.treat);
  await page.getByRole('textbox', { name: 'Seguimiento', exact: true }).fill(MARK.follow);
  await page.getByRole('textbox', { name: 'Signos de alarma', exact: true }).fill(MARK.warn);
  report.journeys.push({ id: 'discharge-written', result: 'PASS' });

  // 6. EXPORT: full JSON, professional report and patient instructions, read back.
  await page.getByTestId('note-tab-export').click();
  const boxes = page.getByRole('checkbox');
  assert.equal(await boxes.count(), 2);
  assert.equal(await boxes.first().isChecked(), false);
  assert.equal(await boxes.last().isChecked(), false);
  await boxes.first().check();
  await boxes.last().check();
  assert.match(await (async () => { await page.getByTestId('note-tab-plan').click(); return page.getByTestId('therapy-review-state').innerText(); })(), /Revisión médica vigente/, 'writing the discharge documents must not invalidate the validated plan'); await page.getByTestId('note-tab-export').click();
  const download = async testid => {
    const pending = page.waitForEvent('download');
    await (testid.startsWith('export-') ? page.getByTestId(testid) : page.getByRole('button', { name: testid, exact: true })).click();
    const file = await pending;
    assert.equal(await file.failure(), null);
    return file.path();
  };
  const json = JSON.parse(readFileSync(await download('JSON'), 'utf8'));
  assert.equal(json.discharge.report, MARK.rep);
  assert.equal(json.discharge.instructions, MARK.instr);
  assert.ok(JSON.stringify(json).includes(MARK.chief) && JSON.stringify(json).includes(MARK.plan), 'chief complaint and plan edit are in the exported note');
  assert.ok(JSON.stringify(json).includes('albumin-corrected-anion-gap'), 'the TESTS calculation is in the exported note');
  const professional = textOf(await download('export-professional-docx'), 'docx');
  for (const marker of [MARK.rep, MARK.follow, MARK.warn, MARK.treat]) assert.ok(professional.includes(marker), `professional report has ${marker}`);
  assert.ok(!professional.includes(MARK.instr), 'professional report excludes the patient instructions');
  const patient = textOf(await download('export-patient-pdf'), 'pdf');
  assert.ok(patient.includes(MARK.instr), 'patient document has the instructions');
  assert.ok(!patient.includes(MARK.rep) && !patient.includes(MARK.plan), 'patient document excludes professional content');
  const full = textOf(await download('Word (.docx)'), 'docx');
  for (const marker of [MARK.chief, MARK.rep, MARK.plan]) assert.ok(full.includes(marker), `full document has ${marker}`);
  report.journeys.push({ id: 'export-read-back', json: 'PASS', professional_docx: 'PASS', patient_pdf: 'PASS', full_docx: 'PASS' });

  // Second synthetic case: pediatric anaphylaxis, FAST opens the accepted age-band contract with the confirmed age.
  await page.goto(`${base}/fast`);
  await page.getByTestId('fast-input').fill('anafilaxia niño de 8 años 26 kg');
  await page.getByTestId('fast-input').press('Enter');
  await page.getByTestId('fast-acute').waitFor();
  await page.getByTestId('fast-age-confirm').check();
  await page.getByTestId('fast-acute-anaphylaxis-6to12').click();
  const acute = page.getByTestId('fast-acute-inline');
  await acute.locator('[data-field="age_months"]').waitFor();
  assert.equal(await acute.locator('[data-field="age_months"]').inputValue(), '', 'age in months is never derived from the age in years');
  assert.equal((await acute.locator('select[data-field]').evaluateAll(fields => fields.map(field => field.value))).every(value => value === ''), true, 'no confirmation pre-filled');
  // Privacy: neither the text, nor age, weight or allergen reached the address bar at any step.
  const leaks = visited.filter(url => /[?&](q|fast|weight|age|age_unit|allergy|dose)=/.test(url) || /penicilina|isoprenalina|alerg|anafilaxia|80%20kg|26/i.test(decodeURIComponent(new URL(url).search)));
  assert.deepEqual(leaks, [], 'case data in the address bar');
  assert.ok(visited.length >= 3, 'the journey navigated');
  report.journeys.push({ id: 'no-case-data-in-urls', visited: visited.length, leaks: 0 });
  report.journeys.push({ id: 'fast-pediatric-anaphylaxis-contract', age_months_not_derived: 'PASS', confirmations_unset: 'PASS' });

  // Third synthetic case: the engine refuses (no diagnosis, no calculation contract). What FAST read is not lost: the note opens with it,
  // the recorded allergy is shown beside the TREATMENT review, and the calculator reached through the menu starts from the episode weight.
  await page.goto(`${base}/fast`);
  await page.getByTestId('fast-input').fill('shock séptico 62 años 72 kg alérgico a penicilina');
  await page.getByTestId('fast-input').press('Enter');
  await page.getByTestId('fast-weight-confirm-72').check();
  await page.getByTestId('fast-age-confirm').check();
  await page.getByRole('checkbox', { name: /no contiene datos identificativos/ }).check();
  await page.getByTestId('fast-engine-run').click();
  await page.getByTestId('fast-engine-blocked').waitFor();
  assert.equal(await page.getByTestId('fast-engine-continue').count(), 0, 'a refused engine offers no proposal to continue');
  await page.getByTestId('fast-engine-open-note').click();
  await page.waitForURL(/clinical-note/);
  assert.equal(await page.getByLabel('Peso (kg)', { exact: true }).inputValue(), '72', 'weight reaches the note even when the engine refuses');
  await page.getByTestId('note-tab-plan').click();
  assert.match(await page.getByTestId('therapy-recorded-allergies').innerText(), /penicilina \[\?\]/, 'the allergy read from the text is visible beside the review checkbox');
  await page.locator('header a, nav a').filter({ hasText: 'Calculadora' }).first().click();
  await page.waitForURL(/calculator/);
  assert.equal(await page.getByTestId('calc-weight').inputValue(), '72', 'calculator starts from the episode weight');
  await page.locator('header a, nav a').filter({ hasText: 'Nota clínica' }).first().click();
  await page.waitForURL(/clinical-note/);
  await page.getByTestId('note-tab-history').click();
  assert.equal(await page.getByLabel('Edad', { exact: true }).inputValue(), '62', 'the episode survives the round trip to the calculator');
  report.journeys.push({ id: 'refused-engine-keeps-case-data', weight: '72', allergen_visible_in_treatment: 'PASS', calculator_weight_from_episode: 'PASS', round_trip: 'PASS' });

  assert.deepEqual(report.errors, []);
});
console.log(JSON.stringify(report, null, 2));
