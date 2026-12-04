import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ClinicalScores from '../pages/ClinicalScores';
import FastScoreAnswer from '../pages/FastScoreAnswer';
import { visibleScoreOptions } from '../pages/score-choice-presentation';
import { renderAt } from './render';

const option = (value: string | number | boolean, label = String(value)) => ({ value, label });
const choice = (key: string, label: string, options: ReturnType<typeof option>[]) => ({ key, label, type: 'choice', optional: false, options });
const sourceUrl = 'https://example.invalid/source';
const catalog = {
  revision: 'synthetic', total_scales: 2, total_formulas: 0, evidence: { status: 'yellow' },
  scores: [
    { id: 'glasgow-coma', name: 'Glasgow Coma Scale', measures: 'Consciencia', use: 'Simulación', source_url: sourceUrl, fields: [
      choice('verbal', 'Respuesta verbal', [option(5, '5 · oriented'), option(5, '5 · orientated'), option(4, '4 · confused')]),
      choice('motor', 'Respuesta motora', [option(6, '6 · obeys commands'), option(5, '5 · localizing'), option(5, '5 · localising')]),
    ] },
    { id: 'news2', name: 'NEWS2', measures: 'Deterioro', use: 'Simulación', source_url: sourceUrl, fields: [
      choice('spo2_scale', 'Escala SpO₂', [option(1), option(2)]),
      choice('scale2_authorized_hypercapnic_failure', 'Escala 2 autorizada por insuficiencia hipercápnica confirmada', [option(true, 'Sí'), option(false, 'No')]),
    ] },
  ],
};
const mockFetch = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, request) => {
  if (String(url).endsWith('/catalog')) return new Response(JSON.stringify(catalog));
  const submitted = JSON.parse(String(request?.body));
  return new Response(JSON.stringify({ ...submitted, result: { id: submitted.score_id }, clinical_status: 'CLINICALLY_PENDING' }));
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('keeps the original order and distinguishes numerals, strings and booleans', () => {
  const canonical = [option(1, 'First'), option('1'), option(true), option(1, 'Alias'), option('01'), option(false), option(0)];
  expect(visibleScoreOptions(canonical)).toEqual([canonical[0], canonical[1], canonical[2], canonical[4], canonical[5], canonical[6]]);
  expect(canonical).toHaveLength(7);
});

it('groups identical Glasgow select values while the original import alias still works and sends the same number', async () => {
  const fetcher = mockFetch();
  await renderAt('/scores?score=glasgow-coma', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
  const verbal = await screen.findByLabelText(/Respuesta verbal/);
  const motor = screen.getByLabelText(/Respuesta motora/);
  expect(within(verbal).getAllByRole('option', { name: '5 · orientada' })).toHaveLength(1);
  expect(within(motor).getAllByRole('option', { name: '5 · localiza' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('radio', { name: 'Importar PDF o analítica' }));
  fireEvent.change(screen.getByLabelText('O pegue una analítica'), {
    target: { value: 'Respuesta verbal: 5 · orientated\nRespuesta motora: 5 · localising' },
  });
  expect(verbal).toHaveValue('5');
  expect(motor).toHaveValue('5');
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
    score_id: 'glasgow-coma', revision: catalog.revision, values: { verbal: 5, motor: 5 },
  });
});

it('shows the existing NEWS2 authorization condition next to the number without selecting a scale', async () => {
  const fetcher = mockFetch();
  await renderAt('/scores?score=news2', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
  const dropdown = await screen.findByRole('combobox', { name: /^Escala SpO₂/ });
  expect(dropdown).toHaveValue('');
  expect(within(dropdown).getByRole('option', { name: '1 · Escala habitual' })).toHaveValue('1');
  expect(within(dropdown).getByRole('option', { name: /2 · Insuficiencia respiratoria hipercápnica confirmada y autorización clínica/ })).toHaveValue('2');
  expect(screen.getByRole('combobox', { name: /Escala 2 autorizada por insuficiencia hipercápnica/ })).toHaveValue('');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('imports the displayed NEWS2 scale label as the canonical number', async () => {
  const fetcher = mockFetch();
  await renderAt('/scores?score=news2', [{ path: '/scores', element: <ClinicalScores /> }], 'es');
  const dropdown = await screen.findByRole('combobox', { name: /^Escala SpO₂/ });
  const authorization = screen.getByRole('combobox', { name: /Escala 2 autorizada por insuficiencia hipercápnica/ });
  const displayedLabel = within(dropdown).getByRole('option', { name: '1 · Escala habitual' }).textContent;
  fireEvent.click(screen.getByRole('radio', { name: 'Importar PDF o analítica' }));
  const document = screen.getByLabelText('O pegue una analítica');
  fireEvent.change(document, { target: { value: 'Escala SpO₂: 1' } });
  expect(dropdown).toHaveValue('1');
  fireEvent.change(document, { target: { value: 'Escala SpO₂: 1 · texto desconocido' } });
  expect(dropdown).toHaveValue('');
  fireEvent.change(document, { target: { value: `Escala SpO₂: ${displayedLabel}` } });
  expect(dropdown).toHaveValue('1');
  expect(authorization).toHaveValue('');
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.change(authorization, { target: { value: 'false' } });
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).values).toEqual({
    spo2_scale: 1, scale2_authorized_hypercapnic_failure: false,
  });
});

it('uses the same visible choices for FAST and preserves Spanish fallback metadata', async () => {
  mockFetch();
  await renderAt('/fast', [{ path: '/fast', element: <>
    <FastScoreAnswer scoreId="glasgow-coma" text="Glasgow" />
    <FastScoreAnswer scoreId="news2" text="NEWS2" />
  </> }], 'es');
  const verbal = await screen.findByTestId('fast-score-field-verbal');
  const spo2 = await screen.findByTestId('fast-score-field-spo2_scale');
  expect(within(verbal).getAllByRole('option', { name: '5 · orientada' })).toHaveLength(1);
  expect(within(spo2).getByRole('option', { name: /autorización clínica/ })).toHaveAttribute('lang', 'es');
  expect(spo2).toHaveValue('');
});
