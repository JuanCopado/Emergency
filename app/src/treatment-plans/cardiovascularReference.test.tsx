import {afterEach,describe,expect,it,vi} from 'vitest';
import canonicalText from '../../../clinical/modules/cardiovascular.md?raw';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import i18n,{LANGUAGES} from '../i18n';
import {guideKeys,isGuideKey} from '../clinical-guides/guidePlanKeys';
import paths from './guideReferencePaths';
import evidenceLinks from '../clinical-guides/evidenceLinks.json';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import {guideReference} from './guideReference';
import {guideDeadline,guideExpired} from './guideValidity';
import {planDocumentText} from './planDocument';
import {cardiovascularText,type CardiovascularKey} from './cardiovascularGuides';
import {fibrinolysisContraindications} from './cardiovascularContraindications';
import {guideLabels} from './guideLabels';
import GuidePlans from './GuidePlans';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {contextStorageKey,defaultContext} from '../context/reference-context';

const keys:CardiovascularKey[]=['acute-coronary-syndrome','adult-cardiac-arrest'];
const clear={blocking:false,conflicts:[],needsReview:[]};
const changeLanguage=async(code:string)=>{await act(async()=>{await i18n.changeLanguage(code);});};
const episode=(age='52',caseText='Episodio sintético cardiovascular'):EpisodePlanFacts=>({
  caseText,values:{age},facts:{},conflicts:[],blocking:false,allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
});
const yes=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
// Includes the full 2C unit family, pressures, temperature, activity, lengths
// and numerical time intervals (even outside a regimen, to fail conservatively).
const FIGURE_WITH_UNIT=/(?<![\p{L}\p{N}])\d+(?:[.,]\d+)?\s*(?:%|°\s*c\b|grados?\s+(?:celsius\b|por\s+hora\b)|(?:mm\s*hg|kpa|mg|miligramos?|g|gramos?|microgramos?|mcg|µg|μg|ug|ml|mililitros?|l|litros?|mmol|meq|ui|u|unidades?|julios?|j|cm|h|horas?|min|minutos?)\b)/giu;
// Sole owner-mandated numerical exception: the visible late-STEMI conflict
// window (canonical line 24). No drug/rate/temperature/pressure is whitelisted.
const LATE_STEMI_WINDOW='24 a 48 horas';
const figures=(text:string)=>text.match(FIGURE_WITH_UNIT)??[];
const doseFree=(text:string)=>expect(figures(text.replaceAll(LATE_STEMI_WINDOW,''))).toEqual([]);
const canonicalLines=canonicalText.split(/\r?\n/);
const expandLines=(locator:string)=>locator.split(',').flatMap(part=>{
  const [start,end]=part.split('–').map(Number);
  return Array.from({length:(end??start!)-start!+1},(_,i)=>start!+i);
});
const mount=(key:CardiovascularKey)=><MemoryRouter><GuidePlans requested={key} episode={clear}/></MemoryRouter>;

afterEach(()=>{cleanup();vi.restoreAllMocks();localStorage.removeItem(contextStorageKey);document.body.classList.remove('print-plan-document');});

const availabilityLines=[
  'Reteplasa · España · autorización revocada el 21/10/2024, no comercializada · CIMA · consultado el 20/12/2026 · lectura única',
  'Reteplasa · Portugal · revocada el 26/01/2024, no comercializada · Infomed · consultado el 20/12/2026 · lectura única',
  'Estreptoquinasa · España · sin presentación sistémica comercializada localizada · CIMA · consultado el 20/12/2026 · lectura única',
  'Estreptoquinasa · Portugal · Streptase revocada el 16/06/2014, no comercializada · Infomed · consultado el 20/12/2026 · lectura única',
  'Cangrelor · España · comercializado · CIMA · consultado el 20/12/2026 · lectura única',
  'Cangrelor · Portugal · autorizado, no comercializado · Infomed · consultado el 20/12/2026 · lectura única',
];
const checkAvailability=(root:Element,expected:string[]=[])=>{
  const block=root.querySelector<HTMLDetailsElement>('details[data-regulatory-block="acute-coronary-syndrome"]')!;
  expect(block.open).toBe(false);expect(block).not.toHaveAttribute('open');
  expect(Array.from(block.querySelectorAll('[data-availability-country]'),row=>row.textContent)).toEqual(expected);
  if(!expected.length)expect(block.querySelector('[data-national-availability]')).toBeNull();
  const outside=root.cloneNode(true) as Element;
  outside.querySelector('[data-regulatory-block]')!.remove();
  for(const line of availabilityLines)expect(outside.textContent).not.toContain(line);
  doseFree(root.textContent??'');
};

// No recorded extension: these cases check the review window itself (extensions: evidenceExtension.test.tsx).
vi.mock('../../../clinical/references/evidence-review-extensions.json?raw',()=>({default:'{"extensions":{}}'}));

describe('IMP-12 2D · disponibilidad nacional de lectura única',()=>{
  it('sin perfil nacional no muestra ninguna línea de disponibilidad, tampoco al abrir el bloque',async()=>{
    await changeLanguage('es');render(mount('acute-coronary-syndrome'));
    const ref=screen.getByTestId('reference-plan-document');
    checkAvailability(ref);
    const block=ref.querySelector<HTMLDetailsElement>('[data-regulatory-block]')!;
    fireEvent.click(block.querySelector('summary')!);
    expect(block.querySelector('[data-national-availability],[data-availability-country]')).toBeNull();
    for(const line of availabilityLines)expect(ref.textContent).not.toContain(line);
    expect(block.querySelector('button,input,select,textarea')).toBeNull();
  });
  it('con perfil ES contiene solo sus tres líneas exactas, ocultas hasta abrir el bloque',async()=>{
    localStorage.setItem(contextStorageKey,JSON.stringify({...defaultContext,mode:'declared',countryCode:'ES'}));
    await changeLanguage('es');render(mount('acute-coronary-syndrome'));
    const ref=screen.getByTestId('reference-plan-document');
    const own=availabilityLines.filter(line=>line.includes(' · España · '));
    expect(own).toHaveLength(3);checkAvailability(ref,own);
    const block=ref.querySelector<HTMLDetailsElement>('[data-regulatory-block]')!;
    for(const line of own)expect(within(block).getByText(line)).not.toBeVisible();
    fireEvent.click(block.querySelector('summary')!);
    for(const line of own)expect(within(block).getByText(line)).toBeVisible();
    expect(block.querySelector('button,input,select,textarea')).toBeNull();
  });
  it.each([null,'ES','PT','JP'])('perfil %s usa el contexto existente y conserva las opciones internacionales',async countryCode=>{
    if(countryCode)localStorage.setItem(contextStorageKey,JSON.stringify({...defaultContext,mode:'declared',countryCode}));
    await changeLanguage('es');render(mount('acute-coronary-syndrome'));
    const ref=screen.getByTestId('reference-plan-document');
    const expected=countryCode?availabilityLines.filter(line=>line.includes(countryCode==='ES'?' · España · ':countryCode==='PT'?' · Portugal · ':' · Japón · ')):[];
    expect(Array.from(ref.querySelectorAll('[data-availability-country]'),row=>row.textContent)).toEqual(expected);
    const lytic=ref.querySelector('[data-option-ref="acs-lytic-agents-option"]')!;
    const antiplatelet=ref.querySelector('[data-option-ref="acs-p2y12-safety-option"]')!;
    expect(lytic).toBeVisible();expect(lytic).toHaveTextContent(/reteplasa/i);expect(lytic).toHaveTextContent(/estreptoquinasa/i);
    expect(antiplatelet).toBeVisible();expect(antiplatelet).toHaveTextContent('Cangrelor');
    for(const option of [lytic,antiplatelet]){
      expect(option).toHaveTextContent('referencia sin seleccionar');
      for(const line of availabilityLines)expect(option).not.toHaveTextContent(line);
    }
    doseFree(ref.textContent??'');
  });
  it('cambiar de perfil cierra el bloque y no arrastra el país anterior ni otra guía',async()=>{
    await changeLanguage('es');const {rerender}=render(mount('acute-coronary-syndrome'));
    const block=()=>screen.getByTestId('reference-plan-document').querySelector<HTMLDetailsElement>('[data-regulatory-block]')!;
    fireEvent.click(block().querySelector('summary')!);expect(block().open).toBe(true);
    for(const countryCode of ['PT','ES']){
      localStorage.setItem(contextStorageKey,JSON.stringify({...defaultContext,mode:'declared',countryCode}));
      rerender(mount('acute-coronary-syndrome'));
      expect(block().open).toBe(false);
      expect(Array.from(block().querySelectorAll('[data-availability-country]'),row=>row.getAttribute('data-availability-country'))).toEqual([countryCode,countryCode,countryCode]);
    }
    cleanup();render(mount('adult-cardiac-arrest'));
    expect(document.querySelector('[data-national-availability]')).toBeNull();
  });
  it('fechas dd/mm/aaaa no requieren excepción y no ocultan cifras terapéuticas adyacentes',()=>{
    for(const date of ['21/10/2024','26/01/2024','16/06/2014','20/12/2026']){
      expect(figures(date)).toEqual([]);
      for(const dose of ['2 mg','2 U','5 minutos'])expect(figures(date+' · '+dose)).toEqual([dose]);
    }
    for(const line of availabilityLines)expect(figures(line)).toEqual([]);
  });
});

describe('IMP-12 2D · registro, ramas y cifras prohibidas',()=>{
  it('parada con flujo propio conserva referencia y caducidad en el mismo metadato',()=>{
    const key='adult-cardiac-arrest';
    const doc=guideReference(key);
    expect(doc.decisions.map(d=>d.detail)).toEqual(paths[key].es.slice(1));
    expect(doc.sources.some(s=>s.url===paths[key].reference)).toBe(true);
    const deadline=Date.parse(paths[key].checked+'T00:00:00Z')+paths[key].days*86400000;
    expect(guideDeadline(key)).toBe(deadline);
    expect(doc.revision).toBe(paths[key].checked);
    expect(guideExpired(key,deadline-1)).toBe(false);
    expect(guideExpired(key,deadline)).toBe(true);
    expect(guideReference(key,deadline).pending.join(' ')).toContain('vencida');
  });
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
  it.each([
    '2 mg','2 microgramos','2 mcg','2 ug','2 µg','2 μg','2 mL','2 mL/h','2 mg/h','2 mcg/kg/min','2 UI','2 U/kg','2 J','2 julios','2 L',
    '65 mmHg','65 mm Hg','94%','94 %','4,7 kPa','37.5 °C','0,5 °C/h','0,5 grados por hora','37 grados Celsius',
    '25 g','25 g/L','50 mmol','7 mmol/L','5 cm','10 U','10 unidades','2 miligramos','2 mililitros','2 litros','2 mEq','2 mEq/L',
    'repetir cada 5 minutos','perfusión durante 5 horas','2 min','36 h','2 mg por hora','0.25 mL/kg/min','1–2 mg',
  ])('el detector detecta el positivo sintético %s',text=>{
    expect(figures(text).length).toBeGreaterThan(0);
    expect(figures(text.replaceAll(LATE_STEMI_WINDOW,'')).length).toBeGreaterThan(0);
  });
  it('la única excepción temporal se limita al aviso tardío del propietario',()=>{
    expect(figures(LATE_STEMI_WINDOW)).toEqual(['48 horas']);
    doseFree(LATE_STEMI_WINDOW);
    const data=cardiovascularText['acute-coronary-syndrome'];
    expect(data.warnings.filter(row=>(row.title+row.text).includes(LATE_STEMI_WINDOW)).map(row=>row.id)).toEqual(['acs-late-warning']);
    expect(JSON.stringify(data.groups)).not.toContain(LATE_STEMI_WINDOW);
    expect(JSON.stringify(cardiovascularText['adult-cardiac-arrest'])).not.toContain(LATE_STEMI_WINDOW);
    for(const text of ['24 a 49 horas','24 a 48 mg','24 a 48 horas y 2 mg']){
      expect(figures(text.replaceAll(LATE_STEMI_WINDOW,'')).length).toBeGreaterThan(0);
    }
  });
  it.each(keys)('%s · cero cifras terapéuticas en datos, opciones, referencia y propuesta',key=>{
    doseFree(JSON.stringify(cardiovascularText[key]));
    doseFree(pendingScope[key]);
    doseFree(planDocumentText(guideReference(key)));
    doseFree(JSON.stringify(evidenceLinks[key]));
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
  it.each(keys)('%s · el aviso cuenta los bloques pendientes reales sin renovar revisión',key=>{
    const doc=guideReference(key);
    expect(doc.pending).toContain(cardiovascularText[key].pending.length+' campos de evidencia pendientes en la guía.');
    expect(doc.revision).toBe(paths[key].checked);
  });
  it('parada · pendientes exactamente conciliados con los límites del canon actual',()=>{
    const pending=cardiovascularText['adult-cardiac-arrest'].pending;
    expect(pending.map(row=>row.id)).toEqual([
      'arrest-pending-grades','arrest-pending-pregnancy','arrest-pending-targets',
      'arrest-pending-bls-uk','arrest-pending-naloxone-uk','arrest-pending-oxygen-europe',
    ]);
    const text=pending.map(row=>row.text).join(' ');
    for(const term of ['máximo numérico de pausa para dos respiraciones','régimen específico de naloxona','fracción inspirada inicial de oxígeno'])expect(text).toContain(term);
    expect(text).not.toMatch(/objetivos numéricos europeos posparada|protocolo EEG europeo separado/);
    for(const line of [160,171,179,192,195,197,201,202,206,209])expect(canonicalLines[line-1]).toMatch(/not transcribed/);
  });
  it.each(keys)('%s · todos los localizadores existen en su sección o en el preámbulo compartido',key=>{
    const start=canonicalLines.indexOf('## '+key);
    const next=canonicalLines.findIndex((line,index)=>index>start&&line.startsWith('## '));
    expect(start).toBeGreaterThan(0);
    const data=cardiovascularText[key];
    for(const row of [...data.groups.flatMap(group=>group.passages),...data.warnings,...data.pending,...data.regulatory]){
      expect(row.lines).toMatch(/^\d+(?:–\d+)?(?:,\d+(?:–\d+)?)*$/);
      for(const line of expandLines(row.lines)){
        expect(line,row.id).toBeGreaterThan(0);
        expect(canonicalLines[line-1]?.trim(),row.id+' · '+line).toBeTruthy();
        expect((line>=3&&line<=6)||(line>start+1&&(next<0||line<=next)),row.id+' · '+line).toBe(true);
      }
    }
  });
  it('SCA · traslado, rescate y angiografía conservan sus grados estadounidenses propios',()=>{
    const row=cardiovascularText['acute-coronary-syndrome'].groups.flatMap(g=>g.passages).find(r=>r.id==='acs-ppci-us')!;
    expect(row.text).toContain('traslado inmediato a centro con angioplastia (COR 1/A)');
    expect(row.text).toMatch(/Rescate.*?\(COR 1\/B-R\); angiografía.*?\(COR 1\/B-R\)/);
    expect(canonicalLines[21]).toMatch(/transfer immediately.*?COR 1, LOE A.*?rescue PCI.*?COR 1, LOE B-R.*?routine angiography.*?COR 1, LOE B-R/);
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
  it('parada · terminación ERC, RCUK y AHA visible, sin combinación ni intervalo numérico',async()=>{
    await changeLanguage('es');render(mount('adult-cardiac-arrest'));
    const ref=screen.getByTestId('reference-plan-document');
    const us=ref.querySelector('[data-option-ref="arrest-tor-option"]')!;
    const eu=ref.querySelector('[data-option-ref="arrest-tor-europe-option"]')!;
    const uk=ref.querySelector('[data-option-ref="arrest-tor-uk-option"]')!;
    for(const node of [us,eu,uk]){expect(node).toBeVisible();doseFree(node.textContent??'');}
    expect(us).toHaveTextContent('AHA Part 9');expect(us).toHaveTextContent('TODOS los criterios');
    // The shared source footer names the whole module; the clinical passage
    // itself must remain the US rule without the European asystole conditions.
    const usPassage=cardiovascularText['adult-cardiac-arrest'].groups.flatMap(g=>g.passages).find(row=>row.id==='arrest-tor')!;
    expect(usPassage.text).not.toMatch(/ERC|RCUK|asistolia persistente/);
    expect(us).not.toHaveTextContent('asistolia persistente');
    expect(eu).toHaveTextContent('ERC 2025 Ethics');expect(eu).toHaveTextContent('sin causa reversible ni otro factor clínico en contra');
    expect(eu).toHaveTextContent('no es regla temporal automática');
    expect(uk).toHaveTextContent('RCUK 2025 Ethics');expect(uk).toHaveTextContent('asistolia persistente desde la confirmación');
    expect(uk).toHaveTextContent('sin causa reversible ni factor clínico favorable a continuar');
    expect(uk).toHaveTextContent('empieza desde la confirmación');
    expect(canonicalLines[233]).toMatch(/ERC clinical condition.*?20 minutes/);
    expect(canonicalLines[234]).toMatch(/RCUK clinical condition.*?since confirmation.*?at least 45 minutes/);
    for(const id of ['arrest-tor-rules-europe-option','arrest-tor-rules-uk-option']){
      const node=ref.querySelector('[data-option-ref="'+id+'"]')!;
      expect(node).toBeVisible();expect(node).toHaveTextContent('validadas localmente');
      expect(node).toHaveTextContent('no usar');expect(node).toHaveTextContent('intrahospitalaria');
    }
    const limits=ref.querySelector('[data-clinical-warning="arrest-tor-team-warning"]')!;
    for(const term of ['equipo','valores y preferencias','ecografía cardiaca, gasometrías y reactividad pupilar','documentada y auditoría'])expect(limits).toHaveTextContent(term);
    expect(limits.querySelector('input,select,button')).toBeNull();
  });
  it('parada · localizadores mostrados apuntan a los pasajes actuales, no a la base antigua',async()=>{
    const expected:Record<string,[string,string]>={
      'arrest-cor3':['161,165,172,179,199','Ventilation before an advanced airway'],
      'arrest-rosc-cor3':['217,219,221','Post-ROSC coronary pathway'],
      'arrest-cold-fluid-warning':['220','Post-ROSC temperature, Europe'],
      'arrest-seizure-prophylaxis-warning':['221–222','Post-ROSC EEG and seizures'],
      'arrest-tor-team-warning':['236','TOR decision and common limits'],
      'arrest-etco2-warning':['236–240','TOR decision and common limits'],
      'arrest-pending-grades':['149,179,192,197','Scope, sources and evidence limits'],
      'arrest-pending-pregnancy':['201–202,206','Pregnancy branch'],
      'arrest-pending-targets':['149,171,241','Scope, sources and evidence limits'],
      'arrest-pending-bls-uk':['160','BLS compression and ventilation, United Kingdom'],
      'arrest-pending-naloxone-uk':['195','Opioid-associated established arrest'],
      'arrest-pending-oxygen-europe':['209,241','Post-ROSC oxygenation, Europe'],
    };
    await changeLanguage('es');render(mount('adult-cardiac-arrest'));
    const ref=screen.getByTestId('reference-plan-document');
    const blocks=ref.querySelectorAll('[data-clinical-warning],[data-pending-point]');
    expect(blocks).toHaveLength(Object.keys(expected).length);
    for(const block of blocks){
      const id=(block.getAttribute('data-clinical-warning')??block.getAttribute('data-pending-point'))!;
      const [locator,heading]=expected[id]!;
      const printed=block.lastElementChild?.textContent??'';
      expect(printed).toContain('cardiovascular.md · líneas '+locator);
      const actual=printed.match(/líneas ([\d–,]+)/)![1]!;
      for(const line of expandLines(actual))expect(canonicalLines[line-1]?.trim(),id+' · '+line).toBeTruthy();
      expect(canonicalLines[expandLines(actual)[0]!-1]).toContain(heading);
    }
  });
  it('parada · añadidos ERC/RCUK y correcciones presentes con fuentes del canon',async()=>{
    await changeLanguage('es');render(mount('adult-cardiac-arrest'));
    const ref=screen.getByTestId('reference-plan-document');
    for(const id of ['arrest-bls-europe','arrest-bls-uk','arrest-hyperkalemia-europe','arrest-hyperkalemia-uk','arrest-pe-europe','arrest-pe-uk','arrest-hypothermia-europe','arrest-hypothermia-transport-europe','arrest-hypothermia-uk','arrest-last-europe','arrest-last-uk','arrest-pregnancy-europe','arrest-pregnancy-uk','arrest-rosc-europe','arrest-rosc-uk','arrest-diagnosis-europe','arrest-diagnosis-uk','arrest-temperature-europe','arrest-temperature-uk','arrest-seizures-europe','arrest-seizures-uk','arrest-prognosis-europe','arrest-prognosis-favourable-europe','arrest-prognosis-uk']){
      expect(ref.querySelector('[data-option-ref="'+id+'-option"]'),id).toBeVisible();
    }
    const cold=ref.querySelector('[data-clinical-warning="arrest-cold-fluid-warning"]')!;
    expect(cold).toBeVisible();expect(cold).toHaveTextContent('recomendación fuerte, certeza moderada');
    expect(cold.querySelector('input,select,button')).toBeNull();
    const sourceText=JSON.stringify(guideReference('adult-cardiac-arrest').sources);
    for(const code of ['111313','111314','111315']){
      expect(ref).toHaveTextContent('10.1016/j.resuscitation.2026.'+code);
      expect(sourceText).toContain('10.1016/j.resuscitation.2026.'+code);
    }
    for(const [,url] of evidenceLinks['adult-cardiac-arrest']){
      // New links are literal canonical PDFs or DOI identifiers. The inherited
      // RCUK society-site links are documented by name/domain in the canon.
      if(!url!.includes('/professional-library/'))expect(canonicalText.includes(url!.replace('https://doi.org/','')),url).toBe(true);
      expect(sourceText).toContain(url!);
    }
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
      if(key==='acute-coronary-syndrome')checkAvailability(ref);
      fireEvent.click(within(ref).getByRole('button',{name:guideLabels(code).printAction}));
      await waitFor(()=>expect(print).toHaveBeenCalledTimes(key===keys[0]?1:2));
      const printed=document.querySelector('[data-print-document]')!;
      expect(printed).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
      expect(printed).toHaveTextContent('runtime_allowed=false');
      expect(printed).not.toHaveTextContent('Episodio sintético');
      if(key==='acute-coronary-syndrome')checkAvailability(printed);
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
