// @vitest-environment node
// Guard: a colour utility that names a semantic token (warn, danger, ok…) must exist in the
// Tailwind theme. Tailwind silently drops unknown classes, so `text-warning` rendered safety
// notices in the default text colour (Work 7677565564, 13/12/2026).
import postcss from 'postcss';
import tailwindcss, { type Config } from 'tailwindcss';
import { describe, expect, it } from 'vitest';

const config = Object.values(import.meta.glob<Config>('../../tailwind.config.js', { eager: true, import: 'default' }))[0];
const files = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], { eager: true, query: '?raw', import: 'default' });
const PREFIX = '(?:text|bg|border(?:-[trblxy])?|ring|outline|divide|from|via|to|fill|stroke|decoration|accent|caret|placeholder)';
const SEMANTIC = ['warn', 'danger', 'ok'];
const SEMANTIC_RE = new RegExp(`(?<![\\w-])(${PREFIX}-(?:${SEMANTIC.join('|')})[a-z-]*)(\\/\\d+)?(?![\\w-])`, 'g');

function usedSemanticClasses(): Map<string, string[]> {
  const used = new Map<string, string[]>();
  for (const [file, text] of Object.entries(files)) {
    for (const m of text.matchAll(SEMANTIC_RE)) {
      const cls = m[1] + (m[2] ?? '');
      used.set(cls, [...(used.get(cls) ?? []), file]);
    }
  }
  return used;
}

async function generated(classes: string[]): Promise<string> {
  const result = await postcss([
    tailwindcss({ ...config, content: [{ raw: classes.join(' '), extension: 'html' }] }),
  ]).process('@tailwind utilities;', { from: undefined });
  return result.css;
}

const escape = (cls: string) => cls.replace(/\//g, '\\/');

describe('Tailwind semantic colour tokens', () => {
  it('every semantic colour utility used in the app generates CSS', async () => {
    expect(Object.keys(files).length).toBeGreaterThan(100);
    const used = usedSemanticClasses();
    expect(used.size).toBeGreaterThan(0);
    const css = await generated([...used.keys()]);
    const missing = [...used].filter(([cls]) => !css.includes(`.${escape(cls)}`)).map(([cls, where]) => `${cls} (${[...new Set(where)].join(', ')})`);
    expect(missing).toEqual([]);
  });

  it('negative control: the undefined `warning` token produces no CSS, `warn` does', async () => {
    const css = await generated(['text-warning', 'border-warning/50', 'bg-warning/10', 'text-warn', 'border-warn/50', 'bg-warn/10']);
    expect(css).not.toMatch(/\.(text|border|bg)-warning/);
    for (const cls of ['text-warn', 'border-warn/50', 'bg-warn/10']) expect(css).toContain(`.${escape(cls)}`);
  });

  it('the scanner detects `warning` utilities (fails if the defect is reintroduced)', () => {
    const sample = '<p className="text-sm text-warning">x</p><div className="border border-warning/50 bg-warning/10" />';
    const found = [...sample.matchAll(SEMANTIC_RE)].map((m) => m[1] + (m[2] ?? ''));
    expect(found).toEqual(['text-warning', 'border-warning/50', 'bg-warning/10']);
  });
});
