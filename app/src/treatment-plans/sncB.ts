import {numericField,type ClinicalDecimal} from '../lib/clinicalNumber';
import {episodeNumber} from './episodeNumeric';
import type {TreatmentLine} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {isStrictGeneralAllergyNegation,isAllergyStatusUncertainty} from '../clinical-note/allergyStatus';

export const sncBProducts = {
  '85651': {name:'Normon', source:'3c45c2a89b4c0e'},
  '67282': {name:'Sala', source:'2c2ea25f431fd3'},
  '78672': {name:'MIP', source:'60ce749d6183cf'},
} as const;

export type SncBSelection = {
  numericEntries?:Record<string,ClinicalDecimal>;
  vanRequest?:boolean;
  vanProduct?:string;
  vanPhase?:string;
  vanMgKg?:string;
  vanDiluent?:string;
  vanPregnancyExcluded?:boolean;
  vanRenalStable?:boolean;
  vanNoAminoglycoside?:boolean;
  vanSevereAllergy?:string;
  vanConfirmed?:boolean;
  vanAllergyHistory?:string;
};

export const sncBOffLabel = 'USO FUERA DE FICHA TÉCNICA EN MENINGITIS (AEMPS §4.1) · COBERTURA EMPÍRICA CONDICIONAL (WHO 2025 B.2.2 / ESCMID 2016).';
export const sncBAllergyNote = 'Vancomicina bloqueada. En meningitis bacteriana comunitaria, solicitar valoración por Infecciosas/UCI. Solo con baja carga de tuberculosis, valorar rifampicina en combinación con el especialista (OMS B.2.2). Nota informativa sin prescripción.';
// Adult meningitis only (MDV-01 to MDV-03, owner accepted 2026-12-23). Reference text: it never changes the calculated first dose.
export const sncBDailyMaximum='Máximo en 24 h en meningitis del adulto con función renal normal 4 g, o 3 g si no se pueden medir niveles (OMS 2026, tabla 11). La carga cuenta en las primeras 24 h (criterio de seguridad del proyecto). Si los niveles quedan bajos con 4 g, decidir con Infecciosas o UCI.';
// Community-acquired adult MRSA meningitis (SRM-01 to SRM-05, owner accepted 2026-12-24). Reference text only: no calculation, order or automatic selection.
export const cnsMrsaReference='Meningitis comunitaria del adulto por SARM. Si se sospecha S. aureus (cocos grampositivos en racimos en LCR o sangre, S. aureus en hemocultivos, endocarditis o infección vertebral conocida o sospechada, SARM previo, inyección de drogas o traumatismo craneal penetrante), no retirar la vancomicina hasta conocer la sensibilidad a meticilina. SARM confirmado, vancomicina IV con los máximos indicados, valle 15–20 mg/L y al menos 14 días. Alternativa solo con Infecciosas, si la vancomicina está contraindicada, su CMI es >2 mg/L o fracasa, linezolid 600 mg IV cada 12 h en 30–120 min. Es un uso fuera de ficha y la guía británica de 2021 recomienda no usarlo. No administrar con IMAO ni en las 2 semanas siguientes. Con serotoninérgicos, incluidos opioides, está contraindicado salvo que sea absolutamente necesario. Con vasopresores, control estrecho de la tensión arterial. Rifampicina, cotrimoxazol y daptomicina, solo si lo decide Infecciosas. Rifampicina nunca sola. Ante S. aureus en LCR, suspender dexametasona, repetir hemocultivos, solicitar ecocardiograma y consultar con Infecciosas. RM de columna si hay dolor vertebral o déficit. Neurocirugía si hay colección o déficit. Prolongar el tratamiento si hay foco. No aplicar a niños ni a meningitis asociada a la asistencia.';
export const cnsMrsaSources=[
  ['IDSA 2011','https://doi.org/10.1093/cid/ciq146'],
  ['ESCMID 2016','https://doi.org/10.1016/j.cmi.2016.01.007'],
  ['Reino Unido 2021','https://doi.org/10.1093/jacamr/dlaa114'],
  ['Linezolid Normon · AEMPS 80679','https://cima.aemps.es/cima/dochtml/ft/80679/FT_80679.html'],
] as const;
export const sncBInteractionNote = 'Aminoglucósidos y otros medicamentos nefrotóxicos u ototóxicos, concomitantes o secuenciales, pueden aumentar la nefrotoxicidad y la ototoxicidad de vancomicina. Revisar necesidad y riesgos con el especialista, monitorizar en serie la función renal e individualizar los niveles séricos y la vigilancia auditiva según situación clínica (AEMPS §§4.4–4.5). La restricción cuantitativa de MIP no se traslada a Normon o Sala.';
// This is a receipt for the clinician's review of the literal history, not a diagnosis.
// A missing/negative/uncertain history cannot document a confirmed severe allergy.
export function sncBAllergyHistoryKey(history:string,allergyIssue:string){
  if(!history.trim()||isStrictGeneralAllergyNegation(history)||isAllergyStatusUncertainty(history))return '';
  if(!allergyIssue.includes('antecedente de glucopéptidos'))return '';
  // The family mention guard requires reconciliation even for a negated mention.
  // It cannot itself authenticate a positive allergy. Require a specific positive
  // assertion in the same clause; the clinician still confirms reaction/severity.
  const drug='(?:vancomicina|vancomycin|vankomycin|vankomisin|vancomycine|vancomycinum|vanco|万古霉素|萬古黴素|バンコマイシン|반코마이신|ванкомицин|فانكوميسين|فانكومايسين)';
  const reaction='(?:alergia(?: grave)?|allergy|allergie|anafilaxia|anafilassi|anaphylaxis|anaphylaxie|hipersensibilidad|hypersensitivity)';
  const positive=new RegExp('^(?:(?:antecedente (?:confirmado )?de )?'+reaction+' (?:a |por |to |au |gegen )?'+drug+'|'+drug+'\\s*:\\s*'+reaction+')(?: (?:confirmad[ao]|documentad[ao]|confirmed))?$','u');
  const mention=new RegExp('(?<![\\p{L}\\p{N}])'+drug+'(?![\\p{L}\\p{N}])','u');
  const clauses=history.split(/[;\n.。]/u).map(x=>plain(x).trim()).filter(Boolean);
  // Require a known distinct literal, never infer a different agent from
  // arbitrary words, a class, a pronoun or an unrecognized product alias.
  const distinct='(?:penicilina|penicillin|amoxicilina|amoxicillin|latex)';
  const other=new RegExp('^(?:(?:no |sin |niega |denies |not )?'+reaction+' (?:a |por |to |au |gegen )'+distinct+'|'+distinct+':\\s*'+reaction+')$','u');
  let found=false;
  for(const text of clauses){
    if(mention.test(text)){if(!positive.test(text))return '';found=true;continue;}
    // Do not drop a detached qualification/retraction. Only an explicit record
    // about a different named agent can be separated from the vancomycin record.
    if(!other.test(text))return '';
  }
  return found?history:'';
}

const phaseRanges = {ordinary:[15,20], loading:[25,30]} as const;
const aminoglycoside = /\b(?:iv|ev|im|inh)?(?:amino(?:(?:glu|gli|gly)[ck]o[sz]id|side)|ami[ck]a[cs]in|gentam[yi][cs]in|tobram[yi][cs]in|neom[yi]cin|e?streptom[yi]cin|kanam[yi]cin|plazomicin|netilmicin|paromom[yi]cin|arbekacin|sisomicin)/iu;
const plain=(value:string)=>value.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu,'').toLowerCase();
// Additional class and substance signals for reconciliation only. Normalize
// both sides (including Japanese voicing marks and Hangul decomposition).
const aminoglycosideTerms=[
  'аминогликозид','амикацин','тобрамицин','гентамицин','канамицин','неомицин','плазомицин','стрептомицин',
  '氨基糖苷','阿米卡星','妥布霉素','庆大霉素','卡那霉素','新霉素','普拉佐米星','链霉素',
  'アミノグリコシド','アミカシン','トブラマイシン','ゲンタマイシン','カナマイシン','ネオマイシン','プラゾマイシン','ストレプトマイシン',
  '아미노글리코사이드','아미카신','토브라마이신','겐타마이신','카나마이신','네오마이신','플라조마이신','스트렙토마이신',
  'أمينوغليكوزيد','أميكاسين','توبراميسين','جنتاميسين','كاناميسين','نيومايسين','نيوميسين','بلازوميسين','ستربتوميسين',
  'एमिनोग्लाइकोसाइड','एमिकासिन','अमिकासिन','टोब्रामाइसिन','जेंटामाइसिन','कैनामाइसिन','नियोमाइसिन','प्लाज़ोमाइसिन','स्ट्रेप्टोमाइसिन',
].map(plain);
// Explicit textual exclusions only; «no se descarta» must retain the risk term.
const pregnancyExclusion=/\b(?:no (?:gestante|embarazada|gravida|embarazo|gestacion)|sin (?:embarazo|gestacion)|embarazo descartado|gestacion descartada|not pregnant|no pregnancy|pregnancy (?:excluded|ruled out)|sem gravidez|nao gravida)\b/gu;
const pregnancyRisk=/\b(?:embarazada|gestante|primigesta|multigesta|gestacion|embarazo|pregnant|pregnancy|gestation|gravida|gravidez|gestacao)\b/u;
const renalExclusion=/\b(?:sin|no|no precisa) (?:anuria|oligoanuria|(?:hemo)?dialisis|dialysis|ira inestable|terapia renal sustitutiva|hemofiltracion|hemodiafiltracion|ha?emofiltration|tcrr|trrc|hdfvvc|hfvvc|crrt|rrt|trr|hd|dp)\b/gu;
const renalRisk=/\b(?:(?:oligo)?anuria|anuric[oa]|ira inestable|(?:hemo)?dialisis|dialysis|hemofiltracion|hemodiafiltracion|ha?emofiltration|hdfvvc|hfvvc|cvvhdf|cvvhd|cvvh|tcrr|trrc|hdvvc|hdf|hd|dpca|dp|capd|tsr|crrt|rrt|trr|terapia (?:renal sustitutiva|sustitutiva renal|de reemplazo renal)|renal replacement)\b/u;

// Textual contradictions supplement mandatory clinician confirmations. These are
// bounded terminology checks, not a diagnosis or a claim to understand free text.
// Remove only explicit local exclusions; a later positive remains detectable.
const internationalRisks = {
  pregnancy: [
    ['pregnant|pregnancy','not pregnant|no pregnancy'],
    ['gravida|gravidez|gestacao','nao gravida|sem gravidez|sem gestacao'],
    ['enceinte|grossesse','pas enceinte|non enceinte|absence de grossesse'],
    ['schwanger|schwangere|schwangeren|schwangerer|schwangeres|schwangerschaft','nicht schwanger|keine schwangerschaft'],
    ['incinta|gravidanza','non incinta|nessuna gravidanza'],
    ['беременна|беременность|беременная|беременной|беременных','не беременна|беременность исключена'],
    ['hamile|gebe|gebelik','hamile degil|gebe degil|gebelik yok'],
    ['hamil|kehamilan','tidak hamil|tidak ada kehamilan'],
    ['حامل|حاملة|الحامل|الحمل','ليست حامل|غير حامل|لا يوجد حمل'],
    ['गर्भवती|गर्भावस्था','गर्भवती नहीं|गर्भावस्था नहीं'],
    ['怀孕|妊娠|孕妇','未怀孕|没有怀孕|未妊娠'],
    ['妊娠|妊婦','妊娠していない|妊娠なし'],
    ['임신|임산부|임부','임신 아님|임신하지 않음'],
  ],
  renal: [
    ['hemodialysis|haemodialysis|hemofiltration|haemofiltration','no hemodialysis|no haemodialysis|no hemofiltration|no haemofiltration'],
    ['hemodialise|dialise|dialisada|dialisado|hemofiltracao','sem hemodialise|sem dialise|sem hemofiltracao'],
    ['hemodialyse|dialyse|dialysee|hemofiltration','sans hemodialyse|sans dialyse|sans hemofiltration'],
    ['hamodialyse|dialyse|dialysepflichtig|hamofiltration','keine hamodialyse|keine dialyse|keine hamofiltration'],
    ['emodialisi|dialisi|emofiltrazione','senza emodialisi|senza dialisi|senza emofiltrazione'],
    ['гемодиализ|гемодиализе|гемодиализа|диализ|диализе|диализа|гемофильтрация','без гемодиализа|без диализа|без гемофильтрации|гемодиализ не проводится'],
    ['hemodiyaliz|hemodiyalize|diyaliz|hemofiltrasyon','hemodiyaliz yok|diyaliz yok|hemofiltrasyon yok'],
    ['hemodialisis|hemodialisa|hemofiltrasi|cuci darah','tanpa hemodialisis|tanpa hemodialisa|tanpa hemofiltrasi|tanpa cuci darah'],
    ['غسيل الكلى|غسيل الكلي|غسيل كلوي|الترشيح الدموي','لا غسيل الكلى|بدون غسيل الكلى|لا يوجد غسيل الكلى'],
    ['हीमोडायलिसिस|हेमोडायलिसिस|डायलिसिस','हीमोडायलिसिस नहीं|हेमोडायलिसिस नहीं|डायलिसिस नहीं'],
    ['血液透析|血液滤过|透析','未进行血液透析|无需血液透析|无血液透析|未进行血液滤过|无透析|无需透析'],
    ['血液透析|血液濾過|透析','血液透析なし|血液透析を行っていない|血液濾過なし|透析なし'],
    ['혈액투석|혈액여과|투석','혈액투석 없음|혈액투석 안 함|혈액여과 없음|투석 없음'],
  ],
} as const;
const termPattern=(terms:string)=>{
  const alternatives=terms.split('|').map(plain).sort((a,b)=>b.length-a.length).map(term=>
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(term)
      ?term:'(?<![\\p{L}\\p{N}])'+term+'(?![\\p{L}\\p{N}])');
  return new RegExp(alternatives.join('|'),'gu');
};
const internationalPatterns=Object.fromEntries(Object.entries(internationalRisks).map(([kind,rows])=>[
  kind,{risk:termPattern(rows.map(r=>r[0]).join('|')),excluded:termPattern(rows.map(r=>r[1]).join('|'))},
])) as Record<keyof typeof internationalRisks,{risk:RegExp;excluded:RegExp}>;
// Recognized roots retain inflections/compounds instead of enumerating word forms.
// A signal requires reconciliation; it does not diagnose pregnancy or TRR.
const pregnancyForms=new RegExp('(?<![\\p{L}\\p{N}])(?:embaraz|encint|gesta(?:nt|ci|ti)|pregnan|gravid|schwanger|incint|enceint|беремен|hamile|gebe|ke?hamil)[\\p{L}]*|(?<![\\p{L}\\p{N}])(?:و|ف|ب|ل|ك|ال)*حامل[\\p{L}]*|(?<!避)孕|(?<=避)孕(?![药藥套])|'+plain('गर्भ')+'(?![\\p{L}])','u');
const renalForms=/(?<![\p{L}\p{N}])(?:(?:ha?emo|emo)?dial(?:[iy]s|iz)[\p{L}]*|(?:hemo)?diyal[\p{L}]*|(?:гемо)?диализ[\p{L}]*|nierenersatz[\p{L}]*|trs|tsfr|sled|dialitic[oa]s?|pd|eer|зпт)(?![\p{L}\p{N}])|血液浄化|ultrafiltracion\s+continua|epuration\s+extra[- ]?renale|terapia sostitutiva renale|заместительн[\p{L}]*\s+почечн[\p{L}]*\s+терап[\p{L}]*|(?:ال)?غسيل\s+(?:ال)?كل(?:ى|ي|وي)/u;
function unresolvedQualifier(text:string){
  // An explicit pending antibiotic start does not qualify an adjacent exclusion.
  if(/^pendiente de iniciar (?:el )?antibioticos?$/u.test(text))return false;
  if(/^(?:no confirmad[ao]|sin confirmar|por confirmar|pendiente de confirmar|dudos[ao]|inciert[ao]|desconocid[ao]|pendiente|not confirmed|unconfirmed|uncertain|unclear|doubtful|unknown|pending)(?:\s+(?:aun|todavia|yet))?[?!]*$/u.test(text))return true;
  return /\b(?:pendiente|por confirmar|no confirmad[ao]|dudos[ao]|desconocid[ao]|pending|awaiting|uncertain|probably|likely|en curso|a la espera)\b/u.test(text)&&
    /\b(?:test|prueba|hcg|fur|analitica|confirm[\p{L}]*|result[\p{L}]*|iniciar|inicio)\b/u.test(text);
}

function hasInternationalRisk(text:string,kind:keyof typeof internationalRisks){
  const p=internationalPatterns[kind];
  const clauses=text.split(/[;\n.。]/u).map(value=>value.trim()).filter(Boolean);
  const excluded=(clause:string)=>{
    // A named subject does not alter an otherwise complete exclusion.
    const assertion=clause.replace(/^(?:paciente|patient|patiente|paziente|patientin)\s+/u,'');
    if(kind==='pregnancy'&&/^(?:test|prueba) de embarazo negativ[oa]$/u.test(assertion))return true;
    return [...assertion.matchAll(p.excluded),...assertion.matchAll(kind==='pregnancy'?pregnancyExclusion:renalExclusion)].some(m=>m[0]===assertion);
  };
  if(kind==='pregnancy'&&clauses.some(clause=>
    /\b(?:hcg|fur)\b/u.test(clause)&&/\b(?:pendiente|desconocid[ao]|por confirmar|pending|awaiting|unknown)\b/u.test(clause)))return true;
  return clauses.some((clause,i)=>{
    // Exclude only the qualified non-renal abbreviation; retain any later PD.
    if(kind==='renal')clause=clause.replace(/\bpd(?:\s*\(parkinson\)|\s+por parkinson\b)|\bparkinson\s*\(pd\)/gu,' ');
    if(excluded(clause))return unresolvedQualifier(clauses[i-1]??'')||unresolvedQualifier(clauses[i+1]??'');
    if(kind==='pregnancy'){
      // A result or timeline requires reconciliation, never a pregnancy inference.
      if(/\b(?:amenorrea|fur hace)\b/u.test(clause))return true;
      if(/(?:β|beta[ -]?)?hcg\b/u.test(clause)&&
        (unresolvedQualifier(clause)||/hcg\s*[:=+]?\s*(?:positiv[aoe]|\d|\+)/u.test(clause)))return true;
    }
    return (kind==='pregnancy'?pregnancyRisk:renalRisk).test(clause)||clause.match(p.risk)!==null||
      (kind==='pregnancy'?pregnancyForms:renalForms).test(clause);
  });
}

// A format mark can separate words and another can interrupt the same drug
// or risk term. Check possible starts without generating all 2^n spellings.
// Keep the original whole-history views for exclusions and multiword terms.
export function mixedBoundaryTerms(literal:string){
  const terms=new Set<string>();
  const hidden=/[\p{Cf}\p{Default_Ignorable_Code_Point}]+/gu;
  for(const [token] of literal.matchAll(/[\p{L}\p{M}\p{N}\p{Cf}]+/gu)){
    const parts=token.split(hidden).filter(Boolean);
    if(parts.length<3)continue;
    // All relevant single terms fit in 64 code units. Bound work per mark
    // even for a long malformed token. Never retain a truncated token.
    for(let start=0;start<parts.length-1;start++){
      let term=parts[start]!;
      for(let end=start+1;end<parts.length;end++){
        term+=parts[end]!;
        if(term.length>64)break;
        if(start>0||end<parts.length-1)terms.add(plain(term));
        if(terms.size>256)return null;
      }
    }
  }
  return [...terms];
}

/** Evaluates the first-dose proposal only. No repeated dose or maintenance order. */
export function evaluateSncB(episode:EpisodePlanFacts, s:SncBSelection, allergyIssue:string, baseReviewed:boolean){
  const issues:string[]=[];
  if(s.vanRequest!==true)return {issues};
  if(episode.blocking||episode.conflicts.length||episode.needsReview.length)
    issues.push('Resolver discrepancias de la historia antes de calcular la primera dosis.');
  const literal=[episode.meds,episode.caseText,...(episode.reviewLiterals??[]).map(x=>x.text)].join('\n');
  // Restore only a complete, explicit negation. Keep its clause and neighbours
  // in all views so a qualifier or a second assertion still triggers review.
  const view=literal.replace(/[^;\n.。]+/gu,clause=>{
    const normalized=plain(clause.replace(/^(\s*no)[\p{Cf}\p{Default_Ignorable_Code_Point}]+/iu,'$1 ')).trim();
    return normalized==='no embarazada'?normalized:clause;
  });
  const history=plain(view.replace(/\p{Default_Ignorable_Code_Point}/gu,''));
  // Preserve both split words and control-delimited boundaries, without changing the history.
  const boundaryHistory=plain(view.replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu,' '));
  const terms=mixedBoundaryTerms(view);
  if(!terms)return {issues:['Conciliar el texto con múltiples separadores invisibles antes de revisar la primera dosis.']};
  const histories=[history,boundaryHistory,...terms];
  const product=Object.hasOwn(sncBProducts,s.vanProduct??'')?sncBProducts[s.vanProduct as keyof typeof sncBProducts]:undefined;
  const phase=Object.hasOwn(phaseRanges,s.vanPhase??'')?phaseRanges[s.vanPhase as keyof typeof phaseRanges]:undefined;
  const age=episodeNumber(episode,'age'), weight=episodeNumber(episode,'weight'), clcr=episodeNumber(episode,'crcl');
  const mgKg=numericField(s,'vanMgKg',{unit:'mg/kg'})??NaN;
  const diluent=s.vanDiluent==='saline'?'SF 0,9%':s.vanDiluent==='glucose'?'SG 5%':undefined;
  if(!baseReviewed)issues.push('Confirmar la cobertura de base compatible y la indicación por resistencia local.');
  if(!(age>=18&&age<=120)||s.vanPregnancyExcluded!==true||
    histories.some(text=>hasInternationalRisk(text,'pregnancy')))issues.push('Confirmar edad adulta y descartar embarazo.');
  if(!(weight>=40&&weight<=120))issues.push('Confirmar peso corporal total actual entre 40 y 120 kg.');
  if(!(clcr>=20)||s.vanRenalStable!==true||
    histories.some(text=>hasInternationalRisk(text,'renal')))issues.push('Confirmar ClCr ≥20 mL/min y descartar anuria, IRA inestable y terapia renal sustitutiva. Si hay insuficiencia grave o diálisis, individualizar con el especialista según niveles, función residual y modalidad.');
  if(allergyIssue)issues.push(allergyIssue);
  if(s.vanSevereAllergy==='yes')issues.push(sncBAllergyNote);
  else if(s.vanSevereAllergy!=='no')issues.push('Confirmar ausencia de alergia grave a vancomicina.');
  if(!product)issues.push('Seleccionar expresamente una presentación.');
  if(s.vanProduct==='78672'&&(s.vanNoAminoglycoside!==true||histories.some(text=>aminoglycoside.test(text)||aminoglycosideTerms.some(name=>text.includes(name)))))
    issues.push('Vancomicina MIP retenida. Conciliar aminoglucósidos concomitantes (AEMPS 78672 §4.5).');
  if(!phase||!(mgKg>=phase[0]&&mgKg<=phase[1]))issues.push('Elegir ordinaria o carga y transcribir mg/kg dentro de su rango.');
  if(!diluent)issues.push('Seleccionar el diluyente de uso inmediato.');
  if(s.vanConfirmed!==true)issues.push('Confirmar preparación, vigilancia y lavado de la vía IV antes y después frente a betalactámicos.');
  if(issues.length||!product||!diluent||!phase)return {issues};

  // Quantities are positive. Exact half steps round upward, with a conservative cap.
  // Integer thousandths avoid binary floating-point ambiguity at the half step.
  const units=Math.round(weight*1000)*Math.round(mgKg*1000);
  const rounded=Math.floor((units+125_000_000)/250_000_000)*250;
  const dose=Math.min(2000,rounded);
  const volume=Math.ceil(dose/5), time=Math.max(60,Math.ceil(dose/10));
  const followUp=clcr<50
    ? 'Referencia no prescriptiva, sin programar mantenimiento. Valorar cada 24 h con Infecciosas/Farmacia según niveles y función renal.'
    : 'Sin pauta de mantenimiento. Individualizar según situación renal y niveles, sin inferir normalidad por ClCr. Con función renal normal confirmada, solo como referencia no prescriptiva, 15–20 mg/kg cada 8–12 h (máximo 2 g/dosis). '+sncBDailyMaximum+' Control obligatorio de niveles el día 2 antes de la siguiente dosis. Referencia de valle 10–20 mg/L y 15–20 mg/L si CMI ≥1 mg/L.';
  const line:TreatmentLine={
    id:'guide-snc-b-first-dose',name:'Vancomicina '+product.name+' · AEMPS '+s.vanProduct,dose:dose+' mg',route:'IV',
    timing:'Primera dosis manual única en simulación. Sin mantenimiento programado.',
    administration:'Uso inmediato. '+diluent+' · volumen final mínimo '+volume+' mL · concentración ≤5 mg/mL. Perfusión de al menos '+time+' min y no superar 10 mg/min. Lavar la vía con SF 0,9% antes y después frente a betalactámicos. '+sncBInteractionNote,
    condition:sncBOffLabel+' Resistencia neumocócica local alta confirmada. Solo añadida a la cobertura de base. Vigilar función renal, niveles y reacción a la perfusión. · '+(s.vanPhase==='loading'?'Carga en paciente grave':'Inicial ordinaria')+
      ' · TBW '+String(weight)+' kg × '+String(mgKg)+' mg/kg = '+String(units/1_000_000)+' mg · redondeo a 250 mg'+(rounded>2000?' · aplicado tope conservador de 2000 mg':'')+
      ' · Dosis efectiva tras redondeo/tope: '+(dose/weight).toFixed(2)+' mg/kg'+
      ' · ClCr '+clcr+' mL/min. '+followUp,
    sources:[product.source,'cns-infection'],
  };
  return {issues,line};
}
