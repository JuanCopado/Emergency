import { expect, it } from 'vitest';
import { parseDecimal, parseFiniteDecimal, formatNumber, formatRate } from '../lib/format';
import { scoreInputs } from '../lib/clinicalScoresApi';
import { parseCorticosteroidDose } from '../corticosteroids/calculator';
import { numericInput } from '../pediatrics/catalog';
import { parseNumber as insulinNumber } from '../insulin/protocol';
import { resolveFast } from '../lib/fastResolver';
import { candidates } from '../lib/score-document';
import { extractParams } from '../lib/fastScoreText';
import { extractByRules } from '../lib/fastFieldRules';
import { reconcile } from '../clinical-note/factReconciliation';
import es from '../i18n/locales/es.json';
import pt from '../i18n/locales/pt.json';
import en from '../i18n/locales/en.json';
import zh from '../i18n/locales/zh.json';

const invalid = ['0,5','1.000','1,000','8.000','1.234','1 000',' 0.5','0.5 ','\t0.5','1e3','1E-3','-1','-0','+1','Infinity','NaN','0x10','1\u00a0000'];
it.each(invalid)('rejects the same token in every shared manual engine: %s', raw => {
  expect(parseDecimal(raw)).toBeNull();
  expect(parseFiniteDecimal(raw)).toBeNull();
  expect(scoreInputs([{key:'n',label:'SYNTHETIC',type:'number'}],{n:raw}).invalid).toEqual(['n']);
  expect(()=>parseCorticosteroidDose(raw)).toThrow();
  expect(()=>numericInput(raw,'SYNTHETIC')).toThrow();
  expect(()=>insulinNumber(raw,'SYNTHETIC')).toThrow();
});
it.each(['0.5','70.5','1000','1000.5','0.125'])('preserves valid values and arithmetic: %s', raw => {
  const expected=Number(raw);
  expect(parseDecimal(raw)).toBe(expected);
  expect(parseCorticosteroidDose(raw)*2).toBe(expected*2);
  expect(numericInput(raw,'SYNTHETIC')).toBe(expected);
  expect(insulinNumber(raw,'SYNTHETIC')).toBe(expected);
});
it.each([['es',es],['pt',pt],['en',en],['zh',zh]] as const)('%s rejection tells the reader what to enter', (_,catalog) => {
  expect(catalog.scores.invalidNumber).toContain('0.5');
  expect(catalog.scores.invalidNumber).toContain('1000');
  expect(catalog.scores.invalidNumber).toMatch(/escriba|escreva|enter|输入/);
});
it.each(['0,5','1.000','1,000','-70','−70','＋70','1e3','1 000'])('never rescues an invalid weight from a free-text suffix: %s', raw => {
  const result=resolveFast(`SYNTHETIC peso ${raw} kg`);
  expect(result.weightKg).toBeNull();
});
it('does not propose the remaining valid weight when the same query has an invalid weight',()=>{
  expect(resolveFast('SYNTHETIC peso 70 kg, peso 70,5 kg').weightKg).toBeNull();
});
it.each(['0,5','1.000','-0.5','1e3'])('document scale input does not normalize %s', raw=>{
  expect(candidates([{key:'n',label:'SYNTHETIC',type:'number',optional:false,unit:'kg'}],[`SYNTHETIC: ${raw} kg`])).toEqual({});
});
it.each(['es','pt','en','zh'])('%s uses dot decimals without thousands separators',lang=>{
  expect(formatNumber(12345.5,lang)).toBe('12345.5');
  expect(formatRate(12345.5,lang)).toBe('12345.5');
});
it.each(['80,5','80.5','80e3','80E-3'])('never truncates a blood-pressure component: %s',raw=>{
  const out=extractParams('news2',`TA 120/${raw}`);
  expect(out.values.systolic_bp_mmHg).toBeUndefined();
  expect(out.values.diastolic_bp_mmHg).toBeUndefined();
});
it.each(['120.5','120,5','120e3','−120','-120'])('never truncates a pulse reading: %s',raw=>{
  const out=extractParams('news2',`${raw} bpm`);
  expect(out.values.pulse_bpm).toBeUndefined();
});
it.each(['0,5','1.000','1e3','-70','NaN'])('table-driven numeric extraction rejects %s',raw=>{
  const out=extractByRules([{kind:'number',key:'weight',labels:'weight',units:['kg'],bare:false}],`weight ${raw} kg`);
  expect(out.values.weight).toBeUndefined();
});
it.each([['Peso 70 kg; peso 70,5 kg','weight'],['Peso 70 kg; peso 1.000 kg','weight'],['Peso 70 kg; peso 1e3 kg','weight'],['Peso 70 kg; peso NaN kg','weight'],['Peso 70 kg; peso Infinity kg','weight'],['Peso 70 kg; peso 1 000 kg','weight'],['Peso 70 kg; peso −70 kg','weight'],['Peso 70 kg; peso -70 kg','weight'],['ClCr 80 mL/min; ClCr 8,5 mL/min','crcl']] as const)('invalid numeric observations cannot disappear: %s',(text,field)=>{
  const state=reconcile([{id:'SYNTHETIC',docId:'synthetic',order:1,text}])[field];
  expect(state.calcAllowed).toBe(false);
  expect(state.value).toBeNull();
  expect(state.needsReview).toBe(true);
  expect(state.observations.some(o=>o.numericInvalid)).toBe(true);
  const retried=reconcile([{id:'SYNTHETIC',docId:'synthetic',order:1,text}],[{field,value:field==='weight'?'70':'80',fingerprint:state.fingerprint}])[field];
  expect(retried.calcAllowed).toBe(false);
});
