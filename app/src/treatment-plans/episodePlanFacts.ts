import {demographicDoubts} from '../clinical-note/integration/demographicFill';
import type {ActionBlock} from './actionReview';
import {findDate, findDateTime, findDemographics, hasMultipleDates, integrate, makeDoc, upsertDoc, type IntegratedNote, type IntegrationState, type Item} from '../clinical-note/integration/engine';
import type {ClinicalNotePayload} from '../clinical-note/types';
import {reviewNoteMedication} from '../clinical-note/medicationReview';
import {isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';
import {resolveFast} from '../lib/fastResolver';
import {reconcile, type ReconField, type ReconFieldState, type ReconReceipt, type ReconSource} from '../clinical-note/factReconciliation';

type Field = 'age'|'weight'|'sbp'|'dbp'|'spo2'|'glucose'|'glucoseUnit'|'crcl'|'onsetMinutes'|'nihss'|'careSetting'|'allergy'|'recentAnticoagulant'|'egfr';
type Provenance = {value:string; literal:string; document:string; date:string|null; time:string|null;
  /** C47 audit: set when the literal is a clinician edit; the source fragment stays as its antecedent. */
  origin?:'edit'; original?:string;
  /** C47 acta A/C: unit written with the value («kg», «%») and the whole fragment the clause literal comes from. */
  unit?:string; fragment?:string};
export type EpisodePlanFacts = {
  caseText:string;
  values:Partial<Record<Field,string>>;
  facts:Partial<Record<Field,Provenance[]>>;
  conflicts:Field[];
  blocking:boolean;
  allergies:string;
  meds:string;
  /** HC-PLAN-01: written corrections and incompatible values per critical field (never resolved automatically). */
  reconciliation:Partial<Record<ReconField,ReconFieldState>>;
  /** Fields whose value is withheld until a clinician confirms it (receipt bound to the exact fingerprint). */
  needsReview:ReconField[];
  /** C47 acta A/B/C: values written as «basal». Never used for calculation; kept visible with their literal. */
  baseline:Partial<Record<Field,Provenance[]>>;
  /** Visible alerts (current value differs from the baseline). They never choose nor assume anything. */
  alerts:{field:Field;text:string}[];
  /** Fields whose «basal» vs current placement is unclear: value withheld until the clinician clarifies the history. */
  ambiguousBaseline:Field[];
};

const names:Record<Field,string>={
  age:'Edad',weight:'Peso real',sbp:'PAS',dbp:'PAD',spo2:'SpO₂',glucose:'Glucemia',glucoseUnit:'Unidad de glucemia',
  crcl:'ClCr',onsetMinutes:'Última vez bien (min)',nihss:'NIHSS',careSetting:'Entorno',allergy:'Alergias',recentAnticoagulant:'Anticoagulación y última dosis',egfr:'Filtrado estimado',
};
export {names as episodeFactNames};

export type PlanFactReceipt = ReconReceipt & {episodeId:string;sourceRevision:number};
type ContextSource = {
  episodeId?:string;sourceRevision?:number;
  workspaceText:string;
  integration:IntegrationState;
  age:string;
  ageUnit:'years'|'months';
  therapyWeight:string;
  allergies:string;
  meds:string;
  vitalSets?:ClinicalNotePayload['exam']['vitals'];
  /** Clinician confirmations of a corrected value; invalid as soon as the underlying facts change. */
  reconciliationReceipts?:PlanFactReceipt[];
};

// Plan fields that depend on each reconciled critical field.
const RECON_TO_FIELDS:Partial<Record<ReconField,Field[]>>={weight:['weight'],age:['age'],bp:['sbp','dbp'],glucose:['glucose','glucoseUnit'],crcl:['crcl'],onsetMinutes:['onsetMinutes'],allergy:['allergy'],anticoagulation:['recentAnticoagulant'],creatinine:['crcl','egfr']};
const none=/^(?:sin alergias(?: medicamentosas)?(?: conocidas)?|niega alergias(?: medicamentosas)?|sem alergias(?: medicamentosas)?(?: conhecidas)?|nega alergias(?: medicamentosas)?)[.!]?$/iu;

const recent = /\b(?:previa|previo|anterior|habitual|basal|ontem|ayer|estimad[oa]|peso seco|ideal|ajustad[oa]|objetivo)\b/iu;
// F3 (decisión del propietario 10/12/2026): «basal» solo descarta el hecho de su propia cláusula; los demás calificativos
// de antigüedad conservan el descarte de la línea completa.
const recentNotBasal = /\b(?:previa|previo|anterior|habitual|ontem|ayer|estimad[oa]|peso seco|ideal|ajustad[oa]|objetivo)\b/iu;
const basalWord = /\bbasal\b/iu;
/** Clauses of one item: «;», a comma not followed by a digit (decimal comma kept) and a full stop before a space or the end. */
// C47 acta A/B/C: a parenthesis that carries a number and a «basal»/«actual» marker is its own clause («Peso 80 kg (basal 78 kg)»),
// and «y/pero/and/but» ends the clause of a «basal» value («SpO2 92 % basal y 88 % ahora»). Other parentheses (dates) stay attached.
const clauseMarker=/\b(?:basal|actual(?:es|mente)?|ahora|hoy|current(?:ly)?|now|today|atual(?:mente)?|agora|hoje)\b/iu;
const currentMarker=/\b(?:actual(?:es|mente)?|ahora|hoy|agora|hoje|now|current(?:ly)?)\b/iu;
const clausesOf=(text:string)=>text
  .replace(/\(([^()]*)\)/gu,(whole,inner:string)=>/\d/u.test(inner)&&clauseMarker.test(inner)?`;${inner};`:whole)
  .split(/;|,(?!\d)|\.(?=\s|$)|\s+(?:y|e|pero|mas|but|and)\s+/iu);
const escapeRe=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&');
/** C47 acta A/B/C: weight (kg) and SpO₂ (%) per clause. A clause that starts with a bare value inherits the field of the
 *  previous named clause («SpO2 92 % basal y 88 % ahora»). Evidence only: it never selects a value by itself. */
type ScannedValue={field:'weight'|'spo2';value:string;unit:'kg'|'%';basal:boolean;clause:string};
function scanBasalClauses(clauses:string[]):ScannedValue[] {
  const out:ScannedValue[]=[];
  let last:'weight'|'spo2'|null=null;
  const norm=(value:string)=>String(Number(value.replace(',','.')));
  for(const clause of clauses){
    const named:'weight'|'spo2'|null=/\b(?:spo2|sat(?:uraci[oó]n|\.)?)/iu.test(clause)||/spo₂/iu.test(clause)?'spo2'
      :/\b(?:peso|weight)\b/iu.test(clause)?'weight':null;
    const field:'weight'|'spo2'|null=named??last;
    if(!field)continue;
    last=field;
    const match=field==='weight'?/(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*kg\b/iu.exec(clause):/(?<![\d.,])(\d{2,3})\s*%/u.exec(clause);
    if(match?.[1])out.push({field,value:norm(match[1]),unit:field==='weight'?'kg':'%',basal:basalWord.test(clause),clause:clause.trim()});
  }
  return out;
}
/** Where a written value sits: only in non-«basal» clauses (current), only in «basal» ones (baseline), or both / nowhere
 *  (ambiguous: never used, and the field is flagged instead of guessed). */
function basalPlacement(clauses:string[],value:string):'current'|'baseline'|'ambiguous' {
  const pattern=new RegExp(`(?<![\\d.,/])${escapeRe(value)}(?![\\d/]|[.,]\\d)`,'u');
  const located=clauses.filter(clause=>pattern.test(clause));
  const basal=located.filter(clause=>basalWord.test(clause)).length;
  if(!located.length||basal&&basal<located.length)return 'ambiguous';
  return basal?'baseline':'current';
}
/** C47 audit (hallazgo 3): the date written in parentheses right after one measurement of a multi-date fragment
 *  («NIHSS 5 (2026-01-01) / NIHSS 10 (2026-12-10)»). Any other layout stays unresolved (null), never positional. */
function boundDate(text:string,end:number):{date:string|null;time:string|null}|null {
  const tail=/^\s*\(\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2}))(?:[\sT]+([01]?\d|2[0-3]):([0-5]\d))?\s*\)/u.exec(text.slice(end));
  if(!tail?.[1])return null;
  return {date:findDate(tail[1]),time:tail[2]&&tail[3]?tail[2].padStart(2,'0')+':'+tail[3]:null};
}
/** C47 audit (hallazgos 1–2): the date of the effective version of an item (null: no date). An edit carries its own
 *  written date; an edit that drops a date written in the source fragment leaves it unresolved (false), never reused.
 *  A missing date may arrive as null, undefined or '' depending on the path: all mean «no date». */
function effectiveDate(item:Item):string|null|false {
  if(!item.edited)return item.date||null;
  const written=findDate(item.text);
  if(written)return written;
  return findDate(item.raw)?false:item.date||null;
}
/** C47 audit (R3): the clock time of the same effective version as the date. An edit with its own written date takes
 *  its own time (or none); an edit that drops a written date leaves no time instead of reusing the original one. */
function effectiveTime(item:Item):string|null {
  if(!item.edited)return item.time;
  const written=findDateTime(item.text);
  if(written)return written.time;
  return findDate(item.raw)?null:item.time;
}
/** C47 audit (R1–R2): an observation is usable only if it is not qualified as earlier/estimated nor uncertain (as the
 *  projector below requires; «basal» alone keeps the item). */
function eligibleText(text:string):boolean {
  const basalOnly=basalWord.test(text)&&!recentNotBasal.test(text);
  return !((recent.test(text)&&!basalOnly)||uncertain.test(text));
}
/** F3 + C47 (Codex 9be5fd2c, NIHSS basal): the text parts where an explicit field can be read. With «basal» as the only
 *  age qualifier only the non-«basal» clauses count. Shared by the edit-support check and the extraction, so a field
 *  the extraction leaves out is never reported as still supported (and a cached value withdrawn by the edit is held). */
function explicitScopes(text:string):string[] {
  return basalWord.test(text)&&!recentNotBasal.test(text)?clausesOf(text).filter(clause=>!basalWord.test(clause)):[text];
}
/** C47 audit (R1–R2): fields a text writes explicitly (NIHSS, onset, ClCr, the patient's age). */
function writtenFields(text:string):Set<Field> {
  const fields=new Set<Field>();
  for(const [field,pattern] of Object.entries(explicit) as [keyof typeof explicit,RegExp][])if(explicitScopes(text).some(part=>[...part.matchAll(pattern)].length))fields.add(field);
  if(/^\s*(?:edad|idade|paciente|doente|var[oó]n|hombre|homem|mujer|mulher)\b/iu.test(text)){
    const identity=resolveFast(text);
    if(identity.ageYears!==null||identity.ambiguities.includes('age'))fields.add('age');
  }
  return fields;
}
/** C47 audit (hallazgo 4): every explicit age written in alternatives of one fragment, as demographicDoubts splits them,
 *  with the offset where each age ends (to bind its own date). Evidence only: never selects nor fills a value. */
function writtenAges(text:string):{value:string;end:number}[] {
  const lead=findDemographics(text);
  if(!lead?.age)return [];
  const ages=[{value:String(lead.age.value),end:lead.age.end}];
  const cuts=[...text.slice(lead.leadEnd).matchAll(/\b(?:o|u|ou|or|y|e|and)\b|\//giu)].map(m=>({start:lead.leadEnd+m.index!,end:lead.leadEnd+m.index!+m[0].length}));
  for(const [i,cut] of cuts.entries()){
    const part=text.slice(cut.end,cuts[i+1]?.start??text.length);
    const lead2=part.length-part.trimStart().length;
    const trimmed=part.trimStart();
    const own=findDemographics(trimmed)?.age;
    if(own){ages.push({value:String(own.value),end:cut.end+lead2+own.end});continue;}
    const prefix=/^(?:de|com)\s+/iu.exec(trimmed)?.[0].length??0;
    const labelled=findDemographics('edad '+trimmed.slice(prefix))?.age;
    if(labelled)ages.push({value:String(labelled.value),end:cut.end+lead2+prefix+labelled.end-5});
  }
  return ages;
}
const FACT_FIELDS:Record<string,Field[]>={bp:['sbp','dbp'],spo2:['spo2'],weight:['weight'],glu:['glucose','glucoseUnit']};
const uncertain = /\b(?:posible|poss[ií]vel|desconocid[oa]|incertidumbre|pendiente|no consta|sin confirmar|n[aã]o confirmad[oa])\b/iu;
const explicit = {
  nihss:/\bNIHSS\s*[:=]?\s*(\d{1,2})(?!\d|[.,]\d)/giu,
  onsetMinutes:/(?<![\p{L}\p{N}])(?:[úu]ltima\s+vez\s+bien|[úu]ltima\s+vez\s+(?:visto|visto em|vista)\s+bem|last known well)\s*(?::|=|hace|h[aá])?\s*(\d{1,4})\s*(?:min(?:utos?)?)\b/giu,
  crcl:/\b(?:clcr|crcl|aclaramiento de creatinina|depura[cç][aã]o de creatinina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*mL\s*\/\s*min\b(?!\s*(?:\/|por)\s*1)/giu,
} as const;

function projectedNote(source:ContextSource):IntegratedNote {
  const saved=source.integration.docs.find(doc=>doc.id==='paste');
  const same=source.workspaceText===saved?.text;
  if(same||!source.workspaceText.trim()||source.workspaceText===source.integration.excludedPaste){
    const state=saved&&!same?{...source.integration,docs:source.integration.docs.filter(doc=>doc.id!=='paste')}:source.integration;
    return integrate(state,{quickPasteId:'paste'});
  }
  // An unsynchronised paste is only a transient local projection. Do not reuse an
  // old paste's clinician corrections, acknowledgement or patient confirmation.
  const quick=makeDoc({id:'plan-paste',name:'Texto original del episodio',kind:'paste',text:source.workspaceText,scope:saved?.scope??'current'});
  const state={...source.integration,docs:source.integration.docs.filter(doc=>doc.id!=='paste'),acknowledged:[],
    referenceDocId:source.integration.referenceDocId==='paste'?null:source.integration.referenceDocId};
  return integrate(upsertDoc(state,quick),{quickPasteId:quick.id});
}

export function episodePlanFacts(source:ContextSource):EpisodePlanFacts {
  const note=projectedNote(source);
  const blocking=note.blocking||note.needsReference||Boolean(source.integration.inputLanguage&&note.unsupported)||note.quarantined.length>0;
  const facts:EpisodePlanFacts['facts']={};
  const add=(key:Field,value:string,provenance:Omit<Provenance,'value'>)=>{
    (facts[key]??=[]).push({value,...provenance});
  };
  const current=note.items.filter(item=>item.scope==='current'&&!item.superseded&&!item.resolved);
  const replaced=new Set(note.replaced.map(r=>[r.itemKey,r.factKey].join('/')));
  const episodeField={document:'Dato revisado en el episodio',date:null,time:null};
  const age=Number(source.age.replace(',','.'))/(source.ageUnit==='months'?12:1);
  if(/^\d+(?:[.,]\d+)?$/u.test(source.age)&&age>=0&&age<=120)add('age',String(age),{...episodeField,literal:source.age});
  if(/^\d+(?:[.,]\d+)?$/u.test(source.therapyWeight))add('weight',String(Number(source.therapyWeight.replace(',','.'))),{...episodeField,literal:source.therapyWeight});
  const baseline:EpisodePlanFacts['baseline']={};
  for(const vital of source.vitalSets??[]){
    const pressure=/^(\d{2,3})\s*\/\s*(\d{2,3})(?:\s*mmHg)?$/iu.exec(vital.bp?.trim()??'');
    const provenance={document:vital.source||'Constantes del episodio',date:null,time:vital.time_label};
    if(pressure?.[1]&&pressure[2]){
      add('sbp',pressure[1],{...provenance,literal:vital.bp??''});
      add('dbp',pressure[2],{...provenance,literal:vital.bp??''});
    }
    if(vital.spo2!==null&&Number.isFinite(vital.spo2)){
      const value=String(vital.spo2);
      const observation={...provenance,literal:value+' %',unit:'%'};
      if(basalWord.test(vital.time_label??'')){
        (baseline.spo2??=[]).push({...observation,value});
      }else add('spo2',value,observation);
    }
  }
  const allergyConflict=note.flags.some(flag=>flag.code==='allergy_contradiction');
  // HC-PT-01: a specific denial («Nega alergia à dipirona») is not an allergy and is never passed as one; a general
  // denial keeps its literal so that the explicit «none» rule below still applies.
  // C47: a line read as a denial that names no allergen but is not a strict general negation of the shared contract
  // («Sin alergias conocidas salvo penicilina», «NKDA pero reacción a…») keeps its literal, so the allergy it names is
  // never dropped and the medication review below still sees it. It never produces «none».
  const keepAllergyLiteral=(item:Item&{allergy:NonNullable<Item['allergy']>})=>{
    const text=item.text.trim();
    if(item.allergy.polarity==='allergic')return true;
    if(!(item.negated||item.allergy.polarity==='none')||none.test(text))return true;
    return !item.allergy.name.trim()&&!isStrictGeneralAllergyNegation(text);
  };
  const structuredAllergy=current.flatMap(item=>item.allergy&&keepAllergyLiteral(item as Item&{allergy:NonNullable<Item['allergy']>})?[item.text]:[]);
  const allergies=[...new Set([source.allergies,...structuredAllergy].filter(Boolean))].join('\n');
  const meds=[...new Set([source.meds,...current.filter(item=>item.med&&item.med.status==='habitual').map(item=>item.text)].filter(Boolean))].join('\n');

  const dates=new Map<Field,Set<string>>();
  const recordDate=(key:Field,date:string|null)=>{
    if(!date||source.integration.episodeDate)return;
    const seen=dates.get(key)??new Set<string>();seen.add(date);dates.set(key,seen);
  };
  const held=new Set<Field>();
  const ambiguousBaseline=new Set<Field>();
  // F-A01 (PR235): written observations are kept until the date of each field is known, so an ambiguous field keeps
  // every observation with value, date, literal and document while it stays withheld.
  const pending:{key:Field;value:string;provenance:Omit<Provenance,'value'>;active:boolean}[]=[];
  for(const item of current){
    // A fragment containing multiple dates cannot assign one item.date to all its observations.
    const ambiguousDate=hasMultipleDates(item.text);
    for(const fact of item.facts)for(const key of FACT_FIELDS[fact.key]??[]){
      recordDate(key,fact.date??item.date);
      if(ambiguousDate)held.add(key);
    }
    // F3: an item whose only age qualifier is «basal» is kept; only the facts of the «basal» clause are left out.
    const basalOnly=basalWord.test(item.text)&&!recentNotBasal.test(item.text);
    // C47 audit (hallazgos 1–2): the date filter uses the date of the same (effective) version as the value.
    const itemDate=effectiveDate(item);
    const activeDate=itemDate!==false&&(!note.referenceDate||itemDate===null||itemDate===note.referenceDate);
    // C47 audit (H1, R1, R2): an edit that leaves a field the source fragment supported for this episode without support
    // (moved to another date, reclassified as earlier/uncertain, or removed) withholds that field until review, so
    // neither the edited value nor a value kept from the previous state is used silently. Evaluated before the
    // clinical discard of earlier values, which is kept.
    if(item.edited&&!item.negated){
      const rawActive=!note.referenceDate||!item.date||item.date===note.referenceDate;
      const supported=(text:string,active:boolean)=>active&&eligibleText(text)?writtenFields(text):new Set<Field>();
      const now=supported(item.text,activeDate);
      for(const field of supported(item.raw,rawActive))if(!now.has(field))held.add(field);
    }
    if(item.negated||(recent.test(item.text)&&!basalOnly)||uncertain.test(item.text))continue;
    const clauses=basalOnly?clausesOf(item.text):[];

    const document=source.integration.docs.find(doc=>doc.id===item.docId)?.name??'Texto del episodio';
    const provenance:Omit<Provenance,'value'>=item.edited
      ?{literal:item.text,document,date:itemDate||null,time:effectiveTime(item),origin:'edit',original:item.raw}
      :{literal:item.raw||item.text,document,date:item.date,time:item.time};
    const addText=(key:Field,value:string,end?:number)=>{
      // C47 audit (hallazgo 3): inside a multi-date fragment each measurement keeps only the date bound to it.
      const bound=ambiguousDate&&end!==undefined?boundDate(item.text,end):null;
      const date=ambiguousDate?bound?.date??null:itemDate||null;
      const time=ambiguousDate?bound?.time??null:provenance.time;
      recordDate(key,date);
      if(ambiguousDate||itemDate===false)held.add(key);
      pending.push({key,value,provenance:{...provenance,date,time},active:activeDate&&!ambiguousDate});
    };
    if(activeDate&&demographicDoubts(item.text).has('age'))held.add('age');
    if(/^\s*(?:edad|idade|paciente|doente|var[oó]n|hombre|homem|mujer|mulher)\b/iu.test(item.text)){
      const identity=resolveFast(item.text);
      if(!identity.ambiguities.includes('age')&&identity.ageYears!==null)addText('age',String(identity.ageYears));
      else if(identity.ambiguities.includes('age')){
        // C47 audit (hallazgo 4): contradictory explicit ages stay as evidence with date, literal and document; the
        // field stays withheld (no automatic selection, no autofill).
        for(const written of writtenAges(item.text))addText('age',written.value,written.end);
        if(activeDate)held.add('age');
      }
    }
    // Canonical vital matching accepts plain SpO2. Recognize the typographic subscript without changing the literal.
    const subscript=/^\s*SpO₂\s*[:=]?\s*(\d{2,3})\s*%\s*\.?$/iu.exec(item.text);
    if(subscript?.[1])addText('spo2',String(Number(subscript[1])));
    for(const [field,pattern] of Object.entries(explicit) as [keyof typeof explicit,RegExp][]){
      for(const match of explicitScopes(item.text).flatMap(text=>[...text.matchAll(pattern)])){
        if(match[1])addText(field,String(Number(match[1].replace(',','.'))),basalOnly?undefined:match.index!+match[0].length);
      }
    }
    if(!activeDate)continue;
    for(const fact of item.edited?[]:item.facts){
      if(replaced.has([item.key,fact.key].join('/'))||note.referenceDate&&fact.date&&fact.date!==note.referenceDate)continue;
      if(basalOnly){
        const placement=basalPlacement(clauses,fact.value);
        if(placement==='ambiguous')(FACT_FIELDS[fact.key]??[]).forEach(key=>ambiguousBaseline.add(key));
        if(placement!=='current')continue;
      }
      if(fact.key==='bp'&&(fact.unit??fact.unitImplied)!=='mmHg'){
        held.add('sbp');held.add('dbp');continue;
      }
      const measured={...provenance,date:fact.date,time:fact.time};
      if(fact.key==='bp'&&/^\d{2,3}\/\d{2,3}$/u.test(fact.value)&&(fact.unit??fact.unitImplied)==='mmHg'){
        const [sbp='',dbp='']=fact.value.split('/');
        add('sbp',sbp,measured);
        add('dbp',dbp,measured);
      }
      if(fact.numeric===null)continue;
      if(fact.key==='weight'&&fact.unit==='kg'&&!/\b(?:hace|havia|ha)\s+\d/iu.test(item.text))add('weight',String(fact.numeric),{...measured,unit:'kg'});
      if(fact.key==='spo2'&&(fact.unit??fact.unitImplied)==='%')add('spo2',String(fact.numeric),{...measured,unit:'%'});
      if(fact.key==='glu'&&['mg/dl','mmol/l'].includes(fact.unit?.toLowerCase()??'')&&/^\d+(?:[.,]\d+)?$/u.test(fact.value)){
        add('glucose',String(fact.numeric),measured);
        add('glucoseUnit',fact.unit?.toLowerCase()==='mg/dl'?'mgdl':'mmol',measured);
      }
    }
    // C47 acta A/B/C: weight and SpO₂ written in the clauses of an item with «basal». The «basal» ones stay visible and are
    // never used; the current one is used (also when the engine did not read it: «SpO2 actual 88 %», «… y 88 % ahora»).
    // The same number as baseline and current, or a current value that disagrees with another current one, stays withheld.
    if(basalOnly||currentMarker.test(item.text)){
      const scanned=scanBasalClauses(basalOnly?clauses:clausesOf(item.text));
      for(const key of ['weight','spo2'] as const){
        const basalOnes=scanned.filter(s=>s.field===key&&s.basal);
        const currentOnes=scanned.filter(s=>s.field===key&&!s.basal);
        // Each value keeps its own clause as literal (with unit) and the whole fragment as provenance, apart from the other.
        const own=(s:ScannedValue)=>({...provenance,literal:s.clause,fragment:provenance.literal,unit:s.unit});
        for(const s of basalOnes)if(!baseline[key]?.some(b=>b.value===s.value&&b.literal===s.clause))(baseline[key]??=[]).push({value:s.value,...own(s)});
        if(basalOnes.some(b=>currentOnes.some(cu=>cu.value===b.value)))ambiguousBaseline.add(key);
        if(!ambiguousBaseline.has(key))for(const s of currentOnes)if(!facts[key]?.some(f=>f.value===s.value))add(key,s.value,own(s));
      }
    }
    if(/^\s*(?:entorno|contexto|servicio|contexto assistencial)\s*:/iu.test(item.text)){
      if(/\b(?:urgencias|urgências|emerg[eê]ncia)\b/iu.test(item.text))add('careSetting','ed',provenance);
      if(/\b(?:atenci[oó]n primaria|cuidados (?:de sa[uú]de )?prim[aá]rios)\b/iu.test(item.text))add('careSetting','primary',provenance);
    }
  }
  for(const entry of pending){
    if(entry.active||held.has(entry.key)||(dates.get(entry.key)?.size??0)>1)add(entry.key,entry.value,entry.provenance);
  }
  if(!allergyConflict&&allergies&&allergies.split('\n').every(text=>none.test(text.trim()))){
    add('allergy','none',{...episodeField,literal:allergies});
  }
  const values:EpisodePlanFacts['values']={},conflicts:Field[]=[];
  for(const key of Object.keys(facts) as Field[]){
    const unique=new Set(facts[key]?.map(item=>item.value));
    if(unique.size>1)conflicts.push(key);
    else if(!blocking)values[key]=facts[key]?.[0]?.value;
  }
  // HC-PLAN-01: reconcile written corrections across the form value and every current text item, in order. A corrected
  // or incompatible critical value is withheld (no calculation) until a clinician confirms it; only the confirmed value
  // is then used, and any later change invalidates the confirmation. The superseded value is never used.
  const reconSources:ReconSource[]=[];
  if(/^\d+(?:[.,]\d+)?$/u.test(source.therapyWeight))reconSources.push({id:'form-weight',text:source.therapyWeight,docId:'episode',order:0,field:'weight'});
  const staleItems=new Set(note.flags.filter(flag=>flag.code==='outdated').flatMap(flag=>flag.itemKeys));
  current.filter(item=>{const date=effectiveDate(item);return !staleItems.has(item.key)&&(!note.referenceDate||date===null||date===note.referenceDate);})
    .forEach((item,index)=>reconSources.push({id:item.key,text:item.text,docId:item.docId,offset:item.start,order:index+1}));
  // Include independently entered demographics and measured vitals in the same review footprint.
  if(facts.age?.some(f=>f.document===episodeField.document))reconSources.unshift({id:'form-age',text:String(age),docId:'episode',order:0,field:'age'});
  for(const [index,vital] of (source.vitalSets??[]).entries()){
    if(vital.bp)reconSources.unshift({id:'vital-'+index,text:vital.bp.replace(/\s*(?:mmHg)?\s*$/iu,'').replace(/\s/g,''),docId:'episode',order:0,field:'bp'});
  }
  const reconciliation:EpisodePlanFacts['reconciliation']={};
  const needsReview:ReconField[]=[];
  const receipts=(source.reconciliationReceipts??[]).filter(r=>Boolean(source.episodeId)&&Number.isSafeInteger(source.sourceRevision)&&
    r.episodeId===source.episodeId&&r.sourceRevision===source.sourceRevision);
  for(const state of Object.values(reconcile(reconSources,receipts))){
    if(state.status==='absent'||state.status==='single')continue;
    reconciliation[state.field]=state;
    const targets=RECON_TO_FIELDS[state.field]??[];
    if(state.needsReview){
      needsReview.push(state.field);
      for(const key of targets){delete values[key];if(!conflicts.includes(key))conflicts.push(key);}
      continue;
    }
    if(state.status==='reconciled'&&state.value){
      // A receipt for a textual creatinine/medication statement cannot resolve an independent numeric conflict.
      if(['creatinine','anticoagulation','allergy'].includes(state.field))continue;
      for(const key of targets){const at=conflicts.indexOf(key);if(at>=0)conflicts.splice(at,1);}
      if(state.field==='bp'){const [sbp,dbp]=state.value.split('/');if(!blocking&&sbp&&dbp){values.sbp=sbp;values.dbp=dbp;}}
      else if(state.field==='glucose'){const glucose=/^(\d+(?:\.\d+)?)\s*(mg\/dl|mmol\/l)$/u.exec(state.value);if(!blocking&&glucose?.[1]&&glucose[2]){values.glucose=glucose[1];values.glucoseUnit=glucose[2]==='mg/dl'?'mgdl':'mmol';}}
      else if(!['allergy','creatinine','anticoagulation'].includes(state.field)&&targets[0]&&!blocking&&/^\d+(?:\.\d+)?$/u.test(state.value))values[targets[0]]=state.value;
    }
  }
  // Unknown or unconfirmed observations invalidate competing values. Never substitute an indexed eGFR for ClCr.
  const unavailable=(key:Field)=>{delete values[key];if(!conflicts.includes(key))conflicts.push(key);};
  const uncertainFields:[RegExp,Field[]][]=[
    [/\b(?:peso|weight)\b/iu,['weight']], [/\b(?:edad|idade|age)\b/iu,['age']],
    [/\b(?:clcr|crcl|aclaramiento|depuração)\b/iu,['crcl']], [/\b(?:egfr|fg|filtrado)\b/iu,['egfr']],
    [/\b(?:glucemia|glicemia|glucosa|glucose)\b/iu,['glucose','glucoseUnit']],
    [/\b(?:presión arterial|pressão arterial|pa|ta)\b/iu,['sbp','dbp']],
    [/\b(?:última vez bien|last known well|início dos sintomas)\b/iu,['onsetMinutes']],
    [/\b(?:anticoagul\p{L}*|apixab[aá]n|rivaroxab[aá]n|[uú]ltima (?:dosis|dose|toma))\b/iu,['recentAnticoagulant']],
    [/\b(?:alerg\p{L}*|allerg\p{L}*)\b/iu,['allergy']],
  ];
  for(const item of current){
    for(const clause of item.text.split(/[;\n]|[.!?]\s+/u)){
      if(!uncertain.test(clause))continue;
      for(const [pattern,keys] of uncertainFields)if(pattern.test(clause))keys.forEach(unavailable);
    }
  }
  // F3: a value that cannot be placed inside or outside a «basal» clause stays ambiguous and visible, never guessed.
  ambiguousBaseline.forEach(unavailable);
  // A first date found in a pasted document is not an explicit episode date. Multiple
  // dates for one field cannot select the older observation or restore a cached value.
  for(const [key,seen] of dates)if(seen.size>1)unavailable(key);
  held.forEach(unavailable);
  if(allergyConflict)unavailable('allergy');
  if(note.flags.some(f=>f.code==='med_dose_discrepancy'&&current.some(i=>f.itemKeys.includes(i.key)&&/anticoagul|apixab|rivaroxab|heparin|warfarin/iu.test(i.text))))unavailable('recentAnticoagulant');
  if(conflicts.includes('glucoseUnit')||conflicts.includes('glucose')){
    delete values.glucose;
    delete values.glucoseUnit;
  }
  // C47 acta B: SpO₂ written as current and as baseline differ → visible alert. The current value is the one used; the
  // baseline is never read as room air nor as the oxygen support of the current measurement.
  const alerts:EpisodePlanFacts['alerts']=[];
  const currentSpo2=facts.spo2?.[0]?.value,baselineSpo2=baseline.spo2?.[0]?.value;
  if(currentSpo2!==undefined&&baselineSpo2!==undefined&&Number(currentSpo2)!==Number(baselineSpo2))
    alerts.push({field:'spo2',text:`SpO₂ actual ${currentSpo2} % frente a basal ${baselineSpo2} %: discrepancia. Se usa la actual; no se asume aire ambiente ni se toma la basal como referencia.`});
  const usableText=source.workspaceText===source.integration.excludedPaste||source.integration.docs.some(doc=>doc.id==='paste'&&doc.scope==='prior')?'':source.workspaceText;
  return {caseText:usableText||current.map(item=>item.text).join('\n'),values,facts,conflicts,
    blocking,allergies,meds,reconciliation,needsReview,baseline,alerts,ambiguousBaseline:[...ambiguousBaseline]};
}

/** Apply episode restrictions after merging so persisted manual values cannot reappear at calculation time. */
export function contextForPlan<T extends Record<string,string|boolean>>(local:T,episode:EpisodePlanFacts):T {
  const merged:Record<string,string|boolean>={...local,...episode.values,caseText:episode.caseText||local.caseText};
  for(const key of episode.conflicts)merged[key]='';
  if(episode.conflicts.includes('weight'))merged.resuscitationWeight='';
  if(episode.conflicts.includes('age')){merged.age='';merged.scope='';merged.weight='';}
  if(episode.conflicts.includes('sbp'))merged.nitrateHemodynamics='';
  if(episode.conflicts.includes('recentAnticoagulant'))merged.lyticClear=false;
  if(episode.needsReview.includes('anticoagulation'))merged.recentAnticoagulant='';
  if(episode.needsReview.includes('creatinine')){merged.crcl='';merged.egfr='';}
  if(episode.blocking || (episode.values.age!==undefined && Number(episode.values.age)<18)){
    for(const key of Object.keys(merged))if(key!=='caseText')merged[key]=typeof merged[key]==='boolean'?false:'';
  }
  return merged as T;
}

export function isEpisodeField(facts:EpisodePlanFacts,key:string){
  return Object.hasOwn(facts.values,key)||facts.conflicts.includes(key as Field);
}


export function episodeActionBlocks(episode:EpisodePlanFacts, lines:{id:string;name:string;dose:string;route:string;timing:string}[]):ActionBlock[] {
  const blocked:ActionBlock[]=[];
  if(episode.blocking||episode.values.age!==undefined&&Number(episode.values.age)<18){
    blocked.push({targets:['*'],reason:'Conciliar datos de la historia y confirmar el alcance de adulto antes de validar.'});
  }
  if(episode.conflicts.length){
    blocked.push({targets:['plan'],reason:'Resolver datos discordantes en la historia antes de cerrar el conjunto.'});
  }
  if(episode.allergies||episode.meds){
    for(const line of lines){
      const plan='se pauta '+line.name.split('·')[0]?.trim()+' '+line.dose+' '+line.route+' '+line.timing;
      for(const finding of reviewNoteMedication({allergies:episode.allergies,meds:episode.meds,plan})){
        if(finding.severity==='alert'){
          blocked.push({targets:[line.id],reason:'Resolver alerta de alergia antes de validar: '+finding.drug+' / '+finding.allergen+'.'});
        }
      }
    }
  }
  return blocked;
}
