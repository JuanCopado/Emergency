import {wireValues} from './numeric-transport-oracle';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useNavigate } from 'react-router-dom';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import { pediatricCatalog, regimensForDrug, numericInput } from '../pediatrics/catalog';
import { renderAt } from './render';
import { LANGUAGES } from '../i18n';
import reviewLabels from '../pages/pediatricReview.locales.json';

afterEach(() => vi.restoreAllMocks());
const mount = (id = '') => renderAt(`/pediatrics${id ? `?regimen=${id}` : ''}`, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
const enter = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const answer = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
it('keeps the selected TMP/SMX source distinct from the other territory', async () => {
  mount('tmp-smx-mrsa-skin');
  const selector = await screen.findByLabelText(/Fuente · TMP\/SMX/);
  expect(selector).toHaveValue('queensland');
  const source = () => screen.getByText('Consultar fuente canónica');
  expect(source()).toHaveAttribute('href', expect.stringContaining('qld.gov.au'));
  fireEvent.change(selector, { target: { value: 'rch-2026' } });
  expect(source()).toHaveAttribute('href', expect.stringContaining('rch.org.au'));
  fireEvent.change(selector, { target: { value: 'queensland' } });
  expect(source()).toHaveAttribute('href', expect.stringContaining('qld.gov.au'));
});

const paracetamol = 'paracetamol-pain-fever-home';

const tick = (label: string) => fireEvent.click(screen.getByLabelText(label));

it('displays a newly flagged paracetamol revision from the catalog', async () => {
  const decision = pediatricCatalog.reference_decisions.find(item => item.id === 'PED-AMB-20261214')!;
  const previous = decision.changed_after_review;
  try {
    decision.changed_after_review = [...previous, paracetamol];
    await mount(paracetamol);
    const notice = screen.getByTestId('pediatric-sheet-scope');
    expect(notice).toHaveTextContent(paracetamol);
    expect(notice).toHaveTextContent(reviewLabels.es.sheet);
  } finally {
    decision.changed_after_review = previous;
  }
});

it.each(LANGUAGES)('$code · distinguishes a modified sheet from the version decision', async ({ code }) => {
  const id = 'tmp-smx-mrsa-skin';
  await renderAt('/pediatrics?regimen=' + id, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], code);
  const notice = screen.getByTestId('pediatric-sheet-scope');
  expect(notice).toHaveTextContent(id);
  expect(notice).toHaveTextContent('87f6aeb1');
  expect(notice).toHaveTextContent(reviewLabels[code as keyof typeof reviewLabels].sheet);
  expect(notice.closest('details')).toBeNull();
});

it.each([
  ['macrogol3350-electrolytes-disimpaction-5to11', true],
  ['lactulose-constipation-1mo18y', true],
  ['fexofenadine-allergic-rhinitis', false],
  ['azithromycin-pertussis-ge6mo', false],
  ['clindamycin-mrsa-skin', false],
] as const)('%s · does not confuse engine changes with sheet revisions', async (id, changed) => {
  await mount(id);
  const notice = screen.getByTestId('pediatric-sheet-scope');
  expect(notice).toHaveTextContent(id);
  expect(notice).toHaveTextContent(reviewLabels.es.engine);
  expect(notice.textContent?.includes(reviewLabels.es.sheet)).toBe(changed);
});

it('separates the accepted reference from later revisions and clinical release', async () => {
  await mount('clindamycin-mrsa-skin');
  const notice = screen.getByTestId('pediatric-reference-scope');
  expect(notice).toHaveTextContent('PED-AMB-20261214');
  expect(notice).toHaveTextContent('39 cambios en 87f6aeb1');
  expect(notice).toHaveTextContent('Los cambios posteriores quedan fuera');
  expect(notice).toHaveTextContent('Sin autorización para uso asistencial');
  expect(screen.getByTestId('pediatric-language-note')).toHaveTextContent('pendiente de revisión clínica');
});

it('exposes all 89 canonical regimens through one search list without age/weight filtering', async () => {
  await mount();
  expect(within(screen.getByLabelText('Pautas disponibles')).getAllByRole('listitem')).toHaveLength(12);
  fireEvent.click(screen.getByRole('button', { name: /pautas restantes/ }));
  expect(within(screen.getByLabelText('Pautas disponibles')).getAllByRole('listitem')).toHaveLength(89);
  const ids = pediatricCatalog.regimens.map((r) => r.id);
  expect(new Set(ids).size).toBe(89);
  for (const d of pediatricCatalog.drugs) expect(regimensForDrug(d.id).length).toBeGreaterThan(0);
  expect(new Set(pediatricCatalog.regimens.map((r) => r.drug_id))).toEqual(new Set(pediatricCatalog.drugs.map((d) => d.id)));
  fireEvent.change(screen.getByLabelText('Buscar fármaco o indicación'), { target: { value: 'salbutamol' } });
  expect(within(screen.getByLabelText('Pautas disponibles')).getAllByRole('listitem')).toHaveLength(1);
});

it('groups multiple formulations and indications under one active drug and labels the translation as unreviewed', async () => {
  await renderAt('/pediatrics?drug=fluticasone-propionate', [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
  const items = within(screen.getByLabelText('Pautas disponibles')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  const text = items.map((o) => o.textContent).join(' ');
  expect(text).toMatch(/rinitis/);
  expect(text).toMatch(/asma/);
  expect(screen.getByTestId('pediatric-language-note')).toHaveTextContent('pendiente de revisión clínica');
});

it('picks a regimen in one tap, shows it in the selected language and restores the picker on back', async () => {
  function Screen() {
    const navigate = useNavigate();
    return <><button onClick={() => navigate(-1)}>Back</button>
      <button onClick={() => navigate(1)}>Forward</button><PediatricOutpatient /></>;
  }
  await renderAt(`/pediatrics?regimen=${paracetamol}`, [
    { path: '/pediatrics', element: <Screen /> },
  ], 'es');
  expect(screen.getByRole('region', { name: 'Ficha canónica' })).toHaveTextContent('Dolor leve o moderado o malestar por fiebre desde los 3 meses');
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar fármaco o pauta' }));
  expect(screen.getByLabelText('Pautas disponibles')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Buscar fármaco o indicación'), { target: { value: 'ibuprofeno' } });
  fireEvent.click(within(screen.getByLabelText('Pautas disponibles')).getByRole('button'));
  expect(screen.getByRole('region', { name: 'Ficha canónica' })).toHaveTextContent('ibuprofeno');
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText('Pautas disponibles')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('region', { name: 'Ficha canónica' })).toHaveTextContent('paracetamol');
});

it('asks only age for the salbutamol discharge reliever and keeps the safety gates', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ blocked: false,
    safety: { prescription_status: 'REVIEW_REQUIRED', alerts: [] },
    result: { regimen_id: 'salbutamol-asthma-discharge-rch', status: 'calculated', device: { max_age_months: 71, device: '100 microgram/puff pMDI + spacer', puffs: 6 } } }));
  await mount('salbutamol-asthma-discharge-rch');
  expect(screen.getByLabelText('Edad (meses)')).toBeInTheDocument();
  expect(screen.queryByLabelText('Peso real (kg)')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Filtrado renal (mL/min)')).not.toBeInTheDocument();
  expect(screen.getByLabelText('asthma discharge criteria met')).not.toBeChecked();
  expect(screen.getByText('Sin alergias conocidas')).toBeInTheDocument();
  enter('Edad (meses)', '48'); tick('asthma discharge criteria met'); tick('Sin alergias conocidas'); tick('Sin medicación actual');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  const result = await screen.findByRole('region', { name: 'Resultado pediátrico' });
  expect(within(result).getByLabelText('Cálculo y pauta')).toHaveTextContent('Inhalada');
  expect(within(result).getByLabelText('Cálculo y pauta')).toHaveTextContent('según el plan de acción escrito para el asma');
  const payload = wireValues(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)));
  expect(payload.patient).toEqual({ age_months: 48, asthma_discharge_criteria_met: true, allergies: [], active_medications: [] });
});

it('renders canonical dose, ideal weight, limits, administration and the unconfirmed home gate', async () => {
  await mount(paracetamol);
  const card = screen.getByRole('region', { name: 'Ficha canónica' });
  expect(card).toHaveTextContent('15'); expect(card).toHaveTextContent('1000');
  expect(card).toHaveTextContent('every 6 h'); expect(card).toHaveTextContent('without food');
  expect(screen.getByLabelText('Peso ideal (kg)')).toBeInTheDocument();
  expect(screen.getByLabelText('home analgesia antipyresis appropriate')).not.toBeChecked();
});

it('submits stable IDs and explicit data to the canonical backend and shows computed course', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ blocked: false,
    safety: { prescription_status: 'REVIEW_REQUIRED', alerts: [] },
    result: { regimen_id: paracetamol, status: 'calculated', dose_mg: 525, volume_per_dose: { exact_ml: 21.875 }, total_doses: 8, estimated_total_course_ml: 175 } }));
  await mount(paracetamol);
  enter('Edad (meses)', '120'); enter('Peso real (kg)', '55'); enter('Peso ideal (kg)', '35');
  tick('home analgesia antipyresis appropriate');
  enter('Duración elegida (días; solo si la fuente exige selección)', '2');
  enter('Concentración verificada (mg/mL)', '24');
  fireEvent.click(screen.getByLabelText('He verificado la concentración del producto exacto'));
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  const result = await screen.findByRole('region', { name: 'Resultado pediátrico' });
  expect(result).toHaveTextContent('525'); expect(result).not.toHaveTextContent('21,9'); expect(result).toHaveTextContent('175');
  const summary = within(result).getByLabelText('Cálculo y pauta');
  expect(summary).toHaveTextContent('525'); expect(summary).toHaveTextContent('21,875');
  expect(result).toHaveTextContent('Número total de tomas'); expect(result).toHaveTextContent('8');
  expect(result).toHaveFocus();
  const payload = wireValues(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)));
  expect(payload.regimen_id).toBe(paracetamol);
  expect(payload.source_revision).toBe(pediatricCatalog.source_revision);
  expect(payload.patient).toEqual({ age_months: 120, actual_weight_kg: 55, ideal_weight_kg: 35, home_analgesia_antipyresis_appropriate: true });
  expect(payload.product).toEqual({ concentration_mg_per_ml: 24, external_concentration_verified: false });
});

it('shows a STOP without a calculated dose and preserves croup-specific instructions', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ blocked: true,
    safety: { prescription_status: 'BLOCKED', alerts: [{ severity: 'STOP', message: 'Croup discharge criteria missing', action: 'Reassess' }] } }));
  await mount('dexamethasone-croup-mild-moderate');
  expect(screen.getByRole('region', { name: 'Ficha canónica' })).toHaveTextContent('single dose');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  expect(await screen.findByRole('region', { name: 'Resultado pediátrico' })).toHaveTextContent('Cálculo bloqueado');
  expect(screen.getByRole('region', { name: 'Resultado pediátrico' })).not.toHaveTextContent('Dosis por toma');
});

it('keeps the rizatriptan source boundary and displays backend blocking errors', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer({ error: 'no matching age/weight band for regimen' }, false));
  await mount('rizatriptan-migraine-rch');
  expect(screen.getByRole('region', { name: 'Ficha canónica' })).toHaveTextContent('exactly 40 kg');
  enter('Edad (meses)', '120'); enter('Peso real (kg)', '40');
  tick('secondary headache red flags excluded');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('no matching');
  expect(screen.queryByRole('region', { name: 'Resultado pediátrico' })).not.toBeInTheDocument();
});

it('rejects nonfinite form numbers before a backend call', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch');
  await mount(paracetamol);
  enter('Peso real (kg)', 'Infinity');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('finito');
  expect(fetcher).not.toHaveBeenCalled();
  for (const n of ['NaN', '-Infinity', '0', '-1', 'true', '']) expect(() => numericInput(n, 'peso')).toThrow();
  expect(numericInput('20', 'peso')).toBe(20);
});

it('requires exact product confirmation before requesting mL', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch');
  await mount(paracetamol);
  enter('Concentración verificada (mg/mL)', '24');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('presentación exacta');
  expect(fetcher).not.toHaveBeenCalled();
});

it('discards an obsolete calculation after any patient edit', async () => {
  let finish!: (r: Response) => void;
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await mount(paracetamol);
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  enter('Peso ideal (kg)', '25');
  await act(async () => finish(answer({ blocked: false, safety: { prescription_status: 'OK', alerts: [] }, result: { regimen_id: paracetamol, status: 'calculated', dose_mg: 525 } })));
  expect(screen.queryByRole('region', { name: 'Resultado pediátrico' })).not.toBeInTheDocument();
});

it('frames a failed calculation with a localized explanation, keeps the original message and offers the drug sheets', async () => {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Local API session is not configured.'));
  await mount(paracetamol);
  enter('Edad (meses)', '36'); enter('Peso real (kg)', '14');
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar y calcular' }));
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('No se pudo completar el cálculo.');
  expect(alert).toHaveTextContent('Detalle técnico: Local API session is not configured.');
  expect(within(alert).getByRole('link', { name: 'Ver fármacos' })).toHaveAttribute('href', '/drugs');
  expect(screen.getAllByRole('alert')).toHaveLength(1);
});
