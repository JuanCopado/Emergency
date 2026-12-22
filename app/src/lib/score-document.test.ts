import { describe,expect,it } from 'vitest';
import { candidates,samples,type Field } from './score-document';

const urea:Field={key:'urea_mmol_L',label:'Urea',type:'number',unit:'mmol/L',minimum:0,optional:false};
const confusion:Field={key:'confusion',label:'Confusión',type:'choice',optional:false,options:[{label:'Sí',value:true},{label:'No',value:false}]};

it('retains original lines and all duplicate values for review',()=>{
  const found=candidates([urea],['Urea: 6.5 mmol/L','Urea: 8 mmol/L']);
  expect(found[urea.key]).toMatchObject([{value:'6.5',source:'Urea: 6.5 mmol/L',numeric:{unit:'mmol/L',origin:{kind:'validated_text',raw:'6.5'}}},{value:'8',source:'Urea: 8 mmol/L',numeric:{unit:'mmol/L',origin:{raw:'8'}}}]);
});
it('retains uncertain units, thresholds and reference ranges as pending observations',()=>{
  const found=candidates([urea,confusion],['BUN: 6 mmol/L','Urea: 8 mg/dL','Urea: 8 Mmol/L','Urea: <6 mmol/L','Urea: 1,234 mmol/L','Urea: 3-8 mmol/L','Sin datos de confusión']);
  expect(found[urea.key]).toHaveLength(5);
  expect(found[urea.key]?.every(c=>c.unresolved==='invalid'&&!c.numeric)).toBe(true);
  expect(found.confusion).toBeUndefined();
});
it('keeps identified sample sections separate',()=>{
  const blocks=samples('Muestra: 08:00\nUrea: 6 mmol/L\nMuestra: 11:00\nUrea: 8 mmol/L','Página 1');
  expect(blocks).toHaveLength(2);
  expect(candidates([urea],blocks[1]!.lines)[urea.key]?.[0]?.value).toBe('8');
});


it('accepts explicit clinical choices and rejects contradictory or fractional counts',()=>{
  expect(candidates([confusion],['Confusión: Sí']).confusion?.[0]?.value).toBe('true');
  expect(candidates([confusion],['Confusión: quizás'])).toEqual({});
  const age:Field={key:'age',label:'Edad',type:'number',unit:'años',minimum:0,maximum:120,integer:true,optional:false};
  const found=candidates([age],['Edad: -1 años','Edad: 121 años','Edad: 2,5 años']);
  expect(found.age).toHaveLength(3);
  expect(found.age?.every(c=>c.unresolved==='invalid'&&!c.numeric)).toBe(true);
  const count:Field={key:'count',label:'Recuento',type:'number',optional:true};
  expect(candidates([count],['Recuento=2']).count?.[0]?.value).toBe('2');
});

describe('displayed option labels', () => {
  it('imports the NEWS2 SpO2 scale from the label shown on screen and keeps the canonical label', async () => {
    const { withPresentedOptionLabels } = await import('../pages/score-choice-presentation');
    const field: Field = { key: 'spo2_scale', label: 'Escala SpO₂', type: 'choice', optional: false, options: [{ value: 1, label: '1' }, { value: 2, label: '2' }] };
    const [news2] = withPresentedOptionLabels('news2', [field]);
    expect(candidates([news2!], ['Escala SpO₂: 1 · Escala habitual']).spo2_scale?.[0]?.value).toBe('1');
    expect(candidates([news2!], ['Escala SpO₂: 2']).spo2_scale?.[0]?.value).toBe('2');
    expect(candidates([field], ['Escala SpO₂: 1 · Escala habitual']).spo2_scale).toBeUndefined();
    const loc: Field = { key: 'items.1a_loc', label: '1a. Nivel de consciencia', type: 'choice', optional: false, options: [{ value: 0, label: '0' }, { value: 1, label: '1' }] };
    const [nihss] = withPresentedOptionLabels('nihss', [loc]);
    const shown = nihss!.options![0]!.aliases![0]!;
    expect(shown).toMatch(/^0 · /);
    expect(candidates([nihss!], [`1a. Nivel de consciencia: ${shown}`])['items.1a_loc']?.[0]?.value).toBe('0');
    const [other] = withPresentedOptionLabels('qsofa', [field]);
    expect(candidates([other!], ['Escala SpO₂: 1 · Escala habitual']).spo2_scale).toBeUndefined();
  });
});
