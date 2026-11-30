import { describe, expect, it } from 'vitest';
import { detectAnswers, extractAnswer } from './fastAnswers';

const ids = (text: string) => detectAnswers(text).filter(ref => ref.kind === 'formula').map(ref => ref.id);
const values = (id: string, text: string) => extractAnswer({ kind: 'formula', id }, text).values;

describe('abbreviations and close names', () => {
  it('reads "gap aniónico" and "Na corregido" as the formulas they name', () => {
    expect(ids('GAP aniónico Na 140 Cl 100 HCO3 20')).toEqual(['anion-gap']);
    expect(ids('Na corregido: Na 128, glucosa 600 mg/dL')).toEqual(['corrected-sodium-glucose']);
    // Units are strict: a sodium without its unit is asked for again, never assumed.
    const bare = extractAnswer({ kind: 'formula', id: 'corrected-sodium-glucose' }, 'Na corregido: Na 128, glucosa 600 mg/dL');
    expect(bare.values).toEqual({ glucose: '600' });
    expect(bare.ambiguities).toContainEqual({ field: 'Na', reason: 'unit_missing' });
    expect(values('corrected-sodium-glucose', 'Na corregido: Na 128 mmol/L, glucosa 600 mg/dL')).toEqual({ Na: '128', glucose: '600' });
    expect(ids('Na corrigido: sódio 128, glicose 600 mg/dL')).toEqual(['corrected-sodium-glucose']);
  });
  it('a corrected anion gap is not also the plain anion gap', () => {
    expect(ids('gap aniónico corregido Na 140 Cl 100 HCO3 20 albúmina 2 g/dL')).toEqual(['albumin-corrected-anion-gap']);
  });
  it('PAM with a cuff pair asks for the mean pressure; PAM as a value never does by itself', () => {
    expect(ids('PAM con TA 90/60')).toEqual(['map']);
    expect(ids('índice de shock modificado FC 110 PAM 65 mmHg')).toEqual(['modified-shock-index-formula']);
    expect(ids('resistencia vascular sistémica PAM 70 PVC 5 gasto cardíaco 5 L/min')).toEqual(['svr']);
  });
  it('a negated request is not a request', () => {
    expect(ids('no necesito el gap aniónico')).toEqual([]);
    expect(ids('sin Na corregido')).toEqual([]);
  });
});
