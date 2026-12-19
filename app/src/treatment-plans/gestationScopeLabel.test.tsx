import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider} from '../clinical-note/draft';
import GuideEpisode from './GuideEpisode';
import i18n from '../i18n';
import type {GuideKey} from '../clinical-guides/guidePlanKeys';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={
  caseText:'Episodio ficticio gestación y alcance de la guía.',
  values:{age:'32'},
  facts:{},conflicts:[],blocking:false,allergies:'',meds:'',
  reconciliation:{},needsReview:[],baselines:[],notices:[],
};
const NEUTRAL_SCOPE='He revisado el alcance del cuadro, alergias, medicación, interacciones, función renal, contraindicaciones y datos actuales del caso simulado.';
const GENERIC_SCOPE='He revisado el alcance de adulto no gestante, alergias, medicación, interacciones, función renal, contraindicaciones y datos actuales del caso simulado.';

beforeEach(async()=>{await i18n.changeLanguage('es');});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

function renderForm(id:GuideKey,branch:string,otherBranch:string){
  render(<MemoryRouter>
    <ClinicalNoteDraftProvider>
      <GuideEpisode id={id} episode={episode} onExit={()=>{}}/>
    </ClinicalNoteDraftProvider>
  </MemoryRouter>);
  const ui=within(screen.getByTestId('guide-case-form'));
  const select=ui.getByLabelText('Rama clínica');
  fireEvent.change(select,{target:{value:branch}});
  const label=ui.getByRole('checkbox',{name:/He revisado el alcance/}).closest('label')!;
  expect(label).toHaveTextContent(NEUTRAL_SCOPE);
  expect(label).not.toHaveTextContent(/no gestante/);
  // The neutral wording is limited to the pregnancy branch; the generic wording remains elsewhere.
  fireEvent.change(select,{target:{value:otherBranch}});
  expect(label).toHaveTextContent(GENERIC_SCOPE);
}

describe('IMP-12 2C · alcance de ramas de gestación',()=>{
  it('adult-arrhythmias · la rama de embarazo muestra alcance neutral sin «no gestante»',()=>{
    renderForm('adult-arrhythmias','pregnancy-special-disposition','bradycardia-and-pacing');
  });

  it('adrenal-crisis · la rama de embarazo muestra alcance neutral sin «no gestante»',()=>{
    renderForm('adrenal-crisis','alternatives-disposition-pregnancy','fluids-and-monitoring');
  });
});
