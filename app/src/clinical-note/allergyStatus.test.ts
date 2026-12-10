// C47 · alergias estructuradas. Casos SINTÉTICOS. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,it,expect} from 'vitest';
import {structuredAllergies,isStrictGeneralAllergyNegation} from './allergyStatus';
import {isGeneralAllergyNegation} from './integration/engine';
import contract from '../../../clinical/qa/allergy-general-negation.json';

const entry=(substance:string)=>({substance,class:null,reaction:null,severity:null,confirmed:null});

describe('C47 · negación general de alergias en el JSON estructurado', () => {
  it.each(['no conocidas.','Sin alergias medicamentosas conocidas.','NKDA','Niega alergias.','Sem alergias conhecidas.','No known drug allergies'])('«%s» → none_known con el literal y sin sustancia', line => {
    expect(structuredAllergies([line],entry)).toEqual({allergies:[],allergy_status:'none_known',allergy_statement:line});
  });
  it('una alergia escrita queda documentada y literal', () => {
    expect(structuredAllergies(['Penicilina (exantema)'],entry)).toEqual({allergies:[entry('Penicilina (exantema)')],allergy_status:'documented',allergy_statement:null});
  });
  it('una negación específica de un fármaco no es «sin alergias conocidas»', () => {
    expect(structuredAllergies(['Niega alergia a dipirona'],entry).allergy_status).toBe('documented');
  });
  it('«alergias desconocidas» no se convierte en negación (A1: incertidumbre literal, sin sustancia)', () => {
    const r=structuredAllergies(['Alergias desconocidas'],entry);
    expect(r.allergy_status).not.toBe('none_known');
    expect(r).toEqual({allergies:[],allergy_status:'not_recorded',allergy_statement:'Alergias desconocidas'});
  });
  it('mezcla de negación y alergia: se conserva todo literal como documentado', () => {
    const r=structuredAllergies(['no conocidas.','Penicilina'],entry);
    expect(r.allergy_status).toBe('documented');expect(r.allergies.map(a=>a.substance)).toEqual(['no conocidas.','Penicilina']);
  });
  it('campo vacío → not_recorded, nunca negación', () => {
    expect(structuredAllergies([],entry)).toEqual({allergies:[],allergy_status:'not_recorded',allergy_statement:null});
  });
});

describe('C47 · contrato compartido de negación general (app ↔ guarda del exportador)', () => {
  it.each(contract.cases.none_known)('«%s» → none_known', line => {
    expect(structuredAllergies([line],entry)).toEqual({allergies:[],allergy_status:'none_known',allergy_statement:line});
  });
  it.each(contract.cases.documented)('«%s» → documented, literal, nunca negación general', line => {
    expect(structuredAllergies([line],entry)).toEqual({allergies:[entry(line)],allergy_status:'documented',allergy_statement:null});
  });
  it.each(contract.phrases)('la frase «%s» también es negación general para la historia clínica', phrase => {
    expect(isGeneralAllergyNegation(phrase)).toBe(true);
    expect(isStrictGeneralAllergyNegation(phrase)).toBe(true);
  });
});
