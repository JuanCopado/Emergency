import {isGeneralAllergyNegation} from './integration/engine';
import type {ClinicalNotePayload} from './types';

type History=ClinicalNotePayload['history'];
export type AllergyEntry=History['allergies'][number];

/** C47: structured allergy record from the clinician's literal lines. A general written negation is recorded as
 *  allergy_status «none_known» with its literal statement and an empty list (never as a substance); an empty field is
 *  «not_recorded», never a negative finding. Any other content stays literal, entry by entry. */
export function structuredAllergies(lines:string[],toEntry:(line:string)=>AllergyEntry):Pick<History,'allergies'|'allergy_status'|'allergy_statement'>{
  if(!lines.length)return {allergies:[],allergy_status:'not_recorded',allergy_statement:null};
  if(lines.every(isGeneralAllergyNegation))return {allergies:[],allergy_status:'none_known',allergy_statement:lines.join('\n')};
  return {allergies:lines.map(toEntry),allergy_status:'documented',allergy_statement:null};
}
