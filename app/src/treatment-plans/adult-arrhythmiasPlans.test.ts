import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import type {Selection} from './guideInterventions';
import {guideKeys,guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import paths from '../clinical-guides/decisionPaths.json';
import evidenceLinks from '../clinical-guides/evidenceLinks.json';
import {adultSourceFor,bradycardiaText} from './adultPlanModel';

// IMP-12 2C · arritmias del adulto y crisis suprarrenal. Casos sintéticos, sin paciente.
// Guía siempre visible, sin propuesta individual con dosis calculada ni mL/h ni julios.
type Key='adult-arrhythmias'|'adrenal-crisis';
const KEYS:Key[]=['adult-arrhythmias','adrenal-crisis'];
const ARRHYTHMIA_BRANCHES=['unstable-tachy-arrhythmia','cardioversion-and-energy','stable-tachycardia-and-wpw','bradycardia-and-pacing','pregnancy-special-disposition','arrhythmias-pending-decision'];
const ADRENAL_BRANCHES=['recognition-and-triggers','hydrocortisone-treatment','fluids-and-monitoring','alternatives-disposition-pregnancy','adrenal-pending-decision'];

const episode=(age:string|undefined):EpisodePlanFacts=>({caseText:'Episodio ficticio IMP-12 arritmias y crisis suprarrenal',values:age===undefined?{}:{age},facts:{},conflicts:[],blocking:false,allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]});
const adult=episode('52');
const yes=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
const checksOf=(key:Key,branch:string)=>guideBranches(key).find(b=>b.id===branch)!.checks;
const build=(key:Key,branch:string,selection:Selection={},ep=adult)=>buildGuideCase(key,branch,yes(checksOf(key,branch)),ep,undefined,selection);

function allGuideText(key:Key){
  const rows:string[]=[pendingScope[key],planDocumentText(guideReference(key))];
  for(const branch of guideAlternatives(key)){
    rows.push(branch.label,branch.initial,branch.monitor,branch.destination,branch.warning,branch.primary??'');
    rows.push(...branch.checks,...branch.steps.flatMap(step=>[step[0],step[1]]));
  }
  for(const branch of guideBranches(key))for(const choice of guideChoices(branch.id)){
    rows.push(choice.label,choice.confirm,choice.detail,choice.source??'');
  }
  return rows.join(' | ');
}

const normalize=(text:string)=>text
  .normalize('NFC')
  .replace(/[–—−]/g,'-')
  .replace(/--/g,'-')
  .replace(/≤/g,'<=')
  .replace(/≥/g,'>=')
  .replace(/×/g,'x')
  .replace(/[`*]/g,'')
  .replace(/\bmg\s+por\s+kg\s+y\s+hora\b/gi,'mg/kg/h')
  .replace(/\bmg\s+por\s+kg\b/gi,'mg/kg')
  .replace(/\b(\d+(?:[.,]\d+)?(?:\s?-\s?\d+(?:[.,]\d+)?)?)\s+horas?\b/gi,'$1 h')
  .replace(/\bhoras?\b/gi,'h')
  .replace(/\bminutos?\b/gi,'min')
  .replace(/\blitros?\b/gi,'l')
  .replace(/\bmililitros?\b/gi,'ml')
  .replace(/\bmiligramos?\b/gi,'mg')
  .replace(/\bmicrogramos?\b/gi,'mcg')
  .replace(/\bjulios?\b/gi,'j')
  .replace(/\bdías?\b/gi,'d')
  .replace(/\bdays?\b/gi,'d')
  .replace(/\bhours?\b/gi,'h')
  .replace(/\bminutes?\b/gi,'min')
  .replace(/\baños?\b/gi,'year')
  .replace(/\byears?\b/gi,'year')
  .replace(/\bveces\b/gi,'times')
  .replace(/\s+/g,' ')
  .toLowerCase();

// Cifras con unidad física o clínica: mg, microgramos, mcg, µg, mL, litros (L), mL/h, mg/h,
// mcg/kg/min, J, mg/kg/h, mmol/L, meq/L, mmHg, %, h, min y días.
const UNIT_FIGURE=/(?:\d+(?:[.,]\d+)?(?:\s?-\s?\d+(?:[.,]\d+)?)?)\s?(?:mcg\/kg\/min|mg\/kg\/h|mg\/kg\/min|mg\/kg|mg\/ml|g\/l|mmol\/l|meq\/l|ml\/h|ml\/min|mg\/h|mcg\/min|mm hg|mmhg|ml|mg|mcg|µg|μg|ug|j|l|g|mmol|meq|%|h|min|d|times|microgramos)(?![a-záéíóúñ])/gi;
const RATE_FIGURE_SOURCE=String.raw`\d+(?:[.,]\d+)?\s*(?:ml|mg|µg|μg|mcg|ug|microgramos?|l)\s*(?:\/\s*kg\s*|por\s+kg\s*)?(?:\/\s*|por\s+)(?:h|horas?|min|minutos?)\b`;
const RATE_FIGURE=new RegExp(RATE_FIGURE_SOURCE,'i');

// Lista blanca EXPLÍCITA y comentada (decisión del propietario 2026-12-18): solo las cifras
// de TIEMPO de las recomendaciones y el nombre de la solución «0,9 %». Cualquier otra cifra
// con unidad (mg, mL, J, L, mcg, mL/h, mcg/kg/min, %...) sigue prohibida: no ampliar esta
// lista; si el detector la encuentra, se anota como hallazgo para el coordinador.
const ALLOWED_FIGURES:readonly RegExp[]=[
  /\b24 h\b/g,            // 24 h
  /\b48 h\b/g,            // 48 h
  /\b12 h\b/g,            // 12 horas (normalizado a «12 h»)
  /\b3 semanas\b/g,       // 3 semanas
  /\b4 semanas\b/g,       // 4 semanas
  /\bmenos de 1 year\b/g, // menos de 1 año (normalizado a «menos de 1 year»)
  /\b0,9 %/g,             // nombre de la solución «0,9 %»
];
const stripAllowed=(text:string)=>ALLOWED_FIGURES.reduce((out,pattern)=>out.replace(pattern,' '),text);

describe('IMP-12 2C · registro, referencia y estado clínico pendiente',()=>{
  it('añade los dos cuadros al final del registro de guías y conserva los diez previos',()=>{
    expect(guideKeys).toEqual(['potassium-emergencies','hypertensive-emergencies','cns-infection',
      'upper-gi-bleeding','cardiac-tamponade-pericardial-emergency','tension-pneumothorax',
      'undifferentiated-shock','cardiogenic-shock','headache-sah','trauma-major-hemorrhage','adult-arrhythmias','adrenal-crisis','acute-coronary-syndrome','adult-cardiac-arrest']);
    expect(guideBranches('adult-arrhythmias').map(b=>b.id)).toEqual(ARRHYTHMIA_BRANCHES);
    expect(guideBranches('adrenal-crisis').map(b=>b.id)).toEqual(ADRENAL_BRANCHES);
  });
  it.each(KEYS)('%s · referencia no ejecutable, sin tratamientos y con alcance parcial',key=>{
    const doc=guideReference(key);
    expect(doc.mode).toBe('REFERENCIA');
    expect(doc.treatments).toEqual([]);
    const text=planDocumentText(doc);
    expect(text).toContain('runtime_allowed=false');
    expect(text).not.toContain('PLAN CLÍNICO COMPLETO');
    expect(pendingScope[key]).toMatch(/No acredita/);
    expect(doc.sources.some(s=>s.url===paths[key].reference)).toBe(true);
    for(const branch of guideAlternatives(key))expect(branch.steps.length).toBeGreaterThan(0);
    for(const branch of guideBranches(key)){
      expect(guideChoices(branch.id).length).toBeGreaterThan(0);
    }
  });
  it('cada rama proyecta solo actuaciones condicionales, sin líneas ni selección automática',()=>{
    for(const key of KEYS){
      for(const branch of guideBranches(key)){
        const plan=build(key,branch.id);
        expect(plan.missing).toEqual([]);
        expect(plan.lines).toEqual([]);
        expect(plan.actions.length).toBeGreaterThan(0);
        expect(plan.actions.every(a=>a.status==='CONDICIONAL'&&a.id.startsWith(key+'-'+branch.id+'-'))).toBe(true);
        expect(plan.warnings.join(' ')).toContain('Alcance parcial · '+pendingScope[key]);
        expect(plan.warnings.join(' ')).toContain('Sin líneas farmacológicas individualizadas. Las menciones de fármacos no constituyen órdenes.');
        expect(plan.initial.length).toBeGreaterThan(0);
        expect(plan.monitoring.length).toBeGreaterThan(0);
        expect(plan.destination.length).toBeGreaterThan(0);
      }
    }
  });
  it.each(KEYS)('%s · opciones sin línea de tratamiento y sin cifras con unidad',key=>{
    for(const branch of guideBranches(key))for(const choice of guideChoices(branch.id)){
      expect(choice.line).toBeUndefined();
      expect(choice.detail).not.toMatch(/mL\s*\/\s*h/i);
      expect(choice.detail).not.toMatch(/mg\s*\/\s*h/i);
      const plan=build(key,branch.id,{option:choice.id,confirmed:true});
      expect(plan.missing).toEqual([]);
      expect(plan.lines).toEqual([]);
      expect(JSON.stringify(plan.actions)).not.toMatch(/mL\s*\/\s*h/i);
      expect(JSON.stringify(plan.actions)).not.toMatch(/mg\s*\/\s*h/i);
      expect(plan.actions.some(a=>a.title==='Propuesta parcial · '+choice.label)).toBe(true);
    }
  });
  it.each(KEYS)('%s · detector de cifras con unidad: solo lista blanca de tiempo y «0,9 %» en guía, opciones y evidenceLinks',key=>{
    const own=normalize(allGuideText(key));
    const figures=stripAllowed(own).match(UNIT_FIGURE);
    expect(figures??[],'cifras con unidad fuera de la lista blanca encontradas en '+key).toEqual([]);
    expect(stripAllowed(own)).not.toMatch(RATE_FIGURE);
    const linkText=stripAllowed(normalize(JSON.stringify(evidenceLinks[key])));
    const linkFigures=linkText.match(UNIT_FIGURE);
    expect(linkFigures??[],'cifras con unidad fuera de la lista blanca en evidenceLinks.json de '+key).toEqual([]);
    expect(linkText).not.toMatch(RATE_FIGURE);
  });
  it.each(KEYS)('%s · datos desconocidos quedan pendientes y una negativa excluye la rama',key=>{
    for(const branch of guideBranches(key)){
      const pending=buildGuideCase(key,branch.id,{},adult,undefined,{});
      expect(pending.missing.filter(m=>m.startsWith('Pendiente de confirmar. ')).length).toBe(branch.checks.length);
      expect(pending.actions[0]!.status).toBe('PENDIENTE DE DATOS');
      expect(pending.lines).toEqual([]);
      for(const check of branch.checks){
        const excluded=buildGuideCase(key,branch.id,{...yes(branch.checks),[check]:'no'},adult,undefined,{});
        expect(excluded.actions[0]!.status).toBe('NO INDICADO');
        expect(excluded.lines).toEqual([]);
      }
      for(const age of [undefined,'','12','150']){
        const plan=buildGuideCase(key,branch.id,yes(branch.checks),episode(age),undefined,{});
        expect(plan.missing.length).toBeGreaterThan(0);
        expect(plan.initial).toEqual([]);
      }
    }
  });
  it.each(KEYS)('%s · todas las fuentes de acciones son verificables en la referencia',key=>{
    const sources=new Set(guideReference(key).sources.map(s=>s.id));
    for(const branch of guideBranches(key)){
      const plan=build(key,branch.id);
      expect(plan.sourceIds.length).toBeGreaterThan(0);
      for(const id of plan.sourceIds)expect(sources.has(id)).toBe(true);
      expect(plan.actions.every(a=>sources.has(a.source))).toBe(true);
    }
  });
});

describe('IMP-12 2C · fidelidad al canon y puntos no decididos',()=>{
  it('adult-arrhythmias · conserva las fuentes doble de energía sin elegir ni cifras',()=>{
    const canon=normalize(getCanonicalGuide('adult-arrhythmias')!.body);
    const own=normalize(allGuideText('adult-arrhythmias'));
    expect(canon).toContain('acc/aha/accp/hrs 2023');
    expect(canon).toContain('resuscitation council uk 2025');
    expect(own).toContain('acc/aha/accp/hrs 2023');
    expect(own).toContain('resuscitation council uk 2025');
    expect(own).toContain('ambas fuentes con su procedencia');
    expect(own).toContain('sin elegir una y sin cifras');
  });
  it('adrenal-crisis · conserva las fuentes doble de volumen sin elegir ni cifras',()=>{
    const canon=normalize(getCanonicalGuide('adrenal-crisis')!.body);
    const own=normalize(allGuideText('adrenal-crisis'));
    expect(canon).toContain('nice ng243');
    expect(canon).toContain('society for endocrinology 2016');
    expect(own).toContain('nice ng243');
    expect(own).toContain('society for endocrinology 2016');
  });
  it('adult-arrhythmias · bloque decidido por el propietario: dos guías en tres escenarios, franja 24-48 h y sin dosis',()=>{
    const pend=guideAlternatives('adult-arrhythmias').find(b=>b.id==='arrhythmias-pending-decision')!;
    expect(pend.label).toBe('Dos guías, sin umbral único (decisión del propietario 2026-12-18)');
    const raw=[pend.label,pend.initial,pend.monitor,pend.destination,pend.warning,...pend.checks,...pend.steps.flatMap(s=>[s[0],s[1]])].join(' | ');
    const text=normalize(raw);
    // (2) ambas guías en los tres puntos decididos.
    expect(text).toContain('esc/eacts 2024');
    expect(text).toContain('acc/aha/accp/hrs 2023');
    expect(text).toContain('esc 2022');
    expect(text).toContain('aha 2025');
    expect(text).toContain('esc 2019');
    expect(text).toContain('adenocor, cima 60375');
    expect(text).toContain('se muestran las tres fuentes');
    // (3) aviso de la franja de 24 a 48 h.
    expect(text).toContain('franja de 24 a 48 h');
    // (5) sin cifras de dosis en el bloque.
    expect(text).toContain('sin cifras de dosis');
    expect(stripAllowed(text)).not.toMatch(UNIT_FIGURE);
    expect(raw).not.toMatch(/\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ml|g|j)\b/i);
  });
  it('adrenal-crisis · bloque sin puntos pendientes decidido por el propietario',()=>{
    const pend=guideAlternatives('adrenal-crisis').find(b=>b.id==='adrenal-pending-decision')!;
    expect(pend.label).toBe('Sin puntos pendientes de decisión clínica');
    expect(pend.initial).toContain('Sin puntos pendientes de decisión clínica en este cuadro.');
    expect(pend.steps).toEqual([['Sin puntos pendientes','Sin puntos pendientes de decisión clínica en este cuadro.']]);
  });
  it('separa las opciones de decisiones de arritmias y crisis suprarrenal sin cruzar texto',()=>{
    const arrhythmia=guideChoices('arrhythmias-pending-decision');
    const adrenal=guideChoices('adrenal-pending-decision');
    expect(arrhythmia).toHaveLength(1);
    expect(adrenal).toHaveLength(1);
    expect(arrhythmia[0]!.id).toBe('arrhythmias-decisions-review');
    expect(adrenal[0]!.id).toBe('adrenal-decisions-review');
    const a=[arrhythmia[0]!.label,arrhythmia[0]!.confirm,arrhythmia[0]!.detail].join(' ');
    const b=[adrenal[0]!.label,adrenal[0]!.confirm,adrenal[0]!.detail].join(' ');
    expect(a).toContain('En arritmias del adulto se muestran los tres escenarios decididos');
    expect(a).toContain('Aviso visible de ficha técnica · Adenosina en trasplante cardíaco');
    expect(a).not.toContain('crisis suprarrenal');
    expect(a).not.toContain('Sin puntos pendientes');
    expect(b).toContain('Sin puntos pendientes de decisión clínica en este cuadro.');
    expect(b).not.toContain('arritmias');
    expect(b).not.toContain('adenosina');
    expect(b).not.toContain('tres escenarios');
    const choiceText=(key:Key)=>guideBranches(key).flatMap(branch=>guideChoices(branch.id))
      .map(choice=>[choice.label,choice.confirm,choice.detail,choice.line?.name,choice.line?.dose,choice.line?.condition].filter(Boolean).join(' '))
      .join(' | ');
    expect(choiceText('adult-arrhythmias')).not.toMatch(/suprarrenal/i);
    expect(choiceText('adrenal-crisis')).not.toMatch(/arritmia|adenosina/i);
  });
  it.each(KEYS)('%s · las referencias apuntan a bloques visibles, no a un bloque de producto inexistente',key=>{
    const text=allGuideText(key);
    expect(text).not.toContain('bloque de producto');
    if(key==='adult-arrhythmias'){
      expect(text).toContain('Aviso visible de ficha técnica · Adenosina en trasplante cardíaco');
      expect(text).toContain('Dos guías, sin umbral único (decisión del propietario 2026-12-18)');
    }else{
      expect(text).toContain('Bloques regulatorios · fichas técnicas de hidrocortisona y estabilidad tras reconstitución/dilución');
    }
  });
  it('adrenal-crisis · bloqueo de edad y embarazo según el canon',()=>{
    const plan=build('adrenal-crisis','recognition-and-triggers',{},episode('12'));
    expect(plan.missing.join(' ')).toContain('Fuera del alcance de adulto.');
    expect(plan.actions[0]!.status).toBe('NO INDICADO');
    const adultPlan=build('adrenal-crisis','recognition-and-triggers');
    expect(adultPlan.missing.join(' ')).not.toContain('Fuera del alcance de adulto.');
  });
  it('adult-arrhythmias · coexiste con el plan de bradicardia sin modificarlo',()=>{
    const canon=normalize(getCanonicalGuide('adult-arrhythmias')!.body);
    expect(canon).toContain('bradycardia');
    const own=normalize(allGuideText('adult-arrhythmias'));
    expect(own).toContain('atropina');
    expect(own).toContain('marcapasos');
    expect(own).toContain('fist pacing');
    // El plan de bradicardia vive en el modelo adulto (adultPlanModel.ts), no como guía separada en el registro.
    const bradycardia=adultSourceFor('bradicardia');
    expect(bradycardia).toBeDefined();
    expect(bradycardia!.runtimeAllowed).toBe(false);
    const erc=bradycardiaText(bradycardia!,'erc');
    expect(erc.length).toBeGreaterThan(0);
    expect(normalize(JSON.stringify(erc))).toContain('atropine');
    expect(normalize(JSON.stringify(erc))).toContain('pacing');
    const aha=bradycardiaText(bradycardia!,'aha');
    expect(aha.length).toBeGreaterThan(0);
    expect(normalize(JSON.stringify(aha))).toContain('atropina');
    expect(guideKeys).not.toContain('adult-bradycardia');
    expect(guideKeys).not.toContain('bradycardia-adult');
  });
});

describe('IMP-12 2C · contrato de selección de alternativas',()=>{
  it.each(KEYS)('%s · una opción sin confirmar no entra en la propuesta',key=>{
    for(const branch of guideBranches(key)){
      const choice=guideChoices(branch.id)[0]!;
      const plan=build(key,branch.id,{option:choice.id});
      expect(plan.missing).toContain('Confirmar indicación y exclusiones de la alternativa elegida.');
      expect(plan.actions.some(a=>a.title.startsWith('Propuesta parcial'))).toBe(false);
      expect(plan.lines).toEqual([]);
    }
  });
  it.each(KEYS)('%s · una opción de otra rama se rechaza con el mensaje existente',key=>{
    const all=guideBranches(key).flatMap(b=>guideChoices(b.id).map(c=>({branch:b.id,choice:c})));
    for(const branch of guideBranches(key)){
      const own=guideChoices(branch.id);
      const foreign=all.find(item=>item.branch!==branch.id&&!own.some(c=>c.id===item.choice.id))!;
      expect(foreign).toBeDefined();
      const plan=build(key,branch.id,{option:foreign.choice.id,confirmed:true});
      expect(plan.missing).toContain('Revisar la alternativa. No corresponde a esta rama.');
      expect(plan.actions.some(a=>a.title.startsWith('Propuesta parcial'))).toBe(false);
      expect(plan.lines).toEqual([]);
    }
  });
});
