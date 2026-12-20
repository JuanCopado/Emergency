import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import type {Selection} from './guideInterventions';
import {guideKeys,guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {actionEvidenceRefs} from './evidenceRefs';
import paths from '../clinical-guides/decisionPaths.json';
import {DOSE_FIGURE} from './shockDoseFigure';

// IMP-12 · grupo 2A · shock indiferenciado y shock cardiogénico. Casos sintéticos, sin paciente.
type Key='undifferentiated-shock'|'cardiogenic-shock';
const episode=(age:string|undefined):EpisodePlanFacts=>({
  caseText:'Episodio ficticio IMP-12 shock',values:age===undefined?{}:{age},facts:{},conflicts:[],blocking:false,
  allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
});
const adult=episode('52');
const yes=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
const checksOf=(key:Key,branch:string)=>guideBranches(key).find(b=>b.id===branch)!.checks;
const build=(key:Key,branch:string,selection:Selection={},ep=adult)=>
  buildGuideCase(key,branch,yes(checksOf(key,branch)),ep,undefined,selection);
const alternativesText=(key:Key,branch:string)=>JSON.stringify(guideAlternatives(key).find(b=>b.id===branch));
const UNDIFFERENTIATED=['hypovolemic','distributive','cardiogenic','obstructive','mixed'];
const CARDIOGENIC=['cs-hypotension','cs-low-output','cs-reperfusion','cs-mechanical','cs-obstructive'];
const CAUSES=['sepsis-shock','cardiogenic-shock','trauma-major-hemorrhage','anaphylaxis','pulmonary-embolism',
  'cardiac-tamponade-pericardial-emergency','tension-pneumothorax','adrenal-crisis','obstetric-emergencies'];
// Any rate, concentration, dose or mixture would be an invented or YELLOW pump example.
const NUMERIC_ORDER=/mL\/h|micro?gramos?|mcg|µg|\bmg\b|unidades\/min|\/kg\/min|\d+\s?mL de/i;

describe('IMP-12 2A · registro y algoritmo consultable sin formulario',()=>{
  it('registra ambos cuadros con sus ramas y mantiene los ocho previos',()=>{
    expect(guideKeys).toHaveLength(14);
    expect(guideKeys.slice(0,6)).toEqual(['potassium-emergencies','hypertensive-emergencies','cns-infection',
      'upper-gi-bleeding','cardiac-tamponade-pericardial-emergency','tension-pneumothorax']);
    expect(guideKeys.slice(6)).toEqual(['undifferentiated-shock','cardiogenic-shock','headache-sah','trauma-major-hemorrhage','adult-arrhythmias','adrenal-crisis','acute-coronary-syndrome','adult-cardiac-arrest']);
    expect(guideBranches('undifferentiated-shock').map(b=>b.id)).toEqual(UNDIFFERENTIATED);
    expect(guideBranches('cardiogenic-shock').map(b=>b.id)).toEqual(CARDIOGENIC);
  });
  it.each(['undifferentiated-shock','cardiogenic-shock'] as const)('%s · la referencia es no ejecutable, sin tratamientos ni pauta y con estado parcial',key=>{
    const doc=guideReference(key);
    expect(doc.mode).toBe('REFERENCIA');
    expect(doc.treatments).toEqual([]);
    const text=planDocumentText(doc);
    expect(text).toContain('runtime_allowed=false');
    expect(text).not.toContain('PLAN CLÍNICO COMPLETO');
    expect(text).not.toMatch(NUMERIC_ORDER);
    expect(doc.sources.some(s=>s.url===paths[key].reference)).toBe(true);
    expect(pendingScope[key]).toMatch(/No acredita/);
    // Branches, steps and alternatives are readable with no case, no answers and no episode.
    for(const b of guideAlternatives(key))expect(b.steps.length).toBeGreaterThan(0);
  });
  it('indiferenciado · la referencia deriva a todas las causas del canon y remite a niños a la guía pediátrica',()=>{
    const doc=guideReference('undifferentiated-shock');
    const text=planDocumentText(doc);
    for(const cause of CAUSES)expect(text).toContain(cause);
    expect(text).toContain('pediatric-shock');
    expect(text).toMatch(/fenotipo/i);
    for(const phenotype of ['hipovolémico o hemorrágico','distributivo','cardiogénico','obstructivo','mixto'])expect(text).toContain(phenotype);
    expect(text).toContain('La hemorragia sigue la vía de hemoderivados y control del foco, no cristaloide repetido');
    expect(text).toContain('Dar líquido solo si es probable que responda y no hay congestión');
    expect(text).toMatch(/No iniciar a ciegas el tratamiento de sepsis ni el cardiogénico/);
  });
  it('cardiogénico · la referencia recoge SCAI, hipotensión ausente, volumen, inopresor, inotrópico, reperfusión y destino',()=>{
    const text=planDocumentText(guideReference('cardiogenic-shock'));
    for(const term of ['estadio SCAI','La hipotensión puede faltar','Sin bolos grandes automáticos','noradrenalina es un primer inopresor',
      'solo ante hipoperfusión persistente por bajo gasto','reperfusión en el infarto agudo','obstructivo','cuidados intensivos cardiológicos',
      'soporte circulatorio mecánico temporal de forma refleja','5–15 minutos'])expect(text).toContain(term);
  });
});

describe('IMP-12 2A · D1 · cardiogénico · fuentes ESC 2026 y SCAI 2022 sin protocolo de dispositivo',()=>{
  const text=()=>planDocumentText(guideReference('cardiogenic-shock'));
  it('cita la tabla de recomendaciones 10 de la ESC 2026 con clase y nivel solo como referencia de derivación',()=>{
    for(const term of ['ESC 2026','tabla de recomendaciones 10','clase I, nivel C','clase IIa, nivel B1','clase III, nivel B1','clase IIa, nivel C',
      'solo para derivar a un equipo o centro de shock','sin criterios operativos ni elección de dispositivo','actualización de consenso de 2022'])expect(text()).toContain(term);
  });
  it('no convierte la clase IIa en indicación ni la clase III en prohibición absoluta, ni elige ECMO',()=>{
    expect(text()).toContain('No convertir la clase IIa en indicación ni la clase III en prohibición absoluta');
    expect(text()).toContain('Sin recomendación favorable específica para la ECMO venoarterial');
    expect(text()).toContain('soporte circulatorio mecánico temporal de forma refleja');
  });
  it('clases y niveles no se confunden con cifras de dosis, volumen o velocidad',()=>{
    expect(text()).not.toMatch(DOSE_FIGURE);
    expect(text()).not.toMatch(NUMERIC_ORDER);
    for(const token of ['IIa','III','B1'])expect(DOSE_FIGURE.test(token)).toBe(false);
  });
  it('el alcance parcial nombra el módulo como fuente única y no la calculadora: preparación y velocidad viven en el módulo de perfusiones',()=>{
    const scope=pendingScope['cardiogenic-shock'];
    expect(scope).not.toContain('ejemplos de preparación y velocidad del canon');
    expect(scope).not.toMatch(/viven solo/);
    expect(scope).toContain('fuente única en vasoactive-inotrope-infusions');
    expect(scope).toContain('Dosis, rango de inicio, preparación, concentración y fórmula de bomba');
    expect(scope).toContain('siguen pendientes de revisión clínica');
    expect(scope).toContain('Esta guía no lleva cifras de fármaco');
    expect(scope).not.toMatch(/ejemplo aritmético|rango de inicio y un ejemplo|pendientes de decisión del propietario/);
    expect(scope).toMatch(/calculadora de perfusiones/);
    expect(scope).toContain('La calculadora de perfusiones solo es una herramienta de cálculo');
    expect(scope).not.toMatch(/fuente única[^.]*calculadora/);
    expect(scope).not.toMatch(/y en la calculadora de perfusiones|Consultar el módulo y la calculadora/);
    expect(scope).toMatch(/No acredita/);
    expect(scope).toContain('soporte circulatorio mecánico temporal de forma refleja');
    expect(scope).not.toMatch(DOSE_FIGURE);
  });
  it('COR1 · M-1 · la referencia no afirma que preparación y velocidad vivan solo en el módulo y conserva la advertencia de borrador',()=>{
    expect(text()).not.toMatch(/viven solo/);
    expect(text()).toContain('fuente única en vasoactive-inotrope-infusions');
    expect(text()).toContain('siguen pendientes de revisión clínica');
    expect(text()).toContain('Esta guía no lleva cifras de fármaco');
    expect(text()).not.toMatch(DOSE_FIGURE);
  });
  it('COR1 · m-2 y m-7 · la clase III se enuncia como recomendación en contra por riesgo de daño y B1/B2 consta como no verificado',()=>{
    expect(text()).toContain('clase III, nivel B1; recomendación en contra de su uso por riesgo de daño');
    expect(text()).not.toContain('con riesgo de daño (clase III');
    expect(text()).toContain('La definición de los niveles B1 y B2 de la ESC 2026 no está verificada');
  });
  it('COR1 · m-3 · el indiferenciado muestra la marca «práctica» y el ESICM 2014 solo como apoyo antiguo; sin cifras',()=>{
    const text=planDocumentText(guideReference('undifferentiated-shock'));
    expect(text).toContain('Práctica sin respaldo de guía localizado');
    expect(text).toContain('consenso ESICM 2014');
    expect(text).toContain('no es una guía actualizada');
    expect(text).toContain('una ecografía limitada negativa no excluye shock');
    expect(text).toContain('el shock neurogénico se considera solo tras abordar la hemorragia y otras causas');
    expect(text).not.toMatch(/ESC 2026/);
    expect(text).not.toMatch(DOSE_FIGURE);
  });
  it('COR1 · B-1 · las pantallas de inotrópico no afirman que el canon cite un ejemplo de preparación y no usan «ejemplos de preparación»',()=>{
    const inotrope=guideChoices('cs-low-output').find(c=>c.id==='inotrope')!.detail;
    expect(inotrope).not.toMatch(/El canon (?:cita|nombra)|dobutamina|como ejemplo/);
    expect(inotrope).toContain('fuente única en vasoactive-inotrope-infusions');
    for(const id of ['norepinephrine','inotrope']){
      const detail=guideChoices(id==='norepinephrine'?'cs-hypotension':'cs-low-output').find(c=>c.id===id)!.detail;
      expect(detail).toContain('fuente única en vasoactive-inotrope-infusions');
      expect(detail).not.toMatch(/Los ejemplos de preparación del canon|cifras provisionales|borrador sin revisión clínica/);
      expect(detail).not.toMatch(DOSE_FIGURE);
    }
  });
});

describe('IMP-12 2A · shock indiferenciado · fenotipo, derivación y fluidos',()=>{
  it.each(UNDIFFERENTIATED)('%s · cada rama avisa de no iniciar a ciegas sepsis ni tratamiento cardiogénico y conserva la derivación',branch=>{
    const text=alternativesText('undifferentiated-shock',branch);
    expect(text).toMatch(/No iniciar a ciegas el tratamiento de sepsis ni el cardiogénico/);
    expect(text).toMatch(/Derivación|Derivar/);
  });
  it('hipovolémico · la hemorragia va a hemoderivados y control del foco, no a cristaloide repetido',()=>{
    const text=alternativesText('undifferentiated-shock','hypovolemic');
    expect(text).toContain('No repetir cristaloide como tratamiento de la hemorragia');
    expect(text).toContain('trauma-major-hemorrhage');
    expect(text).toContain('obstetric-emergencies');
    const ids=guideChoices('hypovolemic').map(c=>c.id);
    expect(ids).toEqual(['blood-pathway','aliquots']);
    const plan=build('undifferentiated-shock','hypovolemic',{option:'blood-pathway',confirmed:true});
    expect(plan.missing).toEqual([]);
    expect(plan.actions.some(a=>a.title==='Propuesta parcial · Vía de hemoderivados y control del foco')).toBe(true);
    expect(plan.lines).toEqual([]);
    expect(JSON.stringify(plan)).not.toMatch(NUMERIC_ORDER);
  });
  it('el líquido solo se ofrece donde procede y siempre como referencia sin volumen ni línea',()=>{
    for(const branch of ['hypovolemic','distributive','mixed'])expect(guideChoices(branch).map(c=>c.id)).toContain('aliquots');
    for(const branch of ['cardiogenic','obstructive'])expect(guideChoices(branch)).toEqual([]);
    const aliquots=guideChoices('mixed').find(c=>c.id==='aliquots')!;
    expect(aliquots.line).toBeUndefined();
    expect(aliquots.confirm).toMatch(/probable respuesta/);
    expect(aliquots.confirm).toMatch(/descartado congestión/);
    expect(aliquots.confirm).toMatch(/hemorragia no es la causa dominante/);
    const plan=build('undifferentiated-shock','mixed',{option:'aliquots',confirmed:true});
    expect(plan.missing).toEqual([]);
    expect(plan.lines).toEqual([]);
    expect(JSON.stringify(plan)).not.toMatch(NUMERIC_ORDER);
  });
  it.each([['cardiogenic','aliquots'],['obstructive','aliquots'],['distributive','blood-pathway'],['mixed','blood-pathway'],
    ['hypovolemic','inotrope'],['mixed','norepinephrine']])('%s · una alternativa ajena (%s) bloquea la propuesta y no se proyecta',(branch,option)=>{
    const plan=build('undifferentiated-shock',branch,{option,confirmed:true});
    expect(plan.missing).toContain('Revisar la alternativa. No corresponde a esta rama.');
    expect(JSON.stringify(plan.actions)).not.toContain('Propuesta parcial · ');
  });
  it('un líquido sin confirmar probable respuesta y ausencia de congestión no entra en la propuesta',()=>{
    const plan=build('undifferentiated-shock','distributive',{option:'aliquots'});
    expect(plan.missing).toContain('Confirmar indicación y exclusiones de la alternativa elegida.');
    expect(plan.actions.some(a=>a.title.startsWith('Propuesta parcial'))).toBe(false);
  });
  it.each(UNDIFFERENTIATED)('%s · sin selección automática: no hay opción preseleccionada, línea de tratamiento ni vasoactivo',branch=>{
    const plan=build('undifferentiated-shock',branch);
    expect(plan.missing).toEqual([]);
    expect(plan.lines).toEqual([]);
    expect(plan.actions.every(a=>a.status==='CONDICIONAL'&&!a.title.startsWith('Propuesta parcial'))).toBe(true);
    expect(plan.warnings.join(' ')).toContain('Sin tratamiento de la causa seleccionado');
    expect(JSON.stringify(plan)).not.toMatch(NUMERIC_ORDER);
    expect(JSON.stringify(plan)).not.toMatch(/noradrenalina es un primer inopresor/);
  });
  it('obstructivo · deriva a TEP, taponamiento y neumotórax a tensión y no selecciona líquido ni vasoactivos',()=>{
    const text=alternativesText('undifferentiated-shock','obstructive');
    for(const id of ['pulmonary-embolism','cardiac-tamponade-pericardial-emergency','tension-pneumothorax'])expect(text).toContain(id);
    expect(text).toContain('no selecciona líquido ni vasoactivos');
    expect(text).toContain('difiere del shock cardiogénico');
  });
  it('cardiogénico y distributivo no activan el tratamiento ajeno',()=>{
    expect(alternativesText('undifferentiated-shock','cardiogenic')).toContain('Derivar a cardiogenic-shock');
    const cardiogenic=alternativesText('undifferentiated-shock','cardiogenic');
    // Audit M-2: congestion forbids fluid; ventricular failure alone does not, and the small test belongs to cardiogenic-shock.
    expect(cardiogenic).toContain('Ante congestión, no dar líquido');
    expect(cardiogenic).not.toMatch(/congestión o fallo ventricular no dar líquido/i);
    expect(cardiogenic).toContain('sin bolos grandes automáticos');
    expect(cardiogenic).toContain('prueba de volumen pequeña');
    expect(cardiogenic).toContain('hipovolemia verdadera o un ventrículo derecho dependiente de precarga');
    const distributive=alternativesText('undifferentiated-shock','distributive');
    for(const id of ['sepsis-shock','anaphylaxis','adrenal-crisis','obstetric-emergencies'])expect(distributive).toContain(id);
    expect(distributive).toContain('shock neurogénico solo se considera tras abordar la hemorragia');
  });
});

describe('IMP-12 2A · shock cardiogénico · presión, bajo gasto, causa y escalada',()=>{
  it('hipotensión: vasopresor como referencia; bajo gasto: inotrópico solo tras corregir; sin soporte mecánico ni segunda amina',()=>{
    expect(guideChoices('cs-hypotension').map(c=>c.id)).toEqual(['norepinephrine','volume-test']);
    expect(guideChoices('cs-low-output').map(c=>c.id)).toEqual(['inotrope','volume-test']);
    for(const branch of ['cs-reperfusion','cs-mechanical','cs-obstructive'])expect(guideChoices(branch)).toEqual([]);
    const inotrope=guideChoices('cs-low-output').find(c=>c.id==='inotrope')!;
    expect(inotrope.confirm).toMatch(/corregido antes la presión, el ritmo, la precarga y la causa reversible/);
    for(const branch of CARDIOGENIC){
      const all=[...guideChoices(branch)].map(c=>c.id+c.label).join(' ');
      expect(all).not.toMatch(/(?<!nor)adrenalina|(?<!nor)epinefrina|dopamina|mecánic|ECMO|balón/i);
      const text=alternativesText('cardiogenic-shock',branch);
      expect(text).toContain('No usar adrenalina, dopamina, doble inotrópico ni soporte circulatorio mecánico temporal de forma refleja');
    }
  });
  it.each(['cs-hypotension','cs-low-output'])('%s · ninguna alternativa lleva línea de dosis, concentración ni volumen',branch=>{
    for(const c of guideChoices(branch)){
      expect(c.line).toBeUndefined();
      expect(c.detail).not.toMatch(DOSE_FIGURE);
      expect(c.confirm).not.toMatch(DOSE_FIGURE);
    }
    const volume=guideChoices(branch).find(c=>c.id==='volume-test')!;
    expect(volume.detail).toContain('Sin bolos grandes automáticos');
    // The text must not claim «no se proyecta» (it is projected) nor carry the canon's example volume.
    expect(volume.detail).not.toContain('no se proyecta');
    expect(volume.detail).not.toMatch(/\d/);
  });
  it.each([
    ['cs-hypotension',{option:'norepinephrine',confirmed:true}],
    ['cs-hypotension',{option:'volume-test',confirmed:true}],
    ['cs-low-output',{option:'inotrope',confirmed:true}],
    ['cs-low-output',{option:'volume-test',confirmed:true}],
  ] as const)('%s · %j se proyecta como propuesta parcial sin pauta numérica ni línea',(branch,selection)=>{
    const plan=build('cardiogenic-shock',branch,{...selection});
    expect(plan.missing).toEqual([]);
    expect(plan.lines).toEqual([]);
    expect(plan.actions.some(a=>a.title.startsWith('Propuesta parcial · '))).toBe(true);
    const text=plan.actions.map(a=>a.detail).join(' ')+plan.warnings.join(' ');
    expect(text).not.toMatch(DOSE_FIGURE);
    expect(plan.warnings.join(' ')).toMatch(/Sin (?:vasopresor|inotrópico) individualizado/);
    // Audit m-3: no GREEN/YELLOW label for the vasoactive module (its own closing state is not ours to restate).
    expect(text).not.toMatch(/YELLOW|GREEN/);
    expect(text).toContain('vasoactive-inotrope-infusions');
    expect(text).not.toContain('ejemplos de preparación y velocidad del canon');
    expect(plan.destination.join(' ')).toMatch(/cuidados intensivos cardiológicos/);
    expect(plan.monitoring.join(' ')).toContain('Una respuesta transitoria de la presión no es resolución');
  });
  it.each([['cs-hypotension','inotrope'],['cs-low-output','norepinephrine'],['cs-reperfusion','inotrope'],['cs-reperfusion','norepinephrine'],
    ['cs-obstructive','norepinephrine'],['cs-obstructive','inotrope'],['cs-mechanical','volume-test']])(
    '%s · %s no se admite fuera de su rama (vasopresor primero, inotrópico solo con presión corregida)',(branch,option)=>{
    const plan=build('cardiogenic-shock',branch,{option,confirmed:true});
    expect(plan.missing).toContain('Revisar la alternativa. No corresponde a esta rama.');
    expect(plan.actions.some(a=>a.title.startsWith('Propuesta parcial'))).toBe(false);
  });
  it('la hipotensión puede faltar: el bajo gasto con presión adecuada es una rama propia y la rama de hipotensión no se aplica sin ella',()=>{
    const low=guideBranches('cardiogenic-shock').find(b=>b.id==='cs-low-output')!;
    expect(low.checks.join(' ')).toContain('aunque la presión sea adecuada');
    expect(alternativesText('cardiogenic-shock','cs-low-output')).toContain('Valorar la perfusión y no una cifra aislada de presión');
    expect(build('cardiogenic-shock','cs-low-output').missing).toEqual([]);
    const hypotension=guideBranches('cardiogenic-shock').find(b=>b.id==='cs-hypotension')!;
    const answers=yes(hypotension.checks);
    const noHypotension=hypotension.checks.find(c=>c.includes('hipotensión que amenaza la perfusión'))!;
    const plan=buildGuideCase('cardiogenic-shock','cs-hypotension',{...answers,[noHypotension]:'no'},adult);
    expect(plan.actions[0]!.status).toBe('NO INDICADO');
    expect(plan.initial).toEqual([]);
    expect(plan.lines).toEqual([]);
  });
  it.each(['cs-hypotension','cs-low-output','cs-reperfusion','cs-mechanical'])('%s · el registro del estadio SCAI no es criterio de indicación (m-1)',branch=>{
    // A SCAI record not yet made is pending data, not a contraindication: it must never turn the branch into NO INDICADO.
    const checks=checksOf('cardiogenic-shock',branch);
    expect(checks.some(c=>/SCAI/.test(c))).toBe(false);
    const plan=build('cardiogenic-shock',branch);
    expect(plan.actions[0]!.status).not.toBe('NO INDICADO');
    expect(plan.initial.join(' ')).toContain('estadio SCAI');
    expect(plan.destination.join(' ')).toContain('SCAI C–E');
    for(const check of checks){
      const unknown=buildGuideCase('cardiogenic-shock',branch,{...yes(checks),[check]:undefined},adult);
      expect(unknown.actions[0]!.status).toBe('PENDIENTE DE DATOS');
    }
  });
  it('cs-reperfusion · activar la reperfusión es un paso de la rama, no un criterio (M-1)',()=>{
    const checks=checksOf('cardiogenic-shock','cs-reperfusion');
    expect(checks.join(' ')).not.toMatch(/reperfusi|He activado/);
    expect(checks.join(' ')).toContain('infarto agudo de miocardio');
    const text=alternativesText('cardiogenic-shock','cs-reperfusion');
    expect(text).toContain('Activar la reperfusión del infarto agudo');
    // Nothing the physician has not yet done can exclude the branch: only «no es un infarto» does.
    const infarction=checks.find(c=>c.includes('infarto agudo de miocardio'))!;
    const denied=buildGuideCase('cardiogenic-shock','cs-reperfusion',{...yes(checks),[infarction]:'no'},adult);
    expect(denied.actions[0]!.status).toBe('NO INDICADO');
    for(const check of checks.filter(c=>c!==infarction&&!c.startsWith('He confirmado que se trata de un adulto'))){
      expect.fail('criterio inesperado en cs-reperfusion: '+check);
    }
    const ready=build('cardiogenic-shock','cs-reperfusion');
    expect(ready.missing).toEqual([]);
    expect(ready.actions.map(a=>a.title).join(' ')).toContain('Reperfusión');
  });
  it.each(['cs-hypotension','cs-low-output','cs-mechanical'])('%s · una causa obstructiva excluye la rama cardiogénica y remite a su guía',branch=>{
    const checks=checksOf('cardiogenic-shock',branch);
    const obstructive=checks.find(c=>c.includes('causa obstructiva'))!;
    expect(obstructive).toBeTruthy();
    const plan=buildGuideCase('cardiogenic-shock',branch,{...yes(checks),[obstructive]:'no'},adult);
    expect(plan.actions[0]!.status).toBe('NO INDICADO');
    expect(plan.lines).toEqual([]);
    const text=alternativesText('cardiogenic-shock','cs-obstructive');
    for(const id of ['pulmonary-embolism','cardiac-tamponade-pericardial-emergency','tension-pneumothorax'])expect(text).toContain(id);
    expect(text).toContain('Su tratamiento definitivo difiere del shock cardiogénico');
  });
  it('infarto agudo · activa reperfusión y conserva la reevaluación y el destino',()=>{
    const text=alternativesText('cardiogenic-shock','cs-reperfusion');
    expect(text).toContain('Activar la reperfusión del infarto agudo');
    const plan=build('cardiogenic-shock','cs-reperfusion');
    expect(plan.missing).toEqual([]);
    expect(plan.monitoring.join(' ')).toContain('5–15 minutos');
    expect(plan.destination.join(' ')).toContain('SCAI C–E');
    expect(plan.destination.join(' ')).toContain('equipo multidisciplinar de shock');
  });
});

describe('IMP-12 2A · alcance, datos desconocidos y fuentes',()=>{
  const first=(key:Key)=>guideBranches(key)[0]!.id;
  it.each(['undifferentiated-shock','cardiogenic-shock'] as const)('%s · menor de edad queda excluido sin plan de adulto',key=>{
    const checks=checksOf(key,first(key));
    const plan=buildGuideCase(key,first(key),yes(checks),episode('12'),undefined,{});
    expect(plan.missing.some(m=>m.startsWith('Fuera del alcance de adulto.'))).toBe(true);
    expect(plan.actions[0]!.status).toBe('NO INDICADO');
    expect(plan.lines).toEqual([]);
    const text=planDocumentText(guideReference('undifferentiated-shock'));
    expect(text).toContain('pediatric-shock');
  });
  it.each(['undifferentiated-shock','cardiogenic-shock'] as const)('%s · edad ausente o inválida es dato pendiente, no adulto ni negativo',key=>{
    for(const age of [undefined,'','abc','150']){
      const plan=buildGuideCase(key,first(key),yes(checksOf(key,first(key))),episode(age),undefined,{});
      expect(plan.missing).toContain('Registrar una edad válida en años en la historia.');
      expect(plan.initial).toEqual([]);
    }
  });
  it.each([...UNDIFFERENTIATED.map(b=>['undifferentiated-shock',b] as const),...CARDIOGENIC.map(b=>['cardiogenic-shock',b] as const)])(
    '%s / %s · sin respuestas el dato queda pendiente y con una negativa la rama se excluye',(key,branch)=>{
    const checks=checksOf(key,branch);
    const pending=buildGuideCase(key,branch,{},adult,undefined,{});
    expect(pending.missing.filter(m=>m.startsWith('Pendiente de confirmar. ')).length).toBe(checks.length);
    expect(pending.actions[0]!.status).toBe('PENDIENTE DE DATOS');
    expect(pending.blocks.some(b=>b.exclusion)).toBe(false);
    expect(pending.initial).toEqual([]);
    for(const check of checks){
      const excluded=buildGuideCase(key,branch,{...yes(checks),[check]:'no'},adult,undefined,{});
      expect(excluded.actions[0]!.status).toBe('NO INDICADO');
      expect(excluded.lines).toEqual([]);
    }
  });
  it.each([...UNDIFFERENTIATED.map(b=>['undifferentiated-shock',b] as const),...CARDIOGENIC.map(b=>['cardiogenic-shock',b] as const)])(
    '%s / %s · la propuesta cita fuentes canónicas verificables y no mezcla texto de otras patologías',(key,branch)=>{
    const plan=build(key,branch);
    expect(plan.missing).toEqual([]);
    const refs=actionEvidenceRefs(plan.sourceIds.map(id=>({sources:[id]})),['guide']);
    expect(refs.length).toBe(plan.sourceIds.length);
    expect(refs.every(r=>r.catalog==='guide')).toBe(true);
    const text=JSON.stringify(plan);
    for(const foreign of ['IVT','potasio','toracostomía','pericardiocentesis guiada','Forrest','meningitis'])expect(text).not.toContain(foreign);
    expect(plan.actions.every(a=>a.id.startsWith(key+'-'+branch+'-'))).toBe(true);
    expect(plan.warnings.join(' ')).toContain('Alcance parcial · '+pendingScope[key]);
  });
});

describe('IMP-12 2A · corrección tras auditoría · fidelidad al canon',()=>{
  it.each(UNDIFFERENTIATED)('%s · la ecografía es complemento y no requisito (m-2)',branch=>{
    const phenotype=checksOf('undifferentiated-shock',branch).find(c=>c.startsWith('He clasificado'))!;
    expect(phenotype).toContain('por historia y exploración, con ecografía dirigida como complemento si está disponible');
    expect(phenotype).not.toMatch(/historia, exploración y ecografía/);
  });
  it.each(UNDIFFERENTIATED)('%s · la vigilancia conserva «por sí solos» y el destino no añade unidad monitorizada (O-2 a, c)',branch=>{
    const plan=build('undifferentiated-shock',branch);
    expect(plan.monitoring.join(' ')).toContain('no con una presión o un lactato estáticos por sí solos');
    expect(plan.destination.join(' ')).not.toMatch(/unidad monitorizada/i);
    expect(plan.destination.join(' ')).toContain('apoyo sénior o de reanimación');
  });
  it('distributivo · no generaliza «hemorragia descartada» a todo el distributivo; solo condiciona el neurogénico (O-2 b)',()=>{
    const checks=checksOf('undifferentiated-shock','distributive').join(' ');
    expect(checks).not.toMatch(/descartado hemorragia|descartado la hemorragia/i);
    expect(checks).toContain('El shock neurogénico solo se considera tras abordar la hemorragia y otras causas');
  });
  it.each(['cs-hypotension','cs-low-output'])('%s · el módulo vasoactivo no se etiqueta con un color (m-3)',branch=>{
    expect(guideChoices(branch).map(c=>c.detail).join(' ')).not.toMatch(/YELLOW|GREEN/);
    expect(pendingScope['cardiogenic-shock']).not.toMatch(/YELLOW|GREEN/);
    expect(pendingScope['cardiogenic-shock']).toContain('vasoactive-inotrope-infusions');
  });
  it.each(['cs-hypotension','cs-low-output'])('%s · con volume-test confirmado no se proyecta ninguna cifra con unidad (B-1)',branch=>{
    const plan=build('cardiogenic-shock',branch,{option:'volume-test',confirmed:true});
    expect(plan.missing).toEqual([]);
    const projected=JSON.stringify(plan);
    expect(projected).not.toMatch(DOSE_FIGURE);
    expect(projected).not.toMatch(/\d+\s?mL\b/);
    expect(projected).not.toContain('no se proyecta');
  });
});

describe('IMP-12 2A · R1 · fidelidad residual al canon',()=>{
  it('A1 · la referencia del indiferenciado conserva «por sí solos» en la vigilancia',()=>{
    expect(planDocumentText(guideReference('undifferentiated-shock'))).toContain('estáticos por sí solos');
  });
  it('A2 · la prueba de volumen exige que la hipovolemia verdadera o el ventrículo derecho dependiente de precarga sean plausibles',()=>{
    const hypotension=alternativesText('cardiogenic-shock','cs-hypotension');
    expect(hypotension).toContain('Si es plausible una hipovolemia verdadera o un shock derecho dependiente de precarga');
    for(const branch of ['cs-hypotension','cs-low-output']){
      const volume=guideChoices(branch).find(c=>c.id==='volume-test')!;
      expect(volume.confirm).toContain('plausible');
      expect(volume.detail).toContain('plausible');
    }
    expect(alternativesText('undifferentiated-shock','cardiogenic')).toContain('solo si es plausible una hipovolemia verdadera o un ventrículo derecho dependiente de precarga');
  });
  it('A3 · la rama cardiogénica del indiferenciado dice «bolos grandes automáticos»',()=>{
    const text=alternativesText('undifferentiated-shock','cardiogenic');
    expect(text).toContain('sin bolos grandes automáticos');
    expect(text).not.toMatch(/sin bolos automáticos/);
  });
  it('A4 · el aviso de bajo gasto dice «causa reversible»',()=>{
    const warning=build('cardiogenic-shock','cs-low-output').warnings.join(' ');
    expect(warning).toContain('presión, ritmo, precarga y causa reversible');
  });
  it('A5 · sin «puerperio» en los textos de shock; solo la causa relacionada con el embarazo',()=>{
    for(const branch of UNDIFFERENTIATED)expect(alternativesText('undifferentiated-shock',branch)).not.toMatch(/puerperio/i);
    expect(alternativesText('undifferentiated-shock','distributive')).toContain('obstetric-emergencies');
    expect(alternativesText('undifferentiated-shock','distributive')).toContain('causa relacionada con el embarazo');
    // m-2: apunta al paso concreto de derivación, no a shockCause ni a la lista de causas.
    const distributive=guideAlternatives('undifferentiated-shock').find(b=>b.id==='distributive')!.steps.find(st=>JSON.stringify(st).includes('Derivación a la causa'));
    expect(distributive).toBeDefined();
    expect(JSON.stringify(distributive)).toContain('Causa relacionada con el embarazo: obstetric-emergencies');
  });
  it('A6 · pendingScope enumera lo que el canon no permite de forma refleja y no dice «segunda amina»',()=>{
    const scope=pendingScope['cardiogenic-shock'];
    expect(scope).not.toMatch(/segunda amina/i);
    expect(scope).toContain('adrenalina, dopamina, doble inotrópico ni soporte circulatorio mecánico temporal de forma refleja');
  });
});

describe('IMP-12 2A · D7 · gestación: el bloqueo remite a obstetric-emergencies',()=>{
  const REMISSION='Si hay gestación o una causa relacionada con el embarazo, seguir la guía obstétrica obstetric-emergencies.';
  const notPregnant=(key:Key,branch:string)=>{
    const checks=checksOf(key,branch);
    return buildGuideCase(key,branch,{...yes(checks),[checks[0]!]:'no'},adult);
  };
  it.each([['undifferentiated-shock',UNDIFFERENTIATED],['cardiogenic-shock',CARDIOGENIC]] as const)('%s · el criterio «adulto no gestante» incumplido sigue en NO INDICADO y remite a la guía obstétrica',(key,branches)=>{
    for(const branch of branches){
      const plan=notPregnant(key,branch);
      expect(plan.missing.join(' ')).toContain('adulto no gestante');
      expect(plan.missing.join(' ')).toContain(REMISSION);
      expect(plan.actions[0]!.status).toBe('NO INDICADO');
    }
  });
  it('las demás guías conservan el bloqueo sin remisión',()=>{
    const checks=guideBranches('upper-gi-bleeding' as never).find(b=>b.id==='peptic')!.checks;
    const plan=buildGuideCase('upper-gi-bleeding' as never,'peptic',{...yes(checks),[checks[0]!]:'no'},adult);
    expect(plan.missing.join(' ')).toContain('adulto no gestante');
    expect(plan.missing.join(' ')).not.toContain('obstetric-emergencies');
  });
  it('m-1 · la elección de hemoderivados dice «causa relacionada con el embarazo» como el canon',()=>{
    const detail=guideChoices('hypovolemic').find(c=>c.id==='blood-pathway')!.detail;
    expect(detail).toContain('Si hay una causa relacionada con el embarazo, seguir la guía obstétrica.');
    expect(detail).not.toContain('Si hay gestación, seguir la guía obstétrica');
  });
});

describe('IMP-12 2A · D1 · menor de edad',()=>{
  it('undifferentiated-shock · el bloqueo remite a pediatric-shock y a las vías de neonatos y quemados (frase del canon)',()=>{
    for(const branch of UNDIFFERENTIATED){
      const plan=build('undifferentiated-shock',branch,{},episode('9'));
      expect(plan.missing.join(' ')).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. Neonatos y quemados requieren sus vías específicas. Si puede haber gestación, confirmar con test de embarazo y, si es positivo, seguir también la guía obstétrica.');
      expect(plan.actions[0]!.status).toBe('NO INDICADO');
    }
  });
  it('cardiogenic-shock · P4: el bloqueo remite a pediatric-shock con su línea mínima de canon, sin neonatos ni quemados',()=>{
    for(const branch of CARDIOGENIC.filter(b=>b!=='cs-obstructive')){
      const plan=build('cardiogenic-shock',branch,{},episode('9'));
      expect(plan.missing).toContain('Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. Si puede haber gestación, confirmar con test de embarazo y, si es positivo, seguir también la guía obstétrica.');
      expect(plan.missing.join(' ')).not.toMatch(/Neonatos|quemados/);
      expect(plan.actions[0]!.status).toBe('NO INDICADO');
    }
  });
  it('las guías previas conservan el texto original del bloqueo',()=>{
    const plan=build('upper-gi-bleeding' as never,'peptic',{},episode('9'));
    expect(plan.missing.join(' ')).toContain('Fuera del alcance de adulto.');
    expect(plan.missing.join(' ')).not.toContain('pediatric-shock');
  });
});
