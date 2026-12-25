import {expect,it} from 'vitest';
import {evaluateSncB,sncBAllergyHistoryKey} from './sncB';
import {buildGuideCase,guideBranches} from './guideCase';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={caseText:'Caso ficticio',values:{age:'48',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selected={regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};
const branches=['bacterial-lp','bacterial-defer'];
const plan=(branch:string,caseText:string)=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  return buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,caseText},undefined,selected);
};
it.each([
  'Primigesta','terapia de reemplazo renal','terapia sustitutiva renal','TSR','DPCA','HDF','HDVVC',
  'CAPD','em diálise','dialyse','dialysée','Schwangere','Dialyse','dialysepflichtig','dialisi',
  'беременной','на гемодиализе','диализ','gebe','diyaliz','hemodiyalize','cuci darah',
  'الحامل','حاملة','غسيل كلوي','غسيل الكلي','डायलिसिस','孕妇','透析','腹膜透析','妊婦','임산부','투석','복막투석',
])('v54 D1-R · %s retiene solo la extensión en ambas ramas',text=>{
  for(const branch of branches){const p=plan(branch,text);expect(p.lines).toHaveLength(1);expect(p.lines[0]!.name).toContain('Ceftriaxona');expect(p.missing.length).toBeGreaterThan(0);}
});
it.each([
  'Probablemente no embarazada','Quizá no embarazada','Dudoso: no embarazada','Likely not pregnant','Probably not pregnant',
  'No pregnancy test performed','Sin gestación conocida','No hemodiálisis hoy, programada mañana',
  'Not pregnant, test pending','Sin embarazo documentado','No TCRR actualmente, indicada mañana',
])('v54 D1-U · %s no equivale a un descarte íntegro',text=>{
  for(const branch of branches){const p=plan(branch,text);expect(p.lines).toHaveLength(1);expect(p.missing.length).toBeGreaterThan(0);}
});
it.each([
  'No alergia a vancomicina','Niega alergia a vancomicina','¿Alergia a vancomicina?','Posible alergia a vancomicina',
  'Vancomicina: tolerada sin reacción','Probable anafilaxia a vancomicina','Alergia a vancomicina negada',
  'No allergy to vancomycin','Possible allergy to vancomycin','Not allergic to vancomycin',
  'Anafilaxia a teicoplanina','Duda de alergia a vancomicina','Family history of allergy to vancomycin',
  'Vancomycin allergy はない','Anafilaxia a vancomicina; No alergia a vancomicina',
  'Alergia a vancomicina sin confirmar','Anafilaxia a vancomicina no documentada',
])('v54 B2-R · %s no autentica el recibo de alergia grave',allergies=>{
  const issue='Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.';
  expect(sncBAllergyHistoryKey(allergies,issue)).toBe('');
  for(const branch of branches){
    const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
    const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,allergies},undefined,
      {regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',vanSevereAllergy:'yes',vanAllergyHistory:allergies});
    expect(p.lines).toHaveLength(1);expect(p.missing.length).toBeGreaterThan(0);
  }
});
it.each(['Anafilaxia a vancomicina','Vancomicina: anafilaxia','Niega alergia a penicilina; Anafilaxia a vancomicina'])('v54 B2-R · %s conserva el recibo positivo específico',history=>{
  expect(sncBAllergyHistoryKey(history,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe(history);
});
it('v54 nit · cálculo bruto con punto decimal; misma dosis, volumen y tiempo',()=>{
  const p=evaluateSncB(episode,{...selected,vanMgKg:'17.5'},'',true);
  expect(p.line?.condition).toContain('75 kg × 17.5 mg/kg = 1312.5 mg');expect(p.line?.dose).toBe('1250 mg');
  expect(p.line?.administration).toContain('250 mL');expect(p.line?.administration).toContain('125 min');
});
