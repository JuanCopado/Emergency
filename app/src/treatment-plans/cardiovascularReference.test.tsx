import {afterEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import i18n,{LANGUAGES} from '../i18n';
import {guideKeys,isGuideKey} from '../clinical-guides/guidePlanKeys';
import paths from '../clinical-guides/decisionPaths.json';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import {guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import {cardiovascularText,type CardiovascularKey} from './cardiovascularGuides';
import {fibrinolysisContraindications} from './cardiovascularContraindications';
import {guideLabels} from './guideLabels';
import GuidePlans from './GuidePlans';
import type {EpisodePlanFacts} from './episodePlanFacts';

const keys:CardiovascularKey[]=['acute-coronary-syndrome','adult-cardiac-arrest'];
const clear={blocking:false,conflicts:[],needsReview:[]};
const changeLanguage=async(code:string)=>{await act(async()=>{await i18n.changeLanguage(code);});};
const episode=(age='52',caseText='Episodio sintético cardiovascular'):EpisodePlanFacts=>({
  caseText,values:{age},facts:{},conflicts:[],blocking:false,allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
});
const yes=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
// Superset of the 2C detector: mass, volumes, rates, activity and electrical energy.
const DOSE_OR_ENERGY=/\b\d+(?:[.,]\d+)?\s*(?:mg|microgramos?|mcg|µg|μg|ug|ml|ui|u\s*\/\s*kg|julios?|j|l)\b/i;
const RATE=/\b\d+(?:[.,]\d+)?\s*(?:mg|microgramos?|mcg|µg|μg|ug|ml|ui|u)(?:\s*\/\s*kg)?\s*(?:\/|por)\s*(?:h|hora|min|minuto)/i;
const doseFree=(text:string)=>{expect(text).not.toMatch(DOSE_OR_ENERGY);expect(text).not.toMatch(RATE);};
const mount=(key:CardiovascularKey)=><MemoryRouter><GuidePlans requested={key} episode={clear}/></MemoryRouter>;

afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});

describe('IMP-12 2D · registro, ramas y cifras prohibidas',()=>{
  it('registra ambas claves y ocho ramas propias por guía sin alias ni duplicados',()=>{
    expect(guideKeys.slice(-2)).toEqual(keys);
    const all=guideKeys.flatMap(key=>guideBranches(key).map(b=>b.id));
    expect(new Set(all).size).toBe(all.length);
    for(const key of keys){
      expect(isGuideKey(key)).toBe(true);
      const prefix=key==='acute-coronary-syndrome'?'acs-':'arrest-';
      expect(guideBranches(key)).toHaveLength(8);
      for(const branch of guideBranches(key)){
        expect(branch.id.startsWith(prefix)).toBe(true);
        expect(guideChoices(branch.id).length).toBeGreaterThan(0);
        for(const choice of guideChoices(branch.id)){
          expect(choice.id.startsWith(prefix)).toBe(true);
          expect(choice.line).toBeUndefined();
        }
      }
    }
  });
  it.each(['2 mg','2 microgramos','2 mcg','2 ug','2 µg','2 μg','2 mL','2 mL/h','2 mg/h','2 mcg/kg/min','2 UI','2 U/kg','2 J','2 julios','2 L'])('el detector detecta el positivo sintético %s',text=>{
    expect(DOSE_OR_ENERGY.test(text)||RATE.test(text)).toBe(true);
  });
  it.each(keys)('%s · cero cifras terapéuticas en datos, opciones, referencia y propuesta',key=>{
    doseFree(JSON.stringify(cardiovascularText[key]));
    doseFree(pendingScope[key]);
    doseFree(planDocumentText(guideReference(key)));
    if(key==='acute-coronary-syndrome')doseFree(JSON.stringify(fibrinolysisContraindications));
    for(const b of guideBranches(key)){
      const plan=buildGuideCase(key,b.id,yes(b.checks),episode());
      expect(plan.missing).toEqual([]);expect(plan.lines).toEqual([]);
      for(const c of guideChoices(b.id))expect(JSON.stringify(plan)).not.toContain(c.detail);
      doseFree(JSON.stringify(plan));
      for(const c of guideChoices(b.id)){
        doseFree(JSON.stringify(c));
        const selected=buildGuideCase(key,b.id,yes(b.checks),episode(),undefined,{option:c.id,confirmed:true});
        expect(selected.missing).toEqual([]);expect(selected.lines).toEqual([]);
        expect(selected.actions.some(a=>a.title==='Propuesta parcial · '+c.label)).toBe(true);
        for(const other of guideChoices(b.id).filter(other=>other.id!==c.id))expect(JSON.stringify(selected)).not.toContain(other.detail);
        doseFree(JSON.stringify(selected));
      }
    }
  });
  it.each(keys)('%s · menores bloqueados, adultos y gestación adulta sin exclusión de edad/alcance',key=>{
    for(const b of guideBranches(key)){
      for(const age of ['0','12','17']){
        const plan=buildGuideCase(key,b.id,yes(b.checks),episode(age));
        expect(plan.missing).toContain('Fuera del alcance de adulto.');
        expect(plan.initial).toEqual([]);expect(plan.actions[0]?.status).toBe('NO INDICADO');
      }
      for(const age of ['18','52','90']){
        const plan=buildGuideCase(key,b.id,yes(b.checks),episode(age,'Adulta gestante sintética'));
        expect(plan.missing).toEqual([]);expect(plan.lines).toEqual([]);
        expect(b.checks.join(' ')).not.toContain('no gestante');
      }
    }
  });
  it.each(keys)('%s · negativos de datos, contraindicación y alternativa ajena no crean órdenes',key=>{
    for(const b of guideBranches(key)){
      const pending=buildGuideCase(key,b.id,{},episode());
      expect(pending.actions[0]?.status).toBe('PENDIENTE DE DATOS');
      for(const check of b.checks){
        const excluded=buildGuideCase(key,b.id,{...yes(b.checks),[check]:'no'},episode());
        expect(excluded.actions[0]?.status).toBe('NO INDICADO');expect(excluded.lines).toEqual([]);
      }
      const own=guideChoices(b.id)[0]!;
      const unconfirmed=buildGuideCase(key,b.id,yes(b.checks),episode(),undefined,{option:own.id});
      expect(unconfirmed.missing).toContain('Confirmar indicación y exclusiones de la alternativa elegida.');
      const foreign=guideBranches(key).find(other=>other.id!==b.id)!;
      const wrong=buildGuideCase(key,b.id,yes(b.checks),episode(),undefined,{option:guideChoices(foreign.id)[0]!.id,confirmed:true});
      expect(wrong.missing).toContain('Revisar la alternativa. No corresponde a esta rama.');
      const contraindicated=buildGuideCase(key,b.id,yes(b.checks),episode(),undefined,{option:own.id,confirmed:true,considered:{[own.id]:'Contraindicación presente'}});
      expect(contraindicated.missing.length).toBeGreaterThan(0);expect(contraindicated.lines).toEqual([]);
    }
  });
  it.each(keys)('%s · puntos pendientes y advertencias nunca son actuaciones ni opciones',key=>{
    const selectable=JSON.stringify(guideAlternatives(key))+JSON.stringify(guideBranches(key).flatMap(b=>guideChoices(b.id)));
    for(const row of [...cardiovascularText[key].pending,...cardiovascularText[key].warnings]){
      expect(selectable).not.toContain(row.text);
      expect(guideBranches(key).some(b=>b.id===row.id)).toBe(false);
      expect(guideBranches(key).flatMap(b=>guideChoices(b.id)).some(c=>c.id===row.id)).toBe(false);
    }
    expect(selectable).not.toMatch(/0\.24|12 U\/kg|Wellens.*sin dolor|negative stress/);
  });
  it('no copia contenido específico entre las dos guías ni desde arritmias con pulso',()=>{
    const texts=Object.fromEntries([...keys,'adult-arrhythmias' as const].map(key=>[key,JSON.stringify(guideAlternatives(key))+JSON.stringify(guideBranches(key).flatMap(b=>guideChoices(b.id)))]));
    for(const key of keys)for(const group of cardiovascularText[key].groups)for(const row of group.passages){
      for(const other of [...keys,'adult-arrhythmias' as const].filter(k=>k!==key))expect(texts[other]).not.toContain(row.text);
    }
    expect(texts['acute-coronary-syndrome']).not.toContain('arrest-');
    expect(texts['adult-cardiac-arrest']).not.toContain('acs-');
  });
});

describe('IMP-12 2D · referencia visible e impresión',()=>{
  it.each(keys)('%s · visible sin formulario, pendientes y producto cerrados',async key=>{
    await changeLanguage('es');render(mount(key));
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(8);
    for(const b of guideBranches(key))expect(ref.querySelector('[data-alternative="'+b.id+'"]')).toBeVisible();
    for(const attr of ['data-pending-decision-block','data-regulatory-block']){
      const block=ref.querySelector<HTMLDetailsElement>('details['+attr+'="'+key+'"]')!;
      expect(block).not.toBeNull();expect(block.open).toBe(false);expect(block).not.toHaveAttribute('open');
    }
    expect(ref.querySelector('[data-pending-decision-block] summary')).toHaveTextContent('Pendiente de decisión clínica o de fuente');
    for(const option of ref.querySelectorAll('[data-option-ref]'))expect(option).toHaveTextContent('referencia sin seleccionar');
    expect(ref).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(ref).toHaveTextContent('runtime_allowed=false');
    expect(ref).not.toHaveTextContent(/PLAN CLÍNICO COMPLETO|YELLOW|GREEN/);
    expect(ref.querySelector('[data-cardiovascular-original]')).toBeNull();
    doseFree(ref.textContent??'');
    for(const row of cardiovascularText[key].warnings){
      const warning=ref.querySelector('[data-clinical-warning="'+row.id+'"]')!;
      expect(warning).toBeVisible();expect(warning.querySelector('input,select,button')).toBeNull();
    }
  });
  it('SCA · conserva ámbitos, aviso tardío visible y dos listas completas sin fusionar',async()=>{
    await changeLanguage('es');render(mount('acute-coronary-syndrome'));
    const ref=screen.getByTestId('reference-plan-document');
    for(const scope of ['Europa','Estados Unidos','Reino Unido'])expect(ref).toHaveTextContent(scope);
    const warning=ref.querySelector('[data-clinical-warning="acs-late-warning"]')!;
    expect(warning).toBeVisible();expect(warning).toHaveTextContent('24 a 48 horas');
    expect(warning).toHaveTextContent('Clase III/A');expect(warning).toHaveTextContent('COR 3: No Benefit');
    expect(warning).toHaveTextContent('sin elegir ni fijar umbral único');
    for(const id of ['acs-beta-europe-option','acs-beta-us-option'])expect(ref.querySelector('[data-option-ref="'+id+'"]')).toBeVisible();
    const eu=ref.querySelector('[data-fibrinolysis-scope="europe"]')!,us=ref.querySelector('[data-fibrinolysis-scope="us"]')!;
    expect(eu.contains(us)).toBe(false);expect(us.contains(eu)).toBe(false);
    expect(eu.querySelectorAll('[data-contraindications="absolute"] li')).toHaveLength(8);
    expect(eu.querySelectorAll('[data-contraindications="relative"] li')).toHaveLength(8);
    expect(us.querySelectorAll('[data-contraindications="absolute"] li')).toHaveLength(9);
    expect(us.querySelectorAll('[data-contraindications="relative"] li')).toHaveLength(12);
    expect(eu).toHaveTextContent('6 meses');expect(eu).not.toHaveTextContent('Demencia');
    expect(us).toHaveTextContent('3 meses');expect(us).toHaveTextContent('Demencia');
  });
  it('parada · gestación y posparada incluidas, secuencias separadas y enlaces existentes',async()=>{
    await changeLanguage('es');render(mount('adult-cardiac-arrest'));
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelector('[data-alternative="arrest-pregnancy"]')).toBeVisible();
    expect(ref.querySelector('[data-alternative="arrest-post-rosc"]')).toBeVisible();
    expect(ref).toHaveTextContent('tras el segundo choque');expect(ref).toHaveTextContent('después del tercer choque');
    expect(ref).toHaveTextContent('ERC/RCUK 2025');expect(ref).toHaveTextContent('AHA Part 9');
    expect(ref).toHaveTextContent('ILCOR CoSTR 2025');
    expect(within(ref).getByRole('link',{name:'Circuitos de reanimación existentes'})).toHaveAttribute('href','/guides/arrhythmias-cardiac-arrest');
    expect(within(ref).getByRole('link',{name:'Calculadora de medicación aguda existente'})).toHaveAttribute('href','/acute-medications');
  });
  it.each(keys)('%s · A4 conserva ramas, fuentes, advertencias y estado sin episodio',async key=>{
    await changeLanguage('es');const print=vi.spyOn(window,'print').mockImplementation(()=>{});render(mount(key));
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    const root=document.querySelector('[data-print-document]')!;
    expect(root).toHaveTextContent(paths[key].es[1]!);
    expect(root.querySelectorAll('[data-alternative]')).toHaveLength(8);
    expect(root).toHaveTextContent('NO_GO_CLINICAL_RELEASE');
    expect(root).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(root).not.toHaveTextContent('Episodio sintético');doseFree(root.textContent??'');
  });
  it.each(keys)('%s · original inglés solo tras acción explícita y sin cambiar selección',async key=>{
    await changeLanguage('es');render(mount(key));
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelector('[data-cardiovascular-original]')).toBeNull();
    fireEvent.click(within(ref).getByRole('button',{name:/Consultar texto original en inglés/}));
    const original=ref.querySelector('[data-cardiovascular-original]')!;
    expect(original).toBeVisible();expect(original).toHaveAttribute('lang','en');
    expect(original.textContent?.length).toBeGreaterThan(200);
    fireEvent.click(within(ref).getByRole('button',{name:/Cerrar texto original/}));
    expect(ref.querySelector('[data-cardiovascular-original]')).toBeNull();
    expect(ref.querySelector('input,select,textarea')).toBeNull();
  });
});

describe('IMP-12 2D · idiomas activos y cambios de episodio',()=>{
  it.each(LANGUAGES)('$code · ambas guías mantienen guardas y original voluntario al cambiar idioma',async({code,dir})=>{
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    const {rerender}=render(mount(keys[0]!));
    for(const key of keys){
      await changeLanguage(code);rerender(mount(key));
      // GuidePlans keeps a user's selection; choose explicitly when changing requested.
      fireEvent.click(screen.getByRole('button',{name:guideLabels(code).titles[key]!}));
      if(!document.querySelector('[data-quick-reference="'+key+'"]'))fireEvent.click(screen.getByRole('button',{name:guideLabels(code).titles[key]!}));
      const pane=document.querySelector('[data-quick-reference="'+key+'"]')!;
      expect(pane.closest('[aria-labelledby="guide-plan-heading"]')).toHaveAttribute('dir',dir);
      if(code==='es'){
        expect(screen.getByTestId('reference-plan-document')).toBeVisible();
      }else{
        const gate=pane.querySelector(':scope [data-testid="guide-locale-treatment"]')!;
        expect(gate).toBeVisible();expect(gate).toHaveAttribute('data-translation-status','pending');
        expect(gate.querySelector('[data-testid="guide-locale-source"]')).toBeNull();
        expect(gate.querySelector('[data-alternative]')).toBeNull();
        const original=document.querySelector('[data-quick-reference="'+key+'"] + details') as HTMLDetailsElement;
        expect(original.open).toBe(false);
        expect(original.querySelector('[data-testid="reference-plan-document"]')).not.toBeVisible();
        fireEvent.click(within(gate as HTMLElement).getByTestId('guide-locale-show-source'));
        expect(gate.querySelector('[data-testid="guide-locale-source"]')).toHaveAttribute('lang','en');
        // Changing language must close the explicitly opened source.
        await changeLanguage('es');await changeLanguage(code);
        expect(pane.querySelector('[data-testid="guide-locale-source"]')).toBeNull();
        const currentOriginal=document.querySelector('[data-quick-reference="'+key+'"] + details') as HTMLDetailsElement;
        fireEvent.click(currentOriginal.querySelector('summary')!);
        expect(currentOriginal.open).toBe(true);
      }
      // The explicitly opened Spanish draft is the only printable new reference.
      const ref=screen.getByTestId('reference-plan-document');
      expect(ref).toBeVisible();
      fireEvent.click(within(ref).getByRole('button',{name:guideLabels(code).printAction}));
      await waitFor(()=>expect(print).toHaveBeenCalledTimes(key===keys[0]?1:2));
      const printed=document.querySelector('[data-print-document]')!;
      expect(printed).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
      expect(printed).toHaveTextContent('runtime_allowed=false');
      expect(printed).not.toHaveTextContent('Episodio sintético');
      doseFree(printed.textContent??'');
      if(code!=='es'){
        await changeLanguage('es');await changeLanguage(code);
        const panel=document.querySelector('[data-quick-reference="'+key+'"] + details') as HTMLDetailsElement;
        expect(panel.open).toBe(false);
      }
      const b=guideBranches(key)[0]!;
      expect(buildGuideCase(key,b.id,yes(b.checks),episode('17')).missing).toContain('Fuera del alcance de adulto.');
      expect(buildGuideCase(key,b.id,yes(b.checks),episode('52')).missing).toEqual([]);
    }
    // A new episode remount does not keep an original open or a previous guide choice.
    rerender(<MemoryRouter><GuidePlans key="new-episode" episode={clear}/></MemoryRouter>);
    expect(document.querySelector('[data-quick-reference]')).toBeNull();
  });
});
