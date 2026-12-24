import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideBranches} from './guideCase';
import {cnsMrsaReference,evaluateSncB,sncBAllergyNote,sncBDailyMaximum,sncBProducts,type SncBSelection} from './sncB';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {cnsComparison,vancomycinReviewIssue} from './guideRegimens';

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
const plan=(b:typeof branches[number],s:Partial<typeof selection>={},e=episode)=>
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
  it('indica el máximo en 24 h sin cambiar la primera dosis',()=>{
    expect(sncBDailyMaximum).toContain('función renal normal 4 g, o 3 g si no se pueden medir niveles');
    expect(cnsComparison.vancomycin).toContain(sncBDailyMaximum);
    const line=evaluate({vanPhase:'loading',vanMgKg:'30'}).line;
    expect(line?.dose).toBe('2000 mg');
    expect(line?.condition).toContain(sncBDailyMaximum);
    // Con ClCr <50 mL/min no se ofrece la referencia de función renal normal.
    expect(evaluate({},{...episode,values:{...episode.values,crcl:'45'}}).line?.condition).not.toContain(sncBDailyMaximum);
  });
  it('muestra la referencia de SARM sin convertirla en propuesta',()=>{
    expect(cnsComparison.mrsa).toContain(cnsMrsaReference);
    for(const text of ['no retirar la vancomicina hasta conocer la sensibilidad a meticilina','valle 15–20 mg/L y al menos 14 días','linezolid 600 mg IV cada 12 h en 30–120 min',
      'CMI es >2 mg/L','fuera de ficha','la guía británica de 2021 recomienda no usarlo','No administrar con IMAO ni en las 2 semanas siguientes','incluidos opioides, está contraindicado salvo',
      'Rifampicina nunca sola','suspender dexametasona','No aplicar a niños ni a meningitis asociada a la asistencia'])expect(cnsMrsaReference).toContain(text);
    for(const b of branches)expect(JSON.stringify(plan(b,{}))).not.toMatch(/linezolid|rifampicina nunca sola/iu);
  });
  it.each(branches)('$id · retiene glucopéptidos, alergia grave y MIP con aminoglucósido',b=>{
    const p=plan(b,{vanSevereAllergy:'yes'});
    expect(p.lines).toHaveLength(1);
    expect(p.actions.some(x=>x.detail===sncBAllergyNote)).toBe(true);
    expect(plan(b,{vanProduct:'78672'},{...episode,meds:'Gentamicina'}).lines).toHaveLength(1);
    expect(plan(b,{}, {...episode,allergies:'Alergia a télavancine'}).lines).toHaveLength(1);
    expect(plan(b,{}, {...episode,allergies:''}).lines).toHaveLength(1);
  });
  it.each([{age:'17'},{weight:'39,999'},{weight:'120,001'},{weight:''},{crcl:'19,999'},{crcl:''}])('retiene datos ausentes o incompatibles %j',values=>{
    expect(evaluate({}, {...episode,values:{...episode.values,...values}}).line).toBeUndefined();
  });
  it.each(branches)('$id · no se salta la base, la conciliación ni los bloqueos específicos',b=>{
    const has=(p:ReturnType<typeof plan>)=>p.lines.some(l=>l.id===lineId);
    expect(has(plan(b,{}, {...episode,values:{...episode.values,weight:'49'}}))).toBe(false);
    expect(has(plan(b,{reviewedRegimen:''}))).toBe(false);
    for(const caseText of ['Embarazada','Anuria','Hemodiálisis','HD','DP','IRA inestable','CRRT']){
      expect(has(plan(b,{}, {...episode,caseText}))).toBe(false);
    }
    expect(has(plan(b,{vanProduct:'78672',vanNoAminoglycoside:false}))).toBe(false);
    expect(has(plan(b,{vanProduct:'67282'},{...episode,meds:'Gentamicina'}))).toBe(true);
    for(const allergies of ['Vancomicina','Anafilaxia a vancomicina','Glucopéptidos','Vancocin','Alergias desconocidas'])
      expect(has(plan(b,{}, {...episode,allergies}))).toBe(false);
    const p=plan(b,{vanRequest:false,resistance:false,vanSevereAllergy:'yes'});
    expect(p.actions.some(a=>a.detail===sncBAllergyNote)).toBe(true);
    expect(JSON.stringify(p)).not.toMatch(/linezolid|teicoplanina|daptomicina|AUC\/MIC/iu);
  });
  it('respeta el empate positivo, los extremos y la función renal sin mantenimiento',()=>{
    expect(evaluate({vanMgKg:'15'}).line?.dose).toBe('1250 mg');
    expect(evaluate({vanPhase:'loading',vanMgKg:'30'}, {...episode,values:{...episode.values,crcl:'20'}}).line?.dose).toBe('2000 mg');
    for(const vanMgKg of ['14,999','20.001','15e0','20 mg',''])expect(evaluate({vanMgKg}).line).toBeUndefined();
    expect(evaluate({}, {...episode,blocking:true}).line).toBeUndefined();
  });
  it('usa los límites físicos de la dosis y distingue el seguimiento renal',()=>{
    for(const [weight,dose] of [[50,1000],[75,1500],[100,2000]] as const){
      const line=evaluate({}, {...episode,values:{...episode.values,weight:String(weight),crcl:'49.9'}}).line;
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
