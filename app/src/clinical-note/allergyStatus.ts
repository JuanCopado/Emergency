import {isGeneralAllergyNegation} from './integration/engine';
import contract from '../../../clinical/qa/allergy-general-negation.json';
import type {ClinicalNotePayload} from './types';

type History=ClinicalNotePayload['history'];
export type AllergyEntry=History['allergies'][number];

/** Shared folding (contract v2): NFD, combining marks removed, letters of every script kept, lower case, single spaces. */
const fold=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const PREFIX=new RegExp(`^(?:${contract.label_prefixes.join('|')})\\s*[:\\-]\\s*`);
const PHRASES=new Set(contract.phrases);
const UNCERTAIN=new Set(contract.uncertain_phrases);
const core=(line:string)=>fold(line).replace(/^[-•*]\s*/,'').replace(PREFIX,'').replace(/[\s.;,!]+$/,'');
/** C47: the whole line must be one listed general negation (shared contract with the exporter guard); an allergen,
 *  «salvo/excepto», a second sentence or «desconocidas» keeps it literal. Also read as a general negation by the history. */
export const isStrictGeneralAllergyNegation=(line:string):boolean=>PHRASES.has(core(line))&&isGeneralAllergyNegation(line);
/** C47 A1: «No consta», «Alergias desconocidas»…: the allergy status is unknown or not recorded in the source. Never an absence, never a substance. */
export const isAllergyStatusUncertainty=(line:string):boolean=>UNCERTAIN.has(core(line));

/** C47: structured allergy record from the clinician's literal lines. A general written negation is recorded as
 *  allergy_status «none_known» with its literal statement and an empty list (never as a substance); an empty field is
 *  «not_recorded», never a negative finding. A1: an uncertainty line is kept literally in allergy_statement and never becomes
 *  a substance («not_recorded» when it is all there is). Any other content stays literal, entry by entry. */
export function structuredAllergies(lines:string[],toEntry:(line:string)=>AllergyEntry):Pick<History,'allergies'|'allergy_status'|'allergy_statement'>{
  if(!lines.length)return {allergies:[],allergy_status:'not_recorded',allergy_statement:null};
  if(lines.every(isStrictGeneralAllergyNegation))return {allergies:[],allergy_status:'none_known',allergy_statement:lines.join('\n')};
  const uncertain=lines.filter(isAllergyStatusUncertainty),entries=lines.filter(line=>!isAllergyStatusUncertainty(line));
  const statement=uncertain.length?uncertain.join('\n'):null;
  if(!entries.length)return {allergies:[],allergy_status:'not_recorded',allergy_statement:statement};
  return {allergies:entries.map(toEntry),allergy_status:'documented',allergy_statement:statement};
}
