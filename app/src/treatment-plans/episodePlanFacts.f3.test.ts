// F3 (decisión del propietario 10/12/2026): «basal» excluye solo el hecho que califica, no la línea entera. Datos ficticios.
import {describe, expect, it} from 'vitest';
import {episodePlanFacts} from './episodePlanFacts';
import {emptyState} from '../clinical-note/integration/engine';
import {confirmEpisodeWeight,offeredWeight} from '../test/writtenWeight';

const blank={episodeId:'f3',sourceRevision:1,workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const facts=(text:string)=>episodePlanFacts({...blank,workspaceText:text});
// El peso del texto se ofrece; el valor solo existe tras confirmarlo.
const weightOf=(text:string)=>{
  const state=facts(text).reconciliation.weight;
  expect(state&&String(offeredWeight(state))).toBe(confirmEpisodeWeight({...blank,workspaceText:text}).values.weight);
  return state?.candidate;
};

describe('F3 · «basal» califica solo su propio hecho', () => {
  it('ejemplo del propietario: SpO₂ basal fuera; TA conservada con su procedencia', () => {
    const f=facts('SpO2 basal 94 %, FC actual 112 lpm, TA 110/70 mmHg.');
    expect(f.values.spo2).toBeUndefined();
    expect(f.facts.spo2).toBeUndefined();
    expect(f.values.sbp).toBe('110');
    expect(f.values.dbp).toBe('70');
    expect(f.facts.sbp?.[0]?.literal).toContain('TA 110/70 mmHg');
  });
  it('«basal» detrás del valor (caso C43): SpO₂ fuera; PA y peso de la misma línea conservados', () => {
    const f=facts('Constantes: PA 124/76 mmHg, FC 108 lpm, SpO2 92 % basal, peso 80 kg.');
    expect(f.facts.spo2).toBeUndefined();
    expect(f.values.sbp).toBe('124');
    expect(weightOf('Constantes: PA 124/76 mmHg, FC 108 lpm, SpO2 92 % basal, peso 80 kg.')).toBe('80');
  });
  it('subíndice tipográfico: «SpO₂ basal 94 %» no se usa como saturación actual', () => {
    expect(facts('SpO₂ basal 94 %, TA 110/70 mmHg.').facts.spo2).toBeUndefined();
  });
  it('sin «basal», la SpO₂ es actual (sin cambios)', () => {
    expect(facts('SpO2 94 %, TA 110/70 mmHg.').values.spo2).toBe('94');
  });
  it('ambigüedad: el mismo número en la cláusula basal y en otra constante no se usa y queda señalado', () => {
    const f=facts('Constantes: PA 124/76 mmHg, SpO2 92 % basal, peso 92 kg.');
    expect(f.facts.spo2).toBeUndefined();
    expect(f.facts.weight).toBeUndefined();
    expect(f.values.weight).toBeUndefined();
    expect(f.conflicts).toContain('weight');
    expect(f.values.sbp).toBe('124');
  });
  it('«basal» junto a la PA excluye solo la PA', () => {
    const f=facts('Constantes: PA basal 140/90 mmHg, SpO2 95 %, peso 80 kg.');
    expect(f.facts.sbp).toBeUndefined();
    expect(f.values.spo2).toBe('95');
    expect(weightOf('Constantes: PA basal 140/90 mmHg, SpO2 95 %, peso 80 kg.')).toBe('80');
  });
  it('otros calificativos de antigüedad siguen descartando la línea completa (sin cambios)', () => {
    const f=facts('Constantes: peso previo 80 kg, PA 110/70 mmHg.');
    expect(f.facts.weight).toBeUndefined();
    expect(f.facts.sbp).toBeUndefined();
  });
  it('«basal» con duda en la misma línea: se descarta la línea completa (sin cambios)', () => {
    const f=facts('Constantes: PA 124/76 mmHg, SpO2 92 % basal, peso posible 80 kg.');
    expect(f.facts.sbp).toBeUndefined();
    expect(f.facts.weight).toBeUndefined();
  });
  it('el peso escrito tras la TA en la misma línea se lee entero; un peso partido no se lee', () => {
    expect(weightOf('Peso y TA hoy: TA 120/80, 72 kg.')).toBe('72');
    for(const split of ['TA 120/80, 72, 5 kg','FC 90,72 - 5 kg','IMC 28, 5 kg'])expect(facts(`Peso y constantes hoy: ${split}.`).values.weight).toBeUndefined();
  });
  it.each(['72 - 5 kg', '72 – 5 kg', '72 — 5 kg', '70 - 80 kg', '70 – 80 kg', '70 — 80 kg', 'peso - 5 kg', 'peso − 5 kg'])('no usa el resto de un peso o rango: %s', text => {
    const f=facts(`Peso y constantes hoy: ${text}.`);
    expect(f.values.weight).toBeUndefined();
    expect(f.numericEntries?.weight).toBeUndefined();
  });
  it('no habilita el cálculo de un peso por redondearlo al límite', () => {
    const f=facts('Peso actual 180.0000000000000001 kg.');
    expect(f.values.weight).toBeUndefined();
    expect(f.numericEntries?.weight).toBeUndefined();
    expect(f.needsReview).toContain('weight');
  });
});
