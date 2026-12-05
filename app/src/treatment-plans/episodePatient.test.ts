import {describe,it,expect} from 'vitest';
import {episodePatient,type EpisodePatientSource} from './episodePatient';
const blank:EpisodePatientSource={age:'',ageUnit:'years',therapyWeight:'',meds:'',allergies:'',workspaceText:''};
describe('episode patient facts, not clinical inference',()=>{
 it('reads explicit note facts without rewriting the source',()=>{
   const original='Paciente de 35 años, 70 kg\nAlergias: Penicilina\nMedicación habitual: Metformina 500 mg cada 12 h';
   const p=episodePatient({...blank,workspaceText:original});
   expect(p).toMatchObject({age:'35',weight:'70',allergies:'Penicilina',meds:'Metformina 500 mg cada 12 h',adult:true,allergyNone:false,conflicts:[]});
 });
 it('does not turn silence into negative allergy or medication history',()=>{
   expect(episodePatient({...blank,workspaceText:'Disnea. Sin datos adicionales.'})).toMatchObject({age:'',weight:'',allergies:'',meds:'',allergyNone:false,adult:false});
 });
 it('preserves explicit negative statements',()=>{
   expect(episodePatient({...blank,workspaceText:'Edad: 48 años\nPeso: 80 kg\nAlergias: Sin alergias medicamentosas conocidas\nMedicación habitual: Ninguna'})).toMatchObject({age:'48',weight:'80',allergyNone:true,meds:'Ninguna'});
 });
 it('rejects conflicting fields / multiple weights and does not choose the first',()=>{
   const p=episodePatient({...blank,age:'40',therapyWeight:'80',workspaceText:'Edad: 35 años\nPeso: 70 kg\nPeso: 75 kg'});
   expect(p.age).toBe('');expect(p.weight).toBe('');expect(p.conflicts).toHaveLength(2);
 });
 it('does not borrow a relative, historical or ideal weight',()=>{
   expect(episodePatient({...blank,workspaceText:'Madre de 35 años 70 kg\nPeso ideal: 60 kg\nPaciente: peso previo 80 kg hace 2 años'})).toMatchObject({age:'',weight:''});
 });
 it('does not truncate a long note before detecting conflicting explicit facts',()=>{
   expect(episodePatient({...blank,workspaceText:'Peso: 70 kg\n'+'Texto sintético. '.repeat(500)+'\nPeso: 80 kg'}).conflicts).toHaveLength(1);
 });
 it('converts months without reclassifying an infant as an adult',()=>{
   expect(episodePatient({...blank,age:'12',ageUnit:'months'})).toMatchObject({age:'1',adult:false});
   expect(episodePatient({...blank,age:'216',ageUnit:'months'})).toMatchObject({age:'18',adult:true});
 });
 it('does not inherit a source explicitly excluded or marked as a prior episode',()=>{
   const workspaceText='Paciente de 35 años, 70 kg\nAlergias: Penicilina\nMedicación habitual: Metformina';
   expect(episodePatient({...blank,workspaceText,integration:{excludedPaste:workspaceText,docs:[]}})).toMatchObject({age:'',weight:'',allergies:'',meds:''});
   expect(episodePatient({...blank,workspaceText,integration:{docs:[{id:'paste',scope:'prior'}]}})).toMatchObject({age:'',weight:'',allergies:'',meds:''});
 });
 it('rejects invalid structured numbers and preserves accepted heavy-adult weights',()=>{
   expect(episodePatient({...blank,age:'35abc',therapyWeight:'7e1'})).toMatchObject({adult:false});
   expect(episodePatient({...blank,age:'35',therapyWeight:'200'}).weight).toBe('200');
 });
});
