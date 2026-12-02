import { describe, expect, it } from 'vitest';
import { drugs } from '../data';
import { filterDrugs } from './filter';

const find = (q: string) => filterDrugs(drugs, { q, category: 'all', dose: 'all', localName: (d) => d.name }).map((d) => d.id);

describe('filterDrugs (D-03 accents and pharmacological synonyms)', () => {
  it('finds infusion drugs by international names regardless of accents or case', () => {
    expect(find('epinefrina')).toContain('epinephrine');
    expect(find('ADRENALINA')).toContain('epinephrine');
    expect(find('norepinefrina')).toEqual(['norepinephrine']);
    expect(find('Noradrenalina')).toEqual(['norepinephrine']);
    expect(find('levosimendán')).toEqual(['levosimendan']);
    expect(find('levosimendan')).toEqual(['levosimendan']);
    expect(find('cetamina')).toEqual(['ketamine']);
  });
  it('accent-insensitive on the typed query as well as on the data', () => {
    expect(find('fentanílo')).toContain('fentanyl');
    expect(find('morfína')).toEqual(['morphine']);
  });
  it('does not match unrelated text', () => {
    expect(find('amiodarona')).toEqual([]);
  });
});
