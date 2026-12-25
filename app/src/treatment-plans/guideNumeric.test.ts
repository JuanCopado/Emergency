import {describe,it,expect} from 'vitest';
import {buildGuideCase,guideBranches} from './guideCase';
import {structuredDecimal} from '../lib/clinicalNumber';
import type {EpisodePlanFacts} from './episodePlanFacts';

const base:EpisodePlanFacts={caseText:'Caso ficticio SNC-B',values:{age:'47',weight:'70.1250',crcl:'85'},facts:{},conflicts:[],blocking:false,
  allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selection={regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,
  vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,
  vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};

describe('NUM D · structured episode quantity reaches the existing guide consumers',()=>{
  it.each(guideBranches('cns-infection').filter(b=>['bacterial-lp','bacterial-defer'].includes(b.id)))('$id: canonical transport equals the unambiguous reference; unresolved or forged values stay blocked',branch=>{
    const make=(episode:EpisodePlanFacts)=>buildGuideCase('cns-infection',branch.id,Object.fromEntries(branch.checks.map(check=>[check,'yes' as const])),episode,undefined,selection);
    const reference=make(base);
    const quantity=structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
    const canonical={...base,values:{...base.values,weight:'70.125'},numericEntries:{weight:quantity}};
    const result=make(canonical);
    expect(reference.lines.some(line=>line.id==='guide-snc-b-first-dose')).toBe(true);
    expect(result.lines).toEqual(reference.lines);
    expect(result.missing).toEqual(reference.missing);
    for(const altered of [{...canonical,numericEntries:undefined},{...canonical,numericEntries:{weight:{...quantity,unit:'mg'}}}])
      expect(make(altered).lines.some(line=>line.id==='guide-snc-b-first-dose')).toBe(false);
  });
});
