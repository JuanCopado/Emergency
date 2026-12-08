import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import DrugDetail from '../pages/DrugDetail';
import ClinicalHistoryWorkspace from '../clinical-note/history/ClinicalHistoryWorkspace';
import AcuteDirectory from '../pages/AcuteDirectory';

describe('UX/UI audit regression fixes', () => {
  it('DrugDetail renders norepinephrine without duplicate key console error', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <I18nextProvider i18n={i18n}>
          <SettingsProvider>
            <MemoryRouter initialEntries={['/drugs/norepinephrine']}>
              <Routes>
                <Route path="/drugs/:id" element={<DrugDetail />} />
              </Routes>
            </MemoryRouter>
          </SettingsProvider>
        </I18nextProvider>
      );
      expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
      const dupKeyCalls = errSpy.mock.calls.filter(args =>
        args.some(a => typeof a === 'string' && a.includes('same key'))
      );
      expect(dupKeyCalls).toEqual([]);
    } finally {
      errSpy.mockRestore();
    }
  });

  it('ClinicalHistoryWorkspace action buttons meet 44px minimum touch target class', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ClinicalHistoryWorkspace />
      </I18nextProvider>
    );
    const input = screen.getByTestId('hc-input');
    fireEvent.change(input, { target: { value: 'Varón de 60 años. Dolor torácico. Peso 75 kg.' } });
    fireEvent.click(screen.getByTestId('hc-add'));
    // Claude Code 07/12: `!` keeps the strict build (tsc -b) green; getAllByRole already throws when nothing matches.
    const sourceBtn = screen.getAllByRole('button', { name: /Fuente|Fonte|Source/i })[0]!;
    const correctBtn = screen.getAllByRole('button', { name: /Corregir|Correct/i })[0]!;
    const withdrawBtn = screen.getAllByRole('button', { name: /Retirar|Withdraw/i })[0]!;
    expect(sourceBtn.className).toContain('min-h-[44px]');
    expect(correctBtn.className).toContain('min-h-[44px]');
    expect(withdrawBtn.className).toContain('min-h-[44px]');
  });

  it('AcuteDirectory expand button meets 44px minimum touch target class', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <AcuteDirectory pt={false} rows={[]} select={() => {}} renderCase={() => null} />
        </MemoryRouter>
      </I18nextProvider>
    );
    const toggleBtn = screen.getByRole('button', { name: /Ver todas|Ver todos|Frecuentes|Frequentes/i });
    expect(toggleBtn.className).toContain('min-h-[44px]');
  });
});
