import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideBranches} from './guideCase';
import {evaluateSncB,sncBAllergyMissing,sncBAllergyNote,sncBProducts,sncBSevereAllergyDocumented,type SncBSelection} from './sncB';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {vancomycinReviewIssue} from './guideRegimens';

const episode:EpisodePlanFacts={
  caseText:'Caso ficticio SNC-B',values:{age:'47',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,
  allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
};
const selection={
  regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,
  vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,
  vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true,
};
const lineId='guide-snc-b-first-dose';
const branches=guideBranches('cns-infection').filter(b=>['bacterial-lp','bacterial-defer'].includes(b.id));
const plan=(b:typeof branches[number],s:Partial<typeof selection>&SncBSelection={},e=episode)=>
  buildGuideCase('cns-infection',b.id,Object.fromEntries(b.checks.map(c=>[c,'yes'])),e,undefined,{...selection,...s});
const evaluate=(s:SncBSelection={},e=episode)=>evaluateSncB(e,{...selection,...s},vancomycinReviewIssue(e.allergies),true);

describe('SNC-B primera dosis manual · simulación',()=>{
  it.each([
    [40,20,750,1000],[60,20,1250,1500],[75,20,1500,2000],
    [80,20,1500,2000],[95,20,2000,2000],[120,20,2000,2000],
  ])('peso %i · redondeo ordinario y carga con tope',(weight,mgKg,ordinary,loading)=>{
    const e={...episode,values:{...episode.values,weight:String(weight)}};
    expect(evaluate({vanMgKg:String(mgKg)},e).line?.dose).toBe(ordinary+' mg');
    expect(evaluate({vanPhase:'loading',vanMgKg:'25'},e).line?.dose).toBe(loading+' mg');
  });
  it.each(branches)('$id · sólo añade una línea explícita con base y fuente de producto',b=>{
    for(const [product,ref] of Object.entries(sncBProducts)){
      const p=plan(b,{vanProduct:product});
      expect(p.missing).toEqual([]);
      const [line]=p.lines.filter(x=>x.id===lineId);
      expect(line?.dose).toBe('1500 mg');
      expect(line?.administration).toContain('300 mL');
      expect(line?.administration).toContain('150 min');
      expect(line?.sources).toContain(ref.source);
      expect(p.sourceIds).toContain(ref.source);
      expect(p.lines).toHaveLength(2);
    }
    expect(plan(b,{vanRequest:false}).lines).toHaveLength(1);
    for(const s of [{vanProduct:''},{vanProduct:'desconocido'},{vanPhase:''},{vanMgKg:'25'},{vanDiluent:''},
      {vanPregnancyExcluded:false},{vanRenalStable:false},{vanConfirmed:false},{vanSevereAllergy:''},{resistance:false}]){
      const p=plan(b,s);
      expect(p.lines).toHaveLength(1);
      expect(p.lines.some(l=>l.id===lineId)).toBe(false);
      expect(p.missing.length).toBeGreaterThan(0);
    }
  });
  it.each(branches)('$id · retiene glucopéptidos, alergia grave y MIP con aminoglucósido',b=>{
    const p=plan(b,{vanSevereAllergy:'yes'});
    expect(p.lines).toHaveLength(1);
    expect(p.missing).toContain(sncBAllergyMissing);
    expect(p.actions.some(x=>x.detail===sncBAllergyNote)).toBe(false);
    const documented=plan(b,{resistance:false,vanRequest:false,vanSevereAllergy:'yes'},
      {...episode,allergies:'Anafilaxia a vancomicina'});
    expect(documented.missing).toEqual([]);
    expect(documented.lines).toHaveLength(1);
    expect(documented.actions.some(x=>x.detail===sncBAllergyNote)).toBe(true);
    expect(plan(b,{vanRequest:false,vanSevereAllergy:'yes'},
      {...episode,allergies:'Sin alergias conocidas\nAnafilaxia a vancomicina'}).missing).toContain(sncBAllergyMissing);
    expect(plan(b,{vanProduct:'78672'},{...episode,meds:'Gentamicina'}).lines).toHaveLength(1);
    expect(plan(b,{}, {...episode,allergies:'Alergia a télavancine'}).lines).toHaveLength(1);
    expect(plan(b,{}, {...episode,allergies:''}).lines).toHaveLength(1);
  });
  it.each(branches)('$id · concilia aminoglucósidos con Normon y Sala y conserva la retención MIP',b=>{
    for(const meds of ['Gentamicina','amicacina','aminoglicosídeo','streptomycin','genta','amika','tobra','gen\u200dtamicina']){
      for(const vanProduct of ['85651','67282']){
        const blocked=plan(b,{vanProduct},{...episode,meds});
        expect(blocked.missing.join(' ')).toContain('vigilancia renal');
        expect(blocked.lines).toHaveLength(1);
        const reviewed=plan(b,{vanProduct,vanAminoglycosideReviewed:true},{...episode,meds});
        const line=reviewed.lines.find(l=>l.id===lineId);
        expect(reviewed.missing).toEqual([]);
        expect(line?.condition).toContain('vigilancia renal y de niveles');
      }
      expect(plan(b,{vanProduct:'78672',vanAminoglycosideReviewed:true},{...episode,meds}).lines).toHaveLength(1);
    }
  });
  it.each(['Sin alergias conocidas','Niega anafilaxia a vancomicina','Sin alergias conocidas\nAnafilaxia a vancomicina',
    'Anafilaxia a vancomicina\nNiega alergia a vancomicina','Alergia grave a vancomicina descartada',
    'Anafilaxia a vancomicina: no','Anafilaxia a vancomicina\nNiega anafilaxia a vancomicina',
    'Anafilaxia a vancomicina\nAlergia a vancomicina descartada'])('historia grave no conciliada: %s',history=>{
    expect(sncBSevereAllergyDocumented(history)).toBe(false);
  });
  it.each(['Anafilaxia a vancomicina','Anaphylaxis to vancomycin','Reação alérgica grave à vancomicina.'])('conserva una afirmación explícita: %s',history=>{
    expect(sncBSevereAllergyDocumented(history)).toBe(true);
  });
  it.each([{age:'17'},{weight:'39,999'},{weight:'120,001'},{weight:''},{crcl:'19,999'},{crcl:''}])('retiene datos ausentes o incompatibles %j',values=>{
    expect(evaluate({}, {...episode,values:{...episode.values,...values}}).line).toBeUndefined();
  });
  it('usa los límites físicos de la dosis y distingue el seguimiento renal',()=>{
    for(const [weight,dose] of [[50,1000],[75,1500],[100,2000]] as const){
      const line=evaluate({}, {...episode,values:{...episode.values,weight:String(weight),crcl:'49,9'}}).line;
      expect(line?.administration).toContain(dose/5+' mL');
      expect(line?.administration).toContain(dose/10+' min');
      expect(line?.condition).toContain('cada 24 h');
      expect(line?.timing).not.toMatch(/24 h|8 h|12 h/u);
    }
    expect(evaluate({}, {...episode,values:{...episode.values,weight:'40'}}).line?.administration).toContain('75 min');
    expect(evaluate({}, {...episode,values:{...episode.values,weight:'40'}}).line?.dose).toBe('750 mg');
    expect(evaluate({vanMgKg:'15'}, {...episode,values:{...episode.values,weight:'40'}}).line?.administration).toContain('60 min');
    expect(evaluate().line?.condition).toContain('Con función renal normal confirmada');
  });
});
