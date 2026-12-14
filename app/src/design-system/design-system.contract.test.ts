// @vitest-environment node
/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck — reads the sources from disk (node:fs), as the other file-based tests of the repository do.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEMES } from './themes';

/**
 * Contract of the design system. These checks keep three promises:
 *  1. A theme is token values: it cannot touch alert colours, state markers or print.
 *  2. Alerts and text stay legible under every theme, light and dark (WCAG AA computed from the tokens).
 *  3. The clinical engine and the functional state do not depend on the presentation layer.
 */
const SRC = join(process.cwd(), 'src');
const DS = join(SRC, 'design-system');
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
const text = (path) => readFileSync(path, 'utf8');
/** Sources as text. Keys are paths relative to this folder ('./…' design system, '../…' rest of src). */
const DS_CSS = Object.fromEntries(walk(DS).filter((path) => path.endsWith('.css')).map((path) => [`./${relative(DS, path)}`, text(path)]));
const SOURCES = Object.fromEntries(walk(SRC).filter((path) => /\.(ts|tsx)$/.test(path)).map((path) => [`../${relative(SRC, path)}`, text(path)]));
const APP_CSS = text(join(SRC, 'index.css'));
const read = (path: string): string => DS_CSS[path] ?? SOURCES[path] ?? '';
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const cssFiles = Object.keys(DS_CSS).filter((path) => path !== './index.css');
const managed = THEMES.filter((theme) => theme.managed).map((theme) => theme.id);

const FIXED_COLOURS = ['--c-danger', '--c-warn', '--c-warn-bg', '--c-ok', '--c-vaso', '--c-sed', '--c-brand'];
const THEMEABLE_COLOURS = ['--c-bg', '--c-surface', '--c-surface-2', '--c-border', '--c-fg', '--c-muted', '--c-primary', '--c-primary-fg'];
const assigned = (css: string) => [...stripComments(css).matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]);
const contract = read('./tokens/contract.css');
const contractTokens = new Set(assigned(contract));
const isFixedDesignToken = (token: string) => /^--ds-(mark|alert|state)-/.test(token);

/** Declarations of the first block whose selector list matches `selector` exactly (comments removed). */
function block(css: string, selector: RegExp): Record<string, string> {
  const match = stripComments(css).match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`));
  const out: Record<string, string> = {};
  for (const declaration of (match?.[1] ?? '').split(';')) {
    const at = declaration.indexOf(':');
    if (at > 0) out[declaration.slice(0, at).trim()] = declaration.slice(at + 1).trim();
  }
  return out;
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const appCss = APP_CSS;
const base = { light: block(appCss, /:root/), dark: block(appCss, /\.dark/) };
function tokens(id: string, mode: 'light' | 'dark'): Record<string, string> {
  const css = read(`./themes/${id}.css`);
  const light = block(css, new RegExp(`\\[data-ds='${id}'\\]`));
  const dark = block(css, new RegExp(escape(`.dark[data-ds='${id}'],`) + '\\s*' + escape(`.dark [data-ds='${id}']`)));
  const defaults = block(contract, /\[data-ds\]/);
  return mode === 'light' ? { ...base.light, ...defaults, ...light } : { ...base.light, ...base.dark, ...defaults, ...light, ...dark };
}
function rgb(set: Record<string, string>, name: string): number[] {
  let value: string | undefined = set[name];
  for (let hop = 0; hop < 5 && value?.startsWith('var('); hop += 1) value = set[value.slice(4, -1).trim()];
  const parts = (value ?? '').split(/\s+/).map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) throw new Error(`${name} is not an RGB triplet: ${value}`);
  return parts;
}
const WEIGHTS = [0.2126, 0.7152, 0.0722];
const luminance = (c: number[]) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * (WEIGHTS[i] ?? 0), 0);
function ratio(a: number[], b: number[]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('design system · token contract', () => {
  it('has one token file per managed theme, loaded by the index', () => {
    const index = read('./index.css');
    for (const id of managed) expect(index, id).toContain(`@import './themes/${id}.css';`);
  });

  it('never assigns the fixed safety colours', () => {
    for (const file of cssFiles) {
      const hits = assigned(read(file)).filter((token) => FIXED_COLOURS.includes(token));
      expect(hits, file).toEqual([]);
    }
  });

  it('lets no theme redefine state markers or alert shape', () => {
    for (const file of cssFiles.filter((path) => path.startsWith('./themes/'))) {
      expect(assigned(read(file)).filter(isFixedDesignToken), file).toEqual([]);
    }
  });

  it('lets themes assign only tokens of the contract', () => {
    const allowed = new Set([...contractTokens, ...THEMEABLE_COLOURS]);
    for (const file of cssFiles.filter((path) => path.startsWith('./themes/'))) {
      expect(assigned(read(file)).filter((token) => !allowed.has(token)), file).toEqual([]);
    }
  });

  it('gives every managed theme the eight themeable colours in light and dark', () => {
    for (const id of managed) {
      const css = read(`./themes/${id}.css`);
      const dark = block(css, new RegExp(escape(`.dark[data-ds='${id}'],`) + '\\s*' + escape(`.dark [data-ds='${id}']`)));
      const light = block(css, new RegExp(`\\[data-ds='${id}'\\]`));
      for (const token of THEMEABLE_COLOURS) {
        expect(light[token], `${id} light ${token}`).toBeTruthy();
        expect(dark[token], `${id} dark ${token}`).toBeTruthy();
      }
    }
  });

  it('uses only tokens that the contract or src/index.css declare', () => {
    const known = new Set([...contractTokens, ...THEMEABLE_COLOURS, ...FIXED_COLOURS, '--i', '--ds-header-h']); // --i: index set inline by PulsoScene; --ds-header-h: optional, may be exposed by the shell
    for (const file of cssFiles) {
      const used = [...stripComments(read(file)).matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]);
      // A screen composition may declare layout variables of its own; themes and recipes may not.
      const local = new Set(file.startsWith('./compositions/') ? assigned(read(file)) : []);
      expect([...new Set(used.filter((token) => !known.has(token) && !local.has(token)))], file).toEqual([]);
    }
  });
});

describe('design system · scope', () => {
  it('has no print rule and keeps every rule inside @media screen under [data-ds]', () => {
    for (const file of cssFiles) {
      const css = stripComments(read(file)).replace(/@font-face\s*\{[^}]*\}/g, '').trim();
      expect(css, file).not.toMatch(/@media[^{]*print/);
      let depth = 0;
      let prelude = '';
      const stack: string[] = [];
      const unscoped: string[] = [];
      for (const char of css) {
        if (char === '{') {
          const head = prelude.trim();
          const insideKeyframes = stack.some((item) => item.startsWith('@keyframes'));
          if (depth === 0 && !/^@media screen\b/.test(head) && !head.startsWith('@keyframes')) unscoped.push(`top level: ${head.slice(0, 60)}`);
          if (depth >= 1 && !head.startsWith('@') && !insideKeyframes && !head.includes('[data-ds')) unscoped.push(head.slice(0, 80));
          stack.push(head);
          depth += 1;
          prelude = '';
        } else if (char === '}') {
          stack.pop();
          depth -= 1;
          prelude = '';
        } else if (char === ';') prelude = '';
        else prelude += char;
      }
      expect(depth, file).toBe(0);
      expect(unscoped, file).toEqual([]);
    }
  });
});

describe('design system · legibility of text and alerts under every theme (WCAG AA from tokens)', () => {
  const pairs: [string, string, number][] = [
    ['--c-fg', '--c-bg', 4.5], ['--c-fg', '--c-surface', 4.5], ['--c-fg', '--c-surface-2', 4.5],
    ['--c-muted', '--c-bg', 4.5], ['--c-muted', '--c-surface', 4.5], ['--c-muted', '--c-surface-2', 4.5],
    ['--c-primary-fg', '--c-primary', 4.5], ['--c-primary', '--c-surface', 4.5], ['--c-primary', '--c-bg', 4.5],
    ['--ds-control-border', '--c-surface', 3], ['--ds-control-border', '--c-bg', 3], ['--ds-focus-color', '--c-bg', 3],
    // Fixed safety colours against the surfaces of each theme
    ['--c-danger', '--c-surface', 4.5], ['--c-danger', '--c-surface-2', 4.5], ['--c-danger', '--c-bg', 4.5],
    // «ok» text on surface, page and surface-2 (Work #177: 4.430041 classic / 4.447853 minimal / 4.232487 dense, light).
    ['--c-ok', '--c-surface', 4.5], ['--c-ok', '--c-bg', 4.5], ['--c-ok', '--c-surface-2', 4.5],
    ['--c-warn', '--c-warn-bg', 4.5], ['--c-warn', '--c-surface', 4.5],
  ];
  for (const id of managed) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${id} · ${mode}`, () => {
        const set = tokens(id, mode);
        const failures = pairs
          .map(([fg, bg, min]) => ({ pair: `${fg} on ${bg}`, value: ratio(rgb(set, fg), rgb(set, bg)), min }))
          .filter((item) => item.value < item.min);
        expect(failures).toEqual([]);
      });
    }
  }
});

describe('design system · the clinical engine does not depend on presentation', () => {
  it('is imported only by the shell and by the screens that host a composition slot or the selector', () => {
    const importers = Object.keys(SOURCES)
      .filter((path) => !path.startsWith('../design-system/'))
      .filter((path) => /(from|import)\s+['"][^'"]*design-system\//.test(read(path)))
      .map((path) => path.replace('../', ''))
      .sort();
    expect(importers).toEqual(['components/Layout.tsx', 'pages/Home.tsx', 'pages/Settings.tsx']);
  });

  it('keeps the presentation layer away from engine, data and state, except for the preview', () => {
    const offenders = Object.keys(SOURCES)
      .filter((path) => path.startsWith('../design-system/') && !path.includes('/preview/') && !path.endsWith('.test.tsx'))
      .filter((path) => /from\s+['"](\.\.\/)+(lib|data|state|clinical-note|treatment-plans|pediatrics)\//.test(read(path)));
    expect(offenders).toEqual([]);
  });
});
