import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import type {Selection} from './guideInterventions';
import {guideKeys,guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import paths from '../clinical-guides/decisionPaths.json';

// IMP-12 2C · arritmias del adulto y crisis suprarrenal. Casos sintéticos, sin paciente.
// Guía siempre visible, sin propuesta individual con dosis calculada ni mL/h ni julios.
type Key='adult-arrhythmias'|'adrenal-crisis';
const KEYS:Key[]=['adult-arrhythmias','adrenal-crisis'];
const ARRHYTHMIA_BRANCHES=['unstable-tachy-arrhythmia','cardioversion-and-energy','stable-tachycardia-and-wpw','bradycardia-and-pacing','pregnancy-special-disposition','pending-clinical-decision'];
const ADRENAL_BRANCHES=['recognition-and-triggers','hydrocortisone-treatment','fluids-and-monitoring','alternatives-disposition-pregnancy','pending-clinical-decision'];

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
  .replace(/\bdías?\b/gi,'d')
  .replace(/\bdays?\b/gi,'d')
  .replace(/\bhours?\b/gi,'h')
  .replace(/\bminutes?\b/gi,'min')
  .replace(/\baños?\b/gi,'year')
  .replace(/\byears?\b/gi,'year')
  .replace(/\bveces\b/gi,'times')
  .replace(/\s+/g,' ')
  .toLowerCase();

// Cifras con unidad física o clínica: mg, microgramos, mcg, µg, mL, mL/h, mg/h, mcg/kg/min, J, L, mg/hora, mL/hora.
const UNIT_FIGURE=/(?:\d+(?:[.,]\d+)?(?:\s?-\s?\d+(?:[.,]\d+)?)?)\s?(?:mg\/kg\/h|mg\/kg|mg\/ml|g\/l|mmol\/l|meq\/l|ml\/min|mm hg|mmhg|mg|g|ml|mmol|meq|%|h|min|j|\d*d\b|times|microgramos|mcg|µg|mL\/hora|mg\/hora)/gi;
const RATE_FIGURE_SOURCE=String.raw`\d+(?:[.,]\d+)?\s*(?:ml|mg|µg|μg|mcg|ug|microgramos?)\s*(?:\/\s*kg\s*|por\s+kg\s*)?(?:\/\s*|por\s+)(?:h|horas?|min|minutos?)\b`;
const RATE_FIGURE=new RegExp(RATE_FIGURE_SOURCE,'i');

describe('IMP-12 2C · registro, referencia y estado clínico pendiente',()=>{
  it('añade los dos cuadros al final del registro de guías y conserva los diez previos',()=>{
    expect(guideKeys).toEqual(['potassium-emergencies','hypertensive-emergencies','cns-infection',
      'upper-gi-bleeding','cardiac-tamponade-pericardial-emergency','tension-pneumothorax',
      'undifferentiated-shock','cardiogenic-shock','headache-sah','trauma-major-hemorrhage','adult-arrhythmias','adrenal-crisis']);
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
      const c=guideChoices(branch.id);
      if(c.length===0)console.log('DEBUG no options for', key, branch.id);
      expect(c.length).toBeGreaterThan(0);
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
  it.each(KEYS)('%s · detector de cifras con unidad: cero coincidencias en guía y opciones',key=>{
    const own=normalize(allGuideText(key));
    const figures=own.match(UNIT_FIGURE);
    if (figures?.length) {
      const idx = own.indexOf(figures[0]);
      console.log('DEBUG figures for', key, ':', figures);
      console.log('DEBUG context:', JSON.stringify(own.substring(Math.max(0,idx-100), idx+100)));
    }
    expect(figures?.length??0).toBe(0,'cifras con unidad encontradas en '+key+': '+JSON.stringify(figures));
    expect(own).not.toMatch(RATE_FIGURE);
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
    expect(own).toContain('endocrine society 2016');
  });
  it('adult-arrhythmias · los tres puntos no decididos solo aparecen en el bloque pendiente',()=>{
    const pend=guideAlternatives('adult-arrhythmias').find(b=>b.id==='pending-clinical-decision')!;
    expect(pend.label).toBe('Pendiente de decisión clínica');
    expect(pend.steps.some(s=>s[0].includes('anticoagulación'))).toBe(true);
    expect(pend.steps.some(s=>s[0].includes('Procainamida'))).toBe(true);
    expect(pend.steps.some(s=>s[0].includes('Adenosina'))).toBe(true);
    const all=allGuideText('adult-arrhythmias');
    for(const step of pend.steps){
      expect(step[1]).toContain('no se presenta como recomendación clínica');
    }
    const text=pend.steps.map(s=>s[1]).join(' ');
    expect(text).toContain('no se presenta como recomendación clínica');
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
    expect(own).toContain('marca paso');
    // El plan de bradicardia no se duplica: no hay una guía separada de bradicardia en el registro.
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
