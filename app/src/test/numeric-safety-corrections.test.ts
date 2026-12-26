import { expect, it } from 'vitest';
import { parseDecimal, parseFiniteDecimal, formatNumber, formatRate } from '../lib/format';
import { scoreInputs } from '../lib/clinicalScoresApi';
import { parseCorticosteroidDose } from '../corticosteroids/calculator';
import { numericInput } from '../pediatrics/catalog';
import { parseNumber as insulinNumber } from '../insulin/protocol';
import { resolveFast } from '../lib/fastResolver';
import { candidates } from '../lib/score-document';
import { extractParams } from '../lib/fastScoreText';
import { extractByRules, SCORE_RULES, FORMULA_RULES } from '../lib/fastFieldRules';
import { reconcile } from '../clinical-note/factReconciliation';
import es from '../i18n/locales/es.json';
import pt from '../i18n/locales/pt.json';
import en from '../i18n/locales/en.json';
import zh from '../i18n/locales/zh.json';

const invalid = ['0,5','1.000','1,000','8.000','1.234','1 000',' 0.5','0.5 ','\t0.5','1e3','1E-3','-1','-0','+1','Infinity','NaN','0x10','1\u00a0000'];
it.each([',', '，', ';'])('preserves explicit NIHSS list punctuation %s without interpreting it as a decimal', separator => {
  const text = ['1a 0', '1b 1', '1c 0', '凝视 1', '视野 2', '面瘫 1', '左上肢 0', '右上肢 3', '左下肢 0', '右下肢 2', '共济失调 0', '感觉 1', '语言 1', '构音障碍 1', '消退 0'].join(separator);
  const out = extractByRules(SCORE_RULES.nihss!, text);
  expect(out.ambiguities).toEqual([]);
  expect(Object.keys(out.values)).toHaveLength(15);
  expect(Object.values(out.values).reduce((total,value)=>total+Number(value),0)).toBe(13);
});
it.each(['0,5','1.000','1,000','1 000','1e3','-1','+1','NaN','Infinity'])('NIHSS item labels do not rescue malformed values: %s', raw => {
  const out=extractByRules(SCORE_RULES.nihss!,`1a ${raw}，1b 1，1c 0`);
  expect(out.values['items.1a_loc']).toBeUndefined();
  expect(out.ambiguities).toContainEqual(expect.objectContaining({field:'items.1a_loc'}));
});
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
  const found=candidates([{key:'n',label:'SYNTHETIC',type:'number',optional:false,unit:'kg'}],[`SYNTHETIC: ${raw} kg`]);
  expect(found.n).toHaveLength(1);expect(found.n![0]!.unresolved).toBe(raw==='1.000'?'ambiguous':'invalid');
  expect(found.n![0]!.numeric).toBeUndefined();expect(found.n![0]!.source).toBe(`SYNTHETIC: ${raw} kg`);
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
  expect(out.values.weight).toBe(raw==='1.000'?raw:undefined);
  expect(out.ambiguities.some(a=>a.field==='weight')).toBe(true);
});
it.each(['4.5','4,5','4e3','-4','−4','NaN','Infinity','1.000'])('malformed Killip cannot leave another class selected: %s',raw=>{
  const out=extractByRules(SCORE_RULES['grace-2']!,`Killip I; Killip ${raw}`);
  expect(out.values.killip_class).toBeUndefined();
  expect(out.ambiguities.some(a=>a.field==='killip_class')).toBe(true);
});
it.each(['1.5','1,5','1e3','-1','−1','NaN','Infinity','1.000'])('malformed count cannot leave another count selected: %s',raw=>{
  const out=extractByRules([{kind:'item',key:'count',labels:'count',max:4}],`count 1; count ${raw}`);
  expect(out.values.count).toBeUndefined();
  expect(out.ambiguities.some(a=>a.field==='count')).toBe(true);
});
it.each([['Peso 70 kg; peso 70,500 kg','weight'],['Peso 70 kg; 70,5 kg','weight'],['Peso 70 kg; peso 1.000 kg','weight'],['Peso 70 kg; peso 1e3 kg','weight'],['Peso 70 kg; peso NaN kg','weight'],['Peso 70 kg; peso Infinity kg','weight'],['Peso 70 kg; peso 1 000 kg','weight'],['Peso 70 kg; peso −70 kg','weight'],['Peso 70 kg; peso -70 kg','weight'],['ClCr 80 mL/min; ClCr 8,5 mL/min','crcl']] as const)('invalid numeric observations cannot disappear: %s',(text,field)=>{
  const state=reconcile([{id:'SYNTHETIC',docId:'synthetic',order:1,text}])[field];
  expect(state.calcAllowed).toBe(false);
  expect(state.value).toBeNull();
  expect(state.needsReview).toBe(true);
  expect(state.observations.some(o=>o.numericInvalid)).toBe(true);
  const retried=reconcile([{id:'SYNTHETIC',docId:'synthetic',order:1,text}],[{field,value:field==='weight'?'70':'80',fingerprint:state.fingerprint}])[field];
  expect(retried.calcAllowed).toBe(false);
});

type MatrixPath={name:string;key:string;phrase:(raw:string)=>string;run:(text:string)=>{values:Record<string,string>}};
const matrixPaths:MatrixPath[]=[
  {name:'pulse',key:'pulse_bpm',phrase:n=>`FC ${n}`,run:t=>extractParams('news2',t)},
  {name:'age',key:'age',phrase:n=>`${n} years`,run:t=>extractParams('curb65',t)},
  {name:'urea',key:'urea_mmol_L',phrase:n=>`urea ${n} mmol/L`,run:t=>extractParams('curb65',t)},
  {name:'weight',key:'weight_kg',phrase:n=>`peso ${n} kg`,run:t=>extractByRules(FORMULA_RULES.bmi!,t)},
  {name:'roman',key:'killip_class',phrase:n=>`Killip ${n}`,run:t=>extractByRules(SCORE_RULES['grace-2']!,t)},
  {name:'bp',key:'systolic_bp_mmHg',phrase:n=>`TA 120/${n}`,run:t=>extractParams('news2',t)},
  {name:'item',key:'count',phrase:n=>`count ${n}`,run:t=>extractByRules([{kind:'item',key:'count',labels:'count',max:99}],t)},
];
for(const [key,phrase] of [
  ['weight',(n:string)=>`Peso ${n} kg`],['age',(n:string)=>`Edad ${n} years`],
  ['crcl',(n:string)=>`ClCr ${n} mL/min`],['bp',(n:string)=>`TA 120/${n} mmHg`],
] as const)matrixPaths.push({name:`note_${key}`,key,phrase,run:text=>{
  const state=reconcile([{id:'synthetic',docId:'synthetic',order:1,text}])[key];
  return {values:state.calcAllowed&&state.value!==null?{[key]:state.value}:{}};
}});
it.each(matrixPaths)('$name · no valid value survives another malformed token, in either order',({name,key,phrase,run})=>{
  for(const raw of ['0,5','1.000','1,000','1e3','-70','−70','+70','NaN','Infinity','1 000']){
    const valid=phrase(name==='roman'?'I':'70'),bad=phrase(raw);
    for(const text of [`${valid}; ${bad}`,`${bad}; ${valid}`])expect(run(text).values[key],text).toBeUndefined();
  }
});
it.each([0,1,2])('compact GCS component %s rejects the whole malformed token in either order',position=>{
  for(const raw of ['4.5','4,5','4e3','-4','−4','+4','NaN','Infinity','1.000','1 000']){
    const parts=['4','5','6'];parts[position]=raw;
    const bad=`E${parts[0]}V${parts[1]}M${parts[2]}`;
    for(const text of [`E4V5M6; ${bad}`,`${bad}; E4V5M6`]){
      const out=extractParams('glasgow-coma',text);
      expect(out.values,text).toEqual({});
      expect(out.ambiguities.length,text).toBeGreaterThan(0);
    }
  }
});
it('keeps canonical compact GCS, deduplicates equal triples and rejects contradictory triples',()=>{
  const expected={eye:'4',verbal:'5',motor:'6'};
  expect(extractParams('glasgow-coma','E4V5M6').values).toEqual(expected);
  expect(extractParams('glasgow-coma','E4V5M6; E4V5M6').values).toEqual(expected);
  const conflict=extractParams('glasgow-coma','E4V5M6; E3V4M5');
  expect(conflict.values).toEqual({});
  expect(conflict.ambiguities).toContainEqual({field:'eye',reason:'conflict'});
});
