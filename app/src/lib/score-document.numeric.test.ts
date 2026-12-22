import {describe,it,expect} from 'vitest';
import {candidates,type Field} from './score-document';
import {clinicalNumber} from './clinicalNumber';
const creatinine:Field={key:'creatinine',label:'Creatinina',type:'number',unit:'mg/dL',optional:false};
describe('H4/H5 · document observations never disappear or lose numeric provenance',()=>{
  it.each([false,true])('keeps both ambiguous and valid observations, reverse=%s',reverse=>{
    const lines=['Creatinina 1.200 mg/dL','Creatinina 0.9 mg/dL'];
    const result=candidates([creatinine],reverse?lines.reverse():lines).creatinine!;
    expect(result).toHaveLength(2);
    expect(result.find(c=>c.source.includes('1.200'))).toMatchObject({value:'1.200',unresolved:'ambiguous'});
    expect(result.find(c=>c.source.includes('0.9'))?.numeric?.origin).toEqual({kind:'validated_text',raw:'0.9'});
  });
  it('retains the complete unambiguous original across canonical normalization',()=>{
    const result=candidates([creatinine],['Creatinina 1.2000 mg/dL']).creatinine![0]!;
    expect(result.value).toBe('1.2');
    expect(result.numeric?.origin).toEqual({kind:'validated_text',raw:'1.2000'});
    const weight:Field={key:'weight',label:'Peso',type:'number',unit:'kg',minimum:1,maximum:180,optional:false};
    const selected=candidates([weight],['Peso 70.1250 kg']).weight![0]!;
    expect(selected.value).toBe('70.125');
    expect(clinicalNumber(selected.numeric!,{unit:'kg'})).toBe(70.125);
  });
  it.each(['Creatinina 1,200 mg/dL','Creatinina 1 200 mg/dL','Creatinina 1.2e3 mg/dL','Creatinina 1.200 mg/L','Creatinina 1.200'])('retains rejected evidence without rescuing a numeric prefix: %s',source=>{
    const result=candidates([creatinine],[source,'Creatinina 0.9 mg/dL']).creatinine!;
    expect(result).toHaveLength(2);
    expect(result[0]!.unresolved).toBe('invalid');
    expect(clinicalNumber(result[0]!.value,{unit:'mg/dL'})).toBeNull();
  });
});

it('a unit beginning with digits is peeled as a unit, without absorbing it into the quantity or accepting grouped numbers',()=>{
 const field={key:'platelets',label:'Plaquetas',type:'number' as const,optional:false,unit:'10³/µL'};
 const valid=candidates([field],['Plaquetas: 200 10³/μL']).platelets!;
 expect(valid[0]?.numeric?.origin).toEqual({kind:'validated_text',raw:'200'});expect(valid[0]?.numeric?.unit).toBe('10³/µL');
 const grouped=candidates([field],['Plaquetas: 1 000 10³/μL']).platelets!;expect(grouped[0]?.unresolved).toBe('invalid');expect(grouped[0]?.numeric).toBeUndefined();
});
