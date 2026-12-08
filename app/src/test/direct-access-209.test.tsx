import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import DirectAccess from '../pages/DirectAccess';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { coverage, searchDirect, DIRECT_INDEX } from '../direct-access/catalog';
import { labelOf, searchTools } from '../lib/toolCatalog';

afterEach(cleanup);

function Where() { const location = useLocation(); return <output data-testid="where">{location.pathname}{location.search}</output>; }
function HcLibreSeed() {
  const { draft, setDraft } = useClinicalNoteDraft();
  return <>
    <button type="button" onClick={() => setDraft(prev => ({ ...prev, hcLibre: { ...prev.hcLibre, draft: 'SYNTHETIC_FREE_HISTORY' } }))}>seed-hc</button>
    <output data-testid="hc-probe">{draft.hcLibre.draft}</output>
  </>;
}
function renderFlow(start = '/direct-access', plansAvailable = true) {
  return render(<MemoryRouter initialEntries={[start]}><ClinicalNoteDraftProvider>
    <HcLibreSeed /><Where />
    <Routes>
      <Route path="/direct-access" element={<DirectAccess plansAvailable={plansAvailable} />} />
      <Route path="/treatment-plans" element={<AdultTreatmentPlans />} />
      <Route path="/guides/:id" element={<p data-testid="guide-route">SYNTHETIC_GUIDE_ROUTE</p>} />
      <Route path="/procedures/:id" element={<p data-testid="procedure-route">SYNTHETIC_PROCEDURE_ROUTE</p>} />
      <Route path="/clinical-note" element={<p data-testid="note-route">SYNTHETIC_NOTE_ROUTE</p>} />
    </Routes>
  </ClinicalNoteDraftProvider></MemoryRouter>);
}
const type = (text: string) => fireEvent.change(screen.getByTestId('direct-access-input'), { target: { value: text } });
const ids = (query: string, population?: Parameters<typeof searchDirect>[1]) => searchDirect(query, population).map(entry => `${entry.type}:${entry.id}`);

describe('#209 inventory · reconciles 131 guides, 18 plans and 196 procedures without duplicates', () => {
  it('counts each existing source once and separates guides from complete plans', () => {
    const c = coverage();
    expect([c.guides, c.plans, c.procedures]).toEqual([131, 18, 196]);
    expect(Object.values(c.byKind).reduce((a, b) => a + b, 0)).toBe(131);
    expect(c.byKind).toEqual({ cuadro: 98, soporte: 17, imagen: 10, procedimiento: 5, puerta: 1 });
    expect(c.conditionsWithPlan).toHaveLength(14);
    expect(c.conditionsGuideOnly).toHaveLength(84);
    expect(c.plansWithoutCanonicalModule).toEqual(['neumonia-grave']);
    expect(c.plansWithMissingGuide).toEqual([]);
    const keys = DIRECT_INDEX.map(entry => `${entry.type}:${entry.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('#209 search · conditions, syndromes and symptoms', () => {
  it('finds plans first for a symptom, accent- and case-insensitive, in es and pt', () => {
    const dyspnoea = ids('Disnea');
    expect(dyspnoea.slice(0, 4).every(id => id.startsWith('plan:'))).toBe(true);
    for (const plan of ['asma-adulto', 'epoc-agudizado', 'edema-agudo-pulmon', 'embolia-pulmonar']) expect(dyspnoea).toContain(`plan:${plan}`);
    expect(dyspnoea).toContain('guide:acute-respiratory-failure');
    expect(ids('cólico renal')[0]).toBe('plan:colico-renal');
    expect(ids('COLICO RENAL')[0]).toBe('plan:colico-renal');
    expect(ids('enxaqueca')).toContain('plan:migrana-aguda');
    expect(ids('sepsis')[0]).toBe('plan:sepsis-shock');
  });
  it('returns guides that have no plan and procedures, never invented entries', () => {
    expect(ids('hemorragia digestiva')).toEqual(expect.arrayContaining(['guide:upper-gi-bleeding', 'guide:lower-gi-bleeding']));
    expect(ids('hemorragia digestiva').some(id => id.startsWith('plan:'))).toBe(false);
    expect(ids('xyzzy')).toEqual([]);
    expect(ids('a')).toEqual([]);
    expect(ids('   ')).toEqual([]);
  });
  it('filters by population without hiding general guides', () => {
    const adult = ids('fiebre', 'adulto');
    expect(adult.some(id => id.startsWith('guide:pediatric-') || id === 'guide:febrile-infant-0-90-days')).toBe(false);
    expect(adult).toContain('guide:sepsis-shock');
    const paediatric = ids('fiebre', 'pediatrico');
    expect(paediatric.some(id => id.startsWith('plan:'))).toBe(false);
    expect(paediatric).toEqual(expect.arrayContaining(['guide:febrile-infant-0-90-days', 'guide:pediatric-sepsis', 'guide:sepsis-shock']));
  });
  it('is reachable from the global tool search', () => {
    expect(searchTools('cuadro', tool => labelOf(tool, {}, key => key)).some(match => match.tool.to === '/direct-access')).toBe(true);
  });
});

describe('#209 navigation · selection opens the existing plan or guide directly', () => {
  it('opens the selected plan without a prior clinical history and removes the request from the URL', async () => {
    renderFlow();
    type('cólico renal');
    expect(screen.getByTestId('direct-access-status').textContent).toMatch(/resultado/);
    expect(screen.getByTestId('direct-plan-status-colico-renal').textContent).toMatch(/no validado clínicamente · CLINICALLY_PENDING · runtime_allowed=false/);
    fireEvent.click(screen.getByTestId('direct-plan-colico-renal'));
    expect(await screen.findByTestId('plan-case-bar')).toBeTruthy();
    expect(screen.queryByTestId('adult-treatment-plans')).toBeNull();
    expect(screen.getByTestId('where').textContent).toBe('/treatment-plans');
    expect(screen.getByTestId('hc-probe').textContent).toBe('');
  });
  it('opens a guide and a procedure sheet through their existing routes', () => {
    renderFlow();
    type('hemorragia digestiva alta');
    fireEvent.click(screen.getByTestId('direct-guide-upper-gi-bleeding'));
    expect(screen.getByTestId('where').textContent).toBe('/guides/upper-gi-bleeding');
    cleanup();
    renderFlow();
    type('vía aérea');
    const procedure = within(screen.getByTestId('direct-access-results')).getAllByRole('link').find(link => link.getAttribute('href')?.startsWith('/procedures/'));
    expect(procedure).toBeTruthy();
    fireEvent.click(procedure!);
    expect(screen.getByTestId('procedure-route')).toBeTruthy();
  });
  it('shows an explicit empty state and keeps the free history as an independent entry', () => {
    renderFlow();
    type('xyzzy');
    expect(screen.getByTestId('direct-access-empty').textContent).toMatch(/No se ha creado ni inferido ningún contenido/);
    fireEvent.click(screen.getByTestId('direct-access-free-history'));
    expect(screen.getByTestId('note-route')).toBeTruthy();
  });
});

describe('#209 safety states', () => {
  it('declares governance and shows no doses in search results', () => {
    renderFlow();
    expect(screen.getByTestId('direct-access-governance').textContent).toMatch(/CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false/);
    for (const query of ['sepsis', 'disnea', 'anafilaxia', 'hipoglucemia']) {
      type(query);
      expect(screen.getByTestId('direct-access-results').textContent).not.toMatch(/\d\s?(mg|mcg|µg|g\/kg|mL\/h|UI|mmol)\b/i);
    }
  });
  it('without the local plan viewer, plans are listed as unavailable and are not links', () => {
    renderFlow('/direct-access', false);
    type('sepsis');
    const plan = screen.getByTestId('direct-plan-sepsis-shock');
    expect(plan.tagName).toBe('P');
    expect(screen.getByTestId('direct-plan-unavailable-sepsis-shock').textContent).toMatch(/no disponible en esta compilación/);
    fireEvent.click(screen.getByTestId('direct-guide-sepsis-shock'));
    expect(screen.getByTestId('where').textContent).toBe('/guides/sepsis-shock');
  });
  it('an unknown plan request selects nothing and says so', async () => {
    renderFlow('/treatment-plans?plan=SYNTHETIC_UNKNOWN');
    expect(await screen.findByTestId('plan-request-unknown')).toBeTruthy();
    expect(screen.getByTestId('adult-treatment-plans')).toBeTruthy();
    expect(screen.getByTestId('where').textContent).toBe('/treatment-plans');
  });
  it('a free history already in the episode keeps blocking plan calculation and is not cleared', async () => {
    renderFlow();
    fireEvent.click(screen.getByText('seed-hc'));
    type('sepsis');
    fireEvent.click(screen.getByTestId('direct-plan-sepsis-shock'));
    expect(await screen.findByText('Historia libre pendiente de integración')).toBeTruthy();
    expect(screen.getByTestId('hc-probe').textContent).toBe('SYNTHETIC_FREE_HISTORY');
  });
});
