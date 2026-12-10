import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider,useNoteDraftField} from '../clinical-note/draft';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from './episodePlanFacts';
import EpisodeFactsPanel from './EpisodeFactsPanel';
const source={workspaceText:'Varón de 52 años. Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
it('shows explicit demographics in the episode UI without filling fields or adding candidates to calculation inputs',()=>{
 const episode=episodePlanFacts(source);
 // The pre-C44 legacy projection already reads age: the new candidates add no calculation input.
 expect(episode.values.age).toBe('52');
 expect(source.age).toBe('');
 expect(episode.structuredReview.candidates.age).toMatchObject({value:52,calcAllowed:false});
 expect(episode.structuredReview.candidates.sex).toMatchObject({value:'male',calcAllowed:false});
 const context=contextForPlan({age:'',weight:'',sex:'',caseText:''},episode);
 expect(context.age).toBe('52');expect(context.sex).toBe('');expect(context.weight).toBe('');
 render(<MemoryRouter><ClinicalNoteDraftProvider><EpisodeFactsPanel episode={episode}/></ClinicalNoteDraftProvider></MemoryRouter>);
 const region=screen.getByRole('region',{name:'Datos explícitos pendientes de revisión'});
 expect(region.textContent).toContain('Edad: 52');expect(region.textContent).toContain('Sexo: male');
 expect(region.querySelector('button,input')).toBeNull();
 expect(episode.structuredReview.runtime_allowed).toBe(false);
});
it('rejects conflicting demographics, relatives and overwriting existing fields',()=>{
 expect(episodePlanFacts({...source,age:'60',sex:'female'}).structuredReview.candidates.age).toBeUndefined();
 expect(episodePlanFacts({...source,age:'60',sex:'female'}).structuredReview.candidates.sex).toBeUndefined();
 for(const workspaceText of ['Varón de 52 años. Mujer de 60 años.','Madre de 52 años.','¿Varón de 52 años?']){
  expect(episodePlanFacts({...source,workspaceText}).structuredReview.candidates.age).toBeUndefined();
 }
});

function SeedDemographics(){
 const [,setText]=useNoteDraftField('workspaceText');
 const [age]=useNoteDraftField('age');const [sex]=useNoteDraftField('sex');
 return <><button onClick={()=>setText(source.workspaceText)}>Cargar demografía ficticia</button><output aria-label="Campos originales">{age+'|'+sex}</output><AdultTreatmentPlans/></>;
}
it('integrates demographic review with the real page and leaves original fields unchanged',()=>{
 render(<MemoryRouter><ClinicalNoteDraftProvider><SeedDemographics/></ClinicalNoteDraftProvider></MemoryRouter>);
 const original=screen.getByLabelText('Campos originales').textContent;
 fireEvent.click(screen.getByRole('button',{name:'Cargar demografía ficticia'}));
 const panel=screen.getByRole('region',{name:'Datos explícitos pendientes de revisión'});
 expect(panel.textContent).toContain('Edad: 52');
 expect(screen.getByLabelText('Campos originales').textContent).toBe(original);
 expect(panel.getAttribute('data-runtime-allowed')).toBe('false');
});
