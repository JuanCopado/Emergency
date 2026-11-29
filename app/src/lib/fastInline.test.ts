import { describe, expect, it } from 'vitest';
import { pediatricCatalog } from '../pediatrics/catalog';
import { matchPediatricDrugs, matchScores, PEDIATRIC_ALIASES } from './fastInline';

const scores = (q: string) => matchScores(q).map(s => s.id);
const peds = (q: string) => matchPediatricDrugs(q).map(d => d.id);

describe('FAST inline scores', () => {
  it('matches names, aliases and keeps the specific SOFA version', () => {
    expect(scores('calcular CURB-65')).toEqual(['curb65']);
    expect(scores('GCS 14')).toEqual(['glasgow-coma']);
    expect(scores('sofa-2 en sepsis')).toEqual(['sofa-2']);
    expect(scores('SOFA')).toEqual(['sofa']);
    expect(scores('wells')).toEqual(['wells-pe', 'wells-dvt']);
  });
  it('does not match a negated, partial or unrelated text', () => {
    expect(scores('sin NIHSS')).toEqual([]);
    expect(scores('heart failure')).toEqual([]);
    expect(scores('perception')).toEqual([]);
    expect(scores('')).toEqual([]);
  });
});

describe('FAST inline pediatric drugs', () => {
  it('matches the Spanish name and the catalogue id', () => {
    expect(peds('amoxicilina para otitis')).toEqual(['amoxicillin']);
    expect(peds('paracetamol')).toEqual(['paracetamol']);
    expect(peds('salbutamol')).toEqual(['salbutamol']);
  });
  it('prefers the combination over its single component', () => {
    expect(peds('amoxicilina clavulanico')).toEqual(['amoxicillin-clavulanate']);
  });
  it('never matches a negated name and every alias points to a bundled drug', () => {
    expect(peds('sin ibuprofeno')).toEqual([]);
    const ids = new Set(pediatricCatalog.drugs.map(d => d.id));
    expect(Object.keys(PEDIATRIC_ALIASES).every(id => ids.has(id))).toBe(true);
    for (const text of ['ibuprofeno', 'cotrimoxazol', 'adrenalina']) expect(matchPediatricDrugs(text).every(d => ids.has(d.id))).toBe(true);
  });
});
