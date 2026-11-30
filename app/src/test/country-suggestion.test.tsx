import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import ReferenceContextSelector from '../components/ReferenceContextSelector';
import { contextStorageKey } from '../context/reference-context';
import i18n from '../i18n';

const suggestion = vi.hoisted(() => ({ value: 'PT' as string | null }));
vi.mock('../context/world-countries', async importOriginal => ({
  ...(await importOriginal<typeof import('../context/world-countries')>()),
  suggestCountryFromTimeZone: () => suggestion.value,
}));

beforeEach(async () => { localStorage.clear(); suggestion.value = 'PT'; await i18n.changeLanguage('es'); });
const view = () => render(<I18nextProvider i18n={i18n}><ReferenceContextSelector /></I18nextProvider>);

describe('suggested country, confirmed by the physician', () => {
  it('shows the suggestion without applying it', () => {
    view();
    expect(screen.getByTestId('country-suggestion')).toBeInTheDocument();
    expect(localStorage.getItem(contextStorageKey)).toBeNull();
    expect((screen.getByRole('combobox', { name: /país/i }) as HTMLSelectElement).value).toBe('');
  });
  it('applies the country only after confirmation, and leaves the language alone', async () => {
    view();
    await userEvent.click(screen.getByTestId('country-suggestion-confirm'));
    expect(JSON.parse(localStorage.getItem(contextStorageKey) ?? '{}')).toMatchObject({ mode: 'declared', countryCode: 'PT' });
    expect(i18n.language).toBe('es');
    expect(screen.queryByTestId('country-suggestion')).not.toBeInTheDocument();
  });
  it('lets the physician ignore it and choose any world country, with the missing national adapter stated', async () => {
    view();
    await userEvent.click(screen.getByTestId('country-suggestion-dismiss'));
    expect(screen.queryByTestId('country-suggestion')).not.toBeInTheDocument();
    expect(localStorage.getItem(contextStorageKey)).toBeNull();
    await userEvent.click(screen.getByRole('combobox', { name: /modo/i }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /modo/i }), 'declared');
    const country = screen.getByRole('combobox', { name: /país/i });
    expect(country.querySelectorAll('option').length).toBe(250);
    const japan = [...country.querySelectorAll('option')].find(option => option.getAttribute('value') === 'JP');
    expect(japan?.textContent).toContain('Sin adaptador nacional verificado');
    await userEvent.selectOptions(country, 'JP');
    expect(JSON.parse(localStorage.getItem(contextStorageKey) ?? '{}').countryCode).toBe('JP');
  });
  it('shows nothing when there is no reliable signal', () => {
    suggestion.value = null;
    view();
    expect(screen.queryByTestId('country-suggestion')).not.toBeInTheDocument();
  });
});
