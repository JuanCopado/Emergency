import {isGeneralAllergyNegation} from './integration/engine';
import contract from '../../../clinical/qa/allergy-general-negation.json';
import type {ClinicalNotePayload} from './types';

type History=ClinicalNotePayload['history'];
export type AllergyEntry=History['allergies'][number];

const fold=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const PREFIX=new RegExp(`^(?:${contract.label_prefixes.join('|')})\\s*[:\\-]\\s*`);
const PHRASES=new Set(contract.phrases);
/** C47: the whole line must be one listed general negation (shared contract with the exporter guard); an allergen,
 *  «salvo/excepto», a second sentence or «desconocidas» keeps it literal. Also read as a general negation by the history. */
export const isStrictGeneralAllergyNegation=(line:string):boolean=>{
  const core=fold(line).replace(/^[-•*]\s*/,'').replace(PREFIX,'').replace(/[\s.;,!]+$/,'');
  return PHRASES.has(core)&&isGeneralAllergyNegation(line);
};

/** C47: structured allergy record from the clinician's literal lines. A general written negation is recorded as
 *  allergy_status «none_known» with its literal statement and an empty list (never as a substance); an empty field is
 *  «not_recorded», never a negative finding. Any other content stays literal, entry by entry. */
export function structuredAllergies(lines:string[],toEntry:(line:string)=>AllergyEntry):Pick<History,'allergies'|'allergy_status'|'allergy_statement'>{
  if(!lines.length)return {allergies:[],allergy_status:'not_recorded',allergy_statement:null};
  if(lines.every(isStrictGeneralAllergyNegation))return {allergies:[],allergy_status:'none_known',allergy_statement:lines.join('\n')};
  return {allergies:lines.map(toEntry),allergy_status:'documented',allergy_statement:null};
}
