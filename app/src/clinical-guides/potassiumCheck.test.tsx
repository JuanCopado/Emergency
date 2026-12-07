import { describe, expect, it, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n, { LANGUAGES } from '../i18n';
import { getCanonicalGuide, type CanonicalGuide } from './canonical';
import { canonicalBlocks, translationCatalog } from './guideLanguage';
import { GuideReader } from './GuideReader';
import copyTable from './potassiumCheckCopy.json';
import { checkPotassium, POTASSIUM_BLOCKS, type PotassiumInput } from './potassiumCheck';

const guide = (id: string) => getCanonicalGuide(id) as CanonicalGuide;
const base: PotassiumInput = { population: 'adult', value: '1.2', unit: 'mmol/L', lower: '3.5', upper: '5.1', doubtful: false };

describe('issue #209 · K value check (logic)', () => {
  it('K 1.2 mmol/L is hypokalaemia in adults and children, never hyperkalaemia', () => {
    expect(checkPotassium(base)).toMatchObject({ kind: 'hypo', k: 1.2 });
    expect(checkPotassium({ ...base, population: 'pediatric', weightKg: '18' })).toMatchObject({ kind: 'hypo', k: 1.2 });
    expect(checkPotassium({ ...base, value: '1,2', unit: 'mEq/L' })).toMatchObject({ kind: 'hypo', k: 1.2 });
  });
  it('adult and paediatric safety data differ; paediatrics without weight keeps weight missing', () => {
    const adult = checkPotassium(base);
    const child = checkPotassium({ ...base, population: 'pediatric' });
    const childWeighed = checkPotassium({ ...base, population: 'pediatric', weightKg: '18' });
    expect(adult.kind === 'hypo' && adult.missing).not.toContain('weight');
    expect(child.kind === 'hypo' && child.missing).toContain('weight');
    expect(childWeighed.kind === 'hypo' && childWeighed.missing).not.toContain('weight');
    for (const item of ['age', 'renal', 'urine', 'ecg', 'magnesium', 'formulation', 'access', 'contraindications']) expect(adult.kind === 'hypo' && adult.missing).toContain(item);
  });
  it('negative controls: normal, high, wrong unit, non-numeric, missing or inverted interval, doubtful', () => {
    expect(checkPotassium({ ...base, value: '4.2' })).toEqual({ kind: 'normal', k: 4.2 });
    expect(checkPotassium({ ...base, value: '6.0' })).toMatchObject({ kind: 'hyper', ukkaSevere: false });
    expect(checkPotassium({ ...base, value: '6.5' })).toMatchObject({ kind: 'hyper', ukkaSevere: true });
    expect(checkPotassium({ ...base, population: 'pediatric', value: '7.0' })).toMatchObject({ kind: 'hyper', ukkaSevere: false });
    expect(checkPotassium({ ...base, unit: 'other' })).toEqual({ kind: 'invalid', issue: 'unit' });
    for (const value of ['', 'abc', '-1.2', '0', '1.2.3']) expect(checkPotassium({ ...base, value })).toEqual({ kind: 'invalid', issue: 'value' });
    expect(checkPotassium({ ...base, lower: '' })).toEqual({ kind: 'invalid', issue: 'interval' });
    expect(checkPotassium({ ...base, lower: '5.1', upper: '3.5' })).toEqual({ kind: 'invalid', issue: 'interval' });
    expect(checkPotassium({ ...base, doubtful: true })).toMatchObject({ kind: 'hypo', doubtful: true });
  });
  it('branch block indices point to the hypo/hyper paragraphs of each canonical module', () => {
    const adult = canonicalBlocks(guide('potassium-emergencies').sectionBody);
    const child = canonicalBlocks(guide('pediatric-electrolyte-emergencies').sectionBody);
    expect(POTASSIUM_BLOCKS.adult.hypo.map((i) => adult[i])).toEqual([expect.stringMatching(/^For hypokalemia/)]);
    expect(POTASSIUM_BLOCKS.adult.hyper.every((i) => /hyperkal/i.test(adult[i]!))).toBe(true);
    expect(POTASSIUM_BLOCKS.pediatric.hypo.map((i) => child[i])).toEqual([expect.stringMatching(/^\*\*Hypokalaemia/), expect.stringMatching(/^\*\*IV potassium is high-risk/)]);
    expect(POTASSIUM_BLOCKS.pediatric.hyper.some((i) => /hypok/i.test(child[i]!))).toBe(false);
  });
  it('copy exists for all 14 manifest languages with the same keys and protected tokens', () => {
    const table = copyTable as unknown as Record<string, Record<string, string>>;
    const keys = Object.keys(table.en!).sort();
    for (const l of LANGUAGES) {
      expect(Object.keys(table[l.code]!).sort(), l.code).toEqual(keys);
      expect(table[l.code]!.ukka, l.code).toMatch(/6\.5 mmol\/L/);
      expect(table[l.code]!.invalidUnit, l.code).toMatch(/mmol\/L.*mEq\/L/);
    }
    expect(copyTable._meta.review).toBe('machine_draft_unreviewed');
  });
});

describe('issue #209 · K value check in the guide DOM', () => {
  beforeEach(() => { localStorage.clear(); });
  const view = (id: string, lang: string) => render(<MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>);
  const enter = (fields: Record<string, string>) => { for (const [id, value] of Object.entries(fields)) fireEvent.change(screen.getByTestId(`potassium-${id}`), { target: { value } }); };
  const draftBlocks = (id: string, lang: string, idx: number[]) => idx.map((i) => translationCatalog[id]!.locales[lang]!.blocks[i]!.text);

  it('only the two potassium guides show the check', () => {
    view('pediatric-shock', 'es');
    expect(screen.queryByTestId('potassium-check')).toBeNull();
  });

  it('ES adult · K 1,2 → hypokalaemia, hypo draft paragraphs only, no hyperkalaemia paragraphs, no order', async () => {
    await act(async () => { await i18n.changeLanguage('es'); });
    view('potassium-emergencies', 'es');
    expect(screen.getByTestId('potassium-check')).toHaveAttribute('data-population', 'adult');
    expect(screen.queryByTestId('potassium-weight')).toBeNull();
    enter({ value: '1,2', lower: '3,5', upper: '5,1' });
    const result = screen.getByTestId('potassium-result');
    expect(result).toHaveAttribute('data-kind', 'hypo');
    expect(within(result).getByTestId('potassium-direction')).toHaveTextContent('HIPOPOTASEMIA');
    expect(within(result).getByTestId('potassium-severity')).toBeInTheDocument();
    expect(within(result).getByTestId('potassium-draft-tag')).toBeInTheDocument();
    const items = within(within(result).getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toHaveLength(2);
    expect(items[1]).toContain('10 mmol/h');
    const expected = draftBlocks('potassium-emergencies', 'es', [0, 4]);
    expect(items[1]!.replace(/\s+/g, ' ')).toBe(expected[1]!.replace(/\*\*|`/g, '').replace(/\s+/g, ' '));
    for (const i of POTASSIUM_BLOCKS.adult.hyper) expect(result.textContent).not.toContain(translationCatalog['potassium-emergencies']!.locales.es!.blocks[i]!.text.slice(0, 40));
    expect(screen.getByTestId('potassium-no-order')).toHaveTextContent('No se calcula dosis');
  });

  it('ES paediatric · K 1,2 without weight → hypokalaemia plus explicit no-weight block', async () => {
    await act(async () => { await i18n.changeLanguage('es'); });
    view('pediatric-electrolyte-emergencies', 'es');
    enter({ value: '1,2', lower: '3,5', upper: '5,0' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-no-weight')).toBeInTheDocument();
    expect(within(screen.getByTestId('potassium-blocks')).getAllByRole('listitem')).toHaveLength(3);
    enter({ weight: '18' });
    expect(screen.queryByTestId('potassium-no-weight')).toBeNull();
    expect(screen.queryByTestId('potassium-ukka')).toBeNull();
  });

  it('negative controls in the DOM: normal, wrong unit, missing interval, doubtful', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    view('potassium-emergencies', 'en');
    enter({ value: '4.2', lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'normal');
    expect(screen.queryByTestId('potassium-blocks')).toBeNull();
    enter({ value: '1.2', unit: 'other' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'invalid');
    enter({ unit: 'mmol/L', lower: '' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'invalid');
    enter({ lower: '3.5' });
    fireEvent.click(screen.getByTestId('potassium-doubtful'));
    expect(screen.getByTestId('potassium-doubtful-note')).toBeInTheDocument();
    const items = within(screen.getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items[1]).toMatch(/^For hypokalemia/);
    enter({ value: '6.8' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hyper');
    expect(screen.getByTestId('potassium-ukka')).toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => !['es', 'pt', 'en'].includes(l.code)).map((l) => l.code))('%s · labels in the active language, clinical branch marked pending, no English paragraphs', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('potassium-emergencies', code);
    const table = copyTable as unknown as Record<string, Record<string, string>>;
    expect(screen.getByTestId('potassium-check')).toHaveTextContent(table[code]!.title!);
    enter({ value: '1.2', lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-direction')).toHaveTextContent(table[code]!.hypo!);
    expect(screen.getByTestId('potassium-blocks-pending')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-check').textContent).not.toContain('For hypokalemia');
  });
});
