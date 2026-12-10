// C47 · línea mixta de alergias («sin alergias conocidas salvo penicilina»): la excepción nombra una alergia y nunca se
// lee como negación general ni se descarta. Casos SINTÉTICOS. Sin cambios de dosis ni de guardas.
// CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,it,expect} from 'vitest';
import {episodeActionBlocks,episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {reviewNoteMedication} from '../clinical-note/medicationReview';

const facts=(text:string)=>episodePlanFacts({episodeId:'synthetic-C47-mixed',sourceRevision:1,workspaceText:`Varón 52 a. ${text} NAC LID.`,
  integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
const line=(id:string,name:string,dose:string,timing:string)=>({id,name,dose,route:'VO',timing}); // entradas de prueba, no pautas
const blocks=(text:string,id:string,name:string)=>episodeActionBlocks(facts(text),[line(id,name,'1 g','cada 8 h')]).some(b=>b.targets.includes(id));
const allergyItems=(text:string)=>integrate(upsertDoc(emptyState(),makeDoc({id:'p',name:'x',kind:'paste',text,scope:'current'})),{quickPasteId:'p'})
  .items.flatMap(item=>item.allergy?[item.allergy]:[]);
const allergyItem=(text:string)=>allergyItems(text)[0];

describe('C47 · la excepción tras una negación general nombra una alergia', () => {
  it.each([
    ['Alergias medicamentosas: sin alergias conocidas salvo penicilina.','penicilina'],
    ['Alergias: NKDA pero reacción a contraste yodado.','contraste yodado'],
    ['Alergias medicamentosas: ninguna conocida excepto látex.','latex'],
    ['Alergias: negativas salvo AINE.','aine'],
    ['Alergias: sem alergias conhecidas, mas reação a dipirona.','dipirona'],
    ['Allergies: no known drug allergies except penicillin.','penicillin'],
  ])('%s → alérgico a «%s»', (text,name) => {
    // El motor puede partir la frase por la coma; basta con que la alergia nombrada quede como alérgica y ninguna parte sea «none» general.
    const items=allergyItems(text);
    expect(items.some(a=>a.polarity==='allergic'&&a.name.includes(name))).toBe(true);
  });
  it('una negación específica sigue siendo negación de ESE fármaco (HC-PT-01)', () => {
    expect(allergyItem('Niega alergia a dipirona.')).toMatchObject({polarity:'none',name:'dipirona'});
  });
  it('una negación general sin excepción sigue siendo negación', () => {
    expect(allergyItem('Alergias: sin alergias medicamentosas conocidas.')).toMatchObject({polarity:'none',name:''});
  });
});

describe('C47 · plan conectado: la alergia de una línea mixta llega a la revisión de medicación', () => {
  it.each([
    'Sin alergias conocidas salvo penicilina.',
    'Alergias: sin alergias conocidas salvo penicilina.',
    'NKDA pero reacción a penicilina.',
    'Alergias medicamentosas: ninguna conocida excepto penicilina.',
  ])('«%s» + amoxicilina → bloqueada', text => {
    expect(facts(text).allergies).toMatch(/penicilina/i);
    expect(facts(text).values.allergy).toBeUndefined();
    expect(blocks(text,'amoxicillin','Amoxicilina')).toBe(true);
  });
  it('la misma línea no bloquea doxiciclina (sin alerta cruzada inventada)', () => {
    expect(blocks('Sin alergias conocidas salvo penicilina.','doxycycline','Doxiciclina')).toBe(false);
  });
  it('una negación general explícita sigue produciendo «none» y no bloquea', () => {
    expect(facts('Sin alergias medicamentosas conocidas.').values.allergy).toBe('none');
    expect(blocks('Sin alergias medicamentosas conocidas.','amoxicillin','Amoxicilina')).toBe(false);
  });
  it('una negación específica no se pasa como alergia (HC-PT-01) y no bloquea amoxicilina', () => {
    expect(facts('Niega alergia a dipirona.').allergies).toBe('');
    expect(blocks('Niega alergia a dipirona.','amoxicillin','Amoxicilina')).toBe(false);
  });
});

describe('C47 · nota: la revisión de medicación ve la excepción', () => {
  it('«sin alergias conocidas salvo penicilina» + amoxicilina → alerta', () => {
    const findings=reviewNoteMedication({allergies:'Sin alergias conocidas salvo penicilina.',meds:'',plan:'se pauta Amoxicilina 1 g VO cada 8 h'});
    expect(findings.some(f=>f.severity==='alert'&&/penicilin/i.test(f.allergen))).toBe(true);
  });
});
