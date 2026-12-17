import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,Route,Routes,useLocation} from 'react-router-dom';
import {LANGUAGES} from '../i18n';
import {getCanonicalGuide} from './canonical';
import {guideKeys,isGuideKey} from './guidePlanKeys';
import {GuideReader} from './GuideReader';

afterEach(()=>{cleanup();vi.unstubAllEnvs();});

const guide=(id:string,lang:string)=><GuideReader guide={getCanonicalGuide(id)!} lang={lang}/>;
function Destination(){
  const location=useLocation();
  return <output>{location.pathname+location.search}</output>;
}

describe('IMP-12 · Guías y planes de simulación',()=>{
  it.each(guideKeys)('opens only the matching adult module from %s',id=>{
    render(<MemoryRouter initialEntries={['/guides/'+id+'?other=synthetic']}>
      <Routes>
        <Route path="/guides/:id" element={guide(id,'es')}/>
        <Route path="/treatment-plans" element={<Destination/>}/>
      </Routes>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole('link',{name:/Abrir plan de referencia para adultos/}));
    expect(screen.getByRole('status')).toHaveTextContent('/treatment-plans?guide='+id);
  });
  it.each(LANGUAGES)('has a local label for $code in every supported module',({code})=>{
    const {container}=render(<MemoryRouter>{guideKeys.map(id=><div key={id}>{guide(id,code)}</div>)}</MemoryRouter>);
    const links=Array.from(container.querySelectorAll('a[href^="/treatment-plans?guide="]'));
    expect(links.map(a=>a.getAttribute('href'))).toEqual(guideKeys.map(id=>'/treatment-plans?guide='+id));
    for(const link of links){
      expect(link).toHaveAttribute('lang',code);
      expect(link).toHaveAccessibleName(/\S/);
    }
  });
  it('does not loop inside the destination, even with a trailing slash',()=>{
    render(<MemoryRouter initialEntries={['/treatment-plans/?guide=cns-infection']}>{guide('cns-infection','en')}</MemoryRouter>);
    expect(screen.queryByRole('link',{name:/Open adult reference/})).toBeNull();
  });
  it('handles standalone rendering without router hooks failing',()=>{
    render(guide('cns-infection','es'));
    expect(screen.queryByRole('link',{name:/Abrir plan de referencia/})).toBeNull();
  });
  it('rejects unknown IDs, missing selections and paediatric modules',()=>{
    for(const id of [null,'','constructor','POTASSIUM-EMERGENCIES','pediatric-electrolyte-emergencies']) expect(isGuideKey(id)).toBe(false);
    render(<MemoryRouter>{guide('pediatric-electrolyte-emergencies','en')}</MemoryRouter>);
    expect(screen.queryByRole('link',{name:/Open adult reference/})).toBeNull();
  });
  it('never offers the evaluation path in production',()=>{
    vi.stubEnv('DEV',false);
    render(<MemoryRouter>{guide('cns-infection','en')}</MemoryRouter>);
    expect(screen.queryByRole('link',{name:/Open adult reference/})).toBeNull();
  });
});
