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
const REMINDER = 'Si puede haber gestación, confirmar con test de embarazo y, si es positivo, seguir también la guía obstétrica.';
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
  it('un menor no gestante conserva el texto exacto previo delante y añade el recordatorio fijo sin añadir obstetric-emergencies', () => {
    for (const branch of UNDIFFERENTIATED) {
      const missing = build('undifferentiated-shock', branch, episode('9', 'Episodio ficticio IMP-12 shock')).missing.join(' ');
      expect(missing).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. Neonatos y quemados requieren sus vías específicas. ' + REMINDER);
      expect(missing).not.toContain('obstetric-emergencies');
    }
    for (const branch of CARDIOGENIC) {
      const missing = build('cardiogenic-shock', branch, episode('9', 'Episodio ficticio IMP-12 shock')).missing.join(' ');
      expect(missing).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. ' + REMINDER);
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

describe('IMP-12 2A D3 · COR2 · detección de gestación en menor de 16 años · 18 casos', () => {
  type Expected = 'solo pediatric-shock' | 'ambas';
  const guides: [Key, string[]][] = [['undifferentiated-shock', UNDIFFERENTIATED], ['cardiogenic-shock', CARDIOGENIC]];
  const missingOf = (text: string, inLiterals = false) => guides.flatMap(([key, branches]) =>
    branches.map((branch) => build(key, branch, inLiterals
      ? episode('15', 'Episodio ficticio IMP-12 shock', [{ text, document: 'Historia' }])
      : episode('15', text)).missing.join(' ')));
  const expectCase = (text: string, expected: Expected, inLiterals = false) => {
    for (const missing of missingOf(text, inLiterals)) {
      expect(missing).toContain('pediatric-shock');
      if (expected === 'ambas') expect(missing).toContain('obstetric-emergencies');
      else expect(missing).not.toContain('obstetric-emergencies');
    }
  };
  const cases: [string, Expected][] = [
    ['niega embarazo', 'solo pediatric-shock'],
    ['test de embarazo negativo', 'solo pediatric-shock'],
    ['no gestante', 'solo pediatric-shock'],
    ['embarazo descartado', 'solo pediatric-shock'],
    ['embarazo previo', 'solo pediatric-shock'],
    ['embarazo ectopico hace 2 anos', 'solo pediatric-shock'],
    ['embarazada', 'ambas'],
    ['embarazo previo, actualmente gestante', 'ambas'],
    ['no se descarta embarazo', 'ambas'],
    ['sospecha de embarazo, test de embarazo negativo hace un mes', 'ambas'],
    ['test de embarazo negativo. Sospecha de embarazo', 'ambas'],
    ['puerperio', 'ambas'],
    ['posparto de 5 dias', 'ambas'],
    ['no descarta embarazo', 'ambas'],
    ['no ha descartado embarazo', 'ambas'],
    ['no embarazada pero puerpera', 'ambas'],
    ['gestante de 20 semanas, niega embarazo previo', 'ambas'],
    ['descarta embarazo', 'solo pediatric-shock'],
    ['retraso menstrual, niega embarazo', 'solo pediatric-shock'],
    ['', 'solo pediatric-shock'],
  ];
  it.each(cases)('caseText «%s» -> %s', (phrase, expected) => {
    expectCase(phrase ? `Menor de 16 años con shock. ${phrase}.` : 'Menor de 16 años con shock.', expected);
  });
  const literalCases: [string, Expected][] = [
    ['puerperio', 'ambas'],
    ['posparto de 5 dias', 'ambas'],
    ['retraso menstrual, niega embarazo', 'solo pediatric-shock'],
  ];
  it.each(literalCases)('reviewLiterals «%s» -> %s', (phrase, expected) => {
    expectCase(`Menor de 16 años con shock. ${phrase}.`, expected, true);
  });
});

describe('IMP-12 2A D3 · COR2 · recordatorio fijo en bloqueos de menor de 18 años', () => {
  const guides: [Key, string[]][] = [['undifferentiated-shock', UNDIFFERENTIATED], ['cardiogenic-shock', CARDIOGENIC]];
  it.each(guides)('%s · todas las ramas de un menor (gestante o no) llevan el literal al final', (key, branches) => {
    for (const branch of branches) {
      for (const text of ['Menor de 15 años con shock.', 'Menor de 15 años con shock. gestante']) {
        const missing = build(key, branch, episode('15', text)).missing.join(' ');
        expect(missing).toContain(REMINDER);
        expect(missing.endsWith(' ' + REMINDER)).toBe(true);
        expect(missing).toContain('pediatric-shock');
        if (text.includes('gestante')) {
          expect(missing).toContain('Menor gestante');
          expect(missing).toContain('obstetric-emergencies');
        } else {
          expect(missing).not.toContain('obstetric-emergencies');
        }
      }
    }
  });
  it('no añade el recordatorio a otra guía', () => {
    for (const key of guideKeys.filter((k) => k !== 'undifferentiated-shock' && k !== 'cardiogenic-shock')) {
      const branch = guideBranches(key)[0]!;
      const plan = buildGuideCase(key, branch.id, yes(branch.checks), episode('9', 'Menor de 9 años con shock'));
      expect(plan.missing.join(' ')).not.toContain(REMINDER);
    }
  });
  it('no añade el recordatorio a un adulto', () => {
    for (const [key, branches] of guides) {
      for (const branch of branches) {
        const missing = build(key, branch, episode('40', 'Adulto con shock')).missing.join(' ');
        expect(missing).not.toContain(REMINDER);
        expect(missing).not.toContain('Fuera del alcance de adulto.');
      }
    }
  });
});

describe('IMP-12 2A D3 · puente de taponamiento: la cifra de 250 mL se conserva y no hereda el rótulo del bolo de prueba cardiogénico', () => {
  // La decisión del propietario de 2026-12-18 ("ejemplo local sin respaldo de guía localizado") se refiere al bolo de
  // prueba de cardiogenic-shock (ESC HF 2026, ACC 2025, ESICM 2014). No se ha contrastado ninguna fuente para la cifra
  // del puente de taponamiento, así que ese rótulo no puede trasladarse a esta patología.
  const label = 'ejemplo local sin respaldo de guía localizado';
  it('conserva la cifra y no afirma nada sobre su respaldo', () => {
    for (const branch of ['percutaneous', 'surgical']) {
      const choice = guideChoices(branch).find((c) => c.id === 'volume')!;
      expect(choice.line?.dose).toBe('250 mL');
      expect(choice.line?.name).toBe('Cristaloide isotónico');
      expect([choice.detail, choice.line?.administration, choice.line?.condition].join(' ')).not.toContain(label);
    }
  });
  it('la ficha de taponamiento mantiene la cifra sin el rótulo', async () => {
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cardiac-tamponade-pericardial-emergency" /></MemoryRouter>);
    const support = document.querySelectorAll('[data-option-ref="volume"]');
    expect(support).toHaveLength(2);
    for (const item of support) {
      expect(item).toHaveTextContent('Cristaloide isotónico · 250 mL');
      expect(item).not.toHaveTextContent(label);
    }
  });
});
