import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs, getDrug } from '../data';
import { CAUTION_FRAGMENTS, CAUTION_GROUPS, groupCautions } from '../lib/cautionGroups';
import i18n, { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
const at = [{ path: '/calculator', element: <Calculator /> }];
const levo = getDrug('levosimendan')!;
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('precauciones del levosimendán por momento de uso', () => {
  it('cada precaución corresponde a un solo fragmento y cada fragmento a una sola precaución', () => {
    const all = CAUTION_GROUPS.flatMap((g) => [...CAUTION_FRAGMENTS.levosimendan![g]]);
    expect(all).toHaveLength(levo.cautions.length);
    for (const c of levo.cautions) expect(all.filter((x) => c.includes(x)), c).toHaveLength(1);
    for (const x of all) expect(levo.cautions.filter((c) => c.includes(x)), x).toHaveLength(1);
  });

  it('una precaución nueva sin grupo se muestra al principio, no se pierde', () => {
    const groups = groupCautions('levosimendan', [...levo.cautions, 'New unmapped caution.'])!;
    expect(groups[0]).toMatchObject({ group: 'before' });
    expect(groups[0]!.cautions).toContain('New unmapped caution.');
  });

  it('solo se agrupa el levosimendán', () => {
    expect(drugs.filter((d) => groupCautions(d.id, d.cautions)).map((d) => d.id)).toEqual(['levosimendan']);
  });

  it('muestra todas las precauciones una sola vez, con los grupos en orden alrededor de los datos y el resultado', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    const page = document.body.textContent!;
    const shown = [...document.querySelectorAll('[data-testid^="caution-group-"] li')].map((n) => n.textContent);
    expect([...shown].sort()).toEqual([...levo.cautions].sort());
    for (const c of levo.cautions) expect(page.split(c), c).toHaveLength(2);
    const order = [screen.getByTestId('calc-contraindications'), screen.getByTestId('caution-group-before'), screen.getByTestId('caution-group-limits'), screen.getByTestId('calc-drug'), screen.getByTestId('calc-result'),
      screen.getByTestId('caution-group-during'), screen.getByTestId('caution-group-after'), screen.getByTestId('caution-group-excipients')];
    for (let i = 1; i < order.length; i++) expect(follows(order[i - 1]!, order[i]!), String(i)).toBe(true);
    expect(document.querySelector('details')?.textContent ?? '').not.toContain(levo.cautions[0]!);
  });

  it.each(drugs.filter((d) => d.id !== 'levosimendan' && d.cautions.length > 0).map((d) => d.id))('%s conserva su lista única', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    expect([...screen.getByTestId('calc-cautions').querySelectorAll('li')].map((n) => n.textContent)).toHaveLength(getDrug(id)!.cautions.length);
    expect(document.querySelector('[data-testid^="caution-group-"]')).toBeNull();
    expect(screen.queryByTestId('calc-cautions-after-result')).not.toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').map((l) => [l.code, l.htmlLang] as const))('%s: títulos y textos en su idioma, sin inglés no pedido', async (lang, htmlLang) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=levosimendan', at, lang);
    const items = () => [...document.querySelectorAll('[data-testid^="caution-group-"] li')];
    expect(items()).toHaveLength(levo.cautions.length);
    await waitFor(() => { for (const li of items()) expect(li.querySelector(`[lang="${htmlLang}"]`)).not.toBeNull(); });
    for (const li of items()) expect(li.querySelector('[lang="en"]')).toBeNull();
    const en = i18n.getFixedT('en');
    for (const g of CAUTION_GROUPS) {
      const title = screen.getByTestId(`caution-group-${g}`).querySelector('h4')!.textContent;
      expect(title).toBe(i18n.t(`drug.cautionGroups.${g}`));
      if (`${lang}:${g}` !== 'fr:excipients') expect(title).not.toBe(en(`drug.cautionGroups.${g}`));
    }
  });
});
