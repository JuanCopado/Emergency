import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n, { LANGUAGES } from '../i18n';
import { SettingsProvider, useSettings } from '../state/settings';
import { LanguageStatusNotice } from '../components/LanguageStatusNotice';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import ReferenceContextSelector from '../components/ReferenceContextSelector';
import { contextStorageKey } from '../context/reference-context';
import { dictateOnce } from '../lib/localSpeech';
import { formatCanonicalNumber, formatNumber } from '../lib/format';

vi.mock('../context/world-countries', async importOriginal => ({
  ...(await importOriginal<typeof import('../context/world-countries')>()),
  suggestCountryFromTimeZone: () => null,
}));

beforeEach(async () => { localStorage.clear(); await i18n.changeLanguage('es'); });
const tree = (ui: React.ReactNode) => render(<I18nextProvider i18n={i18n}><MemoryRouter><SettingsProvider>{ui}</SettingsProvider></MemoryRouter></I18nextProvider>);

describe('global multilingual interface', () => {
  it('the selector lists all 14 languages, each option tagged with its own lang', () => {
    tree(<LanguageSwitcher />);
    const options = screen.getByTestId('language-switcher').querySelectorAll('option');
    expect(options.length).toBe(14);
    expect([...options].map(o => o.getAttribute('lang'))).toEqual(LANGUAGES.map(l => l.htmlLang));
  });

  it('Arabic sets dir=rtl and lang=ar on the document, and other languages restore ltr', async () => {
    tree(<LanguageSwitcher />);
    await userEvent.selectOptions(screen.getByTestId('language-switcher'), 'ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    await userEvent.selectOptions(screen.getByTestId('language-switcher'), 'ja');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('ja');
  });

  it('shows the unreviewed-draft notice only for added languages', async () => {
    tree(<LanguageStatusNotice />);
    expect(screen.queryByTestId('language-status-notice')).not.toBeInTheDocument();
    await act(async () => { await i18n.changeLanguage('de'); });
    expect(screen.getByTestId('language-status-notice')).toHaveTextContent(/maschinell/);
    await act(async () => { await i18n.changeLanguage('pt'); });
    expect(screen.queryByTestId('language-status-notice')).not.toBeInTheDocument();
  });

  it.each(['fr', 'de', 'it', 'ru', 'ja', 'ko', 'hi', 'tr', 'id', 'ar'])('%s falls back to the reviewed English master for clinical text and never to an empty key', async code => {
    await i18n.changeLanguage(code);
    expect(i18n.t('about.d3')).toBe(i18n.getFixedT('en')('about.d3'));
    expect(i18n.t('nav.home')).not.toBe('nav.home');
    expect(i18n.t('drug.englishMaster')).toMatch(/English/);
  });

  it('dictation is withheld, not guessed, for languages without a reviewed FAST lexicon', async () => {
    class R { lang = ''; start() { throw new Error('must not start'); } stop() {} }
    (R.prototype as unknown as { processLocally: boolean }).processLocally = true;
    (globalThis as unknown as { SpeechRecognition: unknown }).SpeechRecognition = R;
    for (const code of ['fr', 'ar', 'ja']) expect(await dictateOnce(code).result).toEqual({ error: 'language' });
    delete (globalThis as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it('clinical numbers always use Latin digits and a single decimal separator style', () => {
    expect(formatNumber(12.5, 'ar-u-nu-latn')).toMatch(/^12[.,]5$/);
    expect(formatCanonicalNumber(0.25, 'ar')).toMatch(/^0[.,]25$/);
    expect(formatCanonicalNumber(0.25, 'hi')).toMatch(/^0[.,]25$/);
    expect(formatNumber(70, 'hi-IN-u-nu-latn')).toBe('70');
  });

  it('country and language stay independent in both directions', async () => {
    function Probe() { const s = useSettings(); return <button onClick={() => s.setLang('ar')}>ar</button>; }
    tree(<><Probe /><ReferenceContextSelector /></>);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /modo/i }), 'declared');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /país/i }), 'JP');
    expect(JSON.parse(localStorage.getItem(contextStorageKey) ?? '{}')).toMatchObject({ countryCode: 'JP' });
    expect(i18n.language).toBe('es');
    await userEvent.click(screen.getByRole('button', { name: 'ar' }));
    expect(i18n.language).toBe('ar');
    expect(JSON.parse(localStorage.getItem(contextStorageKey) ?? '{}')).toMatchObject({ countryCode: 'JP' });
  });

  it('plural forms follow each language rules and keep the number as ASCII digits', async () => {
    await i18n.changeLanguage('ru');
    expect(i18n.t('list.results', { count: 1 })).toBe('1 результат');
    expect(i18n.t('list.results', { count: 3 })).toBe('3 результата');
    expect(i18n.t('list.results', { count: 5 })).toBe('5 результатов');
    await i18n.changeLanguage('ar');
    expect(i18n.t('home.drugCount', { count: 5 })).toBe('5 أدوية');
    await i18n.changeLanguage('ja');
    expect(i18n.t('home.browseDrugs', { count: 12 })).toBe('12 件の薬剤を表示');
    await i18n.changeLanguage('fr');
    expect(i18n.t('home.drugCount', { count: 1 })).toBe('1 médicament');
  });
});
