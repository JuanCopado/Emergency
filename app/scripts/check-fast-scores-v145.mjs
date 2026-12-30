/* global document, window, PopStateEvent -- evaluated inside the browser page */
import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// FAST direct answers in a real browser against the real clinical backend, in the four interface languages.
// The displayed total must equal what the canonical engine returns for the values shown (no second engine).
const report = { journeys: [], errors: [] };
const CASES = [
  ['es', 'gravedad de la neumonía: 72 años, confusión, urea 8 mmol/L, FR 32, TA 85/60'],
  ['pt', 'gravidade da pneumonia: 72 anos, confusão, ureia 8 mmol/L, FR 32, PA 85/60'],
  ['en', 'pneumonia severity: 72 years, confusion, urea 8 mmol/L, RR 32, BP 85/60'],
  ['zh', '肺炎严重程度：72岁，意识模糊，尿素 8 mmol/L，呼吸频率 32，血压 85/60'],
];
const EXPECTED = { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 };

const engineTotal = (page, scoreId, values) => page.evaluate(async ([id, inputs]) => {
  const post = async (path, body) => (await fetch(`/api/clinical-scores/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const catalog = await post('catalog', {});
  return (await post('calculate', { score_id: id, revision: catalog.revision, values: inputs })).result.total;
}, [scoreId, values]);

const engineFormula = (page, id, inputs) => page.evaluate(async ([name, values]) => {
  const post = async (path, body) => (await fetch(`/api/clinical-scores/formulas/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const catalog = await post('catalog', {});
  return (await post('calculate', { score_id: name, revision: catalog.revision, values })).result.value;
}, [id, inputs]);
const openFast = async (page, base, language, text) => {
  await page.goto(`${base}/fast`);
  await page.getByTestId('language-switcher').selectOption(language);
  await page.getByTestId('fast-input').fill(text);
  await page.getByTestId('fast-input').press('Enter');
};
const FORMULA_CASES = [
  ['es', 'hiato aniónico: Na 140 mmol/L, Cl 100 mmol/L, HCO3 20 mmol/L'],
  ['pt', 'hiato aniónico: sódio 140 mmol/L, cloro 100 mmol/L, bicarbonato 20 mmol/L'],
  ['en', 'anion gap: sodium 140 mmol/L, chloride 100 mmol/L, bicarbonate 20 mmol/L'],
  ['zh', '阴离子间隙：钠 140 mmol/L，氯 100 mmol/L，碳酸氢盐 20 mmol/L'],
];

await withClinicalApp(async ({ page, base, browser }) => {
  report.browser = browser.version();
  page.on('pageerror', error => report.errors.push(error.message));
  const visited = [];
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) visited.push(frame.url()); });

  for (const [language, text] of CASES) {
    await page.goto(`${base}/fast`);
    await page.getByTestId('language-switcher').selectOption(language);
    await page.getByTestId('fast-input').fill(text);
    await page.getByTestId('fast-input').press('Enter');
    const answer = page.getByTestId('fast-score-answer-curb65');
    await answer.getByTestId('fast-score-missing').waitFor();
    assert.equal(await answer.getByTestId('fast-score-total').count(), 0, `${language}: no total before the age is confirmed`);
    await page.getByTestId('fast-age-confirm').check();
    const total = await answer.getByTestId('fast-score-total').innerText();
    const expected = await engineTotal(page, 'curb65', EXPECTED);
    assert.equal(expected, 5, `engine total for ${language}`);
    assert.match(total, new RegExp(String(expected)), `${language}: displayed total is the engine total`);
    assert.equal(await answer.getByTestId('fast-score-field-urea_mmol_L').inputValue(), '8', `${language}: urea read with its unit`);
    assert.equal(await answer.getByTestId('fast-score-field-age').inputValue(), '72', `${language}: age confirmed`);
    assert.equal(await page.getByTestId('fast-score-missing').count(), 0, `${language}: nothing requested`);
    report.journeys.push({ id: `curb65-${language}`, total: expected });
  }

  // Edit and recalculate: age 60 removes the age point, the displayed total follows the engine.
  await page.goto(`${base}/fast`);
  await page.getByTestId('language-switcher').selectOption('es');
  await page.getByTestId('fast-input').fill(CASES[0][1]);
  await page.getByTestId('fast-input').press('Enter');
  await page.getByTestId('fast-age-confirm').check();
  const answer = page.getByTestId('fast-score-answer-curb65');
  await answer.getByTestId('fast-score-total').waitFor();
  await answer.getByTestId('fast-score-field-age').fill('60');
  const afterEdit = await engineTotal(page, 'curb65', { ...EXPECTED, age: 60 });
  await page.waitForFunction(value => document.querySelector('[data-testid="fast-score-total"]')?.textContent?.includes(String(value)), afterEdit);
  assert.equal(afterEdit, 4);
  report.journeys.push({ id: 'edit-and-recalculate', total: afterEdit });

  // Missing data: only the absent required field is requested, the engine is not asked, and mg/dL is never converted.
  await page.getByTestId('fast-input').fill('curb65 72 años confusión FR 32 TA 85/60 urea 48 mg/dL');
  await page.getByTestId('fast-input').press('Enter');
  const unit = page.getByTestId('fast-score-answer-curb65');
  await unit.getByTestId('fast-score-ambiguity-unit_urea').waitFor();
  assert.equal(await unit.getByTestId('fast-score-field-urea_mmol_L').inputValue(), '');
  assert.equal(await unit.getByTestId('fast-score-result').count(), 0);
  assert.match(await unit.getByTestId('fast-score-missing').innerText(), /Urea/);
  report.journeys.push({ id: 'unit-not-converted', urea_mg_dl: 'left empty' });

  // NEWS2 from English clinical text: the SpO2 scale is the physician's choice.
  await page.getByTestId('language-switcher').selectOption('en');
  await page.getByTestId('fast-input').fill('NEWS2: RR 24, SpO2 90% on oxygen, BP 95/60, HR 120, temp 39.0 C, responds to voice');
  await page.getByTestId('fast-input').press('Enter');
  const news = page.getByTestId('fast-score-answer-news2');
  await news.getByTestId('fast-score-missing').waitFor();
  await news.getByTestId('fast-score-field-spo2_scale').selectOption('1');
  const newsTotal = await news.getByTestId('fast-score-total').innerText();
  const newsExpected = await engineTotal(page, 'news2', { respiratory_rate: 24, spo2_percent: 90, supplemental_oxygen: true, systolic_bp_mmHg: 95, pulse_bpm: 120, consciousness: 'voice', temperature_c: 39, spo2_scale: 1 });
  assert.match(newsTotal, new RegExp(String(newsExpected)));
  report.journeys.push({ id: 'news2-en', total: newsExpected });

  // Formulas already connected to TESTS: value and unit from the same engine, in the four languages.
  for (const [language, text] of FORMULA_CASES) {
    await openFast(page, base, language, text);
    const gap = page.getByTestId('fast-score-answer-anion-gap');
    const shown = await gap.getByTestId('fast-formula-value').innerText();
    const expected = await engineFormula(page, 'anion-gap', { Na: 140, Cl: 100, HCO3: 20 });
    assert.equal(expected, 20);
    assert.match(shown, /20.*mmol\/L/, `${language}: anion gap value and unit`);
    report.journeys.push({ id: `anion-gap-${language}`, value: expected });
  }

  // Renal function: the written age and weight are confirmed, the missing sex is the only question, then both equations answer.
  await openFast(page, base, 'es', 'función renal: 70 años, 80 kg, creatinina 1.2 mg/dL');
  const cg = page.getByTestId('fast-score-answer-cockcroft-gault');
  assert.match(await cg.getByTestId('fast-score-missing').innerText(), /Peso/, 'a written weight is asked for until it is confirmed');
  assert.match(await cg.getByTestId('fast-score-missing').innerText(), /Edad/, 'and so is a written age');
  await page.getByTestId('fast-age-confirm').check();
  await page.getByTestId('fast-weight-confirm-80').check();
  assert.match(await cg.getByTestId('fast-score-missing').innerText(), /Sexo/);
  assert.doesNotMatch(await cg.getByTestId('fast-score-missing').innerText(), /Peso/);
  assert.equal(await cg.getByTestId('fast-formula-value').count(), 0, 'no result before the sex is chosen');
  await cg.getByTestId('fast-score-field-sex').selectOption('"male"');
  const cgShown = await cg.getByTestId('fast-formula-value').innerText();
  const cgExpected = await engineFormula(page, 'cockcroft-gault', { Scr: 1.2, age: 70, weight_kg: 80, sex: 'male' });
  assert.ok(cgShown.includes(String(cgExpected).replace('.', ',')), `Cockcroft-Gault shows the engine value ${cgExpected}: ${cgShown}`);
  assert.match(cgShown, /mL\/min/);
  const ckd = page.getByTestId('fast-score-answer-ckd-epi-2021');
  await ckd.getByTestId('fast-score-field-sex').selectOption('"male"');
  await ckd.getByTestId('fast-formula-value').waitFor();
  report.journeys.push({ id: 'renal-function', cockcroft_gault: cgExpected });

  // Wells PE from a checklist written in natural language (real admitted catalogue and engine).
  await openFast(page, base, 'es', 'Wells TEP: FC 110, sin signos de TVP, TEP más probable que otro diagnóstico, sin inmovilización, sin TVP previa, hemoptisis, sin cáncer activo');
  const wells = page.getByTestId('fast-score-answer-wells-pe');
  const wellsShown = await wells.getByTestId('fast-score-total').innerText();
  const wellsExpected = await engineTotal(page, 'wells-pe', { clinical_signs_dvt: false, pe_more_likely_than_alternative: true, heart_rate_bpm: 110, immobilization_ge3d_or_surgery_4w: false, previous_dvt_pe: false, hemoptysis: true, active_cancer: false });
  assert.match(wellsShown, new RegExp(String(wellsExpected)));
  report.journeys.push({ id: 'wells-pe', total: wellsExpected });

  // SOFA: every organ value with its unit, vasopressors written even when zero.
  await openFast(page, base, 'en', 'SOFA: PaO2/FiO2 180, mechanical ventilation, platelets 90 x10^9/L, bilirubin 2.4 mg/dL, MAP 60 mmHg, dopamine 0 mcg/kg/min, epinephrine 0 mcg/kg/min, norepinephrine 0.2 mcg/kg/min, no dobutamine, Glasgow 12, creatinine 2.1 mg/dL');
  const sofa = page.getByTestId('fast-score-answer-sofa');
  const sofaShown = await sofa.getByTestId('fast-score-total').innerText();
  const sofaExpected = await engineTotal(page, 'sofa', { pao2_fio2_mmHg: 180, respiratory_support: true, platelets_10e3_uL: 90, bilirubin_mg_dL: 2.4, map_mmHg: 60, 'vasoactive_mcg_kg_min.dopamine': 0, 'vasoactive_mcg_kg_min.epinephrine': 0, 'vasoactive_mcg_kg_min.norepinephrine': 0.2, 'vasoactive_mcg_kg_min.dobutamine_any_dose': false, gcs: 12, creatinine_mg_dL: 2.1 });
  assert.match(sofaShown, new RegExp(String(sofaExpected)));
  report.journeys.push({ id: 'sofa-en', total: sofaExpected });

  // GRACE, YEARS, Glasgow-Blatchford and NIHSS: the four admitted scores that had no direct answer.
  await openFast(page, base, 'es', 'GRACE: 70 años, FC 90, TA 130/80, creatinina 1.1 mg/dL, Killip II, sin parada cardíaca al ingreso, desviación del ST, troponina elevada');
  await page.getByTestId('fast-age-confirm').check();
  const grace = page.getByTestId('fast-score-answer-grace-2');
  await grace.getByTestId('fast-score-official').waitFor();
  assert.match(await grace.getByTestId('fast-score-official').innerText(), /calculadora oficial/);
  assert.equal(await grace.getByTestId('fast-score-total').count(), 0, 'GRACE shows no invented score');
  assert.equal(await grace.getByRole('link', { name: /oficial/ }).getAttribute('href'), 'https://www.gracescore.org/website.html');
  report.journeys.push({ id: 'grace-es', official_calculator: 'linked, no score invented' });

  await openFast(page, base, 'pt', 'YEARS: sem sinais de TVP, hemoptise, TEP como diagnóstico mais provável, dímero D 450 ng/mL FEU');
  const years = page.getByTestId('fast-score-answer-years-pe');
  await years.getByTestId('fast-score-result').waitFor();
  assert.match(await years.getByTestId('fast-score-result').innerText(), /no ctpa by years|no_ctpa_by_years/);
  report.journeys.push({ id: 'years-pt', next_step: 'no_ctpa_by_years' });
  await openFast(page, base, 'pt', 'YEARS: sem sinais de TVP, hemoptise, TEP como diagnóstico mais provável, dímero D 450 ng/mL');
  const yearsUnit = page.getByTestId('fast-score-answer-years-pe');
  await yearsUnit.getByTestId('fast-score-ambiguity-unit_unsupported').waitFor();
  assert.equal(await yearsUnit.getByTestId('fast-score-result').count(), 0, 'D-dimer without FEU is not converted or sent');

  await openFast(page, base, 'en', 'upper GI bleed: urea 10 mmol/L, haemoglobin 9 g/dL, male, BP 95/60, HR 110, melaena, no syncope, no liver disease, no heart failure');
  const bleed = page.getByTestId('fast-score-answer-glasgow-blatchford');
  const bleedShown = await bleed.getByTestId('fast-score-total').innerText();
  const bleedExpected = await engineTotal(page, 'glasgow-blatchford', { urea_mmol_L: 10, hemoglobin_g_dL: 9, sex: 'male', systolic_bp_mmHg: 95, pulse_bpm: 110, melena: true, syncope: false, hepatic_disease: false, heart_failure: false });
  assert.match(bleedShown, new RegExp(String(bleedExpected)));
  assert.equal(await page.getByTestId('fast-score-answer-glasgow-coma').count(), 0, 'Blatchford is not taken for the Glasgow Coma Scale');
  report.journeys.push({ id: 'blatchford-en', total: bleedExpected });

  await openFast(page, base, 'zh', 'NIHSS：1a 0，1b 1，1c 0，凝视 1，视野 2，面瘫 1，左上肢 0，右上肢 3，左下肢 0，右下肢 2，共济失调 0，感觉 1，语言 1，构音障碍 1，消退 0');
  const stroke = page.getByTestId('fast-score-answer-nihss');
  const strokeShown = await stroke.getByTestId('fast-score-total').innerText();
  const strokeExpected = await engineTotal(page, 'nihss', { 'items.1a_loc': 0, 'items.1b_loc_questions': 1, 'items.1c_loc_commands': 0, 'items.2_best_gaze': 1, 'items.3_visual': 2, 'items.4_facial_palsy': 1, 'items.5a_left_arm': 0, 'items.5b_right_arm': 3, 'items.6a_left_leg': 0, 'items.6b_right_leg': 2, 'items.7_limb_ataxia': 0, 'items.8_sensory': 1, 'items.9_best_language': 1, 'items.10_dysarthria': 1, 'items.11_extinction_inattention': 0 });
  assert.match(strokeShown, new RegExp(String(strokeExpected)));
  assert.equal(strokeExpected, 13);
  report.journeys.push({ id: 'nihss-zh', total: strokeExpected });

  // Bedside formula in the four languages: value and unit from the same engine.
  const BMI = [['es', 'IMC: 80 kg, talla 1.75 m'], ['pt', 'IMC: 80 kg, altura 1.75 m'], ['en', 'BMI: 80 kg, height 1.75 m'], ['zh', '体重指数：80公斤，身高 1.75 m']];
  const bmiExpected = await engineFormula(page, 'bmi', { weight_kg: 80, height_m: 1.75 });
  for (const [language, text] of BMI) {
    await openFast(page, base, language, text);
    await page.getByTestId('fast-weight-confirm-80').check();
    const shown = await page.getByTestId('fast-score-answer-bmi').getByTestId('fast-formula-value').innerText();
    const digits = String(bmiExpected).replace('.', ['es','pt'].includes(language) ? ',' : '.');
    assert.ok(shown.includes(digits) && /kg\/m2/.test(shown), `${language}: BMI ${bmiExpected} with unit, got ${shown}`);
    report.journeys.push({ id: `bmi-${language}`, value: bmiExpected });
  }

  // Natural blood-gas request: only the formulas whose inputs are written, each equal to the engine.
  await openFast(page, base, 'es', 'gasometría arterial: HCO3 14 mmol/L, Hb 14 g/dL, SaO2 98 %, PaO2 80 mmHg');
  const winter = page.getByTestId('fast-score-answer-winter-pco2');
  const cao2 = page.getByTestId('fast-score-answer-cao2');
  const winterShown = await winter.getByTestId('fast-formula-value').innerText();
  const cao2Shown = await cao2.getByTestId('fast-formula-value').innerText();
  assert.equal(await page.getByTestId('fast-score-answer-anion-gap').count(), 0);
  const winterExpected = await engineFormula(page, 'winter-pco2', { HCO3: 14, sample_type: 'arterial' });
  const cao2Expected = await engineFormula(page, 'cao2', { Hb: 14, SaO2: 98, PaO2: 80, sample_type: 'arterial' });
  assert.ok(winterShown.includes(String(winterExpected)), `Winter ${winterExpected}: ${winterShown}`);
  assert.ok(cao2Shown.includes(String(cao2Expected).replace('.', ',')), `CaO2 ${cao2Expected}: ${cao2Shown}`);
  report.journeys.push({ id: 'blood-gas-es', winter: winterExpected, cao2: cao2Expected });

  // Respiratory and haemodynamic formulas in the four languages: the shown value equals the engine for the values written.
  const RESP = [
    ['es', 'índice ROX: SpO2 94 %, FiO2 0.4, FR 22 rpm'],
    ['pt', 'índice ROX: SpO2 94 %, FiO2 0.4, frequência respiratória 22 /min'],
    ['en', 'ROX index: SpO2 94 %, FiO2 0.4, respiratory rate 22 /min'],
    ['zh', 'ROX指数：血氧饱和度 94 %，吸入氧浓度 0.4，呼吸频率 22'],
  ];
  const roxExpected = await engineFormula(page, 'rox', { SpO2: 94, FiO2: 0.4, RR: 22 });
  for (const [language, text] of RESP) {
    await openFast(page, base, language, text);
    const rox = page.getByTestId('fast-score-answer-rox');
    const shown = await rox.getByTestId('fast-formula-value').innerText();
    assert.ok(shown.includes(String(roxExpected).replace('.', ['es','pt'].includes(language) ? ',' : '.')), `${language}: ROX ${roxExpected}, got ${shown}`);
    report.journeys.push({ id: `rox-${language}`, value: roxExpected });
  }
  await openFast(page, base, 'es', 'resistencia vascular sistémica: PAM 70 mmHg, PVC 5 mmHg, gasto cardíaco 5 L/min');
  const svrShown = await page.getByTestId('fast-score-answer-svr').getByTestId('fast-formula-value').innerText();
  const svrExpected = await engineFormula(page, 'svr', { MAP: 70, CVP: 5, CO_L_min: 5 });
  assert.ok(svrShown.replace(/[.,\s]/g, '').includes(String(svrExpected)), `SVR ${svrExpected}: ${svrShown}`);
  report.journeys.push({ id: 'svr-es', value: svrExpected });
  // Millilitres are never converted for a litre contract: the value is asked for again, not guessed.
  await openFast(page, base, 'es', 'ventilación minuto: volumen corriente 500 mL, FR 14');
  assert.ok(await page.getByTestId('fast-score-missing').count() > 0 || await page.getByTestId('fast-score-answer-minute-ventilation').getByTestId('fast-formula-value').count() === 0, 'millilitres were not converted');
  report.journeys.push({ id: 'minute-ventilation-ml-not-converted' });

  // Transfer: an explicit action carries the result to the note (memory only), where it is listed and can be removed.
  await openFast(page, base, 'es', 'función renal: varón, 70 años, 80 kg, creatinina 1.2 mg/dL');
  await page.getByTestId('fast-weight-confirm-80').check();
  await page.getByTestId('fast-age-confirm').check();
  const renal = page.getByTestId('fast-score-answer-cockcroft-gault');
  await renal.getByTestId('fast-formula-value').waitFor();
  await renal.getByTestId('fast-score-carry').click();
  await renal.getByTestId('fast-score-carried').waitFor();
  await page.evaluate(() => { window.history.pushState({}, '', '/clinical-note?tab=mcdt'); window.dispatchEvent(new PopStateEvent('popstate')); });
  const carried = page.getByTestId('fast-calculation-cockcroft-gault');
  await carried.waitFor();
  assert.match(await carried.innerText(), /Cockcroft-Gault/);
  await carried.getByRole('button', { name: 'Quitar' }).click();
  assert.equal(await page.getByTestId('fast-calculations').count(), 0);
  report.journeys.push({ id: 'carry-to-note', carried_and_removed: 'PASS' });

  // Language, country and provenance: a declared country is kept when the language changes and vice versa.
  await page.evaluate(() => localStorage.setItem('emergency.reference-context.v1', JSON.stringify({ version: 1, mode: 'declared', countryCode: 'BR', organization: 'unspecified', environment: 'unspecified', resources: { ultrasound: 'unknown', laboratory: 'unknown', criticalCare: 'unknown' } })));
  for (const [language, text, label] of [['pt', CASES[1][1], /PT/], ['zh', CASES[3][1], /ZH/]]) {
    await openFast(page, base, language, text);
    await page.getByTestId('fast-age-confirm').check();
    const line = await page.getByTestId('fast-score-answer-curb65').getByTestId('fast-score-context').innerText();
    assert.match(line, label);
    assert.match(line, /Brasil|巴西|Brazil/, `${language}: declared country kept`);
    assert.doesNotMatch(line, /Portugal|葡萄牙/, `${language}: language does not select a country`);
    assert.match(line, /Lim|Thorax|CURB-65/, `${language}: provenance read from the engine result`);
  }
  report.journeys.push({ id: 'language-country-provenance', independent: 'PASS' });
  await page.evaluate(() => localStorage.removeItem('emergency.reference-context.v1'));

  assert.equal(visited.every(url => { const search = new URL(url).search; return search === '' || /^\?tab=[a-z]+$/.test(search); }), true, 'no case data in any visited address (at most the tab)');
  assert.deepEqual(report.errors, []);
  console.log(JSON.stringify(report, null, 2));
});
