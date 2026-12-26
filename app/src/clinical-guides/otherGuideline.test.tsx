import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { canonicalGuides, getCanonicalGuide, type CanonicalGuide } from './canonical';
import copyTable from './guideLanguageCopy.json';
import { blockHash, canonicalBlocks, translationCatalog, translationCatalogReady } from './guideLanguage';
import { guidelineGroup } from './guidelineGroups';
import { ActiveLanguageTreatment } from './ActiveLanguageTreatment';
import { GuideReader } from './GuideReader';

const ID = 'pediatric-dka';
const dka = getCanonicalGuide(ID)!;
const blocks = canonicalBlocks(dka.sectionBody);
const group = guidelineGroup(ID, blocks)!;
const plain = (text: string) => text.replaceAll('**', '').replaceAll('`', '').replace(/\s+/g, ' ').trim();
const copy = (lang: string) => (copyTable as Record<string, (typeof copyTable)['es']>)[lang]!;
const label = (text: string) => text.replace('{{guideline}}', 'NICE NG18').replace('{{selected}}', 'ISPAD 2026');
const ui = (lang: string, guide: CanonicalGuide = dka) => <MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide} lang={lang} /></I18nextProvider></MemoryRouter>;
const rowTexts = (list: HTMLElement) => within(list).getAllByRole('listitem', { hidden: true }).map((item) => plain(item.textContent ?? ''));

beforeAll(() => translationCatalogReady);
afterEach(cleanup);

describe('guidelineGroup · which canonical blocks belong to the guideline that was not selected', () => {
  it('pediatric-dka · NG18 is its heading and 3L-DK01 to DK05, and nothing of NG18 is left outside', () => {
    expect(blocks.slice(group.start, group.end).map((b) => /3L-DK\d+/.exec(b)?.[0] ?? 'heading')).toEqual(['heading', '3L-DK01', '3L-DK02', '3L-DK03', '3L-DK04', '3L-DK05']);
    const selected = [...blocks.slice(0, group.start), ...blocks.slice(group.end)];
    expect(selected).toHaveLength(blocks.length - 6);
    expect(selected.filter((b) => /NG18|3L-DK/.test(b))).toEqual([]);
    expect(selected[0]).toContain('ISPAD');
  });

  it('no other guide is regrouped', () => {
    expect(canonicalGuides.filter((g) => guidelineGroup(g.id, canonicalBlocks(g.sectionBody))).map((g) => g.id)).toEqual([ID]);
  });

  it.each([
    ['the heading is reworded', (b: string[]) => b.map((x) => x.replace('Other guideline position (not selected over ISPAD 2026 above)', 'NICE position'))],
    ['the heading is repeated', (b: string[]) => [...b, b[group.start]!]],
    ['a row is moved away from its heading', (b: string[]) => [b[group.end - 1]!, ...b.slice(0, group.end - 1), ...b.slice(group.end)]],
    ['the rows are gone', (b: string[]) => b.slice(0, group.start + 1)],
  ])('folds nothing when %s', (_, change) => {
    expect(guidelineGroup(ID, change([...blocks]))).toBeNull();
  });
});

describe('pediatric-dka · NICE NG18 apart from ISPAD 2026 and folded', () => {
  it.each(['es', 'pt'])('%s · the selected list has no NG18 row; NG18 is folded, complete and in order', (lang) => {
    render(ui(lang));
    const treatment = screen.getByTestId('guide-locale-treatment');
    const translated = translationCatalog[ID]!.locales[lang]!.blocks.map((b) => plain(b.text));
    expect(rowTexts(within(treatment).getByTestId('guide-locale-blocks'))).toEqual([...translated.slice(0, group.start), ...translated.slice(group.end)]);
    expect(rowTexts(within(treatment).getByTestId('guide-locale-other-blocks'))).toEqual(translated.slice(group.start, group.end));
    const box = within(treatment).getByTestId('other-guideline');
    expect(within(treatment).getByTestId('guide-locale-blocks').contains(box)).toBe(false);
    // Name and warning in view while folded, and printed.
    const heading = within(box).getByRole('heading');
    expect(heading).toHaveTextContent(label(copy(lang).otherGuideline));
    expect(heading.closest('.no-print, .hidden')).toBeNull();
    const toggle = within(box).getByTestId('other-guideline-toggle');
    const content = within(box).getByTestId('other-guideline-content');
    expect(toggle).toHaveAttribute('aria-controls', content.id);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent(label(copy(lang).showOther));
    // Folded only on screen: paper always carries it.
    expect(content).toHaveClass('hidden', 'print:block');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent(label(copy(lang).hideOther));
    expect(content).not.toHaveClass('hidden');
    fireEvent.click(toggle);
    expect(content).toHaveClass('hidden');
  });

  it('English · the canonical text keeps every block word for word, with NG18 folded apart', () => {
    const { container } = render(ui('en'));
    const body = container.querySelector('.canonical-body')!;
    const box = within(body as HTMLElement).getByTestId('other-guideline');
    const folded = [...box.querySelectorAll('[data-testid="other-guideline-content"] p')].map((p) => plain(p.textContent!));
    expect(folded).toEqual(blocks.slice(group.start, group.end).map(plain));
    const section = box.parentElement!;
    expect([...section.querySelectorAll(':scope > p')].map((p) => plain(p.textContent!))).toEqual([...blocks.slice(0, group.start), ...blocks.slice(group.end)].map(plain));
    expect(within(box).getByRole('heading')).toHaveTextContent(label(copyTable.en.otherGuideline));
    expect(within(box).getByTestId('other-guideline-content')).toHaveClass('hidden');
  });

  it('German · the English source opened on request folds NG18 too, with its label in German', () => {
    render(ui('de'));
    expect(screen.queryByTestId('other-guideline')).toBeNull();
    fireEvent.click(screen.getByTestId('guide-locale-show-source'));
    const box = within(screen.getByTestId('guide-locale-source')).getByTestId('other-guideline');
    expect(within(box).getByRole('heading')).toHaveTextContent(label(copyTable.de.otherGuideline));
    expect(within(box).getByRole('heading').closest('[lang]')).toHaveAttribute('lang', 'de');
    expect(within(box).getByTestId('other-guideline-content').closest('[lang]')).toHaveAttribute('lang', 'en');
  });

  it('an opened NG18 is folded again in another language', () => {
    const { rerender } = render(ui('es'));
    const toggle = () => within(screen.getByTestId('guide-locale-treatment')).getByTestId('other-guideline-toggle');
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    rerender(ui('pt'));
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  });

  it('a row without translation inside NG18 stays in view: that box opens by itself', () => {
    const file = translationCatalog[ID]!;
    const original = file.locales.es!.blocks;
    try {
      file.locales.es!.blocks = original.filter((b) => b.source !== blockHash(blocks[group.start + 3]!));
      render(<MemoryRouter><I18nextProvider i18n={i18n}><ActiveLanguageTreatment guide={dka} lang="es" /></I18nextProvider></MemoryRouter>);
      expect(screen.getByTestId('guide-locale-treatment')).toHaveAttribute('data-coverage', 'partial');
      const box = screen.getByTestId('other-guideline');
      expect(within(box).getByTestId('other-guideline-content')).not.toHaveClass('hidden');
      expect(within(box).getByTestId('guide-locale-missing-ids')).toHaveTextContent('3L-DK03');
      expect(within(screen.getByTestId('guide-locale-blocks')).queryByTestId('guide-locale-missing')).toBeNull();
    } finally { file.locales.es!.blocks = original; }
  });

  it('a canon that no longer marks NG18 as another guideline is shown whole, with nothing folded', () => {
    const changed = { ...dka, sectionBody: dka.sectionBody.replace('Other guideline position (not selected over ISPAD 2026 above)', 'NICE position') };
    const { container } = render(ui('en', changed));
    expect(screen.queryByTestId('other-guideline')).toBeNull();
    expect(container.querySelector('.canonical-body')!.textContent).toContain('3L-DK05');
  });

  it('every language has the three labels, each naming the guideline', () => {
    for (const [lang, entry] of Object.entries(copyTable)) {
      expect(entry.otherGuideline.match(/\{\{\w+\}\}/g), lang).toEqual(['{{guideline}}', '{{selected}}']);
      for (const text of [entry.showOther, entry.hideOther]) expect(text.match(/\{\{\w+\}\}/g), lang).toEqual(['{{guideline}}']);
      expect(entry.showOther, lang).not.toBe(entry.hideOther);
    }
  });
});
