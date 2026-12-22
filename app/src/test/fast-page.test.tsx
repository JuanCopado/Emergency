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
    expect(within(result).getByText('70 kg')).toBeTruthy();
    const link = within(result).getByTestId('fast-dest-infusion') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(`/calculator?drug=${weightBased.id}`);
    expect(link.getAttribute('href')).not.toContain('weight=');
    expect(link.getAttribute('href')).not.toContain('dose=');
  });

  it.each([['TA 120/80, 72 kg', '72 kg'], ['FC 90. 9.5 kg', '9.5 kg'], ['TA 120/80, FC 90, 72.5 kg', '72.5 kg']])('shows the weight written after another measurement: %s', async (written, shown) => {
    await open(`${written}, perfusión de ${weightBased.name}`);
    expect(within(screen.getByTestId('fast-result')).getByText(shown)).toBeTruthy();
  });

  it.each(['TA 120/80, 72, 5 kg', 'FC 90,72 - 5 kg', 'IMC 28, 5 kg', 'peso - 5 kg', 'peso − 5 kg', '72 - 5 kg', '70 – 80 kg'])('never shows part of a split weight: %s', async written => {
    await open(`${written}, perfusión de ${weightBased.name}`);
    expect(within(screen.getByTestId('fast-result')).queryByText(/^[\d.,]+ kg$/)).toBeNull();
  });

  it('lists the missing weight instead of inventing one', async () => {
    await open(`perfusión de ${weightBased.name}`);
    expect(screen.getByText(/Peso en kg/)).toBeTruthy();
  });

  it('keeps a written dose out of the calculation and says so', async () => {
    await open(`${weightBased.name} 5 mcg/kg/min 70 kg perfusión`);
    expect(screen.getByRole('note').textContent).toMatch(/no se aplica/i);
  });

  it('interprets a typed request and localises the labels', async () => {
    const user = userEvent.setup();
    await open('/fast', 'en');
    await user.type(screen.getByTestId('fast-input'), 'calculate anion gap');
    await user.click(screen.getByRole('button', { name: 'Interpret' }));
    expect(await screen.findByText('Tests: anion gap from the report')).toBeTruthy();
  });
});
