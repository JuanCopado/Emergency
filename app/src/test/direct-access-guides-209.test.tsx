import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '../i18n';
import DirectAccess from '../pages/DirectAccess';
import ClinicalGuides from '../pages/ClinicalGuides';
import { DIRECT_INDEX, guideOnlyList, hasFullPlan, isGuideOnly, searchDirect } from '../direct-access/catalog';
import { copyTable } from '../direct-access/copy';

/** #209 · quick access to existing guides that have no interactive plan. Synthetic navigation only; no clinical content. */
beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(async () => { cleanup(); await i18n.changeLanguage('es'); });

const DOSE = /\d\s*(mg|mcg|µg|g\/kg|mg\/kg|mL\/h|ml\/h|UI\/kg|mmol)\b/i;
function Where() { const location = useLocation(); return <output data-testid="where">{location.pathname}{location.search}</output>; }
async function renderFlow(lang: string, start = '/direct-access', plansAvailable = true) {
  await i18n.changeLanguage(lang);
  return render(<MemoryRouter initialEntries={[start]}><Where />
    <Routes>
      <Route path="/direct-access" element={<DirectAccess plansAvailable={plansAvailable} />} />
      <Route path="/guides/:id" element={<ClinicalGuides />} />
      <Route path="/treatment-plans" element={<p data-testid="plan-route">SYNTHETIC_PLAN_ROUTE</p>} />
    </Routes></MemoryRouter>);
}
const type = (text: string) => fireEvent.change(screen.getByTestId('direct-access-input'), { target: { value: text } });
const results = () => within(screen.getByTestId('direct-access-results')).queryAllByRole('listitem');
const guideOnlyIds = (query: string, population: Parameters<typeof searchDirect>[1] = 'todos') =>
  searchDirect(query, population, undefined, 'guia').map(entry => entry.id);

describe('#209 guide access · catalogue', () => {
  it('separates the 117 guides without an interactive plan from full plans, without overlap', () => {
    const guideOnly = DIRECT_INDEX.filter(isGuideOnly);
    expect(guideOnly).toHaveLength(117);
    expect(guideOnly.some(hasFullPlan)).toBe(false);
    expect(DIRECT_INDEX.filter(hasFullPlan).filter(entry => entry.type === 'plan')).toHaveLength(18);
    expect(guideOnlyList()).toHaveLength(117);
  });
  it('adult and paediatric filters apply to the guide-only list', () => {
    const adult = guideOnlyList('adulto');
    const paediatric = guideOnlyList('pediatrico');
    expect(adult.some(entry => entry.population === 'pediatrico')).toBe(false);
    expect(paediatric.filter(entry => entry.population === 'pediatrico')).toHaveLength(31);
    expect(adult).toHaveLength(117 - 31);
    expect(guideOnlyList()[0]?.kind).toBe('cuadro');
  });
  it('availability filters search results: full plans only, or guides without a plan only', () => {
    const plan = searchDirect('sepsis', 'todos', undefined, 'plan');
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every(hasFullPlan)).toBe(true);
    const guide = searchDirect('sepsis', 'todos', undefined, 'guia');
    expect(guide.map(entry => entry.id)).toContain('pediatric-sepsis');
    expect(guide.every(isGuideOnly)).toBe(true);
  });
  it('finds guide-only conditions by synonyms in es/pt/en, accent- and case-insensitive', () => {
    expect(guideOnlyIds('hiperpotasemia')).toContain('potassium-emergencies');
    expect(guideOnlyIds('HYPERKALEMIA')).toContain('potassium-emergencies');
    expect(guideOnlyIds('rabdomiólise')).toContain('rhabdomyolysis');
    expect(guideOnlyIds('cuerpo extraño', 'pediatrico')).toContain('pediatric-foreign-body-emergencies');
    expect(guideOnlyIds('tormenta tiroidea')).toContain('thyroid-storm');
    expect(guideOnlyIds('celulitis')).toContain('soft-tissue-infections');
    expect(guideOnlyIds('parada cardiaca niño', 'pediatrico')).toContain('pediatric-cardiac-arrest');
  });
});

describe('#209 guide access · interface', () => {
  it('es: "solo guía" lists every guide without a plan without typing, labelled, with no plan link and no dose', async () => {
    await renderFlow('es');
    fireEvent.click(screen.getByTestId('direct-access-availability-guia'));
    expect(screen.getByTestId('where').textContent).toBe('/direct-access?disp=guia');
    expect(screen.getByTestId('direct-access-status').textContent).toBe(copyTable.es.browseGuideOnly.replace('{{count}}', '117'));
    const items = results();
    expect(items).toHaveLength(117);
    for (const item of items) {
      expect(item.getAttribute('data-type')).toBe('guide');
      const id = item.getAttribute('data-id');
      expect(within(item).getByTestId(`direct-availability-guide-${id}`).getAttribute('data-availability')).toBe('guia');
      expect(within(item).getByTestId(`direct-availability-guide-${id}`).textContent).toBe(copyTable.es.avail_guia);
      expect(within(item).getByTestId(`direct-guide-only-note-${id}`).textContent).toBe(copyTable.es.guideOnlyNote);
      expect(item.querySelector('a[href^="/treatment-plans"]')).toBeNull();
      expect(item.textContent).not.toMatch(DOSE);
    }
    expect(screen.queryByTestId('direct-access-empty')).toBeNull();
  });
  it('es: "plan completo disponible" and "solo guía disponible" are distinguishable in mixed results', async () => {
    await renderFlow('es');
    type('sepsis');
    expect(screen.getByTestId('direct-availability-plan-sepsis-shock').textContent).toBe(copyTable.es.avail_plan);
    expect(screen.getByTestId('direct-availability-guide-sepsis-shock').getAttribute('data-availability')).toBe('plan');
    expect(screen.getByTestId('direct-availability-guide-pediatric-sepsis').getAttribute('data-availability')).toBe('guia');
    fireEvent.click(screen.getByTestId('direct-access-availability-plan'));
    expect(results().every(item => item.querySelector('[data-availability="plan"]'))).toBe(true);
    expect(screen.queryByTestId('direct-guide-pediatric-sepsis')).toBeNull();
  });
  it('production: a full plan is never advertised as available; guide-only results stay readable', async () => {
    await renderFlow('es', '/direct-access?q=sepsis', false);
    expect(screen.getByTestId('direct-availability-plan-sepsis-shock').textContent).toBe(copyTable.es.planUnavailable);
    expect(screen.getByTestId('direct-guide-pediatric-sepsis').getAttribute('href')).toBe('/guides/pediatric-sepsis');
  });
  it('opens a guide-only condition and returns to the same search, filters restored', async () => {
    await renderFlow('es');
    fireEvent.click(screen.getByLabelText(copyTable.es.popPaediatric));
    fireEvent.click(screen.getByTestId('direct-access-availability-guia'));
    type('cuerpo extraño');
    expect(screen.getByTestId('where').textContent).toBe('/direct-access?q=cuerpo+extra%C3%B1o&pop=pediatrico&disp=guia');
    fireEvent.click(screen.getByTestId('direct-guide-pediatric-foreign-body-emergencies'));
    expect(screen.getByTestId('where').textContent).toBe('/guides/pediatric-foreign-body-emergencies');
    const back = await screen.findByTestId('guide-back-direct-access');
    expect(back.textContent).toBe(copyTable.es.backToSearch);
    fireEvent.click(back);
    expect(screen.getByTestId('where').textContent).toBe('/direct-access?q=cuerpo+extra%C3%B1o&pop=pediatrico&disp=guia');
    expect((screen.getByTestId('direct-access-input') as HTMLInputElement).value).toBe('cuerpo extraño');
    expect((screen.getByTestId('direct-access-availability-guia') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(copyTable.es.popPaediatric) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId('direct-guide-pediatric-foreign-body-emergencies')).toBeTruthy();
  });
  it('a guide opened from elsewhere shows no direct-access return link', async () => {
    await renderFlow('es', '/guides/rhabdomyolysis');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.queryByTestId('guide-back-direct-access')).toBeNull();
  });
  it('no result: the empty state is explicit and nothing is inferred', async () => {
    await renderFlow('es', '/direct-access?disp=guia&q=zzsintetico');
    expect(screen.getByTestId('direct-access-empty').textContent).toContain(copyTable.es.emptyBody);
    expect(results()).toHaveLength(0);
  });
});

describe('#209 guide access · languages', () => {
  it.each([['pt', 'Hiperpotassemia'], ['en', 'hyperkalemia']] as const)('%s: labels, guide titles and return link in the active language', async (lang, query) => {
    await renderFlow(lang, `/direct-access?disp=guia&q=${encodeURIComponent(query)}`);
    expect(screen.getByLabelText(copyTable[lang].avail_guia)).toBeTruthy();
    const badge = screen.getByTestId('direct-availability-guide-potassium-emergencies');
    expect(badge.textContent).toBe(copyTable[lang].avail_guia);
    fireEvent.click(screen.getByTestId('direct-guide-potassium-emergencies'));
    const back = await screen.findByTestId('guide-back-direct-access');
    expect(back.textContent).toBe(copyTable[lang].backToSearch);
    expect(back.getAttribute('lang')).toBe(lang === 'pt' ? 'pt-PT' : 'en');
  });
  it('zh → Português: the return link keeps the explicitly chosen language', async () => {
    await renderFlow('zh');
    fireEvent.click(screen.getByTestId('direct-access-view-pt'));
    fireEvent.click(screen.getByTestId('direct-access-availability-guia'));
    expect(screen.getByTestId('direct-access-status').textContent).toBe(copyTable.pt.browseGuideOnly.replace('{{count}}', '117'));
    fireEvent.click(screen.getByTestId('direct-guide-thyroid-storm'));
    const back = await screen.findByTestId('guide-back-direct-access');
    expect([back.textContent, back.getAttribute('lang')]).toEqual([copyTable.pt.backToSearch, 'pt-PT']);
  });
  it('changing language keeps the guide-only filter and selects nothing', async () => {
    await renderFlow('es', '/direct-access?disp=guia');
    await act(async () => { await i18n.changeLanguage('en'); });
    expect(screen.getByTestId('direct-access-status').textContent).toBe(copyTable.en.browseGuideOnly.replace('{{count}}', '117'));
    expect(screen.getByTestId('where').textContent).toBe('/direct-access?disp=guia');
  });
});

describe('#209 guide access · keyboard and ARIA', () => {
  it('the availability filter is a named radio group reachable by keyboard and announces the list size', async () => {
    const user = userEvent.setup();
    await renderFlow('es');
    const group = screen.getByRole('group', { name: copyTable.es.availability });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map(radio => radio.getAttribute('value'))).toEqual(['todo', 'plan', 'guia']);
    radios[0]!.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect((radios[2] as HTMLInputElement).checked).toBe(true);
    const status = screen.getByTestId('direct-access-status');
    expect([status.getAttribute('role'), status.getAttribute('aria-live')]).toEqual(['status', 'polite']);
    expect(status.textContent).toContain('117');
  });
  it('typing by keyboard keeps every character and mirrors the query into the URL', async () => {
    const user = userEvent.setup();
    await renderFlow('es');
    await user.type(screen.getByTestId('direct-access-input'), 'hiperpotasemia');
    expect((screen.getByTestId('direct-access-input') as HTMLInputElement).value).toBe('hiperpotasemia');
    expect(screen.getByTestId('where').textContent).toBe('/direct-access?q=hiperpotasemia');
    expect(screen.getByTestId('direct-guide-potassium-emergencies')).toBeTruthy();
  });
});
