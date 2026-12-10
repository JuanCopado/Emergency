import {it,expect} from 'vitest';
import frequent from './frequentEvidence.json';
import {canonicalReferenceToken} from './canonicalReferences';
import {reviewedActionsText} from './actionReview';
it('serializes NHS source as an ID and retains untrusted unknown bodies',()=>{
 expect(canonicalReferenceToken(frequent.sources.paracetamol)).toBe('[C44REF:frequent:paracetamol]');
 expect(canonicalReferenceToken({title:'NHS SYNTHETIC123',url:'evil'})).toContain('NHS SYNTHETIC123');
 const text=reviewedActionsText([{id:'a',title:'Revisión',status:'INDICADO',detail:'Caso ficticio',sources:['paracetamol'],reasons:[],exclusion:''}],frequent.sources);
 expect(text).toContain('[C44REF:frequent:paracetamol]');expect(text).not.toContain('NHS');
});
