import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GuidePlans from './GuidePlans';
import { guideKeys, guideReference } from './guideReference';
import { planDocumentText } from './planDocument';
import { buildGuideCase, guideAlternatives, guideBranches, pendingScope } from './guideCase';
import { guideChoices } from './guideInterventions';
import type { EpisodePlanFacts } from './episodePlanFacts';
import i18n from '../i18n';

const clear = { blocking: false, conflicts: [], needsReview: [] };
afterEach(cleanup);

type Key = 'undifferentiated-shock' | 'cardiogenic-shock';
const UNDIFFERENTIATED = ['hypovolemic', 'distributive', 'cardiogenic', 'obstructive', 'mixed'];
const CARDIOGENIC = ['cs-hypotension', 'cs-low-output', 'cs-reperfusion', 'cs-mechanical', 'cs-obstructive'];
const episode = (age: string, caseText: string, reviewLiterals?: EpisodePlanFacts['reviewLiterals']): EpisodePlanFacts => ({
  caseText, values: { age }, facts: {}, conflicts: [], blocking: false,
  allergies: '', meds: '', reconciliation: {}, needsReview: [], baselines: [], notices: [], reviewLiterals,
});
const yes = (checks: string[]) => Object.fromEntries(checks.map((c) => [c, 'yes' as const]));
const checksOf = (key: Key, branch: string) => guideBranches(key).find((b) => b.id === branch)!.checks;
const build = (key: Key, branch: string, ep: EpisodePlanFacts) =>
  buildGuideCase(key, branch, yes(checksOf(key, branch)), ep);

describe('IMP-12 2A D3 · la app no nombra la calculadora como fuente única', () => {
  it('la fuente única es vasoactive-inotrope-infusions; la calculadora solo figura como herramienta de cálculo', () => {
    const texts = [
      pendingScope['cardiogenic-shock'],
      pendingScope['undifferentiated-shock'],
      planDocumentText(guideReference('cardiogenic-shock')),
      planDocumentText(guideReference('undifferentiated-shock')),
      ...guideChoices('cs-hypotension').flatMap((c) => [c.label, c.confirm, c.detail, c.line?.timing, c.line?.administration, c.line?.condition]),
      ...guideChoices('cs-low-output').flatMap((c) => [c.label, c.confirm, c.detail, c.line?.timing, c.line?.administration, c.line?.condition]),
      ...['undifferentiated-shock', 'cardiogenic-shock'].flatMap((key) =>
        guideAlternatives(key as Key).flatMap((b) => [b.label, b.initial, b.monitor, b.destination, b.warning, ...b.steps.map((s) => s[1])])),
    ].filter((t): t is string => typeof t === 'string').join('\n');
    expect(texts).toContain('fuente única en vasoactive-inotrope-infusions');
    expect(texts).toContain('La calculadora de perfusiones solo es una herramienta de cálculo');
    // The calculator is never presented as a co-source or alternative source.
    expect(texts).not.toMatch(/fuente única[^.;\n]*(?:y|en)\s+(?:la\s+)?calculadora/i);
    expect(texts).not.toMatch(/y en la calculadora de perfusiones/i);
    expect(texts).not.toMatch(/Consultar el módulo[^.;\n]*calculadora/i);
    expect(texts).not.toMatch(/módulo[^.;\n]*y la calculadora de perfusiones/i);
    for (const key of guideKeys) {
      const doc = planDocumentText(guideReference(key));
      expect(doc).not.toMatch(/fuente única[^.;\n]*(?:y|en)\s+(?:la\s+)?calculadora/i);
    }
  });
});

describe('IMP-12 2A D3 · remisiones en la ficha de consulta de cardiogenic-shock', () => {
  it('el documento de referencia y la ficha visible muestran las dos remisiones (pediatric-shock y obstetric-emergencies)', async () => {
    const text = planDocumentText(guideReference('cardiogenic-shock'));
    expect(text).toContain('pediatric-shock');
    expect(text).toContain('obstetric-emergencies');
    expect(text).toContain('En niños, cargar la guía pediatric-shock.');
    expect(text).toContain('Si hay gestación o una causa relacionada con el embarazo, seguir la guía obstétrica obstetric-emergencies.');
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cardiogenic-shock" /></MemoryRouter>);
    const ref = screen.getByTestId('reference-plan-document');
    expect(ref).toHaveTextContent('pediatric-shock');
    expect(ref).toHaveTextContent('obstetric-emergencies');
    expect(ref).toHaveTextContent('En niños, cargar la guía pediatric-shock.');
    expect(ref).toHaveTextContent('Si hay gestación o una causa relacionada con el embarazo, seguir la guía obstétrica obstetric-emergencies.');
  });
});

describe('IMP-12 2A D3 · menor gestante remite a pediatric-shock y obstetric-emergencies en ambas guías', () => {
  const cases: [Key, string[]][] = [['undifferentiated-shock', UNDIFFERENTIATED], ['cardiogenic-shock', CARDIOGENIC]];
  it.each(cases)('%s · todas las ramas remiten a ambas rutas', (key, branches) => {
    const minorPregnant = episode('16', 'Menor de 16 años gestante con shock');
    for (const branch of branches) {
      const plan = build(key, branch, minorPregnant);
      const missing = plan.missing.join(' ');
      expect(missing).toContain('pediatric-shock');
      expect(missing).toContain('obstetric-emergencies');
      expect(plan.actions[0]!.status).toBe('NO INDICADO');
    }
  });
  it('detecta la gestación también en los literales revisados y con exclusiones explícitas no la infiere', () => {
    const fromLiterals = episode('16', 'Episodio ficticio IMP-12 shock', [{ text: 'Paciente embarazada de 16 años', document: 'Historia' }]);
    for (const [key, branches] of cases) {
      for (const branch of branches) {
        const both = build(key, branch, fromLiterals).missing.join(' ');
        expect(both).toContain('pediatric-shock');
        expect(both).toContain('obstetric-emergencies');
        const excluded = build(key, branch, episode('16', 'Menor de 16 años no gestante con shock')).missing.join(' ');
        expect(excluded).toContain('pediatric-shock');
        expect(excluded).not.toContain('obstetric-emergencies');
      }
    }
  });
  it('un menor no gestante conserva el texto exacto previo sin añadir obstetric-emergencies', () => {
    for (const branch of UNDIFFERENTIATED) {
      const missing = build('undifferentiated-shock', branch, episode('9', 'Episodio ficticio IMP-12 shock')).missing.join(' ');
      expect(missing).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. Neonatos y quemados requieren sus vías específicas.');
      expect(missing).not.toContain('obstetric-emergencies');
    }
    for (const branch of CARDIOGENIC) {
      const missing = build('cardiogenic-shock', branch, episode('9', 'Episodio ficticio IMP-12 shock')).missing.join(' ');
      expect(missing).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock.');
      expect(missing).not.toMatch(/Neonatos|quemados/);
      expect(missing).not.toContain('obstetric-emergencies');
    }
  });
});

describe('IMP-12 2A D3 · detección de gestación en menores por texto libre (auditoría)', () => {
  const cases: [Key, string[]][] = [['undifferentiated-shock', UNDIFFERENTIATED], ['cardiogenic-shock', CARDIOGENIC]];
  const missingOf = (text: string) => cases.flatMap(([key, branches]) =>
    branches.map((branch) => build(key, branch, episode('16', text)).missing.join(' ')));
  const exclusions = [
    'niega embarazo', 'niega gestación', 'test de embarazo negativo', 'prueba de embarazo negativa',
    'embarazo negativo', 'descarta embarazo', 'descartado embarazo', 'embarazo descartado',
    'negative pregnancy test', 'denies pregnancy', 'teste de gravidez negativo', 'nega gravidez',
  ];
  it.each(exclusions)('exclusión explícita «%s»: solo pediatric-shock, sin remisión obstétrica', (phrase) => {
    for (const missing of missingOf(`Menor de 16 años con shock. ${phrase}.`)) {
      expect(missing).toContain('pediatric-shock');
      expect(missing).not.toContain('obstetric-emergencies');
    }
  });
  const history = ['embarazo previo', 'antecedente de embarazo', 'historia de embarazo'];
  it.each(history)('antecedente «%s» no es gestación actual: solo pediatric-shock', (phrase) => {
    for (const missing of missingOf(`Menor de 16 años con shock. ${phrase}.`)) {
      expect(missing).toContain('pediatric-shock');
      expect(missing).not.toContain('obstetric-emergencies');
    }
  });
  const ambiguous = ['no se descarta embarazo', 'embarazo no confirmado', 'no consta embarazo'];
  it.each(ambiguous)('texto ambiguo «%s»: remite a ambas guías', (phrase) => {
    for (const missing of missingOf(`Menor de 16 años con shock. ${phrase}.`)) {
      expect(missing).toContain('pediatric-shock');
      expect(missing).toContain('obstetric-emergencies');
    }
  });
});

describe('IMP-12 2A D3 · bolo de 250 mL etiquetado como ejemplo local sin respaldo de guía localizado', () => {
  it('conserva la cifra de 250 mL y la etiqueta una sola vez, en el detalle', () => {
    const label = 'La cifra de 250 mL es un ejemplo local sin respaldo de guía localizado.';
    for (const branch of ['percutaneous', 'surgical']) {
      const choice = guideChoices(branch).find((c) => c.id === 'volume')!;
      expect(choice.line?.dose).toBe('250 mL');
      expect(choice.line?.name).toBe('Cristaloide isotónico');
      expect(choice.detail).toContain(label);
      expect(choice.line?.administration).not.toContain(label);
      expect(choice.line?.condition).not.toContain(label);
      expect([choice.detail, choice.line?.administration, choice.line?.condition].join(' ').split(label)).toHaveLength(2);
    }
  });
  it('la ficha de taponamiento mantiene la cifra y muestra la etiqueta', async () => {
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cardiac-tamponade-pericardial-emergency" /></MemoryRouter>);
    const support = document.querySelectorAll('[data-option-ref="volume"]');
    expect(support).toHaveLength(2);
    for (const item of support) {
      expect(item).toHaveTextContent('Cristaloide isotónico · 250 mL');
      expect(item).toHaveTextContent('La cifra de 250 mL es un ejemplo local sin respaldo de guía localizado.');
    }
  });
});
