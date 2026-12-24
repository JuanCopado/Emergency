import {episodeNumber} from './episodeNumeric';
import type {PlanContextValue} from './planNumeric';
import {AMBIGUOUS_DECIMAL,clinicalNumber,numericText,numericTransport,type ClinicalDecimal} from '../lib/clinicalNumber';
import {separateMeasurementsInPlace} from '../lib/closedMeasurements';
import {parseDecimal} from '../lib/format';
import {weightChangeAt} from '../lib/weightChange';
import {demographicDoubts} from '../clinical-note/integration/demographicFill';
import type {ActionBlock} from './actionReview';
import {findDate, findDateTime, findDemographics, hasMultipleDates, integrate, makeDoc, upsertDoc, type IntegratedNote, type IntegrationState, type Item} from '../clinical-note/integration/engine';
import type {ClinicalNotePayload} from '../clinical-note/types';
import {reviewNoteMedication} from '../clinical-note/medicationReview';
import {isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';
import {resolveFast} from '../lib/fastResolver';
import {reconcile, textAfter, textBefore, type ReconField, type ReconFieldState, type ReconReceipt, type ReconSource} from '../clinical-note/factReconciliation';

type Field = 'age'|'weight'|'sbp'|'dbp'|'spo2'|'glucose'|'glucoseUnit'|'crcl'|'onsetMinutes'|'nihss'|'careSetting'|'allergy'|'recentAnticoagulant'|'egfr';
type Provenance = {value:string; literal:string; document:string; date:string|null; time:string|null;
  /** C47 audit: set when the literal is a clinician edit; the source fragment stays as its antecedent. */
  origin?:'edit'; original?:string};
export type EpisodePlanFacts = {
  caseText:string;
  reviewLiterals?:{text:string;document:string}[];
  values:Partial<Record<Field,string>>;
  numericEntries?:Record<string,ClinicalDecimal>;
  facts:Partial<Record<Field,Provenance[]>>;
  conflicts:Field[];
  blocking:boolean;
  allergies:string;
  meds:string;
  /** HC-PLAN-01: written corrections and incompatible values per critical field (never resolved automatically). */
  reconciliation:Partial<Record<ReconField,ReconFieldState>>;
  /** Fields whose value is withheld until a clinician confirms it (receipt bound to the exact fingerprint). */
  needsReview:ReconField[];
  /** What is written around the weight that awaits confirmation: a fragment alone («69 kg») may hide «peso previo» or «madre». */
  contexts?:Partial<Record<"weight"|"age",string>>;
  /** Baseline weight, SpO₂ and manual blood pressure are displayed as excluded from calculations. */
  baselines:BaselineTrace[];
  /** Acta A/B/C: visible notices (current SpO₂ against baseline; wording that does not say which value is current). */
  notices:string[];
};
export type BaselineTrace={field:'weight'|'spo2'|'sbp'|'dbp';value:string;literal:string;document:string};

const names:Record<Field,string>={
  age:'Edad',weight:'Peso real',sbp:'PAS',dbp:'PAD',spo2:'SpO₂',glucose:'Glucemia',glucoseUnit:'Unidad de glucemia',
  crcl:'ClCr',onsetMinutes:'Última vez bien (min)',nihss:'NIHSS',careSetting:'Entorno',allergy:'Alergias',recentAnticoagulant:'Anticoagulación y última dosis',egfr:'Filtrado estimado',
};
export {names as episodeFactNames};

export type PlanFactReceipt = ReconReceipt & {episodeId:string;sourceRevision:number};
type ContextSource = {
  numericLanguage?:string;
  noteNumericEntries?:Record<string,ClinicalDecimal>;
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
const manualBaselineLabel = /\b(?:basal|baseline)\b/iu;
/** Clauses of one item: «;», a comma not followed by a digit (decimal comma kept) and a full stop before a space or the end. */
const clausesOf=(text:string)=>text.split(/;|,(?!\d)|\.(?=\s|$)/u);
const escapeRe=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&');
/** Where a written value sits: only in non-«basal» clauses (current), only in «basal» ones (baseline), or both / nowhere
 *  (ambiguous: never used, and the field is flagged instead of guessed). */
function basalPlacement(clauses:string[],value:string):'current'|'baseline'|'ambiguous' {
  const pattern=new RegExp(`(?<![\\d.,/])${escapeRe(value)}(?![\\d/]|[.,]\\d)`,'u');
  const located=clauses.filter(clause=>pattern.test(clause));
  const basal=located.filter(clause=>basalWord.test(clause)).length;
  if(!located.length||basal&&basal<located.length)return 'ambiguous';
  return basal?'baseline':'current';
}
// Acta A/B/C (propietario, 12/12/2026): baseline and current weight/SpO₂ in one fragment. The current value is used,
// the baseline is kept visible as excluded, and wording that does not say which value is current is never guessed.
const currentWord=/(?<![\p{L}\p{N}])(?:actual|actualmente|ahora|hoy|atual|atualmente|agora|hoje|now|current)(?![\p{L}\p{N}])/iu;
const weightLabel=/(?<![\p{L}\p{N}])(?:peso|pesa|weight)(?![\p{L}\p{N}])/iu;
const spo2Labels=/(?<![\p{L}\p{N}])(?:spo2|spo₂|sato2|sato₂|sat|saturaci[oó]n|satura[cç][aã]o)(?![\p{L}\p{N}])/giu;
const otherPercentLabels=/(?<![\p{L}\p{N}])(?:fio2|fio₂|hba1c|hb|hto|hematocrito|fevi|fe|ef|lvef|pef)(?![\p{L}\p{N}])/giu;
type QualifiedField='weight'|'spo2';
type QualifiedResult={current?:string;/** Where the current value is written. */range?:[number,number];baselines:string[];ambiguous:boolean;literal:string};
/** Segments of one fragment: «;», «,» not between digits, a full stop, « y/e/and », and a parenthesis that holds a
 *  number. A parenthesis without a number («(basal)») stays inside its segment as a qualifier. */
function segmentRanges(text:string):[number,number][] {
  const cuts:[number,number][]=[];
  for(const m of text.matchAll(/\(([^()]*)\)/gu))if(/\d/u.test(m[1]??'')){cuts.push([m.index!,m.index!+1]);cuts.push([m.index!+m[0].length-1,m.index!+m[0].length]);}
  for(const m of text.matchAll(/;|,(?!\d)|\.(?=\s|$)|\s(?:y|e|and)\s/giu))cuts.push([m.index!,m.index!+m[0].length]);
  cuts.sort((a,b)=>a[0]-b[0]);
  const ranges:[number,number][]=[];let start=0;
  for(const [s,e] of cuts)if(s>=start){ranges.push([start,s]);start=e;}
  ranges.push([start,text.length]);
  return ranges.filter(([s,e])=>text.slice(s,e).trim());
}
function nearestLabel(before:string):'spo2'|'other'|null {
  const last=(re:RegExp)=>Math.max(-1,...[...before.matchAll(re)].map(m=>m.index!));
  const spo2=last(spo2Labels),other=last(otherPercentLabels);
  return spo2<0&&other<0?null:spo2>other?'spo2':'other';
}
/** Weight (kg, with a weight label) and SpO₂ (%, nearest label SpO₂) values of one fragment, classified as baseline
 *  («basal» in its segment) or current (any other segment). Several distinct current values, or one segment with both
 *  qualifiers or two values, is ambiguous. */
function qualifiedMeasures(text:string):Partial<Record<QualifiedField,QualifiedResult>> {
  const found:{field:QualifiedField;value:string;at:number}[]=[];
  const numbers=separateMeasurementsInPlace(text);
  let invalidWeight=false;
  if(weightLabel.test(text)&&!/\b(?:hace|havia|ha)\s+\d/iu.test(text))
    for(const m of numbers.matchAll(/(?<![\p{L}\d.,+-])(\d{1,3}(?:[.,]\d+)?)\s*kg(?!\p{L}|\/(?!\s*\d[\d.,]*\s*kg(?!\p{L})))(?!\s*(?:[/.*\u00b7]\s*)?m\s?\^?\s?[-\u2212]?\s?[2\u00b2])/giu)){
      // «Peso 72 kg, ha perdido 5 kg»: the 5 is a change of weight. An unclear figure needs review.
      const change=weightChangeAt(text,m.index!,m.index!+m[0].length);
      if(change==='change')continue;
      if(change){invalidWeight=true;continue;}
      const weight=reconcile([{id:'qualified-weight',docId:'episode',order:1,text:m[0],before:numbers.slice(0,m.index!)}]).weight;
      if(weight.status==='single'&&weight.candidate!==null)found.push({field:'weight',value:weight.candidate,at:m.index!});else invalidWeight=true;
    }
  for(const m of text.matchAll(/(?<![\p{L}\d.,+-])(\d{2,3})\s*%/gu))if(nearestLabel(text.slice(0,m.index!))==='spo2')found.push({field:'spo2',value:String(Number(m[1])),at:m.index!});
  const result:Partial<Record<QualifiedField,QualifiedResult>>={};
  const ranges=segmentRanges(text);
  // F3 safeguard kept: a current value whose number is also written in a «basal» segment for another datum stays ambiguous.
  const basalNumbers:{value:string;field:QualifiedField|null}[]=[];
  for(const [s,e] of ranges)if(basalWord.test(text.slice(s,e)))for(const m of text.slice(s,e).matchAll(/\d+(?:[.,]\d+)?/gu)){
    const at=s+m.index!;
    const n=parseDecimal(m[0]);if(n!==null)basalNumbers.push({value:String(n),field:found.find(f=>f.at===at)?.field??null});
  }
  for(const field of ['weight','spo2'] as const){
    const own=found.filter(f=>f.field===field);
    if(!own.length&&!(field==='weight'&&invalidWeight))continue;
    const entry:QualifiedResult={baselines:[],ambiguous:field==='weight'&&invalidWeight,literal:text};
    const current=new Set<string>();let range:[number,number]|undefined;
    for(const [s,e] of ranges){
      const inside=own.filter(f=>f.at>=s&&f.at<e);
      if(!inside.length)continue;
      const segment=text.slice(s,e),basal=basalWord.test(segment),now=currentWord.test(segment);
      if(inside.length>1||basal&&now){entry.ambiguous=true;continue;}
      if(basal)entry.baselines.push(inside[0]!.value);else{current.add(inside[0]!.value);range=[s,e];}
    }
    if(current.size>1||[...current].some(value=>basalNumbers.some(n=>n.value===value&&n.field!==field)))entry.ambiguous=true;
    else if(current.size===1&&!entry.ambiguous){entry.current=[...current][0];entry.range=range;}
    result[field]=entry;
  }
  return result;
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
  const held=new Set<Field>();
  // A written saturation outside 0-100 % is impossible: it is never a usable value, and the field is withheld with a notice.
  const impossible=new Map<Field,Set<string>>();
  const add=(key:Field,value:string,provenance:Omit<Provenance,'value'>)=>{
    if(key==='spo2'&&(Number(value)<0||Number(value)>100)){
      if(!impossible.has(key))impossible.set(key,new Set());
      impossible.get(key)!.add(value);
      return;
    }
    (facts[key]??=[]).push({value,...provenance});
  };
  const current=note.items.filter(item=>item.scope==='current'&&!item.superseded&&!item.resolved);
  const replaced=new Set(note.replaced.map(r=>[r.itemKey,r.factKey].join('/')));
  const episodeField={document:'Dato revisado en el episodio',date:null,time:null};
  const ageEntry=source.noteNumericEntries?.age;
  const rawAge=ageEntry&&numericText(ageEntry)===source.age?clinicalNumber(ageEntry,{unit:source.ageUnit}):/^\d+(?:\.\d+)?$/u.test(source.age)?parseDecimal(source.age):null;
  const age=rawAge===null?null:rawAge/(source.ageUnit==='months'?12:1);
  const ageMonths=source.ageUnit==='months'?(ageEntry&&numericText(ageEntry)===source.age?ageEntry:numericTransport(source.age,{unit:'months'})):undefined;
  const weightEntry=source.noteNumericEntries?.therapyWeight;
  const manualWeight=weightEntry&&numericText(weightEntry)===source.therapyWeight?clinicalNumber(weightEntry,{unit:'kg',minimum:'1',maximum:'180'}):/^\d+(?:\.\d+)?$/u.test(source.therapyWeight)?parseDecimal(source.therapyWeight):null;
  if(source.age!==''&&rawAge===null&&!(source.ageUnit==='years'&&AMBIGUOUS_DECIMAL.test(source.age)))held.add('age');
  if(source.therapyWeight!==''&&manualWeight===null&&!AMBIGUOUS_DECIMAL.test(source.therapyWeight))held.add('weight');
  if(age!==null&&age>=0&&age<=120)add('age',String(age),{...episodeField,literal:source.age});
  if(manualWeight!==null)add('weight',String(manualWeight),{...episodeField,literal:source.therapyWeight});
  const baselines:BaselineTrace[]=[],notices:string[]=[];
  // An impossible written baseline (SpO₂ outside 0-100 %) is not kept as a baseline trace; only a notice remains.
  const addBaseline=(trace:BaselineTrace)=>{
    if(trace.field==='spo2'&&(Number(trace.value)<0||Number(trace.value)>100)){
      notices.push(`${names.spo2} basal: valor escrito fuera de rango (${trace.value} %). Confirmar en la historia; no se usa como basal.`);
      return;
    }
    baselines.push(trace);
  };
  for(const vital of source.vitalSets??[]){
    const basal=manualBaselineLabel.test(vital.time_label??'');
    const pressure=/^(\d{2,3})\s*\/\s*(\d{2,3})(?:\s*mmHg)?$/iu.exec(vital.bp?.trim()??'');
    const provenance={document:vital.source||'Constantes del episodio',date:null,time:vital.time_label};
    if(pressure?.[1]&&pressure[2]){
      if(basal){
        const literal=vital.bp+' · '+vital.time_label;
        addBaseline({field:'sbp',value:pressure[1],literal,document:provenance.document});
        addBaseline({field:'dbp',value:pressure[2],literal,document:provenance.document});
      }else{
        add('sbp',pressure[1],{...provenance,literal:vital.bp??''});
        add('dbp',pressure[2],{...provenance,literal:vital.bp??''});
      }
    }
    if(vital.spo2!==null&&Number.isFinite(vital.spo2)){
      const value=String(vital.spo2);
      if(basal){
        addBaseline({field:'spo2',value,literal:value+' % · '+vital.time_label,document:provenance.document});
      }else add('spo2',value,{...provenance,literal:value+' %'});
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
  const ambiguousBaseline=new Set<Field>();
  // «Peso basal 70 kg, actual 72 kg»: the reconciliation leaves out a text that names a former weight, so it is given the current segment.
  const currentSegments=new Map<string,[number,number]>();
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
        const n=parseDecimal(match[1]??'');if(n===null)held.add(field);if(n!==null)addText(field,String(n),basalOnly?undefined:match.index!+match[0].length);
      }
    }
    if(!activeDate)continue;
    // Acta A/B/C: a fragment qualified as «basal» or current reads weight/SpO₂ by segment instead of by clause.
    const qualified=basalWord.test(item.text)||currentWord.test(item.text)?qualifiedMeasures(item.text):{};
    for(const [field,entry] of Object.entries(qualified) as [QualifiedField,QualifiedResult][]){
      for(const value of entry.baselines)addBaseline({field,value,literal:provenance.literal,document});
      if(entry.ambiguous){
        ambiguousBaseline.add(field);
        notices.push(`${names[field]}: la redacción no delimita cuál es el valor actual («${provenance.literal}»). Confirmar en la historia; no se usa en el cálculo.`);
      }else if(entry.current!==undefined){
        add(field,entry.current,provenance);
        if(field==='weight'&&entry.range&&basalWord.test(item.text))currentSegments.set(item.key,entry.range);
      }
    }
    for(const fact of item.edited?[]:item.facts){
      if(replaced.has([item.key,fact.key].join('/'))||note.referenceDate&&fact.date&&fact.date!==note.referenceDate)continue;
      if((FACT_FIELDS[fact.key]??[]).some(key=>key in qualified))continue;
      if(basalOnly){
        const placement=basalPlacement(clauses,fact.value);
        if(placement==='ambiguous')(FACT_FIELDS[fact.key]??[]).forEach(key=>ambiguousBaseline.add(key));
        if(placement!=='current')continue;
      }
      if(fact.key==='bp'&&fact.unit!=='mmHg'){
        held.add('sbp');held.add('dbp');continue;
      }
      const measured={...provenance,date:fact.date,time:fact.time};
      if(fact.key==='bp'&&/^\d{2,3}\/\d{2,3}$/u.test(fact.value)&&fact.unit==='mmHg'){
        const [sbp='',dbp='']=fact.value.split('/');
        add('sbp',sbp,measured);
        add('dbp',dbp,measured);
      }
      if(fact.numeric===null)continue;
      if(fact.key==='weight'&&fact.unit==='kg'&&!/\b(?:hace|havia|ha)\s+\d/iu.test(item.text)){
        // The engine's rounded numeric projection cannot bypass the shared lexical/unit/range guards.
        const weight = reconcile([{id:item.key,docId:item.docId,order:1,text:item.text,
          before:textBefore(source.integration.docs,item)}]).weight;
        if(weight.status==='single'&&weight.candidate!==null&&Number(weight.candidate)===fact.numeric)add('weight',weight.candidate,measured);
      }
      if(fact.key==='spo2'&&(fact.unit??fact.unitImplied)==='%')add('spo2',String(fact.numeric),measured);
      if(fact.key==='glu'&&['mg/dl','mmol/l'].includes(fact.unit?.toLowerCase()??'')&&/^\d+(?:[.,]\d+)?$/u.test(fact.value)){
        add('glucose',String(fact.numeric),measured);
        add('glucoseUnit',fact.unit?.toLowerCase()==='mg/dl'?'mgdl':'mmol',measured);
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
  if(source.therapyWeight!=='')reconSources.push({id:'form-weight',text:source.therapyWeight,quantity:weightEntry,docId:'episode',order:0,field:'weight'});
  const written=[...source.integration.docs.filter(doc=>doc.id!=='paste'),...['paste','plan-paste'].map(id=>({id,text:source.workspaceText}))];
  const staleItems=new Set(note.flags.filter(flag=>flag.code==='outdated').flatMap(flag=>flag.itemKeys));
  current.filter(item=>{const date=effectiveDate(item);return !staleItems.has(item.key)&&(!note.referenceDate||date===null||date===note.referenceDate);})
    .forEach((item,index)=>{
      reconSources.push({id:item.key,text:item.text,docId:item.docId,offset:item.start,before:textBefore(written,item),after:textAfter(written,item),order:index+1});
      const range=currentSegments.get(item.key);
      if(range)reconSources.push({id:item.key,text:item.text.slice(...range),docId:item.docId,offset:item.start+range[0],order:index+1,only:'weight'});
    });
  // Include independently entered demographics and measured vitals in the same review footprint.
  if(facts.age?.some(f=>f.document===episodeField.document))reconSources.unshift({id:'form-age',text:source.ageUnit==='months'?(ageMonths?.origin.kind==='decimal_control'?numericText(ageMonths):ageMonths?.origin.raw??source.age)+' months':String(age),...(source.ageUnit==='years'?{quantity:ageEntry}:{ageMonths:ageMonths??undefined}),docId:'episode',order:0,field:'age'});
  else if(source.age!==''&&source.ageUnit==='years')reconSources.unshift({id:'form-age',text:source.age,quantity:ageEntry,docId:'episode',order:0,field:'age'});
  for(const [index,vital] of (source.vitalSets??[]).entries()){
    if(manualBaselineLabel.test(vital.time_label??''))continue;
    if(vital.bp)reconSources.unshift({id:'vital-'+index,text:vital.bp.replace(/\s*(?:mmHg)?\s*$/iu,'').replace(/\s/g,''),docId:'episode',order:0,field:'bp'});
  }
  const reconciliation:EpisodePlanFacts['reconciliation']={};
  const numericEntries:Record<string,ClinicalDecimal>={};
  const needsReview:ReconField[]=[];
  const contexts:NonNullable<EpisodePlanFacts['contexts']>={};
  const receipts=(source.reconciliationReceipts??[]).filter(r=>Boolean(source.episodeId)&&Number.isSafeInteger(source.sourceRevision)&&
    r.episodeId===source.episodeId&&r.sourceRevision===source.sourceRevision);
  for(const state of Object.values(reconcile(reconSources,receipts,source.numericLanguage))){
    if(state.calcAllowed&&state.value){
      const observation=state.observations.find(entry=>entry.value===state.value&&entry.quantities);
      const targets=(RECON_TO_FIELDS[state.field]??[]).filter(key=>key!=='glucoseUnit');
      targets.forEach((key,index)=>{const quantity=observation?.quantities?.[index];if(quantity)numericEntries[key]=quantity;});
    }
    // Owner decisions (22 and 23/12/2026): the weight and the age written in the text are shown with their literal and
    // never fill a value by themselves. They stay outside the conflicts: a plan that does not need them is not held.
    if(state.unconfirmed){
      reconciliation[state.field]=state;
      const confirmable=state.field==='age'?'age':'weight';
      delete values[confirmable];
      const observation=state.observations[0]!,item=current.find(entry=>entry.key===observation.sourceId);
      const whole=item?.edited||item?.manual?undefined:written.find(doc=>doc.id===observation.docId)?.text;
      const text=(whole??item?.text??observation.literal).normalize('NFC'),at=Math.max(0,observation.offset-(whole===undefined?item?.start??0:0));
      const from=Math.max(0,at-120),to=at+80;
      contexts[confirmable]=(from>0?'…':'')+text.slice(from,to).replace(/\s+/gu,' ').trim()+(to<text.length?'…':'');
      continue;
    }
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
  // Whatever route read it, a weight or an age without the form field or a confirmation is not usable.
  if(values.age!==undefined&&age===null&&reconciliation.age?.status!=='reconciled')unavailable('age');
  if(values.weight!==undefined&&manualWeight===null&&reconciliation.weight?.status!=='reconciled')unavailable('weight');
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
  for(const [key,values] of impossible){
    unavailable(key);
    notices.push(`${names[key]}: valor escrito fuera de rango (${[...values].join(' / ')} %). Confirmar en la historia; no se usa en el cálculo.`);
  }
  // A first date found in a pasted document is not an explicit episode date. Multiple
  // dates for one field cannot select the older observation or restore a cached value.
  for(const [key,seen] of dates)if(seen.size>1)unavailable(key);
  held.forEach(unavailable);
  if((held.has('sbp')||held.has('dbp'))&&!needsReview.includes('bp'))needsReview.push('bp');
  if(allergyConflict)unavailable('allergy');
  if(note.flags.some(f=>f.code==='med_dose_discrepancy'&&current.some(i=>f.itemKeys.includes(i.key)&&/anticoagul|apixab|rivaroxab|heparin|warfarin/iu.test(i.text))))unavailable('recentAnticoagulant');
  if(conflicts.includes('glucoseUnit')||conflicts.includes('glucose')){
    delete values.glucose;
    delete values.glucoseUnit;
  }
  // Acta B: the current SpO₂ is used; a different baseline is a visible discrepancy, never read as room air.
  const spo2Baselines=[...new Set(baselines.filter(b=>b.field==='spo2').map(b=>b.value))];
  const spo2Now=values.spo2??(facts.spo2?.length===1?facts.spo2[0]?.value:undefined);
  if(spo2Now!==undefined&&spo2Baselines.some(value=>value!==spo2Now))
    notices.unshift(`SpO₂ actual ${spo2Now} % frente a basal ${spo2Baselines.join(' / ')} %: discrepancia con la basal; conciliar en la historia. «Basal» no equivale a aire ambiente ni a una FiO₂ conocida.`);
  const usableText=source.workspaceText===source.integration.excludedPaste||source.integration.docs.some(doc=>doc.id==='paste'&&doc.scope==='prior')?'':source.workspaceText;
  const reviewLiterals=current.map(item=>({text:item.text,
    document:source.integration.docs.find(doc=>doc.id===item.docId)?.name??'Texto del episodio'}));
  // Carry only quantities supported by the final, unrestricted effective value.
  // Temporal/conflict guards below reconciliation remain authoritative.
  for(const [key,entry] of Object.entries(numericEntries))if(values[key as Field]!==numericText(entry)||conflicts.includes(key as Field))delete numericEntries[key];
  if(ageMonths&&values.age===String(age)&&!conflicts.includes('age'))numericEntries.ageMonths=ageMonths;
  return {reviewLiterals,...(Object.keys(numericEntries).length?{numericEntries}:{}),caseText:usableText||current.map(item=>item.text).join('\n'),values,facts,conflicts,
    blocking,allergies,meds,reconciliation,needsReview,...(Object.keys(contexts).length?{contexts}:{}),baselines,notices};
}

/** Apply episode restrictions after merging so persisted manual values cannot reappear at calculation time. */
export function contextForPlan<T extends Record<string,PlanContextValue>>(local:T,episode:EpisodePlanFacts):T {
  const merged:Record<string,PlanContextValue>={...local,...episode.values,caseText:episode.caseText||local.caseText};
  const entries=local.numericEntries;
  if(Object.hasOwn(local,'numericEntries'))merged.numericEntries=entries&&typeof entries==='object'&&!Array.isArray(entries)&&(!episode.caseText||episode.caseText===local.caseText)?Object.fromEntries(Object.entries(entries).filter(([key])=>!Object.hasOwn(episode.values,key)&&!episode.conflicts.includes(key as Field))):{};
  const episodeEntries=Object.fromEntries(Object.entries(episode.numericEntries??{}).filter(([key,entry])=>
    episode.values[key as Field]===numericText(entry)&&!episode.conflicts.includes(key as Field)&&clinicalNumber(entry,{unit:entry.unit})!==null));
  if(episode.numericEntries?.ageMonths&&episode.values.age&&!episode.conflicts.includes('age'))episodeEntries.ageMonths=episode.numericEntries.ageMonths;
  if(Object.keys(episodeEntries).length)merged.numericEntries={...(typeof merged.numericEntries==='object'?merged.numericEntries:{}),...episodeEntries};
  for(const key of episode.conflicts)merged[key]='';
  if(episode.conflicts.includes('weight'))merged.resuscitationWeight='';
  if(episode.conflicts.includes('age')){merged.age='';merged.scope='';merged.weight='';}
  if(episode.conflicts.includes('sbp'))merged.nitrateHemodynamics='';
  if(episode.conflicts.includes('recentAnticoagulant'))merged.lyticClear=false;
  if(episode.needsReview.includes('anticoagulation'))merged.recentAnticoagulant='';
  if(episode.needsReview.includes('creatinine')){merged.crcl='';merged.egfr='';}
  if(episode.blocking || (episode.values.age!==undefined && !(episodeNumber(episode,'age')>=18))){
    for(const key of Object.keys(merged))if(key!=='caseText')merged[key]=key==='numericEntries'?{}:typeof merged[key]==='boolean'?false:'';
  }
  return merged as T;
}

export function isEpisodeField(facts:EpisodePlanFacts,key:string){
  return Object.hasOwn(facts.values,key)||facts.conflicts.includes(key as Field);
}


export function episodeActionBlocks(episode:EpisodePlanFacts, lines:{id:string;name:string;dose:string;route:string;timing:string}[]):ActionBlock[] {
  const blocked:ActionBlock[]=[];
  if(episode.blocking||episode.values.age!==undefined&&!(episodeNumber(episode,'age')>=18)){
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
