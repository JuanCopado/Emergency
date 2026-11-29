import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { rememberFastText } from '../lib/caseMemory';
import Fast from '../pages/Fast';
import { SettingsProvider } from '../state/settings';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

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
const json = (value: unknown, ok = true) => ({ ok, json: async () => value }) as Response;
const posted: Record<string, unknown>[] = [];
const stubFetch = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
  const url = String(input);
  if (url.includes('clinical-scores/catalog')) return json(catalog);
  if (url.includes('clinical-scores/calculate')) {
    const body = JSON.parse(String(init?.body)) as { score_id: string; revision: string; values: Record<string, unknown> };
    posted.push(body.values);
    return json({ score_id: body.score_id, revision: body.revision, inputs: body.values, result: { id: body.score_id, status: 'complete', total: 3, warning: 'engine warning' }, clinical_status: 'CLINICALLY_PENDING' });
  }
  return json({ source_revision: 'rev-a', regimens: [] });
});

async function open(language: string, text: string) {
  await i18n.changeLanguage(language);
  rememberFastText(text);
  render(<MemoryRouter initialEntries={['/fast']}><SettingsProvider><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div />} /></Routes></SettingsProvider></MemoryRouter>);
}

const CASES: [string, string, Record<string, unknown>][] = [
  ['es', 'gravedad de la neumonía: 72 años, confusión, urea 8 mmol/L, FR 32, TA 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['pt', 'gravidade da pneumonia: 72 anos, confusão, ureia 8 mmol/L, FR 32, PA 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['en', 'pneumonia severity: 72 years, confusion, urea 8 mmol/L, RR 32, BP 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
  ['zh', '肺炎严重程度：72岁，意识模糊，尿素 8 mmol/L，呼吸频率 32，血压 85/60', { confusion: true, urea_mmol_L: 8, respiratory_rate: 32, systolic_bp_mmHg: 85, diastolic_bp_mmHg: 60, age: 72 }],
];

describe('FAST direct score answers', () => {
  for (const [language, text, expected] of CASES) {
    it(`answers CURB-65 from natural ${language} text without opening another screen`, async () => {
      posted.length = 0; stubFetch();
      await open(language, text);
      const answer = await screen.findByTestId('fast-score-answer-curb65');
      const result = await within(answer).findByTestId('fast-score-result');
      expect(within(result).getByTestId('fast-score-total').textContent).toMatch(/3/);
      expect(posted[0]).toEqual(expected);
      expect(screen.queryByTestId('fast-score-missing')).toBeNull();
    });
  }

  it('asks only for what is missing and recalculates after an edit', async () => {
    posted.length = 0; stubFetch();
    const user = userEvent.setup();
    await open('es', 'curb65 72 años confusión FR 32 TA 85/60');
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

  it('never sends a unit it had to guess: urea in mg/dL stays empty with a warning', async () => {
    posted.length = 0; stubFetch();
    await open('es', 'curb65 72 años confusión FR 32 TA 85/60 urea 48 mg/dL');
    const answer = await screen.findByTestId('fast-score-answer-curb65');
    expect(await within(answer).findByTestId('fast-score-ambiguity-unit_urea')).toBeTruthy();
    expect((within(answer).getByTestId('fast-score-field-urea_mmol_L') as HTMLInputElement).value).toBe('');
    expect(posted).toHaveLength(0);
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
