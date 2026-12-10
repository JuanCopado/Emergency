import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider,useNoteDraftField} from '../clinical-note/draft';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
import EpisodeFactsPanel from './EpisodeFactsPanel';
it('shows recovered facts for review while calculation inputs remain withheld before/after',()=>{
 const workspaceText='Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal';
 const episode=episodePlanFacts({workspaceText,integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 expect(episode.values.weight).toBeUndefined();expect(episode.values.sbp).toBeUndefined();
 expect(episode.reviewCandidates.observations).toEqual(expect.arrayContaining([expect.objectContaining({key:'weight',value:'80',calcAllowed:false}),expect.objectContaining({key:'bp',value:'124/76',calcAllowed:false})]));
 const original={weight:'',sbp:'',caseText:''};
 expect(contextForPlan(original,episode).weight).toBe('');
 render(<MemoryRouter><ClinicalNoteDraftProvider><EpisodeFactsPanel episode={episode}/></ClinicalNoteDraftProvider></MemoryRouter>);
 const panel=screen.getByRole('region',{name:'Constantes pendientes de revisión'});
 expect(panel.textContent).toContain('80 kg');expect(panel.textContent).toContain('124/76');
 expect(panel.textContent).toContain('revisión obligatoria');
 expect(panel.querySelector('button')).toBeNull();
 expect(episode.reviewCandidates.runtime_allowed).toBe(false);
});
it('retains cross-document contradictions for review',()=>{
 const episode=episodePlanFacts({workspaceText:'Peso 80 kg; peso 82 kg; SpO2 92 % basal',integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
 expect(episode.reviewCandidates.conflicts).toContain('weight');
 expect(episode.reviewCandidates.observations.every(f=>!f.calcAllowed&&f.needsReview)).toBe(true);
});

function SeedEpisode(){
 const [,setText]=useNoteDraftField('workspaceText');
 return <><button onClick={()=>setText('Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal')}>Cargar episodio ficticio C44</button><AdultTreatmentPlans/></>;
}
it('connects the actual shared draft and AdultTreatmentPlans route to review-only candidates',()=>{
 render(<MemoryRouter><ClinicalNoteDraftProvider><SeedEpisode/></ClinicalNoteDraftProvider></MemoryRouter>);
 expect(screen.queryByRole('region',{name:'Constantes pendientes de revisión'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Cargar episodio ficticio C44'}));
 const panel=screen.getByRole('region',{name:'Constantes pendientes de revisión'});
 expect(panel.textContent).toContain('80 kg');expect(panel.textContent).toContain('124/76');
 expect(panel.getAttribute('data-runtime-allowed')).toBe('false');
});
