import { describe, expect, it } from 'vitest';
import { cautionText, prepLabel } from './prepLabel';

const ui = (s: string) => `«${s}»`;
describe('preparation labels', () => {
  it('translates only exact generic labels and keeps the bracketed detail', () => {
    expect(prepLabel('Standard', ui)).toBe('«Estándar»');
    expect(prepLabel('Standard (200 mL)', ui)).toBe('«Estándar» (200 mL)');
    expect(prepLabel('1% undiluted', ui)).toBe('1% sin diluir');
    expect(prepLabel('Fluid restriction', ui)).toBe('«Restricción de volumen»');
  });
  it('translates only the critical-check prefix', () => {
    expect(cautionText('Critical check: 8 mg of tartrate', ui)).toBe('«Verificación crítica»: 8 mg of tartrate');
    expect(cautionText('Other text', ui)).toBe('Other text');
  });
});
