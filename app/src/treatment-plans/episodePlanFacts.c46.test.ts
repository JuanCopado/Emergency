import {it,expect} from 'vitest';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
const blank={workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
it.each(['PA 130/80 mmHg (2026-01-01). PA 110/70 mmHg (2026-12-10).',
 'PA 130/80 mmHg (2026-01-01). PA 130/80 mmHg (2026-12-10).'])('does not choose an inferred old encounter date among repeated dated pressures: %s',workspaceText=>{
 const episode=episodePlanFacts({...blank,workspaceText});
 expect(episode.values.sbp).toBeUndefined();expect(episode.conflicts).toContain('sbp');
 expect(contextForPlan({sbp:'130',dbp:'80',caseText:''},episode).sbp).toBe('');
});
it('uses only the date explicitly selected for the episode',()=>{
 const episode=episodePlanFacts({...blank,integration:{...emptyState(),episodeDate:'2026-12-10'},workspaceText:'PA 130/80 mmHg (2026-01-01). PA 110/70 mmHg (2026-12-10).'});
 expect(episode.values.sbp).toBe('110');expect(episode.values.dbp).toBe('70');
});
it('withholds repeated weights from distinct dates even when the numbers agree',()=>{
 const episode=episodePlanFacts({...blank,workspaceText:'Peso 80 kg (2026-01-01). Peso 80 kg (2026-12-10).'});
 expect(episode.values.weight).toBeUndefined();expect(episode.conflicts).toContain('weight');
 expect(contextForPlan({weight:'80',caseText:''},episode).weight).toBe('');
});
it.each(['Peso posible 80 kg. Peso 82 kg.','Peso 80.'])('does not infer an ambiguous weight or its missing unit: %s',workspaceText=>{
 expect(episodePlanFacts({...blank,workspaceText}).values.weight).toBeUndefined();
});
