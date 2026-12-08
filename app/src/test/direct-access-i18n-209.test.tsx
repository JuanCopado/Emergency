import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '../i18n';
import DirectAccess from '../pages/DirectAccess';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { copyTable, coveredLang, COVERED_LANGS } from '../direct-access/copy';
import guideLanguageCopy from '../clinical-guides/guideLanguageCopy.json';
import titles from '../clinical-guides/titles.json';

const DOSE = /\d\s?(mg|mcg|µg|g\/kg|mL\/h|UI|mmol)\b/i;
beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(async () => { cleanup(); await i18n.changeLanguage('es'); });

function Where() { const location = useLocation(); return <output data-testid="where">{location.pathname}{location.search}</output>; }
function HcLibreSeed() {
  const { draft, setDraft } = useClinicalNoteDraft();
  return <><button type="button" onClick={() => setDraft(prev => ({ ...prev, hcLibre: { ...prev.hcLibre, draft: 'SYNTHETIC_FREE_HISTORY' } }))}>seed-hc</button>
    <output data-testid="hc-probe">{draft.hcLibre.draft}</output></>;
}
async function renderFlow(lang: string, start = '/direct-access', plansAvailable = true) {
  await i18n.changeLanguage(lang);
  return render(<MemoryRouter initialEntries={[start]}><ClinicalNoteDraftProvider><HcLibreSeed /><Where />
    <Routes>
      <Route path="/direct-access" element={<DirectAccess plansAvailable={plansAvailable} />} />
      <Route path="/treatment-plans" element={<AdultTreatmentPlans />} />
      <Route path="/guides/:id" element={<p data-testid="guide-route">SYNTHETIC_GUIDE_ROUTE</p>} />
      <Route path="/procedures/:id" element={<p data-testid="procedure-route">SYNTHETIC_PROCEDURE_ROUTE</p>} />
      <Route path="/clinical-note" element={<p data-testid="note-route">SYNTHETIC_NOTE_ROUTE</p>} />
    </Routes></ClinicalNoteDraftProvider></MemoryRouter>);
}
const type = (text: string) => fireEvent.change(screen.getByTestId('direct-access-input'), { target: { value: text } });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

describe('#209 i18n · copy contract', () => {
  it('es, pt and en carry the same keys, non-empty, with the same placeholders', () => {
    const keys = Object.keys(copyTable.es).sort();
    for (const lang of COVERED_LANGS) {
      expect(Object.keys(copyTable[lang]).sort()).toEqual(keys);
      for (const key of keys) {
        const text = copyTable[lang][key as keyof typeof copyTable.es];
        expect(text.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
        expect(text.match(/{{\w+}}/g) ?? []).toEqual(copyTable.es[key as keyof typeof copyTable.es].match(/{{\w+}}/g) ?? []);
      }
    }
    expect(copyTable.en.governance).toContain('CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false');
    expect(copyTable.pt.governance).toContain('CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false');
  });
  it('maps regional variants and never maps an uncovered locale to a covered one', () => {
    expect(coveredLang('pt-PT')).toBe('pt');
    expect(coveredLang('en-GB')).toBe('en');
    expect(coveredLang('es-ES')).toBe('es');
    for (const code of ['zh', 'fr', 'de', 'ar', 'ja', '', undefined]) expect(coveredLang(code)).toBeNull();
  });
});

describe('#209 i18n · active language es / pt-PT / en', () => {
  it('pt-PT: interface, guide titles and status in Portuguese; es/pt aliases, accent-insensitive', async () => {
    await renderFlow('pt');
    expect(heading()).toBe('Acesso direto por quadro clínico');
    expect(screen.getByTestId('direct-access').getAttribute('lang')).toBe('pt-PT');
    type('enxaqueca');
    expect(screen.getByTestId('direct-plan-migrana-aguda')).toBeTruthy();
    expect(screen.getByTestId('direct-plan-migrana-aguda').getAttribute('lang')).toBe('es');
    expect(screen.getByTestId('direct-plan-language-migrana-aguda').textContent).toBe(copyTable.pt.planLanguage);
    type('HEMORRAGIA DIGESTIVA ALTA');
    expect(screen.getByTestId('direct-guide-upper-gi-bleeding').textContent).toBe((titles as Record<string, string[]>)['upper-gi-bleeding']?.[1]);
    expect(screen.getByTestId('direct-access-status').textContent).toMatch(/resultado/);
    expect(screen.getByRole('radio', { name: 'Pediatria' })).toBeTruthy();
  });
  it('en: interface in English, English guide titles searchable, plan content untranslated', async () => {
    await renderFlow('en');
    expect(heading()).toBe('Direct access by clinical condition');
    type('pulmonary embolism');
    expect(screen.getByTestId('direct-guide-pulmonary-embolism').textContent).toBe('Pulmonary Embolism');
    type('sepsis');
    expect(screen.getByTestId('direct-plan-status-sepsis-shock').textContent).toMatch(/^Plan prepared for local synthetic evaluation, not clinically validated · CLINICALLY_PENDING · runtime_allowed=false/);
    expect(screen.getByTestId('direct-plan-sepsis-shock').textContent).toBe('Sepsis y shock séptico');
    type('xyzzy');
    expect(screen.getByTestId('direct-access-empty').textContent).toMatch(/No content has been created or inferred/);
    expect(screen.getByTestId('direct-access-status').textContent).toBe(copyTable.en.statusNone);
  });
  it.each(['es', 'pt', 'en'])('%s: adult/paediatric filters, no doses in results', async lang => {
    await renderFlow(lang);
    const t = copyTable[lang as 'es'];
    fireEvent.click(screen.getByRole('radio', { name: t.popPaediatric }));
    type('fiebre');
    const results = screen.getByTestId('direct-access-results');
    expect(within(results).queryAllByRole('link').some(link => link.getAttribute('href')?.startsWith('/treatment-plans'))).toBe(false);
    expect(screen.getByTestId('direct-guide-febrile-infant-0-90-days')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: t.popAdult }));
    for (const query of ['sepsis', 'anafilaxia', 'hipoglucemia', 'disnea']) { type(query); expect(results.textContent).not.toMatch(DOSE); }
    expect(screen.queryByTestId('direct-guide-febrile-infant-0-90-days')).toBeNull();
  });
  it('en: guide and procedure routes and the free history route', async () => {
    await renderFlow('en');
    type('hemorragia digestiva alta');
    fireEvent.click(screen.getByTestId('direct-guide-upper-gi-bleeding'));
    expect(screen.getByTestId('where').textContent).toBe('/guides/upper-gi-bleeding');
    cleanup();
    await renderFlow('en');
    type('vía aérea');
    const procedure = within(screen.getByTestId('direct-access-results')).getAllByRole('link').find(link => link.getAttribute('href')?.startsWith('/procedures/'))!;
    expect(procedure.getAttribute('lang')).toBe('es');
    fireEvent.click(procedure);
    expect(screen.getByTestId('procedure-route')).toBeTruthy();
    cleanup();
    await renderFlow('en');
    fireEvent.click(screen.getByRole('link', { name: copyTable.en.freeHistory }));
    expect(screen.getByTestId('note-route')).toBeTruthy();
  });
});

describe('#209 i18n · safety states in the active language', () => {
  it('pt-PT: direct plan route opens the plan; production build lists it as unavailable', async () => {
    await renderFlow('pt');
    type('cólica renal');
    fireEvent.click(screen.getByTestId('direct-plan-colico-renal'));
    expect(await screen.findByTestId('plan-case-bar')).toBeTruthy();
    cleanup();
    await renderFlow('pt', '/direct-access', false);
    type('sepsis');
    expect(screen.getByTestId('direct-plan-sepsis-shock').tagName).toBe('P');
    expect(screen.getByTestId('direct-plan-unavailable-sepsis-shock').textContent).toBe(copyTable.pt.planUnavailable);
  });
  it.each([['en', copyTable.en.unknownPlan], ['pt', copyTable.pt.unknownPlan], ['es', copyTable.es.unknownPlan]])('%s: unknown plan selects nothing', async (lang, message) => {
    await renderFlow(lang, '/treatment-plans?plan=SYNTHETIC_UNKNOWN');
    expect((await screen.findByTestId('plan-request-unknown')).textContent).toBe(message);
    expect(screen.getByTestId('adult-treatment-plans')).toBeTruthy();
  });
  it('en: a free history keeps blocking the plan, in English, and is not cleared', async () => {
    await renderFlow('en');
    fireEvent.click(screen.getByText('seed-hc'));
    type('sepsis');
    fireEvent.click(screen.getByTestId('direct-plan-sepsis-shock'));
    expect((await screen.findByTestId('plan-history-block')).getAttribute('lang')).toBe('en');
    expect(screen.getByRole('heading', { name: copyTable.en.hcBlockTitle })).toBeTruthy();
    expect(screen.getByTestId('hc-probe').textContent).toBe('SYNTHETIC_FREE_HISTORY');
  });
  it('changing language keeps the query route, selects no plan and does not clear the history', async () => {
    await renderFlow('es');
    fireEvent.click(screen.getByText('seed-hc'));
    type('sepsis');
    for (const lang of ['en', 'pt', 'zh', 'es']) {
      await act(async () => { await i18n.changeLanguage(lang); });
      // The query now lives in the URL (#209 guide access): the route and the search both survive the change.
      expect(screen.getByTestId('where').textContent).toBe('/direct-access?q=sepsis');
      expect(screen.getByTestId('hc-probe').textContent).toBe('SYNTHETIC_FREE_HISTORY');
      expect(screen.queryByTestId('plan-case-bar')).toBeNull();
    }
  });
});

describe('#209 i18n · explicit fallback for uncovered locales', () => {
  it('zh: shows a language choice, no silent English and no search until chosen', async () => {
    await renderFlow('zh');
    expect(screen.getByTestId('direct-access-language-choice')).toBeTruthy();
    expect(screen.queryByTestId('direct-access-input')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).querySelectorAll('[lang]')).toHaveLength(3);
    fireEvent.click(screen.getByTestId('direct-access-view-en'));
    expect(heading()).toBe('Direct access by clinical condition');
    expect(screen.getByTestId('direct-access-language-fallback').textContent).toMatch(/简体中文 → English/);
    fireEvent.click(screen.getByTestId('direct-access-language-change'));
    expect(screen.getByTestId('direct-access-language-choice')).toBeTruthy();
  });
  it('fr: the global switch uses the existing French copy and changes the language explicitly', async () => {
    await renderFlow('fr');
    const expected = (guideLanguageCopy as Record<string, { switchTo: string }>).fr!.switchTo.replace('{{language}}', 'Português');
    fireEvent.click(screen.getByRole('button', { name: expected }));
    expect(await screen.findByRole('heading', { name: 'Acesso direto por quadro clínico' })).toBeTruthy();
    expect(i18n.resolvedLanguage).toBe('pt');
  });
  it('zh → English → sepsis with free history: the destination block stays in English, with the fallback note', async () => {
    await renderFlow('zh');
    fireEvent.click(screen.getByText('seed-hc'));
    fireEvent.click(screen.getByTestId('direct-access-view-en'));
    type('sepsis');
    fireEvent.click(screen.getByTestId('direct-plan-sepsis-shock'));
    const block = await screen.findByTestId('plan-history-block');
    expect(block.getAttribute('lang')).toBe('en');
    expect(within(block).getByRole('heading', { name: copyTable.en.hcBlockTitle })).toBeTruthy();
    expect(within(block).getByTestId('plan-language-fallback').textContent).toBe('简体中文 → English');
    expect(screen.getByTestId('where').textContent).toBe('/treatment-plans?ui=en');
    expect(screen.getByTestId('hc-probe').textContent).toBe('SYNTHETIC_FREE_HISTORY');
    expect(screen.queryByTestId('adult-treatment-plans')).toBeNull();
  });
  it('zh → Português: the plan link carries the choice; a covered locale never adds it', async () => {
    await renderFlow('zh');
    fireEvent.click(screen.getByTestId('direct-access-view-pt'));
    type('sepsis');
    expect(screen.getByTestId('direct-plan-sepsis-shock').getAttribute('href')).toBe('/treatment-plans?plan=sepsis-shock&ui=pt');
    cleanup();
    await renderFlow('en');
    type('sepsis');
    expect(screen.getByTestId('direct-plan-sepsis-shock').getAttribute('href')).toBe('/treatment-plans?plan=sepsis-shock');
  });
  it.each([
    ['/treatment-plans?plan=SYNTHETIC_UNKNOWN', 'es', '简体中文 → Español'],
    ['/treatment-plans?plan=SYNTHETIC_UNKNOWN&ui=en', 'en', '简体中文 → English'],
  ])('zh: unknown plan %s is explained with an explicit fallback note', async (start, lang, note) => {
    await renderFlow('zh', start);
    const message = await screen.findByTestId('plan-request-unknown');
    expect(message.getAttribute('lang')).toBe(lang);
    expect(within(message).getByTestId('plan-language-fallback').textContent).toBe(note);
    expect(message.textContent).toContain(copyTable[lang as 'es' | 'en'].unknownPlan);
    expect(screen.queryByTestId('plan-case-bar')).toBeNull();
  });
  it('a choice made under zh does not carry over to another uncovered locale', async () => {
    await renderFlow('zh');
    fireEvent.click(screen.getByTestId('direct-access-view-en'));
    expect(screen.getByTestId('direct-access-input')).toBeTruthy();
    await act(async () => { await i18n.changeLanguage('fr'); });
    expect(screen.getByTestId('direct-access-language-choice')).toBeTruthy();
    expect(screen.getByTestId('direct-access-language-uncovered').textContent).toMatch(/^Français →/);
    expect(screen.queryByTestId('direct-access-input')).toBeNull();
  });
});

describe('#209 i18n · keyboard and ARIA', () => {
  it.each(['es', 'pt', 'en'])('%s: labelled search region, searchbox, radio group and live status reachable by keyboard', async lang => {
    const t = copyTable[lang as 'es'];
    await renderFlow(lang);
    const user = userEvent.setup();
    expect(screen.getByRole('search', { name: t.searchRegion })).toBeTruthy();
    const box = screen.getByRole('searchbox', { name: t.searchLabel });
    expect(screen.getByRole('group', { name: t.population })).toBeTruthy();
    expect(screen.getByTestId('direct-access-status').getAttribute('role')).toBe('status');
    expect(screen.getByTestId('direct-access-status').getAttribute('aria-live')).toBe('polite');
    expect(screen.getByTestId('direct-access-status').textContent).toBe(t.statusShort);
    box.focus();
    await user.keyboard('sepsis');
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: t.popAll }));
    await user.keyboard('{ArrowRight}');
    expect((screen.getByRole('radio', { name: t.popAdult }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('list', { name: t.results })).toBeTruthy();
  });
});
