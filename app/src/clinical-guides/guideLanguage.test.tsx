import { describe, expect, it, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n, { LANGUAGES, LANG_STORAGE_KEY } from '../i18n';
import copyTable from './guideLanguageCopy.json';
import { getCanonicalGuide, type CanonicalGuide } from './canonical';
import { blockHash, canonicalBlocks, guideLanguageState, protectedTokens, translationCatalog } from './guideLanguage';
import { GuideReader } from './GuideReader';

// Issue #209 · first P1 batch: the six existing canonical modules named by the owner.
const P1 = ['pediatric-blood-transfusion-major-hemorrhage', 'pediatric-shock', 'pediatric-dehydration-shock', 'pediatric-major-trauma', 'potassium-emergencies', 'pediatric-electrolyte-emergencies'];
const guide = (id: string) => getCanonicalGuide(id) as CanonicalGuide;
const DRAFTED = ['es', 'pt'];

describe('issue #209 · treatment coverage in the active language', () => {
  it('every manifest language has the coverage copy', () => {
    expect(Object.keys(copyTable).sort()).toEqual(LANGUAGES.map((l) => l.code).sort());
  });

  it.each(P1)('%s · classifies all 14 languages as complete, pending or blocked', (id) => {
    const states = Object.fromEntries(LANGUAGES.map((l) => [l.code, guideLanguageState(guide(id), l.code)]));
    expect(states.en).toMatchObject({ coverage: 'complete', reason: 'source_language' });
    for (const code of DRAFTED) expect(states[code]).toMatchObject({ coverage: 'pending', reason: 'draft' });
    for (const l of LANGUAGES.filter((l) => !['en', ...DRAFTED].includes(l.code))) expect(states[l.code]).toMatchObject({ coverage: 'pending', reason: 'no_translation' });
  });

  it.each(P1)('%s · each draft is aligned 1:1 with the canonical blocks and keeps numbers and routes', (id) => {
    const source = canonicalBlocks(guide(id).sectionBody);
    for (const [code, locale] of Object.entries(translationCatalog[id]!.locales)) {
      expect(locale.review, code).toBe('machine_draft_unreviewed');
      expect(locale.blocks.map((b) => b.source)).toEqual(source.map(blockHash));
      locale.blocks.forEach((b, i) => expect(protectedTokens(b.text), `${code}#${i}`).toBe(protectedTokens(source[i]!)));
    }
  });

  it('blocks a draft when the canonical source changes or a number is altered', () => {
    const base = guide('potassium-emergencies');
    expect(guideLanguageState({ ...base, sectionBody: base.sectionBody.replace('30 mL IV over 10 minutes', '30 mL IV over 5 minutes') }, 'es')).toMatchObject({ coverage: 'blocked', reason: 'source_changed' });
    const entry = translationCatalog['potassium-emergencies']!.locales.es!;
    const original = entry.blocks[1]!.text;
    try {
      entry.blocks[1]!.text = original.replace('30 mL', '3 mL');
      expect(guideLanguageState(base, 'es')).toMatchObject({ coverage: 'blocked', reason: 'protected_tokens_mismatch' });
    } finally { entry.blocks[1]!.text = original; }
  });

  it('a draft is never reported complete without a recorded clinical reviewer', () => {
    const entry = translationCatalog['pediatric-shock']!.locales.pt!;
    const saved = { review: entry.review, reviewedBy: entry.reviewedBy };
    try {
      entry.review = 'clinically_reviewed';
      expect(guideLanguageState(guide('pediatric-shock'), 'pt').coverage).toBe('pending');
    } finally { Object.assign(entry, saved); }
  });
});

describe('issue #209 · GuideReader in the browser DOM', () => {
  beforeEach(() => { localStorage.clear(); });
  const view = (id: string, lang: string) => render(<MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>);

  it('Spanish shows the complete K treatment visibly, labelled as an unreviewed draft', () => {
    view('potassium-emergencies', 'es');
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('pending');
    expect(box.textContent).toContain('gluconato cálcico al 10 % 30 mL IV en 10 minutos');
    expect(box.textContent).toContain('Nunca administrar potasio IV en bolo');
    expect(screen.getByTestId('guide-locale-notice').textContent).toMatch(/borrador automático sin revisión médica/);
    expect(box.closest('details')).toBeNull();
  });

  it.each(LANGUAGES.filter((l) => !['en', 'es', 'pt', 'fr'].includes(l.code)).map((l) => l.code))('%s · no English treatment is shown until the user chooses it', (code) => {
    view('pediatric-shock', code);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('pending');
    expect(document.body.textContent).not.toContain('balanced isotonic crystalloid');
    fireEvent.click(screen.getByTestId('guide-locale-show-source'));
    expect(screen.getByTestId('guide-locale-source').textContent).toContain('balanced isotonic crystalloid');
  });

  it('the language switch is explicit and persisted', async () => {
    await act(async () => { await i18n.changeLanguage('ja'); });
    view('pediatric-dehydration-shock', 'ja');
    await act(async () => { fireEvent.click(screen.getByTestId('guide-locale-switch')); });
    expect(i18n.language).toBe('en');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
    await act(async () => { await i18n.changeLanguage('es'); });
  });

  it('English keeps the full canonical treatment visible', () => {
    view('pediatric-blood-transfusion-major-hemorrhage', 'en');
    expect(screen.getByTestId('guide-locale-treatment').dataset.coverage).toBe('complete');
    expect(document.body.textContent).toContain('15--20 mg/kg IV, max 1 g over 10 min');
  });
});
