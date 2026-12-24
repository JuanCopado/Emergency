import { rememberFastText } from '../lib/caseMemory';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '../i18n';
import i18n from '../i18n';
import { drugs } from '../data';
import Fast from '../pages/Fast';

const weightBased = drugs.find(d => d.doseUnit.includes('/kg/'))!;
async function open(text: string, lang = 'es') {
  await i18n.changeLanguage(lang);
  rememberFastText(text);
  return render(<MemoryRouter initialEntries={['/fast']}><Routes><Route path="/fast" element={<Fast />} /><Route path="*" element={<div>destination</div>} /></Routes></MemoryRouter>);
}

describe('FAST page', () => {
  it('shows detected data and the calculator route without any dose', async () => {
    await open(`70 kg, perfusión de ${weightBased.name}`);
    const result = screen.getByTestId('fast-result');
    expect(within(result).queryByText('70 kg')).toBeNull();
    expect(within(result).getByText('70 kg es el peso actual del paciente')).toBeTruthy();
    expect(within(result).getByText(/Peso en kg/)).toBeTruthy();
    await userEvent.setup().click(within(result).getByTestId('fast-weight-confirm-70'));
    expect(within(result).getByText('70 kg')).toBeTruthy();
    expect(within(result).queryByText(/Peso en kg/)).toBeNull();
    const link = within(result).getByTestId('fast-dest-infusion') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(`/calculator?drug=${weightBased.id}`);
    expect(link.getAttribute('href')).not.toContain('weight=');
    expect(link.getAttribute('href')).not.toContain('dose=');
  });

  it.each([['TA 120/80, 72 kg', '72 kg'], ['FC 90. 9.5 kg', '9.5 kg'], ['TA 120/80, FC 90, 72.5 kg', '72.5 kg']])('offers the weight written after another measurement: %s', async (written, shown) => {
    await open(`${written}, perfusión de ${weightBased.name}`);
    expect(within(screen.getByTestId('fast-result')).getByText(`${shown} es el peso actual del paciente`)).toBeTruthy();
  });

  it.each(['TA 120/80, 72, 5 kg', 'FC 90,72 - 5 kg', 'IMC 28, 5 kg', 'peso - 5 kg', 'peso − 5 kg', '72 - 5 kg', '70 – 80 kg'])('never shows part of a split weight: %s', async written => {
    await open(`${written}, perfusión de ${weightBased.name}`);
    expect(within(screen.getByTestId('fast-result')).queryByText(/^[\d.,]+ kg$/)).toBeNull();
    expect(screen.queryByTestId('fast-weight')).toBeNull();
  });

  it('lists the missing weight instead of inventing one', async () => {
    await open(`perfusión de ${weightBased.name}`);
    expect(screen.getByText(/Peso en kg/)).toBeTruthy();
  });

  it('keeps a written dose out of the calculation and says so', async () => {
    await open(`${weightBased.name} 5 mcg/kg/min 70 kg perfusión`);
    expect(screen.getAllByRole('note').map(note => note.textContent).join(' ')).toMatch(/no se aplica/i);
  });

  it('asks which written weight is the patient’s and forgets the answer with a new request', async () => {
    const user = userEvent.setup();
    await open(`Peso 70 kg. Peso 80 kg, perfusión de ${weightBased.name}`);
    await user.click(screen.getByTestId('fast-weight-confirm-80'));
    expect(screen.getByText('80 kg')).toBeTruthy();
    await user.click(screen.getByTestId('fast-weight-confirm-70'));
    expect(screen.getByText('70 kg')).toBeTruthy();
    expect((screen.getByTestId('fast-weight-confirm-80') as HTMLInputElement).checked).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Interpretar' }));
    expect(screen.queryByText('70 kg')).toBeNull();
  });

  it.each(['La madre pesa 64 kg. Desfibrilador, peso 6 kg', 'Sobrino, peso 41 kg', 'Peso 78 kg en 2019'])('never uses by itself a weight whose owner or date no rule knows: %s', async written => {
    await open(`${written}, perfusión de ${weightBased.name}`);
    const result = within(screen.getByTestId('fast-result'));
    expect(result.queryByText(/^[\d.,]+ kg$/)).toBeNull();
    expect(result.getByText(/Peso en kg/)).toBeTruthy();
  });

  it('shows the words around each weight and withdraws the confirmation as soon as the text is edited', async () => {
    const user = userEvent.setup();
    await open(`La madre pesa 64 kg. TA 120/80, 72 kg, perfusión de ${weightBased.name}`);
    expect(screen.getByTestId('fast-weight-quote-72').textContent).toMatch(/^«.*TA 120\/80, 72 kg.*»$/);
    await user.click(screen.getByTestId('fast-weight-confirm-72'));
    expect(screen.getByText('72 kg')).toBeTruthy();
    await user.type(screen.getByTestId('fast-input'), ' ');
    expect((screen.getByTestId('fast-weight-confirm-72') as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByText('72 kg')).toBeNull();
  });

  it('shows the words around the age and the dose beside their confirmation', async () => {
    await open(`Varón de 60 años, 72 kg, perfusión de ${weightBased.name} a 0.1 ${weightBased.doseUnit}`);
    expect(screen.getByTestId('fast-age-quote').textContent).toMatch(/^«Varón de 60 años, 72 kg.*»$/);
    expect(screen.getByTestId('fast-dose-quote').textContent).toMatch(/^«.*a 0\.1 .*»$/);
  });

  it('asks for the dose that is written for isoprenaline and is not understood', async () => {
    await open('isoprenalina diez mcg/min, BAV completo');
    expect(screen.queryByTestId('fast-dose-confirm')).toBeNull();
    expect(screen.getByTestId('fast-dose-rewrite').textContent).toMatch(/Escribe la dosis/);
  });

  it('says that nothing is calculated with a weight above 180 kg', async () => {
    await open(`187 kg, perfusión de ${weightBased.name}`);
    expect(screen.getByTestId('fast-weight-range').textContent).toMatch(/fuera de 1–180 kg/);
    expect(screen.queryByTestId('fast-weight')).toBeNull();
  });

  it('interprets a typed request and localises the labels', async () => {
    const user = userEvent.setup();
    await open('/fast', 'en');
    await user.type(screen.getByTestId('fast-input'), 'calculate anion gap');
    await user.click(screen.getByRole('button', { name: 'Interpret' }));
    expect(await screen.findByText('Tests: anion gap from the report')).toBeTruthy();
  });
});
