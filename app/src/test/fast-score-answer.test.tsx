import {wireValues} from './numeric-transport-oracle';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { clearCalculations, recallCalculations, rememberFastText } from '../lib/caseMemory';
import Fast from '../pages/Fast';
import { SettingsProvider } from '../state/settings';

afterEach(() => { cleanup(); vi.restoreAllMocks(); clearCalculations(); try { localStorage.removeItem('emergency.reference-context.v1'); } catch { /* storage unavailable */ } });

const yesNo = [{ value: true, label: 'Sí' }, { value: false, label: 'No' }];
const num = (key: string, label: string, unit: string) => ({ key, label, type: 'number', unit, minimum: 0, maximum: null, integer: false, optional: false });
const catalog = {
  revision: 'rev-answer', total_scales: 3, total_formulas: 0, backlog: [], evidence: { status: 'yellow' },
  scores: [
    { id: 'curb65', name: 'CURB-65', group: 'r', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [
      { key: 'confusion', label: 'Confusión', type: 'choice', options: yesNo, optional: false }, num('urea_mmol_L', 'Urea', 'mmol/L'), num('respiratory_rate', 'FR', '/min'),
      num('systolic_bp_mmHg', 'PAS', 'mmHg'), num('diastolic_bp_mmHg', 'PAD', 'mmHg'), num('age', 'Edad', 'años')] },
    { id: 'news2', name: 'NEWS2', group: 'r', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [
      num('respiratory_rate', 'FR', '/min'), num('spo2_percent', 'SpO2', '%'), { key: 'supplemental_oxygen', label: 'O2', type: 'choice', options: yesNo, optional: false },
      num('systolic_bp_mmHg', 'PAS', 'mmHg'), num('pulse_bpm', 'Pulso', 'lpm'),
      { key: 'consciousness', label: 'Consciencia', type: 'choice', optional: false, options: [{ value: 'alert', label: 'Alerta' }, { value: 'new_confusion', label: 'Confusión nueva' }, { value: 'voice', label: 'Voz' }] },
      num('temperature_c', 'T', '°C'), { key: 'spo2_scale', label: 'Escala', type: 'choice', optional: false, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] }] },
    { id: 'glasgow-coma', name: 'Glasgow Coma Scale', group: 'n', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [
      { key: 'eye', label: 'Ojo', type: 'choice', optional: false, options: [{ value: 4, label: '4' }, { value: 3, label: '3' }] },
      { key: 'verbal', label: 'Verbal', type: 'choice', optional: false, options: [{ value: 5, label: '5' }, { value: 4, label: '4' }] },
      { key: 'motor', label: 'Motor', type: 'choice', optional: false, options: [{ value: 6, label: '6' }, { value: 5, label: '5' }] }] },
  ],
};
const fnum = (key: string, unit: string) => ({ key, label: key, type: 'number', unit, minimum: null, maximum: null, integer: false, optional: false, nonzero: true });
const formulaCatalog = {
  revision: 'rev-formulas', clinical_status: 'CLINICALLY_PENDING',
  scores: [
    { id: 'anion-gap', name: 'Anion Gap', measures: 'm', use: 'u', source_url: 'https://example.invalid/', fields: [fnum('Na', 'mmol/L'), fnum('Cl', 'mmol/L'), fnum('HCO3', 'mmol/L')] },
    { id: 'cockcroft-gault', name: 'Cockcroft-Gault CrCl', measures: 'm', use: 'u', source_url: 'https://example.invalid/', fields: [fnum('Scr', 'mg/dL'), fnum('age', 'years'), { ...fnum('weight_kg', 'kg'), minimum: 1, maximum: 180 },
      { key: 'sex', label: 'sex', type: 'choice', optional: false, options: [{ value: 'female', label: 'female' }, { value: 'male', label: 'male' }] }] },
    { id: 'bmi', name: 'Body Mass Index', measures: 'm', use: 'u', source_url: 'https://example.invalid/', fields: [fnum('weight_kg', 'kg'), fnum('height_m', 'm')] },
    { id: 'cao2', name: 'Arterial Oxygen Content', measures: 'm', use: 'u', source_url: 'https://example.invalid/', fields: [fnum('Hb', 'g/dL'), fnum('SaO2', '%'), fnum('PaO2', 'mmHg'),
      { key: 'sample_type', label: 'sample_type', type: 'choice', optional: false, options: [{ value: 'arterial', label: 'arterial' }] }] },
    { id: 'winter-pco2', name: 'Winter Expected PCO2', measures: 'm', use: 'u', source_url: 'https://example.invalid/', fields: [fnum('HCO3', 'mmol/L'),
      { key: 'sample_type', label: 'sample_type', type: 'choice', optional: false, options: [{ value: 'arterial', label: 'arterial' }, { value: 'venous', label: 'venous' }] }] },
    { id: 'wells-pe', name: 'Wells PE', group: 'r', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [
      { key: 'hemoptysis', label: 'Hemoptisis', type: 'choice', options: yesNo, optional: false }, { key: 'active_cancer', label: 'Cáncer activo', type: 'choice', options: yesNo, optional: false },
      { key: 'previous_dvt_pe', label: 'TVP/TEP previo', type: 'choice', options: yesNo, optional: false }, num('heart_rate_bpm', 'FC', 'lpm')] },
  ],
};
const graceEntry = { id: 'grace-2', name: 'GRACE 2.0', group: 'c', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [
  num('age', 'Edad', 'años'), num('heart_rate_bpm', 'FC', 'lpm'), num('systolic_bp_mmHg', 'PAS', 'mmHg'),
  { key: 'killip_class', label: 'Killip', type: 'number', unit: 'I–IV', minimum: 1, maximum: 4, integer: true, optional: false },
  { key: 'st_segment_deviation', label: 'ST', type: 'choice', options: yesNo, optional: false }] };
const FORMULA_RESULTS: Record<string, [number, string]> = { bmi: [26.1, 'kg/m2'], cao2: [18.7, 'mL O2/dL'], 'winter-pco2': [36, 'mmHg (expected ±2)'] };
const json = (value: unknown, ok = true) => ({ ok, json: async () => value }) as Response;
const posted: Record<string, unknown>[] = [];
const stubFetch = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
  const url = String(input);
  if (url.includes('clinical-scores/formulas/catalog')) return json(formulaCatalog);
  if (url.includes('clinical-scores/formulas/calculate')) {
    const raw=JSON.parse(String(init?.body));
    const body = wireValues(raw) as { score_id: string; revision: string; values: Record<string, unknown> };
    posted.push(body.values);
    return json({ score_id: body.score_id, revision: body.revision, inputs: body.values,numeric_provenance:Object.fromEntries(Object.entries(raw.values).filter(([,v])=>v&&typeof v==='object'&&'schema' in v)), result: { id: body.score_id, status: 'complete', value: (FORMULA_RESULTS[body.score_id] ?? [20, 'mmol/L'])[0], unit: (FORMULA_RESULTS[body.score_id] ?? [20, 'mmol/L'])[1], intermediate: 'Na - (Cl + HCO3)' }, clinical_status: 'CLINICALLY_PENDING' });
  }
  if (url.includes('clinical-scores/catalog')) return json({ ...catalog, scores: [...catalog.scores, formulaCatalog.scores.find(entry => entry.id === 'wells-pe'), graceEntry] });
  if (url.includes('clinical-scores/calculate')) {
    const body = wireValues(JSON.parse(String(init?.body))) as { score_id: string; revision: string; values: Record<string, unknown> };
    posted.push(body.values);
    if (body.score_id === 'grace-2') return json({ score_id: body.score_id, revision: body.revision, inputs: body.values, result: { id: 'grace-2', status: 'official_external_calculator_required', official_calculator: 'https://www.gracescore.org/website.html' }, clinical_status: 'CLINICALLY_PENDING' });
    return json({ score_id: body.score_id, revision: body.revision, inputs: body.values, result: { id: body.score_id, status: 'complete', total: 3, warning: 'engine warning', source: { authority: 'Authority X', version: 'v1', url: 'https://example.invalid/x' } }, clinical_status: 'CLINICALLY_PENDING' });
  }
  return json({ source_revision: 'rev-a', regimens: [] });
});

/** Opens FAST; with `age`, the physician also confirms the age read. */
async function open(language: string, text: string, age = false) {
  await i18n.changeLanguage(language);
  rememberFastText(text);
  render(<MemoryRouter initialEntries={['/fast']}><SettingsProvider><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div />} /></Routes></SettingsProvider></MemoryRouter>);
  if (age) fireEvent.click(await screen.findByTestId('fast-age-confirm'));
}

const CASES: [string, string, Record<string, unknown>][] = [
  ['es', 'gravedad de la neumonía: 72 años, confusión, urea 8 mmol/L, FR 32, TA 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['pt', 'gravidade da pneumonia: 72 anos, confusão, ureia 8 mmol/L, FR 32, PA 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['en', 'pneumonia severity: 72 years, confusion, urea 8 mmol/L, RR 32, BP 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['zh', '肺炎严重程度：72岁，意识模糊，尿素 8 mmol/L，呼吸频率 32，血压 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
];

const FORMULA_CASES: [string, string][] = [
  ['es', 'hiato aniónico: Na 140 mmol/L, Cl 100 mmol/L, HCO3 20 mmol/L'],
  ['pt', 'hiato aniónico: sódio 140 mmol/L, cloro 100 mmol/L, bicarbonato 20 mmol/L'],
  ['en', 'anion gap: sodium 140 mmol/L, chloride 100 mmol/L, bicarbonate 20 mmol/L'],
  ['zh', '阴离子间隙：钠 140 mmol/L，氯 100 mmol/L，碳酸氢盐 20 mmol/L'],
];

describe('FAST direct formula answers', () => {
  it('C5: formula source quantities are in the live printable result and disappear when input becomes unresolved',async()=>{
    posted.length=0;stubFetch();await open('en','anion gap: sodium 140 mmol/L, chloride 100 mmol/L, bicarbonate 20 mmol/L');
    const answer=await screen.findByTestId('fast-score-answer-anion-gap');const result=await within(answer).findByTestId('fast-score-result');
    await waitFor(()=>expect(result.querySelector('[data-numeric-provenance]')).toHaveTextContent('Na: 140 → 140 mmol/L'));
    expect(result).toHaveAttribute('aria-live','polite');
    fireEvent.change(within(answer).getByTestId('fast-score-field-Na'),{target:{value:'140.000'}});
    await waitFor(()=>expect(within(answer).queryByTestId('fast-score-result')).not.toBeInTheDocument());
    expect(answer.querySelector('[data-numeric-provenance]')).toBeNull();
  });
  for (const [language, text] of FORMULA_CASES) {
    it(`answers the anion gap from natural ${language} text with value, unit and intermediate step`, async () => {
      posted.length = 0; stubFetch();
      await open(language, text);
      const answer = await screen.findByTestId('fast-score-answer-anion-gap');
      const value = await within(answer).findByTestId('fast-formula-value');
      expect(value.textContent).toMatch(/20.*mmol\/L/);
      expect(within(answer).getByTestId('fast-formula-intermediate').textContent).toContain('Na - (Cl + HCO3)');
      expect(posted[0]).toEqual({ Na: 140, Cl: 100, HCO3: 20 });
    });
  }

  it('asks only for the missing sex and never converts a different unit', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'Cockcroft: 70 años, 80 kg, creatinina 1.2 mg/dL', true);
    const answer = await screen.findByTestId('fast-score-answer-cockcroft-gault');
    expect((await within(answer).findByTestId('fast-score-missing')).textContent).toMatch(/^Falta: .*Sexo/);
    expect((within(answer).getByTestId('fast-score-field-weight_kg') as HTMLInputElement).value).toBe('');
    await user.click(screen.getByTestId('fast-weight-confirm-80'));
    expect((await within(answer).findByTestId('fast-score-missing')).textContent).toBe('Falta: Sexo');
    expect((within(answer).getByTestId('fast-score-field-weight_kg') as HTMLInputElement).value).toBe('80');
    expect(posted).toHaveLength(0);
    await user.selectOptions(within(answer).getByTestId('fast-score-field-sex'), '"male"');
    await within(answer).findByTestId('fast-formula-value');
    expect(posted[0]).toEqual({ Scr: 1.2, age: 70, weight_kg: 80, sex: 'male' });
  });

  it('gives no Cockcroft-Gault result outside 1–180 kg, read or typed, and says why', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'Cockcroft: varón de 56 años, 187 kg, creatinina 1.2 mg/dL', true);
    const answer = await screen.findByTestId('fast-score-answer-cockcroft-gault');
    const field = await within(answer).findByTestId('fast-score-field-weight_kg') as HTMLInputElement;
    expect(field.value).toBe('');
    expect(within(answer).getByTestId('fast-score-ambiguity-out_of_range')).toBeTruthy();
    expect(screen.queryByTestId('fast-weight')).toBeNull();
    expect(posted).toHaveLength(0);
    for (const outside of ['187', '180.0000000000000001', '0.99999999999999999']) {
      await user.clear(field);
      await user.type(field, outside);
      expect((await within(answer).findByTestId('fast-score-weight-range')).textContent).toBe('El peso admitido es de 1 a 180 kg. Fuera de ese intervalo la aplicación no da el resultado: calcúlalo aparte.');
      expect(within(answer).queryByTestId('fast-formula-value')).toBeNull();
    }
    expect(posted).toHaveLength(0);
    await user.clear(field);
    await user.type(field, '180');
    await within(answer).findByTestId('fast-formula-value');
    expect(within(answer).queryByTestId('fast-score-weight-range')).toBeNull();
    expect(posted.at(-1)).toEqual({ Scr: 1.2, age: 56, weight_kg: 180, sex: 'male' });
  });

  it('unticking the weight withdraws it and its result', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'Cockcroft: varón de 56 años, 80 kg, creatinina 1.2 mg/dL', true);
    const answer = await screen.findByTestId('fast-score-answer-cockcroft-gault');
    await user.click(screen.getByTestId('fast-weight-confirm-80'));
    await within(answer).findByTestId('fast-formula-value');
    await user.click(screen.getByTestId('fast-weight-confirm-80'));
    expect((within(answer).getByTestId('fast-score-field-weight_kg') as HTMLInputElement).value).toBe('');
    expect(within(answer).queryByTestId('fast-formula-value')).toBeNull();
  });

  const cockcroft = async (text: string) => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', text, true);
    const answer = await screen.findByTestId('fast-score-answer-cockcroft-gault');
    await within(answer).findByTestId('fast-score-field-weight_kg');
    return { user, answer, box: () => (within(answer).getByTestId('fast-score-field-weight_kg') as HTMLInputElement).value, tick: (kg: string) => user.click(screen.getByTestId('fast-weight-confirm-' + kg)),
      ticked: (kg: string) => (screen.getByTestId('fast-weight-confirm-' + kg) as HTMLInputElement).checked };
  };

  it('a change of language withdraws the confirmed weight, and the next one confirmed is the one used', async () => {
    const { user, answer, box, tick, ticked } = await cockcroft('Cockcroft: varón de 56 años, 72 kg, 80 kg, creatinina 1.2 mg/dL');
    await tick('72');
    await within(answer).findByTestId('fast-formula-value');
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect(ticked('72')).toBe(false);
    expect(box()).toBe('');
    expect(within(answer).queryByTestId('fast-formula-value')).toBeNull();
    // The change withdrew the age as well: it is confirmed again.
    expect((screen.getByTestId('fast-age-confirm') as HTMLInputElement).checked).toBe(false);
    await user.click(screen.getByTestId('fast-age-confirm'));
    await tick('80');
    expect(box()).toBe('80');
    await within(answer).findByTestId('fast-formula-value');
    expect(posted.at(-1)).toEqual({ Scr: 1.2, age: 56, weight_kg: 80, sex: 'male' });
    await user.click(screen.getByTestId('fast-weight-confirm-80'));
    expect(box()).toBe('');
    expect(within(answer).queryByTestId('fast-formula-value')).toBeNull();
    // Returning to the first language revives nothing.
    await act(async () => { await i18n.changeLanguage('es'); });
    expect([ticked('72'), ticked('80'), box()]).toEqual([false, false, '']);
  });

  it('a weight confirmed after typing another one replaces it; the typed one survives a change of language', async () => {
    const { user, answer, box, tick } = await cockcroft('Cockcroft: varón de 56 años, 72 kg, 80 kg, creatinina 1.2 mg/dL');
    await user.type(within(answer).getByTestId('fast-score-field-weight_kg'), '75');
    await within(answer).findByTestId('fast-formula-value');
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect(box()).toBe('75');
    await user.click(screen.getByTestId('fast-age-confirm'));
    await tick('80');
    expect(box()).toBe('80');
    await waitFor(() => expect(posted.at(-1)).toEqual({ Scr: 1.2, age: 56, weight_kg: 80, sex: 'male' }));
  });

  it('withdrawing the weight also withdraws the result already carried to the note', async () => {
    const { user, answer, tick } = await cockcroft('Cockcroft: varón de 56 años, 80 kg, creatinina 1.2 mg/dL');
    await tick('80');
    await within(answer).findByTestId('fast-formula-value');
    await user.click(within(answer).getByTestId('fast-score-carry'));
    expect(recallCalculations()).toMatchObject([{ id: 'cockcroft-gault', inputs: { weight_kg: 80 } }]);
    await tick('80');
    expect(recallCalculations()).toEqual([]);
  });

  it('while the new weight is being calculated the previous result is neither shown nor offered to the note', async () => {
    const { user, answer, tick } = await cockcroft('Cockcroft: varón de 56 años, 80 kg, creatinina 1.2 mg/dL');
    await tick('80');
    await within(answer).findByTestId('fast-formula-value');
    const field = within(answer).getByTestId('fast-score-field-weight_kg');
    await user.clear(field);
    fireEvent.change(field, { target: { value: '60' } });
    expect(within(answer).queryByTestId('fast-formula-value')).toBeNull();
    expect(within(answer).queryByTestId('fast-score-carry')).toBeNull();
    await within(answer).findByTestId('fast-formula-value');
    expect(posted.at(-1)).toMatchObject({ weight_kg: 60 });
    await user.click(within(answer).getByTestId('fast-score-carry'));
    expect(recallCalculations()).toMatchObject([{ inputs: { weight_kg: 60 } }]);
  });

  it.each(['60 o 65 años', 'entre 60 y 65 años', '60 años o 65', 'entre los 60 y los 65 años', '64 con 5 años', '64½ años', '64 coma 5 años', '64;5 años'])('CURB-65 is not calculated with an age written as «%s»', async age => {
    posted.length = 0; stubFetch();
    await open('es', `CURB-65 ${age}, confusión, urea 8 mmol/L, FR 32, TA 85/60`);
    const answer = await screen.findByTestId('fast-score-answer-curb65');
    expect((await within(answer).findByTestId('fast-score-missing')).textContent).toBe('Falta: Edad');
    expect((within(answer).getByTestId('fast-score-field-age') as HTMLInputElement).value).toBe('');
    expect(within(answer).getByTestId('fast-score-ambiguity-conflict')).toBeTruthy();
    expect(posted).toHaveLength(0);
  });

  it('holds back a creatinine written in umol/L', async () => {
    posted.length = 0; stubFetch();
    await open('en', 'Cockcroft: male, 70 years, 80 kg, creatinine 106 umol/L');
    const answer = await screen.findByTestId('fast-score-answer-cockcroft-gault');
    expect(await within(answer).findByTestId('fast-score-ambiguity-unit_unsupported')).toBeTruthy();
    expect(within(answer).getByTestId('fast-score-ambiguity-unit_unsupported').className).toMatch(/(^|\s)text-warn(\s|$)/);
    expect((within(answer).getByTestId('fast-score-field-Scr') as HTMLInputElement).value).toBe('');
    expect(posted).toHaveLength(0);
  });
});

const BMI_CASES: [string, string][] = [
  ['es', 'IMC: 80 kg, talla 1.75 m'], ['pt', 'IMC: 80 kg, altura 1.75 m'], ['en', 'BMI: 80 kg, height 1.75 m'], ['zh', '体重指数：80公斤，身高 1.75 m'],
];

describe('FAST bedside formulas, blood gas and the carried result', () => {
  for (const [language, text] of BMI_CASES) {
    it(`answers the body mass index from natural ${language} text with its unit`, async () => {
      posted.length = 0; stubFetch();
      await open(language, text);
      const answer = await screen.findByTestId('fast-score-answer-bmi');
      await within(answer).findByTestId('fast-score-missing');
      expect(posted).toHaveLength(0);
      await userEvent.setup().click(screen.getByTestId('fast-weight-confirm-80'));
      const value = await within(answer).findByTestId('fast-formula-value');
      expect(value.textContent).toMatch(/26.*kg\/m2/);
      expect(posted[0]).toEqual({ weight_kg: 80, height_m: 1.75 });
    });
  }

  it('offers only the blood-gas formulas whose inputs are written', async () => {
    posted.length = 0; stubFetch();
    await open('es', 'gasometría arterial: HCO3 14 mmol/L, Hb 14 g/dL, SaO2 98 %, PaO2 80 mmHg');
    expect(await screen.findByTestId('fast-score-answer-winter-pco2')).toBeTruthy();
    expect(await screen.findByTestId('fast-score-answer-cao2')).toBeTruthy();
    expect(screen.queryByTestId('fast-score-answer-anion-gap')).toBeNull();
    expect(screen.queryByTestId('fast-score-answer-pao2-fio2')).toBeNull();
    await waitFor(() => expect(posted).toEqual(expect.arrayContaining([{ HCO3: 14, sample_type: 'arterial' }, { Hb: 14, SaO2: 98, PaO2: 80, sample_type: 'arterial' }])));
  });

  it('carries a result to the note only on an explicit action and drops it when a value is edited', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'hiato aniónico: Na 140 mmol/L, Cl 100 mmol/L, HCO3 20 mmol/L');
    const answer = await screen.findByTestId('fast-score-answer-anion-gap');
    await within(answer).findByTestId('fast-formula-value');
    expect(recallCalculations()).toEqual([]);
    await user.click(within(answer).getByTestId('fast-score-carry'));
    expect(recallCalculations()).toMatchObject([{ source: 'formula', id: 'anion-gap', value: 20, unit: 'mmol/L', inputs: { Na: 140, Cl: 100, HCO3: 20 } }]);
    expect(within(answer).getByTestId('fast-score-carried')).toBeTruthy();
    await user.clear(within(answer).getByTestId('fast-score-field-Na'));
    await user.type(within(answer).getByTestId('fast-score-field-Na'), '138');
    expect(recallCalculations()).toEqual([]);
    expect(within(answer).queryByTestId('fast-score-carried')).toBeNull();
  });

  it('shows language, country and provenance as three independent facts', async () => {
    posted.length = 0; stubFetch();
    await open('zh', '肺炎严重程度：72岁，意识模糊，尿素 8 mmol/L，呼吸频率 32，血压 85/60', true);
    const none = await screen.findByTestId('fast-score-context');
    expect(none.textContent).toContain('ZH');
    expect(none.textContent).toContain('未声明');
    expect(none.textContent).toContain('Authority X · v1');
    cleanup();
    localStorage.setItem('emergency.reference-context.v1', JSON.stringify({ version: 1, mode: 'declared', countryCode: 'BR', organization: 'unspecified', environment: 'unspecified', resources: { ultrasound: 'unknown', laboratory: 'unknown', criticalCare: 'unknown' } }));
    await open('pt', 'gravidade da pneumonia: 72 anos, confusão, ureia 8 mmol/L, FR 32, PA 85/60', true);
    const declared = await screen.findByTestId('fast-score-context');
    expect(declared.textContent).toContain('PT');
    expect(declared.textContent).toMatch(/Brasil|BR/);
    expect(declared.textContent).not.toMatch(/Portugal/);
  });
});

describe('FAST direct answers for a score the engine hands to the official calculator', () => {
  it('shows the validated data and the official link, and invents no score', async () => {
    posted.length = 0; stubFetch();
    await open('en', 'GRACE: 70 years, HR 90, BP 130/80, Killip II, ST deviation', true);
    const answer = await screen.findByTestId('fast-score-answer-grace-2');
    const note = await within(answer).findByTestId('fast-score-official');
    expect(note.textContent).toContain('official calculator');
    expect(within(answer).getByRole('link', { name: 'Open the official calculator' }).getAttribute('href')).toBe('https://www.gracescore.org/website.html');
    expect(within(answer).queryByTestId('fast-score-total')).toBeNull();
    expect(posted[0]).toEqual({ age: 70, heart_rate_bpm: 90, systolic_bp_mmHg: 130, killip_class: 2, st_segment_deviation: true });
  });
});

describe('FAST direct answers for a checklist score', () => {
  it('turns stated findings into yes or no and asks only for the rest', async () => {
    posted.length = 0; stubFetch();
    await open('es', 'Wells TEP: FC 110, hemoptisis, sin cáncer activo');
    const answer = await screen.findByTestId('fast-score-answer-wells-pe');
    expect((await within(answer).findByTestId('fast-score-missing')).textContent).toBe('Falta: TVP/TEP previo');
    expect((within(answer).getByTestId('fast-score-field-hemoptysis') as HTMLSelectElement).value).toBe('true');
    expect((within(answer).getByTestId('fast-score-field-active_cancer') as HTMLSelectElement).value).toBe('false');
    expect(posted).toHaveLength(0);
  });
});

describe('FAST direct score answers', () => {
  for (const [language, text, expected] of CASES) {
    it(`answers CURB-65 from natural ${language} text without opening another screen`, async () => {
      posted.length = 0; stubFetch();
      await open(language, text);
      const answer = await screen.findByTestId('fast-score-answer-curb65');
      // The age read is offered; the score is not calculated until the physician confirms it.
      await within(answer).findByTestId('fast-score-missing');
      expect((within(answer).getByTestId('fast-score-field-age') as HTMLInputElement).value).toBe('');
      expect(posted).toHaveLength(0);
      fireEvent.click(screen.getByTestId('fast-age-confirm'));
      const result = await within(answer).findByTestId('fast-score-result');
      expect(within(result).getByTestId('fast-score-total').textContent).toMatch(/3/);
      expect(posted[0]).toEqual(expected);
      expect(screen.queryByTestId('fast-score-missing')).toBeNull();
    });
  }

  it('asks only for what is missing and recalculates after an edit', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'curb65 72 años, confusión FR 32 TA 85/60', true);
    const answer = await screen.findByTestId('fast-score-answer-curb65');
    const missing = await within(answer).findByTestId('fast-score-missing');
    expect(missing.textContent).toContain('Urea');
    expect(missing.textContent).not.toContain('Edad');
    expect(posted).toHaveLength(0);
    await user.type(within(answer).getByTestId('fast-score-field-urea_mmol_L'), '8');
    await within(answer).findByTestId('fast-score-result');
    expect(posted[0]).toMatchObject({ urea_mmol_L: 8, age: 72 });
    await user.clear(within(answer).getByTestId('fast-score-field-age'));
    await user.type(within(answer).getByTestId('fast-score-field-age'), '60');
    await waitFor(() => expect(posted.at(-1)).toMatchObject({ age: 60 }));
  });

  it('unticking the age withdraws it, its result and the one carried to the note; a typed age is kept', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', CASES[0]![1], true);
    const answer = await screen.findByTestId('fast-score-answer-curb65');
    await within(answer).findByTestId('fast-score-result');
    await user.click(within(answer).getByTestId('fast-score-carry'));
    expect(recallCalculations()).toMatchObject([{ id: 'curb65', inputs: { age: 72 } }]);
    await user.click(screen.getByTestId('fast-age-confirm'));
    expect((within(answer).getByTestId('fast-score-field-age') as HTMLInputElement).value).toBe('');
    expect(within(answer).queryByTestId('fast-score-result')).toBeNull();
    expect(recallCalculations()).toEqual([]);
    await user.type(within(answer).getByTestId('fast-score-field-age'), '60');
    await waitFor(() => expect(posted.at(-1)).toMatchObject({ age: 60 }));
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect((within(answer).getByTestId('fast-score-field-age') as HTMLInputElement).value).toBe('60');
  });

  it('never sends a unit it had to guess: urea in mg/dL stays empty with a warning', async () => {
    posted.length = 0; stubFetch();
    await open('es', 'curb65 72 años confusión FR 32 TA 85/60 urea 48 mg/dL');
    const answer = await screen.findByTestId('fast-score-answer-curb65');
    expect(await within(answer).findByTestId('fast-score-ambiguity-unit_urea')).toBeTruthy();
    expect((within(answer).getByTestId('fast-score-field-urea_mmol_L') as HTMLInputElement).value).toBe('');
    expect(posted).toHaveLength(0);
  });

  it('a temperature without unit is read as °C and flagged with the warn token (Work 7677565564)', async () => {
    posted.length = 0; stubFetch();
    await open('en', 'NEWS2: RR 24, SpO2 90% on oxygen, BP 95/60, HR 120, temp 39.0, responds to voice');
    const answer = await screen.findByTestId('fast-score-answer-news2');
    const note = await within(answer).findByText('Unit assumed: °C. Please confirm.');
    expect(note.className).toMatch(/(^|\s)text-warn(\s|$)/);
    expect((within(answer).getByTestId('fast-score-field-temperature_c') as HTMLInputElement).value).toBe('39');
  });

  it('answers NEWS2 and leaves the SpO2 scale to the physician', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('en', 'NEWS2: RR 24, SpO2 90% on oxygen, BP 95/60, HR 120, temp 39.0 C, responds to voice');
    const answer = await screen.findByTestId('fast-score-answer-news2');
    expect((await within(answer).findByTestId('fast-score-missing')).textContent).toContain('SpO₂ scale');
    await user.selectOptions(within(answer).getByTestId('fast-score-field-spo2_scale'), '1');
    await within(answer).findByTestId('fast-score-result');
    expect(posted[0]).toEqual({ respiratory_rate: 24, spo2_percent: 90, supplemental_oxygen: true, systolic_bp_mmHg: 95, pulse_bpm: 120, consciousness: 'voice', temperature_c: 39, spo2_scale: 1 });
  });

  it('answers Glasgow from E V M', async () => {
    posted.length = 0; stubFetch();
    await open('zh', '格拉斯哥 E4 V5 M6');
    const answer = await screen.findByTestId('fast-score-answer-glasgow-coma');
    await within(answer).findByTestId('fast-score-result');
    expect(posted[0]).toEqual({ eye: 4, verbal: 5, motor: 6 });
  });
});
