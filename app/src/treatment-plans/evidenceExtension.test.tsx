import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import cases from '../../../clinical/tests/evidence-extension-cases.json';
import registry from '../../../clinical/references/evidence-registry.json';
import copy from '../../../clinical/qa/evidence-extension-notice.json';
import {DecisionPath} from '../clinical-guides/DecisionPath';
import i18n,{LANGUAGES,textDirection} from '../i18n';
import paths from './guideReferencePaths';
import {guideReference} from './guideReference';
import {EvidenceExtensionNotice} from './EvidenceExtensionNotice';
import {evidenceWindow,extensionNotice,ownerExtensionUntil} from './evidenceExtension';
import {guideDeadline,guideExpired,guideExtensionNotice} from './guideValidity';

const DAY=86400000;
const key='potassium-emergencies';
const store=vi.hoisted(()=>({extensions:{} as Record<string,unknown>,document:undefined as unknown}));
vi.mock('../../../clinical/references/evidence-review-extensions.json',()=>({get default(){return store.document===undefined?store:store.document;}}));

const start=Date.parse(paths[key].checked+'T00:00:00Z');
const iso=(time:number)=>new Date(time).toISOString().slice(0,10);
const due=start+paths[key].days*DAY;
const until=iso(due+19*DAY),end=due+20*DAY;
const extension={...cases.base.extension,granted_on:iso(due-8*DAY),until};

beforeEach(async()=>{store.extensions={};store.document=undefined;await i18n.changeLanguage('es');});
afterEach(()=>{cleanup();vi.useRealTimers();});

describe('regla de prórroga compartida con la auditoría de evidencia',()=>{
  it.each(cases.cases.map(c=>[c.name,c] as const))('%s',(_name,c)=>{
    const {base}=cases;
    const now=Date.parse((('today' in c&&c.today)||base.today)+'T00:00:00Z');
    const checked=('checked' in c&&c.checked)||base.checked,days=('days' in c&&c.days)||base.days;
    expect(ownerExtensionUntil({...base.extension,...('patch' in c?c.patch:{})},checked,days,now)).toBe(c.until);
  });
  it.each([null,undefined,'x',[],{}])('rechaza un registro sin contenido: %s',value=>{
    expect(ownerExtensionUntil(value,'2026-12-13',30,Date.UTC(2027,0,15))).toBeNull();
  });
});

describe('mismo día de vencimiento que la auditoría y la exportación',()=>{
  // Días contados desde el vencimiento de la propia guía: una revisión posterior del módulo no rompe estos casos.
  const {base,expiry}=cases;
  const due=Date.parse(paths[key].checked+'T00:00:00Z')+paths[key].days*DAY;
  const day=(offset:number)=>new Date(due+offset*DAY).toISOString().slice(0,10);
  const extension={...base.extension,granted_on:day(expiry.extension_days.granted_on),until:day(expiry.extension_days.until)};
  it.each(expiry.moments)('vencimiento $offset días, prórroga $extension: vigente $current',moment=>{
    expect(expiry.guide).toBe(key);
    store.extensions=moment.extension?{[key]:extension}:{};
    expect(guideExpired(key,due+moment.offset*DAY)).toBe(!moment.current);
  });
});

describe('prórrogas registradas y archivo mal formado',()=>{
  const ids=['ecg-pocus-integration','pocus-image','final-human-review-gate'] as const;
  it('las tres registradas siguen siendo válidas',async()=>{
    const recorded=(await vi.importActual<{default:{extensions:Record<string,unknown>}}>(
      '../../../clinical/references/evidence-review-extensions.json')).default;
    expect(Object.keys(recorded.extensions).sort()).toEqual([...ids].sort());
    for(const id of ids){
      const {last_checked}=registry.modules[id];
      expect(ownerExtensionUntil(recorded.extensions[id],last_checked,120,Date.UTC(2026,11,23))).toBe('2027-01-19');
    }
  });
  it.each([{extensions:null},{extensions:[]},{extensions:'x'},{extensions:1},{},[],null,
  ])('una forma inválida se trata como sin prórrogas: %j',content=>{
    store.document=content;
    expect(guideExpired(key,due-1)).toBe(false);
    expect(guideExpired(key,due)).toBe(true);
    expect(guideExtensionNotice(key,'es',due)).toBeNull();
  });
});

describe('vigencia de una guía',()=>{
  it('sin prórroga vence en su fecha',()=>{
    expect(guideDeadline(key,due)).toBe(due);
    expect(guideExpired(key,due-1)).toBe(false);
    expect(guideExpired(key,due)).toBe(true);
    expect(guideExtensionNotice(key,'es',due)).toBeNull();
  });
  it('con prórroga sigue vigente, avisa y vence al terminar',()=>{
    store.extensions={[key]:extension};
    expect(guideExtensionNotice(key,'es',due-1)).toBeNull();
    for(const now of [due,end-1]){
      expect(guideExpired(key,now)).toBe(false);
      const pending=guideReference(key,now).pending.join(' ');
      expect(pending).toContain(guideExtensionNotice(key,'es',now)!.text);
      expect(pending).toContain(paths[key].checked);
      expect(pending).not.toContain('vencida');
    }
    expect(guideExpired(key,end)).toBe(true);
    expect(guideExtensionNotice(key,'es',end)).toBeNull();
    expect(guideReference(key,end).pending.join(' ')).toContain('vencida');
  });
  it('una prórroga no pasa a otra guía ni acorta una ventana vigente',()=>{
    store.extensions={'cns-infection':extension,[key]:{...extension,until:iso(due-2*DAY)}};
    expect(guideExpired(key,due)).toBe(true);
    expect(guideDeadline(key,due-3*DAY)).toBe(due);
    expect(evidenceWindow(key,paths[key].checked,30,due-3*DAY).until).toBeNull();
  });
  it('no vale antes de concederse ni si declara una revisión',()=>{
    for(const bad of [{...extension,granted_on:iso(due+DAY)},{...extension,evidence_reviewed:true}]){
      store.extensions={[key]:bad};
      expect(guideExpired(key,due)).toBe(true);
    }
  });
});

describe('aviso visible',()=>{
  it('existe en todos los idiomas activos, con las dos fechas',()=>{
    expect(Object.keys(copy.notices).sort()).toEqual(LANGUAGES.map(l=>l.code).sort());
    for(const {code} of LANGUAGES){
      const notice=extensionNotice(code,'2026-12-13','2027-01-31');
      expect(notice.lang).toBe(code);
      expect(notice.text).toContain('2026-12-13');
      expect(notice.text).toContain('2027-01-31');
      expect(notice.text).not.toMatch(/[{}]/);
    }
  });
  it.each(LANGUAGES.map(l=>l.code))('se muestra en %s y desaparece al vencer sin recargar',async code=>{
    await i18n.changeLanguage(code);
    store.extensions={[key]:extension};
    vi.useFakeTimers({now:due-1000});
    render(<EvidenceExtensionNotice id={key}/>);
    expect(screen.queryByRole('note')).toBeNull();
    act(()=>{vi.advanceTimersByTime(1000);});
    const note=screen.getByRole('note');
    expect(note).toHaveTextContent(guideExtensionNotice(key,code)!.text);
    expect(note).toHaveAttribute('lang',code);
    expect(note).toHaveAttribute('dir',textDirection(code));
    expect([...note.querySelectorAll('bdi[dir="ltr"]')].map(el=>el.textContent)).toEqual([paths[key].checked,until]);
    act(()=>{vi.advanceTimersByTime(20*DAY);});
    expect(screen.queryByRole('note')).toBeNull();
  });
  it.each([false,true])('la ficha de decisión distingue prórroga y vencimiento (pt: %s)',pt=>{
    store.extensions={[key]:extension};
    vi.useFakeTimers({now:due,toFake:['Date']});
    const view=()=>{cleanup();render(<MemoryRouter><DecisionPath id={key} pt={pt}/></MemoryRouter>);return screen.getByTestId('source-audit');};
    expect(view()).toHaveTextContent(extensionNotice(pt?'pt':'es',paths[key].checked,until).text);
    vi.setSystemTime(end);
    expect(view()).toHaveTextContent(pt?'Revisão em atraso':'Revisión vencida');
  });
});
