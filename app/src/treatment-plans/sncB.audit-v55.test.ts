import {expect,it} from 'vitest';
import cases from '../../../clinical/qa/IMP12_SNCB_V55_CASES_20261216.json';
import {evaluateSncB,sncBAllergyHistoryKey} from './sncB';
import {buildGuideCase,guideBranches} from './guideCase';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={caseText:'Caso ficticio',values:{age:'48',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selected={regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};
it.each(cases.rows)('v55 · $id $group $branch $text',row=>{
  const b=guideBranches('cns-infection').find(b=>b.id===row.branch)!;
  const allergy=row.type==='allergy';
  const p=buildGuideCase('cns-infection',row.branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),
    {...episode,...(allergy?{allergies:row.text}:{caseText:row.text})},undefined,
    allergy?{regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',vanSevereAllergy:'yes',vanAllergyHistory:row.text}:selected);
  expect(p.lines[0]!.name).toContain('Ceftriaxona');
  if(row.expected==='retain'){
    expect(p.lines).toHaveLength(1);expect(p.missing.length).toBeGreaterThan(0);
    if(allergy)expect(sncBAllergyHistoryKey(row.text,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe('');
  }else{
    expect(p.missing).toEqual([]);expect(p.lines).toHaveLength(allergy?1:2);
  }
});
it.each(['Anafilaxia a vancomicina; Niega alergia a penicilina','Niega alergia a penicilina; Anafilaxia a vancomicina','Vancomicina: anafilaxia; Penicilina: alergia'])('v55 · registros de otros agentes explícitos separados: %s',text=>{
  expect(sncBAllergyHistoryKey(text,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe(text);
});
it.each(['Anafilaxia a vancomicina; posible','Anafilaxia a vancomicina; not confirmed','Anafilaxia a vancomicina; no alergia a este medicamento'])('v55 · calificación ambigua no se pierde: %s',text=>{
  expect(sncBAllergyHistoryKey(text,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe('');
});
it.each(['No embarazada. No confirmada','No embarazada; dudosa','Not pregnant. Awaiting result','No HD; pendiente'])('v55 · incertidumbre contigua sin nombre repetido: %s',caseText=>{
  expect(evaluateSncB({...episode,caseText},selected,'',true).line).toBeUndefined();
});
