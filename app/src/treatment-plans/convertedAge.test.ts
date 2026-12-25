import {expect,it} from 'vitest';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
import {episodeNumber} from './episodeNumeric';
import {readPlanNumber} from './planNumeric';
const source={workspaceText:'',integration:emptyState(),age:'217.5',ageUnit:'months' as const,therapyWeight:'',allergies:'',meds:''};
it('N5: a derived 18.125 years is never reinterpreted as an ambiguous typed quantity',()=>{
 const facts=episodePlanFacts(source);expect(facts.values.age).toBe('18.125');expect(facts.conflicts).not.toContain('age');expect(episodeNumber(facts,'age')).toBe(18.125);
 expect(facts.numericEntries?.ageMonths?.unit).toBe('months');expect(facts.numericEntries?.ageMonths?.origin).toEqual({kind:'validated_text',raw:'217.5'});
 expect(readPlanNumber(contextForPlan({},facts),'age')).toBe(18.125);
 const changed={...facts,values:{...facts.values,age:'18.126'}};expect(episodeNumber(changed,'age')).toBeNaN();
});
it('N5: an unresolved month token or contradictory source cannot acquire a derivation',()=>{
 const ambiguous=episodePlanFacts({...source,age:'217.500'});expect(ambiguous.values.age).toBeUndefined();expect(episodeNumber(ambiguous,'age')).toBeNaN();
 const conflict=episodePlanFacts({...source,workspaceText:'Paciente de 40 años.'});expect(conflict.values.age).toBeUndefined();expect(conflict.numericEntries?.ageMonths).toBeUndefined();
});
