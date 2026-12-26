import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDrug } from '../data';
import { LANGUAGES } from '../i18n';
import Calculator from '../pages/Calculator';
import DrugDetail from '../pages/DrugDetail';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
const at = [{ path: '/calculator', element: <Calculator /> }];
const type = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });
const mode = () => screen.getAllByRole('radio').find((r) => (r as HTMLInputElement).name === 'calc-direction' && (r as HTMLInputElement).checked) as HTMLInputElement;
const reverse = () => fireEvent.click(screen.getByText('mL/h → dose'));

describe('calculadora · modo de cálculo al cambiar de fármaco', () => {
  it.each([false, true])('vuelve a dosis → mL/h, con la dosis y el campo del fármaco nuevo (dentro de otra pantalla: %s)', async (embedded) => {
    await renderAt('/calculator?drug=levosimendan', [{ path: '/calculator', element: <Calculator embedded={embedded} initial={{ drug: 'levosimendan' }} /> }], 'en');
    type('calc-weight', '70');
    reverse();
    type('calc-rate', '16.8');
    expect(mode().value).toBe('reverse');
    type('calc-drug', 'dopamine');
    expect(mode().value).toBe('forward');
    expect(screen.queryByTestId('calc-rate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dose-display')).not.toBeInTheDocument();
    expect(screen.getByTestId('calc-weight')).toHaveValue('70');
    reverse();
    expect(screen.getByTestId('calc-rate')).toHaveValue('');
    fireEvent.click(screen.getByText('Dose → mL/h'));
    const typed = (screen.getByTestId('calc-dose') as HTMLInputElement).value;
    cleanup();
    await renderAt('/calculator?drug=dopamine', at, 'en');
    expect(typed).not.toBe('');
    expect(typed).toBe((screen.getByTestId('calc-dose') as HTMLInputElement).value);
  });

  it('cambiar solo la preparación conserva el modo y la velocidad escrita', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    reverse();
    type('calc-rate', '16.8');
    fireEvent.click(screen.getByText('Alternative'));
    expect(mode().value).toBe('reverse');
    expect(screen.getByTestId('calc-rate')).toHaveValue('16.8');
  });
});

/** Expected title, written out. */
const TITLES: Record<string, string> = {
  en: 'Loading dose · ICU', es: 'Dosis de carga · UCI', pt: 'Dose de carga · UCI', zh: '负荷剂量 · ICU', fr: 'Dose de charge · réanimation',
  de: 'Aufsättigungsdosis · Intensivstation', it: 'Dose di carico · terapia intensiva', ru: 'Нагрузочная доза · ОРИТ', ja: '負荷量 · ICU',
  ko: '부하 용량 · 중환자실', hi: 'लोडिंग खुराक · आईसीयू', tr: 'Yükleme dozu · YBÜ', id: 'Dosis muat · ICU', ar: 'جرعة التحميل · العناية المركزة',
};
describe('midazolam · título de la dosis de carga', () => {
  it.each(LANGUAGES.map((l) => l.code))('%s: nombra la UCI en su idioma', async (lang) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=midazolam', at, lang);
    expect(screen.getByText(TITLES[lang]!)).toBeInTheDocument();
  });
  it('los demás fármacos con dosis de carga conservan su título', async () => {
    await renderAt('/calculator?drug=milrinone', at, 'en');
    expect(document.getElementById('bolus-title')).not.toBeNull();
    expect(document.getElementById('bolus-title')).not.toHaveTextContent('ICU');
  });
  // Midazolam has no loading example in the source today: a neutral one is lent to the page for the test only.
  it.each(LANGUAGES.map((l) => l.code))('%s: la ficha del fármaco usa el mismo título si hay un ejemplo de carga', async (lang) => {
    const midazolam = getDrug('midazolam')!;
    const own = midazolam.bolusExamples;
    midazolam.bolusExamples = [{ ...getDrug('levosimendan')!.bolusExamples[0]!, text: 'TEST' }];
    try {
      await renderAt('/drugs/midazolam', [{ path: '/drugs/:id', element: <DrugDetail /> }], lang);
      expect(screen.getByText(TITLES[lang]!)).toBeInTheDocument();
    } finally { midazolam.bolusExamples = own; }
  });
});
