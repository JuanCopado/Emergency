import {clinicalNumber} from '../lib/clinicalNumber';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import i18n, { LANGUAGES } from '../i18n';
import { scoreInputs, type ScoreField } from '../lib/clinicalScoresApi';
import ClinicalScores from '../pages/ClinicalScores';
import { renderAt } from './render';

const rejected = ['0,5', '1,000', '1.000', '8.000', '0,1', '1.000,5', '1 000', ' 0.5 ', '0.5 ', ' 0.5', '\t0.5', '1e3', '-0.5', '+0.5', 'Infinity', 'NaN'];
const accepted = [['1000', 1000], ['0.1', 0.1], ['1000.5', 1000.5]] as const;
const fields: ScoreField[] = [{ key: 'value', label: 'SYNTHETIC', type: 'number', minimum: 0 }];
const catalog = { revision: 'synthetic', scores: [{ id: 'news2', name: 'SYNTHETIC', use: 'SYNTHETIC', measures: 'SYNTHETIC', source_url: 'https://example.org', fields }], total_scales: 1, total_formulas: 0, evidence: { status: 'yellow' } };
const reply = (body: unknown) => ({ ok: true, json: async () => body }) as Response;
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each(rejected)('shared score validation rejects %s without producing a number', raw => {
  expect(scoreInputs(fields, { value: raw })).toEqual({ inputs: {}, missing: [], invalid: ['value'] });
});
it.each(accepted)('shared score validation preserves %s = %s', (raw, expected) => {
  expect(scoreInputs(fields, { value: raw })).toEqual({ inputs: { value: expected }, missing: [], invalid: [] });
});

it.each(LANGUAGES)('$code · manual score input rejects grouping and commas, preserves canonical values and clears stale results', async ({ code }) => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    return reply(body.score_id ? { score_id: 'news2', revision: 'synthetic', clinical_status: 'CLINICALLY_PENDING', result: { value: clinicalNumber(body.values.value,{unit:''}) } } : catalog);
  });
  await renderAt('/scores', [{ path: '/scores', element: <ClinicalScores /> }], code);
  const input = await screen.findByLabelText(/^SYNTHETIC/);
  const submit = () => fireEvent.submit(input.closest('form')!);
  for (const raw of rejected) {
    fireEvent.change(input, { target: { value: raw } }); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('scores.invalidNumber'));
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
  for (const [raw, expected] of accepted) {
    fireEvent.change(input, { target: { value: raw } }); submit();
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2 + accepted.findIndex(v => v[0] === raw)));
    const request = JSON.parse(String(fetcher.mock.calls.at(-1)![1]!.body));
    expect(request.values.value).toEqual(expect.objectContaining({schema:'clinical-decimal/v1',unit:'',origin:{kind:'validated_text',raw}}));
    expect(clinicalNumber(request.values.value,{unit:''})).toBe(expected);
    await screen.findByRole('region', { name: i18n.t('scores.result') });
  }
  await act(async () => { await i18n.changeLanguage(code === 'en' ? 'es' : 'en'); });
  fireEvent.change(input, { target: { value: '1,000' } }); submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('scores.invalidNumber'));
  expect(screen.queryByRole('region', { name: i18n.t('scores.result') })).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(4);
});
