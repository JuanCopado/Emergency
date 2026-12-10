// Final independent audit: these three negative expectations intentionally reproduce a residual in SHA 61bae7d0.
import {it,expect} from 'vitest';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan,episodeActionBlocks} from './episodePlanFacts';
it.each([
 ['crcl','ClCr 40 mL/min (2026-01-01). ClCr 80 mL/min (2026-12-10).'],
 ['nihss','NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).'],
 ['age','Varón de 52 años (2026-01-01). Varón de 60 años (2026-12-10).'],
] as const)('withholds temporally ambiguous %s before it enters a plan context', (field,workspaceText)=>{
 const episode=episodePlanFacts({integration:emptyState(),workspaceText,age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 const context=contextForPlan({[field]:'',caseText:''},episode);
 expect.soft(episode.values[field]).toBeUndefined();
 expect.soft(episode.conflicts).toContain(field);
 expect.soft(context[field]).toBe('');
 expect.soft(episodeActionBlocks(episode,[]).some(block=>block.targets.includes('plan')||block.targets.includes('*'))).toBe(true);
});
