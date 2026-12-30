import { contextStorageKey, defaultContext } from '../context/reference-context';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { ClinicalText } from '../components/ClinicalText';
import { getDrug } from '../data';
import references from '../i18n/infusionReferences.json';
import i18n, { LANGUAGES } from '../i18n';
import { doseToRate } from '../lib/infusion';
import { renderAt } from './render';

vi.mock('../data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data')>();
  const noCautions = {
    ...actual.getDrug('norepinephrine')!,
    id: 'synthetic-no-cautions',
    name: 'Fármaco sintético sin precauciones',
    cautions: [],
  };
  return {
    ...actual,
    getDrug: (id?: string | null) => id === noCautions.id ? noCautions : actual.getDrug(id),
  };
});

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
const at = [{ path: '/calculator', element: <Calculator /> }];

// Approved owner texts (18/12/2026). Do not paraphrase: they are the visible notice.
const ES = 'Uso fuera de ficha técnica en España (perfusión IV en shock): la ficha de Adrenalina B. Braun 1 mg/mL (CIMA 68552) no recoge ninguna pauta de perfusión intravenosa continua; en Adrenalina Basi 1 mg/mL (CIMA 89175) solo se revisó la sección de indicaciones, que no recoge la perfusión en shock. Su empleo en perfusión vasopresora/inotrópica exige indicación médica expresa, protocolo institucional y monitorización hemodinámica continua. En Portugal y otras jurisdicciones, el estado regulatorio está pendiente de verificación en la ficha técnica local (no extrapolar).';
const PT = 'Utilização fora da indicação aprovada em Espanha (perfusão IV no choque): o RCM de Adrenalina B. Braun 1 mg/mL (CIMA 68552) não inclui qualquer esquema de perfusão intravenosa contínua; em Adrenalina Basi 1 mg/mL (CIMA 89175) apenas foi revista a secção de indicações, que não inclui a perfusão no choque. A sua utilização em perfusão vasopressora/inotrópica requer indicação médica expressa, protocolo institucional e monitorização hemodinâmica contínua. Em Portugal e noutras jurisdições, o estado regulamentar aguarda verificação no RCM local (não extrapolar).';

describe('IMP-12 2A D3 · aviso de adrenalina fuera de ficha en la calculadora', () => {
  it('al seleccionar epinefrina en ES muestra el texto aprobado literal y el título en español', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'es');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'epinephrine' } });
    const cautions = screen.getByTestId('calc-cautions');
    expect(cautions).toHaveTextContent('Precauciones y seguridad');
    expect(cautions.textContent).toContain(ES);
    expect([...cautions.querySelectorAll('[lang="es"]')].map((n) => n.textContent)).toContain(ES);
  });

  it('al seleccionar epinefrina en PT muestra el texto aprobado literal y el título en portugués', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'pt');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'epinephrine' } });
    const cautions = screen.getByTestId('calc-cautions');
    expect(cautions).toHaveTextContent('Precauções e segurança');
    expect(cautions.textContent).toContain(PT);
    expect([...cautions.querySelectorAll('[lang="pt-PT"]')].map((n) => n.textContent)).toContain(PT);
  });

  it('el aviso también aparece al abrir directamente ?drug=epinephrine y al elegirla en el selector de urgencias', async () => {
    await renderAt('/calculator?drug=epinephrine', at, 'es');
    expect(screen.getByTestId('calc-cautions').textContent).toContain(ES);
    cleanup();
    await renderAt('/calculator?drug=norepinephrine', at, 'es');
    const search = screen.getByRole('searchbox', { name: 'Buscar medicación' });
    fireEvent.change(search, { target: { value: 'adrenalina' } });
    const option = screen.getAllByRole('button').find((b) => b.textContent?.includes('Adrenalina') && b.textContent.includes('Perfusiones'));
    expect(option).toBeDefined();
    fireEvent.click(option!);
    expect(screen.getByTestId('calc-cautions').textContent).toContain(ES);
  });

  it('en un idioma con interfaz en borrador muestra el aviso en ese idioma, rotulado como borrador sin revisión médica', async () => {
    await renderAt('/calculator?drug=epinephrine', at, 'fr');
    expect(screen.getByTestId('language-status-notice')).toBeInTheDocument();
    const cautions = screen.getByTestId('calc-cautions');
    await waitFor(() => expect(cautions.textContent).toContain('Hors AMM en Espagne (perfusion IV dans le choc)'));
    expect(cautions.textContent).not.toContain('Off-label in Spain');
    expect(cautions.textContent).not.toContain('Uso fuera de ficha');
    expect(screen.getByTestId('clinical-draft-notice')).toHaveTextContent(/sans relecture médicale|sans révision médicale|brouillon/i);
    expect(cautions.textContent).not.toMatch(/revisi[oó]n cl[ií]nica (?:realizada|humana)|clinically reviewed/i);
  });
});

describe('IMP-12 2A D3 · invariantes numéricos de adrenalina', () => {
  it('conserva rango, concentración y ejemplo trabajado sin cambios', () => {
    const epi = getDrug('epinephrine')!;
    expect(epi.dosing.range).toMatchObject({ min: 0.05, max: 2 });
    expect(epi.dosing.weaning).toBe('After hemodynamic stabilization, wean incrementally. The US label gives as an example a dose decrease every 10 minutes and does not fix a step size or a total duration.');
    expect(epi.preparations.find((p) => p.id === 'epi-4mg-100ml')!.concentration).toMatchObject({ value: 40, unit: 'mcg/mL' });
    expect(epi.preparations.find((p) => p.id === 'epi-8mg-200ml')!.concentration).toMatchObject({ value: 40, unit: 'mcg/mL' });
    expect(epi.workedExamples[0]).toMatchObject({ weightKg: 70, dose: 0.05, expectedMlH: 5.25 });
    expect(epi.reviewStatus).toBe('draft-pending-clinical-review');
  });

  it('fija la conversión previa de adrenalina a 40 microgramos/mL: 5.25, 10.5 y 210 mL/h', () => {
    const concentration = { value: 40, unit: 'mcg/mL' } as const;
    const expected: [number, number][] = [[0.05, 5.25], [0.1, 10.5], [2, 210]];
    for (const [dose, mlPerHour] of expected) {
      const result = doseToRate({ dose, doseUnit: 'mcg/kg/min', concentration, weightKg: 70 });
      expect(result.status).toBe('ok');
      if (result.status === 'ok') expect(result.mlPerHour).toBeCloseTo(mlPerHour, 9);
    }
  });

  it.each([['MX', '.'], ['ES', ',']])('%s · 70 kg a 0.05 microgramos/kg/min con 40 microgramos/mL sigue dando 5.25 mL/h', async (countryCode, sep) => {
    localStorage.setItem(contextStorageKey, JSON.stringify({...defaultContext,mode:'declared',countryCode}));
    try {
    await renderAt('/calculator?drug=epinephrine', at, 'es');
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    fireEvent.change(screen.getByTestId('calc-dose'), { target: { value: '0.05' } });
    expect(screen.getByTestId('rate-display').textContent).toBe(`5${sep}3`);
    const result = screen.getByTestId('calc-result').textContent;
    expect(result).toContain(`5${sep}25 mL/h`);
    expect(result).toContain(`0${sep}05 mcg/kg/min × 70 kg = 3${sep}5 mcg/min`);
    expect(result).toContain(`3${sep}5 mcg/min × 60 min/h = 210 mcg/h`);
    expect(result).toContain(`210 mcg/h ÷ 40 mcg/mL = 5${sep}25 mL/h`);
    } finally { localStorage.removeItem(contextStorageKey); }
  });
});

const ADRENALINE_KEY = 'Off-label in Spain (IV infusion in shock): the label of Adrenalina B. Braun 1 mg/mL (CIMA 68552) contains no continuous intravenous infusion regimen; for Adrenalina Basi 1 mg/mL (CIMA 89175) only the indications section was reviewed, and it does not include infusion in shock. Use as a vasopressor/inotropic infusion requires explicit physician indication, an institutional protocol and continuous hemodynamic monitoring. In Portugal and other jurisdictions the regulatory status is pending verification in the local product label (do not extrapolate).';

// Decisión del propietario del 22/12/2026: la calculadora muestra los textos clínicos en todos los idiomas activos, como
// borrador rotulado. Sustituye la lista cerrada del 18/12/2026, que solo dejaba ver en producción el aviso de adrenalina.
describe('textos clínicos de la calculadora en producción', () => {
  it.each([['es', 'es', ES], ['pt', 'pt-PT', PT]])('%s muestra el literal aprobado del aviso de adrenalina', async (lang, htmlLang, literal) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=epinephrine', at, lang);
    const cautions = screen.getByTestId('calc-cautions');
    expect([...cautions.querySelectorAll(`[lang="${htmlLang}"]`)].map((n) => n.textContent)).toContain(literal);
    expect(screen.queryByTestId('language-status-notice')).not.toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').map((l) => [l.code, l.htmlLang, l.dir] as const))('%s: precauciones en su idioma y dirección, con aviso de borrador y sin inglés no pedido', async (lang, htmlLang, dir) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=epinephrine', at, lang);
    const cautions = screen.getByTestId('calc-cautions');
    const total = getDrug('epinephrine')!.cautions.length;
    await waitFor(() => expect(cautions.querySelectorAll('[data-state="draft"]')).toHaveLength(total));
    const shown = [...cautions.querySelectorAll(`[lang="${htmlLang}"][dir="${dir}"]`)].map((n) => n.textContent ?? '');
    expect(shown).toHaveLength(total);
    expect(cautions.querySelectorAll('[lang="en"]')).toHaveLength(0);
    for (const caution of getDrug('epinephrine')!.cautions) expect(cautions.textContent).not.toContain(caution);
    expect(screen.getByTestId('clinical-draft-notice')).toBeInTheDocument();
  });

  it('el original inglés aparece junto a la traducción solo al pedirlo, y se retira al volver a pulsar', async () => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=epinephrine', at, 'ar');
    const cautions = screen.getByTestId('calc-cautions');
    await waitFor(() => expect(cautions.querySelector('[data-state="draft"]')).not.toBeNull());
    const toggle = screen.getByTestId('clinical-source-toggle');
    fireEvent.click(toggle);
    const sources = [...cautions.querySelectorAll('[lang="en"][dir="ltr"]')].map((n) => n.textContent);
    expect(sources).toEqual(getDrug('epinephrine')!.cautions);
    fireEvent.click(toggle);
    expect(cautions.querySelectorAll('[lang="en"]')).toHaveLength(0);
  });

  it('en árabe, la fórmula y la velocidad conservan el orden de izquierda a derecha', async () => {
    await renderAt('/calculator?drug=epinephrine', at, 'ar');
    expect(screen.getByTestId('needs-weight').querySelector('[dir="ltr"]')?.textContent).toMatch(/^mL\/h = .*الجرعة.*الوزن.*التركيز/);
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    fireEvent.change(screen.getByTestId('calc-dose'), { target: { value: '0.1' } });
    expect(screen.getByTestId('rate-display').closest('[dir="ltr"]')?.textContent).toBe('10.5mL/h');
  });

  it('en inglés se muestra el original, sin aviso de borrador', async () => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=epinephrine', at, 'en');
    expect(screen.getByTestId('calc-cautions').textContent).toContain(ADRENALINE_KEY);
    expect(screen.queryByTestId('clinical-draft-notice')).not.toBeInTheDocument();
  });

  it('un texto sin traducción no se muestra en inglés sin pedirlo: lo dice en el idioma activo y ofrece el original', async () => {
    vi.stubEnv('DEV', false);
    await i18n.changeLanguage('es');
    const { container } = render(<ClinicalText text="Synthetic caution never translated 5 mg" />);
    expect(container.textContent).toContain('Traducción clínica pendiente');
    expect(container.textContent).not.toContain('Synthetic caution');
    fireEvent.click(screen.getByRole('button'));
    expect(container.querySelector('[lang="en"]')).toHaveTextContent('Synthetic caution never translated 5 mg');
  });

  it('una traducción con otra cifra queda bloqueada', async () => {
    const key = 'Maximum 40 micrograms/kg/min.';
    const refs = references as Record<string, string[]>;
    vi.resetModules();
    vi.doMock('../i18n/infusionReferences.json', () => ({ default: { ...refs, [key]: ['Máximo de 4,0 µg/kg/min.', refs[key]![1]!] } }));
    try {
      const fresh = await import('../i18n/infusionTexts');
      expect(fresh.infusionText(key, 'es')).toEqual({ state: 'blocked' });
      expect(fresh.infusionText(key, 'pt').state).toBe('draft');
    } finally { vi.doUnmock('../i18n/infusionReferences.json'); vi.resetModules(); }
  });
});

describe('IMP-12 2A D3 · bloque de precauciones de la calculadora para todos los fármacos', () => {
  it('un fármaco distinto de adrenalina con cautions muestra el bloque con sus precauciones', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'en');
    expect(screen.getByTestId('calc-cautions')).toHaveTextContent('Critical check: 8 mg of tartrate salt contains about 4 mg base');
  });

  it('un fármaco sin cautions no muestra el bloque', async () => {
    await renderAt('/calculator?drug=synthetic-no-cautions', at, 'en');
    expect(screen.queryByTestId('calc-cautions')).not.toBeInTheDocument();
  });
});
