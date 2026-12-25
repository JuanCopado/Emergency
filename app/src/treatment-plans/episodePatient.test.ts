import {describe,it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {episodePlanFacts} from './episodePlanFacts';
import {confirmEpisode} from '../test/writtenWeight';

const blank={age:'',ageUnit:'years' as const,therapyWeight:'',meds:'',allergies:'',workspaceText:'',integration:emptyState()};
describe('structured facts for the current episode',()=>{
  it('keeps source text and provenance for explicit facts, and leaves silence unknown',()=>{
    const workspaceText='Paciente de 35 años. Peso actual 70 kg.\nAlergias: Penicilina\nMedicación habitual: Metformina 500 mg cada 12 h';
    const facts=episodePlanFacts({...blank,workspaceText});
    expect(facts.caseText).toBe(workspaceText);
    expect(facts.values).toEqual({});
    expect(confirmEpisode({...blank,workspaceText},['weight']).values).toEqual({weight:'70'});
    expect(confirmEpisode({...blank,workspaceText},['age','weight']).values).toEqual({age:'35',weight:'70'});
    expect(facts.facts.weight?.[0]?.literal).toContain('70 kg');
    expect(facts.allergies).toContain('Penicilina');
    expect(facts.meds).toContain('Metformina');
    expect(episodePlanFacts({...blank,workspaceText:'Disnea. Sin datos adicionales.'})).toMatchObject({values:{},allergies:'',meds:''});
  });
  it('recognizes a documented negative allergy statement',()=>{
    const workspaceText='Edad: 48 años\nPeso: 80 kg\nAlergias: Sin alergias medicamentosas conocidas\nMedicación habitual: Ninguna';
    const facts=episodePlanFacts({...blank,workspaceText});
    expect(facts.values).toEqual({allergy:'none'});
    expect(confirmEpisode({...blank,workspaceText},['age','weight']).values).toEqual({age:'48',weight:'80',allergy:'none'});
  });
  it('detects conflicts with structured fields and late in a long note',()=>{
    const first='Edad: 35 años\nPeso: 70 kg\n';
    const facts=episodePlanFacts({...blank,age:'40',therapyWeight:'80',workspaceText:first+'Texto sintético. '.repeat(500)+'\nPeso: 75 kg'});
    expect(facts.values).toEqual({});
    expect(facts.conflicts).toEqual(expect.arrayContaining(['age','weight']));
    expect(facts.facts.weight?.map(entry=>entry.value)).toEqual(expect.arrayContaining(['70','75','80']));
  });
  it('does not use weights of relatives, historical weights or calculated target weights',()=>{
    const workspaceText='Madre de 35 años 70 kg\nPeso ideal: 60 kg\nPaciente: peso previo 80 kg hace 2 años';
    expect(episodePlanFacts({...blank,workspaceText}).values).toEqual({});
  });
  it('supports explicit months and the approved patient-weight domain while retaining excluded observations',()=>{
    expect(episodePlanFacts({...blank,age:'12',ageUnit:'months'}).values.age).toBe('1');
    expect(episodePlanFacts({...blank,age:'216',ageUnit:'months'}).values.age).toBe('18');
    expect(episodePlanFacts({...blank,age:'35abc',therapyWeight:'7e1'}).values).toEqual({});
    const outside=episodePlanFacts({...blank,age:'35',therapyWeight:'200'});
    expect(outside.values.weight).toBeUndefined();expect(outside.conflicts).toContain('weight');expect(outside.facts.weight?.some(o=>o.literal==='200')).toBe(true);
    expect(episodePlanFacts({...blank,age:'35',therapyWeight:'180'}).values.weight).toBe('180');
  });
  it('excludes a prior or discarded source',()=>{
    const workspaceText='Paciente de 35 años. Peso actual 70 kg.\nAlergias: Penicilina\nMedicación habitual: Metformina';
    const prior=makeDoc({id:'paste',name:'Anterior',kind:'paste',scope:'prior',text:workspaceText});
    const expected={values:{},allergies:'',meds:''};
    expect(episodePlanFacts({...blank,workspaceText,integration:{...emptyState(),excludedPaste:workspaceText}})).toMatchObject(expected);
    expect(episodePlanFacts({...blank,workspaceText,integration:upsertDoc(emptyState(),prior)})).toMatchObject(expected);
  });
});
