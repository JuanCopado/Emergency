// C47 cierre de circuito · regresiones de las causas confirmadas en el ensayo OpenCode (e50868e9) reproducido sobre 021c2439.
// Casos SINTÉTICOS. Sin cambios de dosis ni de guardas. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,it,expect} from 'vitest';
import {emptyFrequentContext,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import {episodeActionBlocks,episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import {emptyState} from '../clinical-note/integration/engine';

const CASE='CASO SINTÉTICO C47 · varón 52 a, NAC lóbulo inferior derecho, PA 124/76, SpO2 92 %, peso 78 kg, ClCr 95 mL/min.';
const nac=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('nac-no-grave',{...emptyFrequentContext,caseText:CASE,age:'52',weight:'78',crcl:'95',
  scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option:'doxycycline',support:'paracetamol',...patch});
const blank={episodeId:'synthetic-C47',sourceRevision:1,workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const line=(id:string,name:string,dose:string,timing:string)=>({id,name,dose,route:'VO',timing}); // entradas de prueba, no pautas

describe('C47 P1 · «plan no validable» procede de pasos omitidos, no de una desincronización DOM/React', () => {
  it('positivo: caso completo con texto, peso y ClCr no deja pendientes', () => {
    expect(nac().missing).toEqual([]);
  });
  it('negativo: sin texto del caso el plan sigue retenido', () => {
    expect(nac({caseText:''}).missing).toContain('Añadir caso sintético concreto.');
  });
  it('negativo: paracetamol sin peso registrado queda retenido (el campo de peso solo aparece tras elegir paracetamol)', () => {
    expect(nac({weight:''}).missing.join(' ')).toContain('peso≥50');
    expect(nac({weight:'',support:'none'}).missing).toEqual([]);
  });
});

describe('C47 P3 · la alergia de la historia acompaña al plan conectado', () => {
  const facts=episodePlanFacts({...blank,workspaceText:'Varón de 52 años. Alergia a penicilina (exantema). NAC LID.'});
  it('la alergia del episodio se conserva y nunca se convierte en «none»', () => {
    expect(facts.allergies).toMatch(/penicilina/i);
    expect(facts.values.allergy).toBeUndefined();
  });
  it('negativo: amoxicilina queda bloqueada por la alerta penicilina', () => {
    expect(episodeActionBlocks(facts,[line('amoxicillin','Amoxicilina','1 g','cada 8 h')]).some(block=>block.targets.includes('amoxicillin'))).toBe(true);
  });
  it('positivo: doxiciclina no genera alerta de alergia a penicilina', () => {
    expect(episodeActionBlocks(facts,[line('doxycycline','Doxiciclina','100 mg','cada 12 h')]).some(block=>block.targets.includes('doxycycline'))).toBe(false);
  });
  it('una negación general explícita sí produce «none»', () => {
    expect(episodePlanFacts({...blank,workspaceText:'Sin alergias medicamentosas conocidas.'}).values.allergy).toBe('none');
  });
  // Acta de Juan, decisión F: resuelto en treatment-plans/caseAllergyContradiction.test.ts (plan independiente).
  it('plan independiente: «alergia a penicilina» en el texto del caso + allergy none + amoxicilina bloquea solo lo afectado',()=>{
    const p=nac({caseText:CASE+' Alergia a penicilina.',option:'amoxicillin'});
    expect(p.blocks.some(block=>block.reason.startsWith('Alergia escrita en el caso')&&block.targets.includes('amoxicillin'))).toBe(true);
    expect(p.blocks.some(block=>block.reason.startsWith('Alergia escrita en el caso')&&block.targets.includes('treatments'))).toBe(false);
  });
});
