/* global document -- evaluated inside the browser page */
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
    const total = await answer.getByTestId('fast-score-total').innerText();
    const expected = await engineTotal(page, 'curb65', EXPECTED);
    assert.equal(expected, 5, `engine total for ${language}`);
    assert.match(total, new RegExp(String(expected)), `${language}: displayed total is the engine total`);
    assert.equal(await answer.getByTestId('fast-score-field-urea_mmol_L').inputValue(), '8', `${language}: urea read with its unit`);
    assert.equal(await answer.getByTestId('fast-score-field-age').inputValue(), '72', `${language}: age read`);
    assert.equal(await page.getByTestId('fast-score-missing').count(), 0, `${language}: nothing requested`);
    report.journeys.push({ id: `curb65-${language}`, total: expected });
  }

  // Edit and recalculate: age 60 removes the age point, the displayed total follows the engine.
  await page.goto(`${base}/fast`);
  await page.getByTestId('language-switcher').selectOption('es');
  await page.getByTestId('fast-input').fill(CASES[0][1]);
  await page.getByTestId('fast-input').press('Enter');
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

  assert.equal(visited.every(url => new URL(url).search === ''), true, 'no case data in any visited address');
  assert.deepEqual(report.errors, []);
  console.log(JSON.stringify(report, null, 2));
});
