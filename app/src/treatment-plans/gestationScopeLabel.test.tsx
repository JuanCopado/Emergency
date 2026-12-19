import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider} from '../clinical-note/draft';
import GuideEpisode from './GuideEpisode';
import {guideBranches} from './guideCase';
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
const GENERIC_SCOPE_CHECK='He confirmado que se trata de un adulto no gestante y he revisado alergias, medicación e interacciones del episodio.';
const NEUTRAL_SCOPE_CHECK='He confirmado que se trata de un adulto y he revisado alergias, medicación e interacciones del episodio.';

beforeEach(async()=>{await i18n.changeLanguage('es');});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

function renderGuide(id:GuideKey){
  render(<MemoryRouter>
    <ClinicalNoteDraftProvider>
      <GuideEpisode id={id} episode={episode} onExit={()=>{}}/>
    </ClinicalNoteDraftProvider>
  </MemoryRouter>);
  return within(screen.getByTestId('guide-case-form')).getByLabelText('Rama clínica');
}

function scopeLabel(){
  return within(screen.getByTestId('guide-case-form'))
    .getByRole('checkbox',{name:/He revisado el alcance/}).closest('label')!;
}

describe('IMP-12 2C · alcance neutral en adult-arrhythmias y adrenal-crisis',()=>{
  it('adult-arrhythmias · ninguna rama muestra «no gestante»',()=>{
    const select=renderGuide('adult-arrhythmias');
    for(const branch of guideBranches('adult-arrhythmias')){
      fireEvent.change(select,{target:{value:branch.id}});
      const label=scopeLabel();
      expect(label).toHaveTextContent(NEUTRAL_SCOPE);
      expect(label).not.toHaveTextContent(/no gestante/);
      expect(branch.checks[0]).toBe(NEUTRAL_SCOPE_CHECK);
      expect(branch.checks.join(' ')).not.toContain('no gestante');
    }
  });

  it('adrenal-crisis · ninguna rama muestra «no gestante»',()=>{
    const select=renderGuide('adrenal-crisis');
    for(const branch of guideBranches('adrenal-crisis')){
      fireEvent.change(select,{target:{value:branch.id}});
      const label=scopeLabel();
      expect(label).toHaveTextContent(NEUTRAL_SCOPE);
      expect(label).not.toHaveTextContent(/no gestante/);
      expect(branch.checks[0]).toBe(NEUTRAL_SCOPE_CHECK);
      expect(branch.checks.join(' ')).not.toContain('no gestante');
    }
  });

  it('cardiogenic-shock · una guía distinta sigue mostrando «no gestante»',()=>{
    const branch=guideBranches('cardiogenic-shock')[0]!;
    const select=renderGuide('cardiogenic-shock');
    fireEvent.change(select,{target:{value:branch.id}});
    const label=scopeLabel();
    expect(label).toHaveTextContent(GENERIC_SCOPE);
    expect(label).toHaveTextContent(/no gestante/);
    expect(branch.checks[0]).toBe(GENERIC_SCOPE_CHECK);
  });

  it.each(['adult-arrhythmias','adrenal-crisis'] as const)('%s · un criterio respondido «No» muestra «Criterio no cumplido» con alcance neutral',id=>{
    const select=renderGuide(id);
    const branch=guideBranches(id)[0]!;
    fireEvent.change(select,{target:{value:branch.id}});
    const check=screen.getByTestId('guide-case-form').querySelector<HTMLSelectElement>('[data-guide-check="0"]')!;
    expect(check).not.toBeNull();
    fireEvent.change(check,{target:{value:'no'}});
    const pending=screen.getByTestId('guide-case-form').querySelector('#pendientes-del-plan')!;
    expect(pending).toHaveTextContent('Criterio no cumplido. '+NEUTRAL_SCOPE_CHECK);
    expect(pending).toHaveTextContent(NEUTRAL_SCOPE_CHECK);
    expect(pending).not.toHaveTextContent(/no gestante/);
  });
});
