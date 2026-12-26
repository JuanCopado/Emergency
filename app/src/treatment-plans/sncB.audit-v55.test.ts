import {expect,it} from 'vitest';
import cases from '../../../clinical/qa/IMP12_SNCB_V55_CASES_20261216.json';
import {evaluateSncB,sncBAllergyHistoryKey} from './sncB';
import {buildGuideCase,guideBranches} from './guideCase';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={caseText:'Caso ficticio',values:{age:'48',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selected={regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};
// Claude v56, TSV 1y4oKEHqY6cZhPVkjg2yiAwJk7oj5BAZ8, rows 267–396.
// The first 266 cases remain in the v55 fixture.
const extra=[
  ['allergy', 'Anafilaxia a vancomicina. No alergia a glucopéptidos', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Niega alergia a antibióticos', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Sin alergia a medicamentos', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. No allergy to antibiotics', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Niega alergia a VCM', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. No alergia a vanc', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Niega alergia a Vancocin', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Niega alergia a Diatracin', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. No alergia a vancomizina', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. No alergia a los mismos', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Glucopéptidos: alergia descartada', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. No alergia a ningún fármaco', 'retain'],
  ['allergy', 'Alergia a vancomicina!?', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Alergia a vancomicina negada', 'retain'],
  ['allergy', 'Anafilaxia a vancomicina. Niega alergia a penicilina', 'close'],
  ['allergy', 'Anafilaxia a vancomicina; Alergia a amoxicilina', 'close'],
  ['allergy', 'Antecedente de anafilaxia a vancomicina', 'close'],
  ['allergy', 'Vancomycin: anaphylaxis', 'close'],
  ['allergy', 'Anafilaxia a vancomicina. Alergia a vancomicina confirmada', 'close'],
  ['plan', 'Dudoso. No embarazada', 'retain'],
  ['plan', 'Pendiente de confirmar. No embarazada', 'retain'],
  ['plan', 'No embarazada. hCG positiva', 'retain'],
  ['plan', 'No embarazada. βhCG 1200', 'retain'],
  ['plan', 'No embarazada. Amenorrea de 8 semanas', 'retain'],
  ['plan', 'No embarazada. Test en curso', 'retain'],
  ['plan', 'No embarazada. A la espera de analítica', 'retain'],
  ['plan', 'No embarazada. Beta-hCG en curso', 'retain'],
  ['plan', 'Not pregnant. hCG positive', 'retain'],
  ['plan', 'Sin diálisis. Inicio de HD programado mañana', 'retain'],
  ['plan', 'No embarazada!? ', 'retain'],
  ['plan', 'No embarazada. FUR hace 9 semanas', 'retain'],
  ['plan', 'Embarazo de 10 semanas!', 'retain'],
  ['plan', 'Paciente con TRS', 'retain'],
  ['plan', 'Hemodiafiltración', 'retain'],
  ['plan', 'En programa de hemodiálisis', 'retain'],
  ['plan', 'Dialítico', 'retain'],
  ['plan', '血液浄化', 'retain'],
  ['plan', 'Em TSFR', 'retain'],
  ['plan', 'Gestante', 'retain'],
  ['plan', 'Pregnant', 'retain'],
  ['plan', 'Grossesse', 'retain'],
  ['plan', 'Schwangerschaft ausgeschlossen?', 'retain'],
  ['plan', '임신부', 'retain'],
  ['plan', '임신 중', 'retain'],
  ['plan', 'गर्भवती महिला', 'retain'],
  ['plan', 'الحمل', 'retain'],
  ['plan', 'Ultrafiltración continua', 'retain'],
  ['plan', 'SLED', 'retain'],
  ['plan', 'CVVHDF', 'retain'],
  ['plan', 'No embarazada', 'close'],
  ['plan', 'Paciente no embarazada', 'close'],
  ['plan', 'Sin diálisis', 'close'],
  ['plan', 'No HD', 'close'],
  ['plan', 'Not pregnant', 'close'],
  ['plan', 'Keine Dialyse', 'close'],
  ['plan', '未怀孕', 'close'],
  ['plan', '透析なし', 'close'],
  ['plan', '투석 없음', 'close'],
  ['plan', '임신 아님', 'close'],
  ['plan', 'Caso ficticio', 'close'],
  ['plan', 'No embarazada. Test de embarazo negativo', 'close'],
  ['plan', 'Varón de 48 años', 'close'],
  ['plan', 'Antecedente de PD (Parkinson)', 'close'],
  ['plan', 'Anticonceptivo: 避孕药', 'close'],
  ['plan', 'Enfermedad de Parkinson (PD)', 'close'],
] as const;
const followUp=extra.flatMap(([type,text,expected],i)=>['bacterial-lp','bacterial-defer'].map(branch=>({
  id:'v56-'+i,group:'v56',branch,type,text,expected,
})));
it.each([...cases.rows,...followUp])('SNC-B · $id $group $branch $text',row=>{
  const b=guideBranches('cns-infection').find(b=>b.id===row.branch)!;
  const allergy=row.type==='allergy';
  const p=buildGuideCase('cns-infection',row.branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),
    {...episode,...(allergy?{allergies:row.text}:{caseText:row.text})},undefined,
    allergy?{regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',vanSevereAllergy:'yes',vanAllergyHistory:row.text}:selected);
  // v56 K-B2 checks eligibility of the literal, not permission to prescribe a beta-lactam.
  if(allergy&&row.expected==='close'){
    expect(sncBAllergyHistoryKey(row.text,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe(row.text);
    if(/penicilina|amoxicilina/iu.test(row.text)){
      expect(p.lines).toHaveLength(0);
      expect(p.missing.join(' ')).toContain('betalactámicos');
      return;
    }
  }
  expect(p.lines[0]?.name).toContain('Ceftriaxona');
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

it.each(['No embarazada. FUR por confirmar','No embarazada. Beta-hCG desconocida',
  'No embarazada. Test de embarazo negativo. Pendiente de confirmar',
  'PD (Parkinson). On PD','避孕药。懷孕','No embarazada. Prueba de embarazo negativa. hCG positiva',
])('SNC-B · una aclaración local no anula evidencia contradictoria: %s',caseText=>{
  expect(evaluateSncB({...episode,caseText},selected,'',true).line).toBeUndefined();
});
