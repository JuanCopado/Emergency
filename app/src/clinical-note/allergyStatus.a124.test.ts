/**
 * C47 · auditoría A (Codex, PR237 fb6b4e83): A1 incertidumbre sin sustancia y A2 normalización Unicode en el payload de la app.
 * Datos ficticios. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import {describe, expect, it} from 'vitest';
import {isAllergyStatusUncertainty, isStrictGeneralAllergyNegation, structuredAllergies} from './allergyStatus';
import contract from '../../../clinical/qa/allergy-general-negation.json';

const entry=(substance:string)=>({substance,class:null,reaction:null,severity:null,confirmed:null});

describe('A1 · incertidumbre sin sustancia ficticia', () => {
  it.each(['No consta','Alergias desconocidas','Desconocidas.','- Alergias: no consta'])('«%s» conserva el literal como incertidumbre, sin sustancia', line => {
    expect(structuredAllergies([line],entry)).toEqual({allergies:[],allergy_status:'not_recorded',allergy_statement:line});
  });
  it('junto a un alérgeno: el alérgeno es la única sustancia y la incertidumbre queda literal', () => {
    expect(structuredAllergies(['Penicilina (exantema)','No consta'],entry)).toEqual({allergies:[entry('Penicilina (exantema)')],allergy_status:'documented',allergy_statement:'No consta'});
  });
  it('se mantiene la distinción con la negación general confirmada y con el campo vacío', () => {
    expect(structuredAllergies(['Sin alergias conocidas'],entry)).toEqual({allergies:[],allergy_status:'none_known',allergy_statement:'Sin alergias conocidas'});
    expect(structuredAllergies([],entry)).toEqual({allergies:[],allergy_status:'not_recorded',allergy_statement:null});
    expect(structuredAllergies(['Niega alergias.','No consta'],entry).allergy_status).not.toBe('none_known');
    expect(isStrictGeneralAllergyNegation('No consta')).toBe(false);
    expect(isStrictGeneralAllergyNegation('Alergias desconocidas')).toBe(false);
  });
});

describe('A2 · normalización que conserva letras no latinas', () => {
  it.each(['No conocidas. 青霉素','NKDA — 青霉素','Sin alergias conocidas. Пенициллин'])('«%s» no es una negación general y queda como alergia documentada', line => {
    expect(isStrictGeneralAllergyNegation(line)).toBe(false);
    expect(structuredAllergies([line],entry)).toEqual({allergies:[entry(line)],allergy_status:'documented',allergy_statement:null});
  });
  it('controles: negaciones válidas con mayúsculas o acentos y texto mixto latino', () => {
    for(const line of ['Alergias: no conocidas.','NKDA','SIN ALERGIAS CONOCIDAS','Sín alergías conocidas'])expect(isStrictGeneralAllergyNegation(line)).toBe(true);
    for(const line of ['No conocidas. Amoxicilina','Sin alergias conocidas salvo penicilina'])expect(isStrictGeneralAllergyNegation(line)).toBe(false);
  });
});

describe('contrato compartido v2 (mismos casos que clinical/tests/test_allergy_a124.py)', () => {
  it('versión, incertidumbre y negación disjuntas', () => {
    expect(contract.contract).toBe('c47-allergy-general-negation/2');
    for(const line of [...contract.cases.uncertain,...contract.uncertain_phrases]){expect(isAllergyStatusUncertainty(line)).toBe(true);expect(isStrictGeneralAllergyNegation(line)).toBe(false);}
    for(const line of [...contract.cases.none_known,...contract.cases.documented])expect(isAllergyStatusUncertainty(line)).toBe(false);
    for(const line of contract.cases.documented)expect(isStrictGeneralAllergyNegation(line)).toBe(false);
    expect(contract.uncertain_phrases.filter(p=>contract.phrases.includes(p))).toEqual([]);
  });
});
