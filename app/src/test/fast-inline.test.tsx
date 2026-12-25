import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { rememberFastText } from '../lib/caseMemory';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import Fast from '../pages/Fast';
import { SettingsProvider } from '../state/settings';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const scoreCatalog = { revision: 'rev-s', total_scales: 1, total_formulas: 1, backlog: [], evidence: { status: 'yellow' },
  scores: [{ id: 'curb65', name: 'CURB-65', group: 'Respiratorio', measures: 'm', use: 'u', version: 'v', source_url: 'https://example.invalid/', fields: [] }] };
const json = (value: unknown) => ({ ok: true, json: async () => value }) as Response;
const stubFetch = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
  const url = String(input);
  if (url.includes('clinical-scores/catalog')) return json(scoreCatalog);
  return json({ source_revision: 'rev-a', regimens: [] });
});

function Where() { const l = useLocation(); return <span data-testid="where">{l.pathname}{l.search}</span>; }
async function open(q: string) {
  await i18n.changeLanguage('es');
  rememberFastText(q);
  render(<MemoryRouter initialEntries={['/fast']}><SettingsProvider><Where /><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div />} /></Routes></SettingsProvider></MemoryRouter>);
}

describe('FAST inline existing calculators', () => {
  it('opens a named score inline and never touches the host URL', async () => {
    stubFetch();
    const user = userEvent.setup();
    await open('calcular CURB-65');
    const section = await screen.findByTestId('fast-inline');
    expect(within(section).getByText('CURB-65')).toBeTruthy();
    const before = screen.getByTestId('where').textContent;
    await user.click(screen.getByTestId('fast-inline-score:curb65'));
    const opened = await screen.findByTestId('fast-inline-open');
    await waitFor(() => expect(within(opened).getByRole('heading', { name: 'CURB-65' })).toBeTruthy());
    expect(within(opened).queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByTestId('where').textContent).toBe(before);
    await user.click(screen.getByTestId('fast-inline-score:curb65'));
    expect(screen.queryByTestId('fast-inline-open')).toBeNull();
  });

  it('opens the pediatric catalogue on the named drug without filling any dose', async () => {
    stubFetch();
    const user = userEvent.setup();
    await open('amoxicilina para otitis');
    await user.click(await screen.findByTestId('fast-inline-ped:amoxicillin'));
    const opened = await screen.findByTestId('fast-inline-open');
    const items = within(within(opened).getByLabelText('Pautas disponibles')).getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) expect(item.textContent).toMatch(/amoxicilina/i);
    expect(within(opened).queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByTestId('where').textContent).not.toContain('drug=');
  });

  it('opens the infusion calculator with the detected drug, the weight once confirmed and no dose from the text', async () => {
    stubFetch();
    const user = userEvent.setup();
    await open('perfusión de norepinephrine 70 kg 5 mcg/min');
    const button = await screen.findByTestId('fast-inline-calc:norepinephrine');
    await user.click(button);
    expect(within(await screen.findByTestId('fast-inline-open')).getAllByRole('textbox').some(el => (el as HTMLInputElement).value === '70')).toBe(false);
    await user.click(screen.getByTestId('fast-weight-confirm-70'));
    const opened = await screen.findByTestId('fast-inline-open');
    expect(within(opened).queryByRole('heading', { level: 1 })).toBeNull();
    const weight = within(opened).getAllByRole('textbox').find(el => (el as HTMLInputElement).value === '70');
    expect(weight).toBeTruthy();
    expect(screen.getByTestId('where').textContent).not.toContain('weight=');
  });

  it('offers nothing for text that names no calculator', async () => {
    stubFetch();
    await open('dolor torácico');
    await screen.findByTestId('fast-result');
    expect(screen.queryByTestId('fast-inline')).toBeNull();
  });

  it('applies a written dose only after the physician confirms value and unit, then shows the engine result', async () => {
    stubFetch();
    const user = userEvent.setup();
    await open('perfusión de norepinephrine 70 kg 0.1 mcg/kg/min');
    expect(await screen.findByTestId('fast-dose')).toBeTruthy();
    await user.click(await screen.findByTestId('fast-inline-calc:norepinephrine'));
    let opened = await screen.findByTestId('fast-inline-open');
    expect(within(opened).getAllByRole('textbox').some(el => (el as HTMLInputElement).value === '0.1')).toBe(false);
    await user.click(screen.getByTestId('fast-dose-confirm'));
    await user.click(screen.getByTestId('fast-weight-confirm-70'));
    opened = await screen.findByTestId('fast-inline-open');
    await waitFor(() => expect(within(opened).getAllByRole('textbox').some(el => (el as HTMLInputElement).value === '0.1')).toBe(true));
    expect(within(opened).getByTestId('rate-display').textContent).toMatch(/\d/);
  });

  it('does not apply a written dose whose unit differs from the calculator unit', async () => {
    stubFetch();
    await open('norepinephrine 5 mg/h 70 kg');
    const note = await screen.findByTestId('fast-dose-mismatch');
    expect(note.textContent).toContain('mg/h');
    expect(screen.queryByTestId('fast-dose-confirm')).toBeNull();
  });

  it('pre-fills age and weight in the pediatric form without ticking any confirmation', async () => {
    stubFetch();
    const user = userEvent.setup();
    await open('amoxicilina, 18 meses, 11 kg');
    await user.click(screen.getByTestId('fast-weight-confirm-11'));
    await user.click(screen.getByTestId('fast-age-confirm'));
    await user.click(await screen.findByTestId('fast-inline-ped:amoxicillin'));
    const opened = await screen.findByTestId('fast-inline-open');
    expect(screen.getByTestId('fast-prefill-note')).toBeTruthy();
    // The regimen is chosen by the physician; the data then appears in the numeric boxes.
    await user.click(within(within(opened).getByLabelText('Pautas disponibles')).getAllByRole('button')[0]!);
    await waitFor(() => expect(within(opened).getAllByRole('textbox').some(el => (el as HTMLInputElement).value === '11')).toBe(true));
    expect(within(opened).getAllByRole('textbox').some(el => (el as HTMLInputElement).value === '18')).toBe(true);
    for (const box of within(opened).queryAllByRole('checkbox')) expect((box as HTMLInputElement).checked).toBe(false);
  });
});
