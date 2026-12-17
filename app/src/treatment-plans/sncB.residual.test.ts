import {it,expect} from 'vitest';
import {evaluateSncB,sncBAllergyHistoryKey} from './sncB';
import contract from '../../../clinical/qa/allergy-general-negation.json';
import {buildGuideCase,guideBranches} from './guideCase';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={caseText:'Caso ficticio SNC-B residual',values:{age:'48',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,allergies:'Sin alergias conocidas',meds:'Gentamicina',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selected={vanRequest:true,vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};
it.each(['85651','67282'])('SNC-B residual · %s mantiene primera dosis con aviso específico y vigilancia de aminoglucósidos',vanProduct=>{
  const p=evaluateSncB(episode,{...selected,vanProduct},'',true);
  expect(p.line).toBeDefined();
  expect(JSON.stringify(p.line)).toMatch(/aminoglucósidos/iu);
  expect(JSON.stringify(p.line)).toMatch(/nefrotoxicidad/iu);
  expect(JSON.stringify(p.line)).toMatch(/ototoxicidad/iu);
});
it('SNC-B residual · no autentica como alergia grave una negación, vacío o incertidumbre',()=>{
  for(const history of [...contract.phrases,...contract.uncertain_phrases,''])
    expect(sncBAllergyHistoryKey(history,'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.')).toBe('');
});
it.each(['bacterial-lp','bacterial-defer'])('SNC-B residual · %s exige recibo del literal positivo actual y lo invalida al editar',branch=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  const f={...episode,allergies:'Anafilaxia a vancomicina'};
  const build=(history:string,receipt:string)=>buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...f,allergies:history},undefined,
    {regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',vanSevereAllergy:'yes',vanAllergyHistory:receipt});
  expect(build(f.allergies,'').missing.length).toBeGreaterThan(0);
  expect(build(f.allergies,f.allergies).missing).toEqual([]);
  expect(build(f.allergies+' · dato nuevo',f.allergies).missing.length).toBeGreaterThan(0);
  expect(build('Sin alergias conocidas','Sin alergias conocidas').missing.length).toBeGreaterThan(0);
});
it.each(['bacterial-lp','bacterial-defer'].flatMap(branch=>[
  'Gestación de 20 semanas','Embarazo en curso','TCRR','Hemofiltración venovenosa continua','HDFVVC','Oligoanuria',
  'Pregnancy at 20 weeks','Haemofiltration',
  'Gestación\u034fde 20 semanas','x\u200bTCRR','HDF\u2060VVC','Oligo\ufe0fanuria',
].map(history=>({branch,history}))))('SNC-B-D1 · $branch $history retiene la extensión y conserva base',({branch,history})=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,caseText:history,meds:''},undefined,
    {...selected,regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true});
  expect(p.lines).toHaveLength(1);
  expect(p.lines[0]!.name).toContain('Ceftriaxona');
  expect(p.missing.length).toBeGreaterThan(0);
});
it.each(['No embarazada','No anuria','Sin hemodiálisis','Sin embarazo','Sin gestación','No precisa hemofiltración','Embarazo descartado','No gestación','No TCRR','Sin hemofiltración','No\u034fgestación','Sin\u200bTCRR','sin\u034fanuria'])('SNC-B-D1 · control negativo explícito %s no se convierte en positivo',caseText=>{
  expect(evaluateSncB({...episode,caseText,meds:''},selected,'',true).line).toBeDefined();
});

// Original-language synthetic history; these probes do not certify translations.
const terminology=[
  ['es','Embarazo confirmado','Hemodiálisis','Sin gestación','No precisa hemofiltración'],
  ['en','Confirmed pregnancy','Hemodialysis','Not pregnant','No hemodialysis'],
  ['pt','Gravidez confirmada','Hemodiálise','Não grávida','Sem hemodiálise'],
  ['fr','Patiente enceinte','Hémodialyse','Pas enceinte','Sans hémodialyse'],
  ['de','Patientin schwanger','Hämodialyse','Nicht schwanger','Keine Hämodialyse'],
  ['it','Paziente incinta','Emodialisi','Non incinta','Senza emodialisi'],
  ['ru','Пациентка беременна','Гемодиализ','Не беременна','Гемодиализ не проводится'],
  ['tr','Hasta hamile','Hemodiyaliz','Hamile değil','Hemodiyaliz yok'],
  ['id','Pasien hamil','Hemodialisis','Tidak hamil','Tanpa hemodialisis'],
  ['ar','المريضة حامل','غسيل الكلى','ليست حامل','لا يوجد غسيل الكلى'],
  ['hi','रोगी गर्भवती','हीमोडायलिसिस','गर्भवती नहीं','हीमोडायलिसिस नहीं'],
  ['zh','患者已怀孕','血液透析','未怀孕','无血液透析'],
  ['ja','妊娠中','血液透析','妊娠なし','血液透析なし'],
  ['ko','임신 중','혈액투석','임신 아님','혈액투석 없음'],
];
it.each(terminology.flatMap(([lang,pregnancy,renal,noPregnancy,noRenal])=>['bacterial-lp','bacterial-defer'].map(branch=>({lang,branch,pregnancy,renal,noPregnancy,noRenal}))))('SNC-B-D1 · $lang $branch contradicciones, negaciones locales y positivos posteriores',({branch,pregnancy,renal,noPregnancy,noRenal})=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  const build=(caseText:string)=>buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,caseText,meds:''},undefined,
    {...selected,regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true});
  for(const text of [pregnancy,renal,noPregnancy+'; '+pregnancy,noRenal+'; '+renal]){
    const p=build(text!);expect(p.lines).toHaveLength(1);expect(p.lines[0]!.name).toContain('Ceftriaxona');expect(p.missing.length).toBeGreaterThan(0);
  }
  for(const text of [noPregnancy,noRenal]){const p=build(text!);expect(p.missing).toEqual([]);expect(p.lines).toHaveLength(2);}
});
it.each(['No se descarta embarazo','Sin datos para descartar gestación','No se excluye TCRR','Not pregnant?','Possibly not pregnant','Pas enceinte ?','Sin gestación?','Não grávida?','未怀孕？','임신 아님?'])('SNC-B-D1 · incertidumbre %s no acredita descarte',caseText=>{
  expect(evaluateSncB({...episode,caseText,meds:''},selected,'',true).line).toBeUndefined();
});
it.each(['bacterial-lp','bacterial-defer'])('SNC-B residual · %s no cierra una alergia grave discrepante con la historia',branch=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),episode,undefined,
    {regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:false,vanRequest:false,vanSevereAllergy:'yes'});
  expect(p.lines).toHaveLength(1);
  expect(p.lines[0]!.name).toContain('Ceftriaxona');
  expect(p.missing.join(' ')).toMatch(/alergia.*historia|historia.*alergia/iu);
});
