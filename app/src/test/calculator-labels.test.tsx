import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs } from '../data';
import i18n, { LANGUAGES, resources } from '../i18n';
import en from '../i18n/locales/en.json';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
type Tree = { [k: string]: string | Tree };
const get = (tree: unknown, key: string): unknown => key.split('.').reduce<unknown>((x, k) => (x as Tree | undefined)?.[k], tree);
const leaves = (tree: unknown, prefix: string): string[] => typeof tree === 'string' ? [prefix] : Object.entries(tree as Tree).flatMap(([k, v]) => leaves(v, `${prefix}.${k}`));
const source = readFileSync(resolve(process.cwd(), 'src/pages/Calculator.tsx'), 'utf8');
/** Every interface key the calculator asks for; template keys expand to all their children in the English file. */
const literal = [...source.matchAll(/\bt\(\s*'([\w.-]+)'/g)].map((m) => m[1]!);
const dynamic = [...source.matchAll(/\bt\(\s*`([\w.-]+)\.\$\{/g)].map((m) => m[1]!).filter((p) => p !== 'calc');
const keys = [...new Set([...literal, 'calc.forward', 'calc.reverse', ...dynamic.flatMap((p) => leaves(get(en, p), p))])];
const drafts = LANGUAGES.filter((l) => l.scope === 'ui_subset').map((l) => l.code);
const at = [{ path: '/calculator', element: <Calculator /> }];

describe('rótulos de la calculadora en los diez idiomas en borrador', () => {
  it('se comprueban las claves literales y las que se componen al vuelo', () => {
    expect(keys.length).toBeGreaterThan(100);
    for (const k of ['calc.steps.weight-multiply', 'drugNames.levosimendan', 'categories.vasoactive-inotrope', 'calc.noWeightTitle', 'titration.note']) expect(keys).toContain(k);
    expect(keys.filter((k) => typeof get(en, k) !== 'string')).toEqual([]);
  });

  it.each(drafts)('%s: ninguna clave recurre al inglés', (code) => {
    expect(keys.filter((k) => typeof get(resources[code]!.translation, k) !== 'string')).toEqual([]);
  });

  it.each(drafts)('%s: en pantalla, con y sin peso, no queda ningún rótulo en inglés', async (code) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=levosimendan', at, code);
    await waitFor(() => expect(document.querySelector('[data-state="draft"]')).not.toBeNull());
    // A text that is also a legitimate one in this language (German 'Start' for Home) is not an English leftover.
    const own = new Set(leaves(resources[code]!.translation, '').map((k) => get(resources[code]!.translation, k.slice(1))));
    const english = keys.filter((k) => !own.has(get(en, k)) && !String(get(en, k)).includes('{{')).map((k) => String(get(en, k)));
    const check = () => {
      const texts = [...document.querySelectorAll('body *')].flatMap((n) => [...n.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE).map((c) => c.textContent!.trim()))
        .concat([...document.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label')!));
      expect(texts.filter((x) => english.includes(x))).toEqual([]);
    };
    expect(screen.getByTestId('needs-weight')).toHaveTextContent(i18n.t('calc.noWeightTitle'));
    check();
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    expect(screen.getByTestId('rate-display')).toHaveTextContent(/^16[.,]8$/);
    check();
    expect(screen.getByTestId('calc-drug').querySelectorAll('option')).toHaveLength(drugs.length);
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
