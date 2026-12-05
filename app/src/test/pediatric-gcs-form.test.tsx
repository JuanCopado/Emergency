import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import reviewFields from '../../../clinical/calculators/review-fields.json';
import ClinicalScores from '../pages/ClinicalScores';
import FastScoreAnswer from '../pages/FastScoreAnswer';
import { scoreInputs, type ScoreField } from '../lib/clinicalScoresApi';
import { dropIncompatible, eligibleOptions, visibleScoreOptions } from '../pages/score-choice-presentation';
import { renderAt } from './render';
import { candidates, type Field } from '../lib/score-document';

// Synthetic, no patient data. Fields come from the real review catalogue so UI and API share one source.
const fields = (reviewFields as Record<string, unknown>)['pediatric-gcs'] as ScoreField[];
const entry = { id: 'pediatric-gcs', name: 'Pediatric Glasgow Coma Scale', measures: 'Nivel de consciencia adaptado a edad', use: 'TCE/coma pediátrico', version: 'Paediatric GCS >=4 years / <4 years', source_url: 'https://www.rch.org.au/clinicalguide/guideline_index/Altered_conscious_state/', fields };
const catalog = { revision: 'synthetic-gcs', total_scales: 1, total_formulas: 0, evidence: { status: 'yellow' }, scores: [entry] };
const posted: Record<string, unknown>[] = [];
const stubFetch = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, request) => {
  if (String(url).endsWith('/catalog')) return new Response(JSON.stringify(catalog));
  const body = JSON.parse(String(request?.body)) as { score_id: string; revision: string; values: Record<string, unknown> };
  posted.push(body.values);
  return new Response(JSON.stringify({ score_id: body.score_id, revision: body.revision, inputs: body.values, result: { id: body.score_id, status: 'complete', total: 15 }, clinical_status: 'CLINICALLY_PENDING' }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); posted.length = 0; });

const field = (key: string) => fields.find(f => f.key === key)!;
const shown = (key: string, age: string) => visibleScoreOptions(eligibleOptions(field(key), { age_years: age })).map(o => o.label);
const ids = (key: string, age: string) => eligibleOptions(field(key), { age_years: age }).map(o => o.value);
const json = (value: string) => JSON.stringify(value);

describe('Pediatric GCS option helpers', () => {
  it('offers the canonical options of each age band and flips exactly at 4 years', () => {
    expect(ids('verbal', '3.99')).toContain('alert_babbles_coos_words_usual');
    expect(ids('verbal', '3.99')).not.toContain('oriented');
    for (const age of ['4', '17.99']) {
      expect(ids('verbal', age)).toEqual(expect.arrayContaining(['oriented', 'confused', 'inappropriate_words', 'incomprehensible_sounds', 'none']));
      expect(ids('verbal', age)).not.toContain('moans_to_pain');
      expect(ids('motor', age)).not.toContain('withdraws_to_touch');
    }
    expect(ids('motor', '3,99')).toContain('withdraws_to_touch');
    expect(ids('motor', '0')).toContain('withdraws_to_touch');
  });

  it('keeps one motor 6 id with an age-specific label, and never collapses none into not testable', () => {
    expect(shown('motor', '3.99')).toContain('6 · Movimiento espontáneo u obedece órdenes verbales');
    expect(shown('motor', '4')).toContain('6 · Obedece órdenes verbales');
    expect(shown('motor', '4')).not.toContain('6 · Movimiento espontáneo u obedece órdenes verbales');
    expect(ids('motor', '4').filter(v => v === 'obeys_or_normal_spontaneous')).toHaveLength(1);
    for (const key of ['eye', 'verbal', 'motor']) {
      const labels = shown(key, '5');
      expect(labels).toContain('1 · Sin respuesta al dolor');
      expect(labels.filter(l => l === 'No evaluable (NT)')).toHaveLength(1);
    }
    // The two string aliases stay accepted by the form contract even though they are not shown twice.
    expect(ids('eye', '5')).toEqual(expect.arrayContaining(['nt', 'not_testable', 'untestable']));
  });

  it('without a numeric age only age-independent options are offered', () => {
    expect(ids('verbal', '')).toEqual(['none', 'nt', 'not_testable', 'untestable']);
    expect(ids('verbal', 'abc')).toEqual(['none', 'nt', 'not_testable', 'untestable']);
  });

  it('drops only incompatible selections on an age change', () => {
    const before = { age_years: '4', eye: json('spontaneous'), verbal: json('alert_babbles_coos_words_usual'), motor: json('withdraws_to_touch') };
    expect(dropIncompatible(fields, before)).toEqual({ age_years: '4', eye: json('spontaneous') });
    const same = { age_years: '3.99', eye: json('to_pain'), verbal: json('cries_only_to_pain'), motor: json('obeys_or_normal_spontaneous') };
    expect(dropIncompatible(fields, same)).toBe(same);
    const up = { age_years: '4', eye: json('none'), verbal: json('none'), motor: json('obeys_or_normal_spontaneous') };
    expect(dropIncompatible(fields, up)).toBe(up);
    expect(dropIncompatible(fields, { ...before, age_years: '' })).toEqual({ ...before, age_years: '' });
  });

  it('validates the age domain [0,18) and the age-specific options for the FAST path', () => {
    const base = { eye: json('spontaneous'), verbal: json('oriented'), motor: json('obeys_or_normal_spontaneous') };
    for (const age of ['0', '3.99', '4', '17.99']) expect(scoreInputs(fields, { age_years: age, ...base, verbal: json(age === '4' || age === '17.99' ? 'oriented' : 'none') }).invalid).toEqual([]);
    for (const age of ['18', '130', '-1']) expect(scoreInputs(fields, { age_years: age, ...base, verbal: json('none') }).invalid).toEqual(['age_years']);
    expect(scoreInputs(fields, { age_years: '5', ...base, verbal: json('alert_babbles_coos_words_usual') }).invalid).toEqual(['verbal']);
    expect(scoreInputs(fields, { age_years: '5', ...base, motor: json('withdraws_to_touch') }).invalid).toEqual(['motor']);
    expect(scoreInputs(fields, { age_years: '3', ...base, verbal: json('alert_babbles_coos_words_usual'), motor: json('withdraws_to_touch') })).toMatchObject({ invalid: [], inputs: { motor: 'withdraws_to_touch' } });
  });
});

describe('Pediatric GCS source fidelity across age bands', () => {
  const younger = 'Respuesta motora: 6 · Movimiento espontáneo u obedece órdenes verbales';
  const older = 'Respuesta motora: 6 · Obedece órdenes verbales';
  it('clears only age-dependent selections whose label changes, including shared canonical IDs', () => {
    for (const motor of ['obeys_or_normal_spontaneous', 'localizes_pain', 'withdraws_pain']) {
      const before = { age_years: '3', eye: json('spontaneous'), verbal: json('none'), motor: json(motor) };
      expect(dropIncompatible(fields, { ...before, age_years: '5' }, before)).toEqual({ age_years: '5', eye: before.eye, verbal: before.verbal });
      expect(dropIncompatible(fields, { ...before, age_years: '3.5' }, before).motor).toBe(before.motor);
      expect(dropIncompatible(fields, { ...before, age_years: '' }, before).motor).toBeUndefined();
    }
    const before = { age_years: '3', motor: json('nt') };
    expect(dropIncompatible(fields, { ...before, age_years: '5' }, before).motor).toBe(before.motor);
  });
  it.each([
    ['eye', 'Apertura ocular: 4 · Espontánea', 'Apertura ocular: No abre los ojos'],
    ['verbal', 'Respuesta verbal: 5 · Orientado y conversa', 'Respuesta verbal: No habla'],
  ])('requires manual resolution of an unrecognized %s literal beside a recognized one', (key, known, unknown) => {
    const f = fields as Field[];
    const age = 'Edad (años): 5';
    const source = [age, known, unknown];
    expect(candidates(f, source)[key]).toBeUndefined();
    expect(source).toEqual([age, known, unknown]);
    expect(candidates(f, [age, unknown, known])[key]).toBeUndefined();
    expect(candidates(f, [age, known, 'Otra observación: en revisión'])[key]).toHaveLength(1);
  });

  it('does not silently select the only parseable age when another age literal is unresolved', () => {
    const f = fields as Field[];
    for (const other of ['18', 'no consta', '3,999']) {
      const valid = 'Edad (años): 5';
      const unresolved = 'Edad (años): ' + other;
      for (const source of [[valid, unresolved], [unresolved, valid]]) {
        const match = candidates(f, [...source, older]);
        expect(match.age_years).toBeUndefined();
        expect(match.motor).toBeUndefined();
        expect(candidates(f, [...source, 'Respuesta motora: No evaluable (NT)']).motor)
          .toEqual([{ value: json('nt'), source: 'Respuesta motora: No evaluable (NT)' }]);
      }
    }
    expect(candidates(f, ['Edad (años): 3', 'Edad (años): 5']).age_years).toHaveLength(2);
    expect(candidates(f, ['Edad (años): 5', older]).age_years).toEqual([{value: '5', source: 'Edad (años): 5'}]);
  });
  it('imports matching literal and age together; retains ambiguity instead of transferring an incompatible choice', () => {
    const f = fields as Field[];
    expect(candidates(f, ['Edad (años): 5', younger]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 3', older]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', older]).motor).toEqual([{ value: json('obeys_or_normal_spontaneous'), source: older }]);
    expect(candidates(f, ['Edad (años): 3,99', younger]).motor).toEqual([{ value: json('obeys_or_normal_spontaneous'), source: younger }]);
    expect(candidates(f, ['Edad (años): 3', 'Edad (años): 5', younger]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', older, younger]).motor).toBeUndefined();
    const unknown = 'Respuesta motora: No obedece órdenes verbales';
    const nt = 'Respuesta motora: No evaluable (NT)';
    expect(candidates(f, ['Edad (años): 5', older, unknown]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', unknown, older]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', nt, unknown]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', nt]).motor).toEqual([{ value: json('nt'), source: nt }]);
    expect(candidates(f, ['Edad (años): 5', older, 'Otra observación: tos']).motor).toEqual([{ value: json('obeys_or_normal_spontaneous'), source: older }]);
    expect(candidates(f, ['Edad (años): 18', 'Edad (años): 5', older]).motor).toBeUndefined();
    expect(candidates(f, [younger]).motor).toBeUndefined();
    expect(candidates(f, ['Edad (años): 18', older]).age_years).toBeUndefined();
    expect(candidates(f, ['Edad (años): 5', older, 'Respuesta motora: 5 · Localiza el estímulo']).motor).toHaveLength(2);
  });
});

const select = (container: HTMLElement, key: string) => container.querySelector<HTMLSelectElement>(`[data-field="${key}"]`)!;
const optionTexts = (el: HTMLSelectElement) => Array.from(el.options).map(o => o.textContent);

describe('/scores Pediatric GCS journey', () => {
  it.each([
    'Respuesta motora: 6 · Movimiento espontáneo u obedece órdenes verbales',
    'Respuesta motora: No obedece órdenes verbales',
  ])('requires manual confirmation for conflicting document literal %s and preserves both source literals', async (conflictingMotor) => {
    const fetcher = stubFetch();
    const { container } = await renderAt('/scores?score=pediatric-gcs&mode=document', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
    await waitFor(() => expect(select(container, 'age_years')).not.toBeNull());
    const source = ['Edad (años): 5', 'Apertura ocular: 4 · Espontánea', 'Respuesta verbal: 5 · Orientado y conversa', conflictingMotor, 'Respuesta motora: 6 · Obedece órdenes verbales'].join('\n');
    fireEvent.change(container.querySelector('textarea')!, { target: { value: source } });
    expect(select(container, 'age_years').value).toBe('5');
    expect(select(container, 'motor').value).toBe('');
    expect(container.querySelector('pre')?.textContent).toBe(source);
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Respuesta motora/);
    expect(fetcher).toHaveBeenCalledTimes(1);
    fireEvent.change(select(container, 'motor'), { target: { value: json('obeys_or_normal_spontaneous') } });
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    await waitFor(() => expect(posted).toEqual([{ age_years: 5, eye: 'spontaneous', verbal: 'oriented', motor: 'obeys_or_normal_spontaneous' }]));
    expect(container.querySelector('pre')?.textContent).toBe(source);
  });

  it('leaves age unresolved when an invalid age and a valid age coexist and blocks calculation', async () => {
    const fetcher = stubFetch();
    const { container } = await renderAt('/scores?score=pediatric-gcs&mode=document', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
    await waitFor(() => expect(select(container, 'age_years')).not.toBeNull());
    const source = ['Edad (años): 18', 'Edad (años): 5', 'Apertura ocular: 4 · Espontánea', 'Respuesta verbal: 1 · Sin respuesta al dolor', 'Respuesta motora: No evaluable (NT)'].join('\n');
    fireEvent.change(container.querySelector('textarea')!, { target: { value: source } });
    expect(select(container, 'age_years').value).toBe('');
    expect(select(container, 'motor').value).toBe(json('nt'));
    expect(container.querySelector('pre')?.textContent).toBe(source);
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Edad/);
    expect(fetcher).toHaveBeenCalledTimes(1);
    fireEvent.change(select(container, 'age_years'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    await waitFor(() => expect(posted).toEqual([{ age_years: 5, eye: 'spontaneous', verbal: 'none', motor: 'nt' }]));
    expect(container.querySelector('pre')?.textContent).toBe(source);
  });

  it('shows options for the age typed, clears only incompatible choices and refuses 18', async () => {
    const fetcher = stubFetch();
    const { container } = await renderAt('/scores?score=pediatric-gcs', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
    await waitFor(() => expect(select(container, 'age_years')).not.toBeNull());
    const age = select(container, 'age_years');
    fireEvent.change(age, { target: { value: '3,99' } });
    expect(optionTexts(select(container, 'verbal'))).toContain('5 · Alerta; balbucea, arrulla o dice palabras como es habitual');
    expect(optionTexts(select(container, 'verbal'))).not.toContain('5 · Orientado y conversa');
    expect(optionTexts(select(container, 'motor'))).toContain('5 · Retira al tacto');
    fireEvent.change(select(container, 'eye'), { target: { value: json('spontaneous') } });
    fireEvent.change(select(container, 'verbal'), { target: { value: json('alert_babbles_coos_words_usual') } });
    fireEvent.change(select(container, 'motor'), { target: { value: json('withdraws_to_touch') } });

    fireEvent.change(age, { target: { value: '4' } });
    expect(select(container, 'eye').value).toBe(json('spontaneous'));
    expect(select(container, 'verbal').value).toBe('');
    expect(select(container, 'motor').value).toBe('');
    expect(optionTexts(select(container, 'verbal'))).toContain('5 · Orientado y conversa');
    expect(optionTexts(select(container, 'motor'))).not.toContain('5 · Retira al tacto');
    expect(optionTexts(select(container, 'motor'))).toContain('6 · Obedece órdenes verbales');

    fireEvent.change(select(container, 'verbal'), { target: { value: json('oriented') } });
    fireEvent.change(select(container, 'motor'), { target: { value: json('obeys_or_normal_spontaneous') } });
    fireEvent.change(age, { target: { value: '3,99' } });
    expect(select(container, 'motor').value).toBe('');
    expect(select(container, 'verbal').value).toBe('');

    fireEvent.change(age, { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Edad/);
    expect(fetcher).toHaveBeenCalledTimes(1);

    fireEvent.change(age, { target: { value: '17,99' } });
    fireEvent.change(select(container, 'verbal'), { target: { value: json('oriented') } });
    fireEvent.change(select(container, 'motor'), { target: { value: json('obeys_or_normal_spontaneous') } });
    fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted).toEqual([{ age_years: 17.99, eye: 'spontaneous', verbal: 'oriented', motor: 'obeys_or_normal_spontaneous' }]);
  });

  it('keeps not testable out of the total request path and shows none as a different choice', async () => {
    stubFetch();
    const { container } = await renderAt('/scores?score=pediatric-gcs', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
    await waitFor(() => expect(select(container, 'age_years')).not.toBeNull());
    fireEvent.change(select(container, 'age_years'), { target: { value: '5' } });
    const texts = optionTexts(select(container, 'verbal'));
    expect(texts.filter(t => t === 'No evaluable (NT)')).toHaveLength(1);
    expect(texts).toContain('1 · Sin respuesta al dolor');
  });
});

describe('FAST Pediatric GCS journey', () => {
  it('filters options by age, clears incompatible ones and computes only when valid', async () => {
    stubFetch();
    await renderAt('/fast', [{ path: '/fast', element: <FastScoreAnswer scoreId="pediatric-gcs" text="" /> }], 'es');
    const answer = await screen.findByTestId('fast-score-answer-pediatric-gcs');
    const f = (key: string) => within(answer).getByTestId(`fast-score-field-${key}`) as HTMLSelectElement;
    const age = within(answer).getByTestId('fast-score-field-age_years') as HTMLInputElement;
    fireEvent.change(age, { target: { value: '5' } });
    expect(optionTexts(f('verbal'))).toContain('5 · Orientado y conversa');
    expect(optionTexts(f('verbal'))).not.toContain('5 · Alerta; balbucea, arrulla o dice palabras como es habitual');
    expect(optionTexts(f('motor'))).not.toContain('5 · Retira al tacto');
    fireEvent.change(f('eye'), { target: { value: json('spontaneous') } });
    fireEvent.change(f('verbal'), { target: { value: json('oriented') } });
    fireEvent.change(f('motor'), { target: { value: json('obeys_or_normal_spontaneous') } });
    await waitFor(() => expect(posted).toEqual([{ age_years: 5, eye: 'spontaneous', verbal: 'oriented', motor: 'obeys_or_normal_spontaneous' }]));
    expect(await within(answer).findByTestId('fast-score-total')).toBeTruthy();

    fireEvent.change(age, { target: { value: '3' } });
    expect(f('verbal').value).toBe('');
    expect(f('motor').value).toBe('');
    expect(f('eye').value).toBe(json('spontaneous'));
    expect(optionTexts(f('motor'))).toContain('5 · Retira al tacto');
    expect(optionTexts(f('motor'))).toContain('6 · Movimiento espontáneo u obedece órdenes verbales');
    await waitFor(() => expect(within(answer).queryByTestId('fast-score-result')).toBeNull());
    expect(within(answer).getByTestId('fast-score-missing').textContent).toMatch(/verbal|Respuesta verbal/i);

    fireEvent.change(age, { target: { value: '18' } });
    expect(within(answer).getByRole('alert').textContent).toMatch(/Edad|age_years/);
    expect(posted).toHaveLength(1);
  });
});
