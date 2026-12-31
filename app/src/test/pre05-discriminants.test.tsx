import { useEffect } from 'react';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n, { LANGUAGES } from '../i18n';
import { defaultContext, saveContext } from '../context/reference-context';
import { canonicalGuides } from '../clinical-guides/canonical';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import ClinicalScores from '../pages/ClinicalScores';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import evidence from '../../../clinical/references/evidence-registry.json';
import { renderAt } from './render';

const regimen = 'paracetamol-pain-fever-home';
const registry: Record<string, { last_checked: string }> = evidence.modules;
const reviewSelector = '#pediatric-result details input[type="checkbox"]';
function checkedDate(id: string) {
  const entry = registry[id];
  if (!entry) throw new Error('No registry entry for ' + id);
  return entry.last_checked;
}
const sheet = () => document.querySelector('.pediatric-print-sheet');
const query = (selector: string) => {
  const item = document.querySelector<HTMLElement>(selector);
  if (!item) throw new Error('Missing test element ' + selector);
  return item;
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function individual(code: string) {
  // Synthetic result borrowed from the NEW-05 fixture. No dosing calculation.
  const result = { regimen_id: regimen, status: 'calculated', dose_mg: 12, dosing_weight_kg: 35 };
  const payload = {
    blocked: false, result, safety: { prescription_status: 'OK', alerts: [] },
    export_report: { snapshot: { result }, sections: [['Test', ['synthetic']]] },
  };
  const api = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(payload));
  await renderAt('/pediatrics?regimen=' + regimen, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], code);
  const weight = query('#pediatric-input input[data-field="actual_weight_kg"]');
  fireEvent.change(weight, { target: { value: '35' } });
  fireEvent.submit(query('#pediatric-input'));
  await waitFor(() => expect(document.querySelector(reviewSelector)).toBeInTheDocument());
  return { api, weight };
}

function review() {
  const details = query(reviewSelector).closest('details')!;
  if (!details.hasAttribute('open')) fireEvent.click(details.querySelector('summary')!);
  return within(details).getByRole('checkbox');
}

function assertLocked() {
  expect(sheet()).toBeNull();
  expect(document.querySelector('#pediatric-result details button')).toBeNull();
}

function confirm() {
  const checkbox = review();
  expect(checkbox).toHaveAccessibleName();
  expect(checkbox).not.toBeChecked();
  assertLocked();
  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  const buttons = within(checkbox.closest('details')!).getAllByRole('button');
  expect(buttons).toHaveLength(4);
  for (const button of buttons) expect(button).toBeEnabled();
  expect(sheet()).toBeInTheDocument();
  return checkbox;
}

it('PRE-05 checks the active language set and the canonical dates without renewal', () => {
  expect(new Set(LANGUAGES.map(row => row.code)).size).toBe(14);
  expect(canonicalGuides.map(g => g.id).sort()).toEqual(Object.keys(registry).sort());
  for (const guide of canonicalGuides) {
    expect(checkedDate(guide.id)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(guide.lastChecked).toBe(checkedDate(guide.id));
  }
});

describe.each(LANGUAGES)('PRE-05 · $code', ({ code }) => {
  it('24 · confirmation is explicit and revocable, and editing removes both actions and print', async () => {
    const { api, weight } = await individual(code);
    const checkbox = confirm();
    fireEvent.click(checkbox);
    assertLocked();
    confirm();
    fireEvent.change(weight, { target: { value: '36' } });
    expect(document.getElementById('pediatric-result')).toBeNull();
    assertLocked();
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('25 · the numeric input and decimal part share their bounds without losing the error', async () => {
    const field = { key: 'spo2_percent', label: 'SYNTHETIC', type: 'number', unit: '%', minimum: 0, maximum: 100, optional: false };
    const catalog = {
      revision: 'synthetic', total_scales: 1, total_formulas: 0, evidence: { status: 'yellow' },
      scores: [{ id: 'news2', name: 'NEWS2', use: 'synthetic', measures: 'synthetic', source_url: 'https://example.org', version: 'test', fields: [field] }],
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(catalog));
    await renderAt('/scores', [{ path: '/scores', element: <ClinicalScores /> }], code);
    await waitFor(() => expect(document.querySelector('input[data-field="spo2_percent"]')).toBeInTheDocument());
    const input = query('input[data-field="spo2_percent"]');
    expect(input).toHaveAccessibleDescription(/≥ 0.*≤ 100/);
    fireEvent.change(input, { target: { value: '150' } });
    expect(input.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    fireEvent.change(input, { target: { value: '90' } });
    const box = query('[data-numeric-scope^="scores:"]');
    fireEvent.click(within(box).getByRole('button'));
    const part = query('[data-numeric-scope^="scores:"] input[inputmode="numeric"]');
    const ids = () => (part.getAttribute('aria-describedby') ?? '').split(' ');
    expect(ids()).toContain(input.getAttribute('aria-describedby'));
    expect(part).toHaveAccessibleDescription(/≥ 0.*≤ 100/);
    expect(ids().length).toBe(2);
    for (const id of ids()) expect(document.getElementById(id)).toBeVisible();
    fireEvent.change(part, { target: { value: '5' } });
    expect(ids()).toEqual([input.getAttribute('aria-describedby')]);
  });

  it('26 · the guide list displays the checked date of that exact module', async () => {
    const id = 'acute-ischemic-stroke';
    const date = checkedDate(id);
    await renderAt('/clinical', [{ path: '/clinical', element: <ClinicalLibrary /> },
      { path: '/clinical/:id', element: <ClinicalLibrary /> }], code);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: id } });
    const stamp = query('a[href="/clinical/' + id + '"] time');
    expect(stamp).toBeVisible();
    expect(stamp).toHaveAttribute('datetime', date);
    expect(stamp).toHaveTextContent(date);
    fireEvent.click(stamp.closest('a')!);
    await waitFor(() => expect(query('.clinical-module-sheet header .evidence-status-pill + time')).toBeVisible());
    const detail = query('.clinical-module-sheet header .evidence-status-pill + time');
    expect(detail).toHaveAttribute('datetime', date);
    expect(detail).toHaveTextContent(date);
  });
});

it('24 · choosing a different display country or language and recalculating each revoke review', async () => {
  const { api } = await individual('es');
  confirm();
  act(() => { saveContext({ ...defaultContext, mode: 'declared', countryCode: 'PT' }); });
  confirm();
  fireEvent.submit(query('#pediatric-input'));
  await waitFor(() => expect(document.querySelector(reviewSelector)).toBeInTheDocument());
  expect(review()).not.toBeChecked();
  assertLocked();
  confirm();
  await act(async () => { await i18n.changeLanguage('pt'); });
  expect(i18n.resolvedLanguage).toBe('pt');
  assertLocked();
  expect(document.querySelector('#pediatric-result input[type="checkbox"]:checked')).toBeNull();
  expect(api).toHaveBeenCalledTimes(2);
});

function ChangeEpisode() {
  const { draft, setDraft } = useClinicalNoteDraft();
  useEffect(() => { setDraft(d => ({ ...d, age: '24', ageUnit: 'months', therapyWeight: '15' })); }, [setDraft]);
  if (!draft.age) return null;
  return <>
    <button onClick={() => setDraft(d => ({ ...d, therapyWeight: '20' }))}>update weight</button>
    <button onClick={() => setDraft(d => ({ ...d, age: '25' }))}>update age</button>
    <PediatricOutpatient />
  </>;
}

it('24 · changing inherited episode data clears the sheet and rejects late responses', async () => {
  const result = { regimen_id: regimen, status: 'calculated', dose_mg: 12, dosing_weight_kg: 15 };
  const payload = { blocked: false, result, safety: { prescription_status: 'OK', alerts: [] },
    export_report: { snapshot: { result }, sections: [['Test', ['synthetic']]] } };
  let answer!: (r: Response) => void;
  const api = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json(payload))
    .mockImplementationOnce(() => new Promise<Response>(resolve => { answer = resolve; }));
  await renderAt('/pediatrics?regimen=' + regimen, [{ path: '/pediatrics', element: <ClinicalNoteDraftProvider><ChangeEpisode /></ClinicalNoteDraftProvider> }], 'es');
  await screen.findByTestId('episode-prefill-note');
  fireEvent.submit(query('#pediatric-input'));
  await waitFor(() => expect(document.querySelector(reviewSelector)).toBeInTheDocument());
  confirm();
  fireEvent.click(screen.getByText('update weight'));
  assertLocked();
  expect(query('input[data-field="actual_weight_kg"]')).toHaveValue('20');
  fireEvent.submit(query('#pediatric-input'));
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('update age'));
  await act(async () => { answer(Response.json(payload)); });
  expect(query('input[data-field="age_months"]')).toHaveValue('25');
  expect(document.querySelector(reviewSelector)).toBeNull();
  assertLocked();
});

it.each([
  ['nitrofurantoin-cystitis-nice-3d', true],
  ['nitrofurantoin-cystitis-smpc-7d', true],
  ['amoxicillin-aom', false],
] as const)('renders one renal filtration input when needed for %s', async (id, required) => {
  await renderAt('/pediatrics?regimen=' + id, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
  const fields = () => document.querySelectorAll('#pediatric-input [data-field="egfr_mL_min"]');
  const flag = query('#pediatric-input [data-field="known_renal_impairment"]');
  expect(fields()).toHaveLength(required ? 1 : 0);
  fireEvent.click(flag);
  expect(fields()).toHaveLength(1);
  const field = query('#pediatric-input [data-field="egfr_mL_min"]');
  expect(field).toHaveAccessibleName('Filtrado renal (mL/min)');
  fireEvent.change(field, { target: { value: '60' } });
  const api = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ error: 'synthetic request capture' }, { status: 422 }));
  async function checkPayload(included: boolean) {
    api.mockClear();
    await act(async () => { fireEvent.submit(query('#pediatric-input')); });
    expect(api).toHaveBeenCalledTimes(1);
    const body = String(api.mock.calls[0]?.[1]?.body);
    expect(body.match(/"egfr_mL_min"\s*:/g) ?? []).toHaveLength(included ? 1 : 0);
    const { patient } = JSON.parse(body);
    if (included) expect(patient.egfr_mL_min).toMatchObject({ whole: '60', fraction: '', unit: 'mL/min' });
    else expect(patient).not.toHaveProperty('egfr_mL_min');
  }
  await checkPayload(true);
  fireEvent.click(flag);
  expect(fields()).toHaveLength(required ? 1 : 0);
  if (required) expect(fields()[0]).toHaveValue('60');
  await checkPayload(required);
});
