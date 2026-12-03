import {expect,it} from 'vitest';
import {acuteText} from '../i18n/acuteText';
import {matchAcuteRegimens} from '../lib/fastAcute';
const r={id:'insulin-dka',label:'DKA — fase inicial',drug:'Insulina soluble/regular',group:'insulin',group_label:'Insulina / DKA',route:'IV',dose_unit:'units/h'};
it.each(['es','pt'])('expands the crisis name without modifying the contract in %s',lang=>{
 for(const term of ['CAD','EHH','DKA','HHS','cetoacidose','cetoacidosis']){
  expect(matchAcuteRegimens(term,[r],lang)).toEqual([r]);
  expect(matchAcuteRegimens('sin '+term,[r],lang)).toEqual([]);
 }
 expect(acuteText(r.label,lang)).toContain(lang==='pt'?'Cetoacidose diabética (CAD)':'Cetoacidosis diabética (CAD)');
 expect(r.label).toBe('DKA — fase inicial');
});
it('does not treat CAD in English as an insulin indication',()=>expect(matchAcuteRegimens('CAD',[r],'en')).toEqual([]));
