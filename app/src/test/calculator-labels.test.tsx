import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs } from '../data';
import i18n, { LANGUAGES, resources } from '../i18n';
import en from '../i18n/locales/en.json';
import sameAsEnglish from '../i18n/locales/same-as-english.json';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
type Tree = { [k: string]: string | Tree };
const get = (tree: unknown, key: string): unknown => key.split('.').reduce<unknown>((x, k) => (x as Tree | undefined)?.[k], tree);
const leaves = (tree: unknown, prefix: string): string[] => typeof tree === 'string' ? [prefix] : Object.entries(tree as Tree).flatMap(([k, v]) => leaves(v, `${prefix}.${k}`));
const source = readFileSync(resolve(process.cwd(), 'src/pages/Calculator.tsx'), 'utf8');
/** Every interface key the calculator asks for; template keys expand to all their children in the English file. */
const literal = [...source.matchAll(/'([a-zA-Z]+(?:\.[\w-]+)+)'/g)].map((m) => m[1]!).filter((k) => typeof get(en, k) === 'string');
const dynamic = [...source.matchAll(/\bt\(\s*`([\w.-]+)\.\$\{/g)].map((m) => m[1]!).filter((p) => p !== 'calc');
const keys = [...new Set([...literal, 'calc.forward', 'calc.reverse', ...dynamic.flatMap((p) => leaves(get(en, p), p))])];
const drafts = LANGUAGES.filter((l) => l.scope === 'ui_subset').map((l) => l.code);
const at = [{ path: '/calculator', element: <Calculator /> }];

describe('rótulos de la calculadora en los diez idiomas en borrador', () => {
  it('se comprueban las claves literales y las que se componen al vuelo', () => {
    expect(keys.length).toBeGreaterThan(100);
    for (const k of ['calc.steps.weight-multiply', 'drugNames.levosimendan', 'categories.vasoactive-inotrope', 'calc.noWeightTitle', 'titration.note']) expect(keys).toContain(k);
    // Clinical plausibility alerts, chosen with a condition inside t(...).
    for (const k of ['highStrong', 'highWarn', 'lowStrong', 'lowWarn', 'bolusHighStrong', 'bolusHighWarn', 'bolusLowStrong', 'bolusLowWarn']) expect(keys).toContain(`calc.plaus.${k}`);
    expect([...source.matchAll(/\bt\(\s*'([\w.-]+)'/g)].map((m) => m[1]!).filter((k) => !keys.includes(k))).toEqual([]);
  });

  it.each(drafts)('%s: ninguna clave falta, está vacía o repite el inglés, salvo las grafías iguales ya declaradas', (code) => {
    const text = (k: string) => get(resources[code]!.translation, k);
    expect(keys.filter((k) => typeof text(k) !== 'string' || !(text(k) as string).trim())).toEqual([]);
    expect(keys.filter((k) => text(k) === get(en, k) && !sameAsEnglish.includes(`${code}:${k}`))).toEqual([]);
  });

  it.each(drafts)('%s: en pantalla no queda ningún rótulo en inglés: sin peso, con peso, cálculo inverso, concentración propia y dosis fija', async (code) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=levosimendan', at, code);
    await waitFor(() => expect(document.querySelector('[data-state="draft"]')).not.toBeNull());
    // Texts of the calculator keys that this language writes differently. One English word may be the right word for another key
    // (German 'Start' for Home), so only the calculator itself is read, not the page frame.
    const english = keys.filter((k) => get(en, k) !== i18n.t(k) && !String(get(en, k)).includes('{{')).map((k) => String(get(en, k)));
    const legitimate = keys.map((k) => i18n.t(k));
    const root = screen.getByTestId('calc-contraindications').parentElement!;
    const check = (state: string) => {
      const texts = [...root.querySelectorAll('*')].flatMap((n) => [...n.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE).map((c) => c.textContent!))
        .concat([...root.querySelectorAll('[aria-label], [title], [placeholder], [label]')].flatMap((n) => ['aria-label', 'title', 'placeholder', 'label'].map((a) => n.getAttribute(a) ?? '')))
        .map((x) => x.trim().replace(/[:(]+$/, '').trim());
      expect(texts.length, state).toBeGreaterThan(50);
      expect(texts.filter((x) => english.includes(x) && !legitimate.includes(x)), state).toEqual([]);
    };
    const press = (key: string) => fireEvent.click(screen.getByText(i18n.t(key).replace('\u200f', ''), { exact: false, selector: 'button, button *, label, label *' }));
    expect(screen.getByTestId('needs-weight')).toHaveTextContent(i18n.t('calc.noWeightTitle'));
    check('sin peso');
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    expect(screen.getByTestId('rate-display')).toHaveTextContent(/^16[.,]8$/);
    expect(screen.getByTestId('titration-table')).toBeInTheDocument();
    check('con peso, carga y tabla');
    press('calc.reverse');
    check('inverso, sin velocidad');
    fireEvent.change(screen.getByTestId('calc-rate'), { target: { value: '16.8' } });
    expect(screen.getByTestId('dose-display')).toHaveTextContent(/^0[.,]1$/);
    check('inverso');
    press('calc.custom');
    expect(screen.getByTestId('custom-amount')).toBeInTheDocument();
    check('concentración propia');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'vasopressin' } });
    expect(root.textContent).toContain(i18n.t('calc.weightNotNeeded'));
    check('dosis fija');
  });

  it('árabe: las flechas siguen el sentido de lectura y cada cifra queda aislada junto a su unidad', async () => {
    const ar = resources.ar!.translation;
    for (const k of ['calc.forward', 'calc.reverse', 'calc.steps.per-min-to-per-hour', 'calc.viewMonograph']) {
      expect(String(get(ar, k)), k).toContain('←');
      expect(String(get(ar, k)), k).not.toContain('→');
    }
    // Starts with a right-to-left mark: without it the browser lays the label out left to right and both buttons look the same.
    expect(get(ar, 'calc.reverse')).toBe('\u200fmL/h ← الجرعة');
    await renderAt('/calculator?drug=levosimendan', at, 'ar');
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    const isolated = [...document.querySelectorAll('bdi[dir="ltr"]')].map((n) => n.textContent!.replace(/\s+/g, ' ').trim());
    expect(isolated).toEqual(expect.arrayContaining(['0.1 mcg/kg/min', '0.05–0.2 mcg/kg/min', '16.8 mL/h · 0.1 mcg/kg/min · 70 kg']));
  });
});
