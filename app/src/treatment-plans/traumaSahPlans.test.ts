import {describe,expect,it} from 'vitest';
import {buildGuideCase,guideAlternatives,guideBranches,pendingScope} from './guideCase';
import {guideChoices} from './guideInterventions';
import type {Selection} from './guideInterventions';
import {guideKeys,guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import paths from '../clinical-guides/decisionPaths.json';

// IMP-12 2B · hemorragia subaracnoidea y hemorragia mayor traumática.
// Casos sintéticos, sin paciente. Nivel: guía siempre visible, sin propuesta individual con dosis calculada ni mL/h.
type Key='headache-sah'|'trauma-major-hemorrhage';
const KEYS:Key[]=['headache-sah','trauma-major-hemorrhage'];
const SAH_BRANCHES=['sah-ct-negative-lp','sah-ct-negative-under6h',
  'sah-acute-hydrocephalus','sah-space-occupying-hematoma','sah-confirmed-nimodipine',
  'sah-bp-before-securing','sah-euvolemia-seizures','sah-transfer-high-volume'];
const TRAUMA_BRANCHES=['trauma-bleeding-control','trauma-fluid-targets','trauma-blood-components',
  'trauma-txa','trauma-reversal','trauma-rfvii-rescue'];

const episode=(age:string|undefined):EpisodePlanFacts=>({
  caseText:'Episodio ficticio IMP-12 HSA y trauma',values:age===undefined?{}:{age},facts:{},conflicts:[],blocking:false,
  allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
});
const adult=episode('52');
const yes=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
const checksOf=(key:Key,branch:string)=>guideBranches(key).find(b=>b.id===branch)!.checks;
const build=(key:Key,branch:string,selection:Selection={},ep=adult)=>
  buildGuideCase(key,branch,yes(checksOf(key,branch)),ep,undefined,selection);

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

// Cifras con unidad física o clínica: mg, g, mL, mmol, mEq, mm Hg, %, tiempos y ratios por paciente/año.
const UNIT_FIGURE=/(?:\d+(?:[.,]\d+)?(?:\s?-\s?\d+(?:[.,]\d+)?)?)\s?(?:x 10\^9\/l|mg\/kg\/h|mg\/kg|mg\/ml|g\/l|mmol\/l|meq\/l|ml\/min|mm hg|mmhg|mg|g|ml|mmol|meq|%|h|min|\d*d\b|times)/g;
// Detector de velocidad de perfusión IV de nimodipino: masa o volumen seguido de separador temporal
// (h, hora(s), min, minuto(s)), con o sin /kg intermedio, cerca de «nimodipino» en cualquier orden.
const RATE_FIGURE_SOURCE=String.raw`\d+(?:[.,]\d+)?\s*(?:ml|mg|µg|μg|mcg|ug|microgramos?)\s*(?:\/\s*kg\s*|por\s+kg\s*)?(?:\/\s*|por\s+)(?:h|horas?|min|minutos?)\b`;
const RATE_FIGURE=new RegExp(RATE_FIGURE_SOURCE,'i');
const NIMODIPINE_RATE=new RegExp(
  String.raw`(?:nimodipino[^.;\n]{0,160}`+RATE_FIGURE_SOURCE+String.raw`|`+RATE_FIGURE_SOURCE+String.raw`[^.;\n]{0,160}nimodipino)`,'i');

describe('IMP-12 2B · registro, referencia y estado clínico pendiente',()=>{
  it('añade los dos cuadros al final del registro de guías y conserva los ocho previos',()=>{
    expect(guideKeys).toEqual(['potassium-emergencies','hypertensive-emergencies','cns-infection',
      'upper-gi-bleeding','cardiac-tamponade-pericardial-emergency','tension-pneumothorax',
      'undifferentiated-shock','cardiogenic-shock','headache-sah','trauma-major-hemorrhage','adult-arrhythmias','adrenal-crisis','acute-coronary-syndrome','adult-cardiac-arrest']);
    expect(guideBranches('headache-sah').map(b=>b.id)).toEqual(SAH_BRANCHES);
    expect(guideBranches('trauma-major-hemorrhage').map(b=>b.id)).toEqual(TRAUMA_BRANCHES);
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
    for(const branch of guideBranches(key))expect(guideChoices(branch.id).length).toBeGreaterThan(0);
  });
  it('HSA muestra el estado del canon, verde de referencia desde HSA-01 y HSA-02, y no se declara validada',()=>{
    expect(getCanonicalGuide('headache-sah')!.status).toBe('green');
    expect(pendingScope['headache-sah']).toContain('No acredita diagnóstico de HSA, cierre del aneurisma ni tratamiento realizado.');
    expect(pendingScope['trauma-major-hemorrhage']).toContain('No acredita hemostasia ni transfusión realizadas.');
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
  it.each(KEYS)('%s · opciones sin línea de tratamiento, sin dosis calculada y sin mL/h',key=>{
    for(const branch of guideBranches(key))for(const choice of guideChoices(branch.id)){
      expect(choice.line).toBeUndefined();
      expect(choice.detail).not.toMatch(/mL\s*\/\s*h/i);
      const plan=build(key,branch.id,{option:choice.id,confirmed:true});
      expect(plan.missing).toEqual([]);
      expect(plan.lines).toEqual([]);
      expect(JSON.stringify(plan.actions)).not.toMatch(/mL\s*\/\s*h/i);
      expect(plan.actions.some(a=>a.title==='Propuesta parcial · '+choice.label)).toBe(true);
    }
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

describe('IMP-12 2B · fidelidad al canon y cifras con unidad',()=>{
  it.each(KEYS)('%s · ninguna cifra con unidad está ausente de la sección canónica',key=>{
    const canon=normalize(getCanonicalGuide(key)!.body);
    const own=normalize(allGuideText(key));
    const figures=[...new Set(own.match(UNIT_FIGURE)??[])];
    expect(figures.length).toBeGreaterThan(0);
    for(const figure of figures){
      const token=figure.replace(/’/g,"'");
      expect(canon,`cifra con unidad ausente del canon: ${figure}`).toContain(token);
    }
  });
  it('HSA · conserva las cifras canónicas de tiempo, gravedad y masas sin inventar umbrales',()=>{
    const canon=normalize(getCanonicalGuide('headache-sah')!.body);
    const own=normalize(allGuideText('headache-sah'));
    for(const token of ['6 h','12 h','24 h','<=7 d','>7 d','160-180 mm hg','~160 mm hg','map <65 mm hg','<=10%','2 h','70','35','30']){
      expect(own).toContain(token);
      expect(canon).toContain(token);
    }
  });
  it('trauma · conserva las cifras canónicas de perfusión, hemoglobina, coagulación y reversión',()=>{
    const canon=normalize(getCanonicalGuide('trauma-major-hemorrhage')!.body);
    const own=normalize(allGuideText('trauma-major-hemorrhage'));
    for(const token of ['80-90 mm hg','50-60 mm hg','gcs <=8','>=80 mm hg','70-90 g/l','0.9%','1.5 g/l','3-4 g',
      '1.1-1.3 mmol/l','5-10 mg','1 g','10 min','8 h','3 h','1 ml/min','15 mg/kg','25-50 mg/kg','2-4 g']){
      expect(own).toContain(token);
      expect(canon).toContain(token);
    }
  });
  it('HSA · no hay velocidad de perfusión intravenosa de nimodipino en el núcleo internacional',()=>{
    const text=allGuideText('headache-sah');
    expect(text).toContain('No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional');
    expect(text).not.toMatch(RATE_FIGURE);
    expect(text).not.toMatch(NIMODIPINE_RATE);
  });
  it('HSA · nimodipino enteral u oral preferido, IV solo especializado y nunca cápsulas por vía parenteral',()=>{
    expect(guideChoices('sah-confirmed-nimodipine').map(c=>c.id)).toEqual(['sah-nimodipine-enteral','sah-nimodipine-iv-specialist']);
    const enteral=guideChoices('sah-confirmed-nimodipine').find(c=>c.id==='sah-nimodipine-enteral')!;
    expect(enteral.detail).toContain('nimodipino enteral precoz');
    expect(enteral.detail).toContain('nimodipino oral');
    expect(enteral.detail).toContain('considerar nimodipino enteral');
    const iv=guideChoices('sah-confirmed-nimodipine').find(c=>c.id==='sah-nimodipine-iv-specialist')!;
    expect(iv.detail).toContain('NICE NG228 1.2.2: usar nimodipino IV solo en un contexto especializado cuando el tratamiento enteral no sea adecuado');
    expect(iv.detail).toContain('Nunca inyectar ni administrar por vía parenteral el contenido de cápsulas de nimodipino ni de solución oral');
    expect(iv.detail).toContain('No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional');
    const branch=guideAlternatives('headache-sah').find(b=>b.id==='sah-confirmed-nimodipine')!;
    expect(branch.warning).toContain('No se define una velocidad de perfusión intravenosa de nimodipino');
    expect(branch.warning).toContain('No usar terapia antifibrinolítica rutinaria');
    expect(JSON.stringify(branch)).toContain('preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas');
    expect(JSON.stringify(branch)).toContain('Dr. Juan Copado Ceballos, 17/12/2026');
  });
  it('HSA · los dos planes confirmados avisan del efecto hipotensor sumado del nimodipino, sin casillas nuevas',()=>{
    for(const id of ['sah-confirmed-nimodipine','sah-bp-before-securing']){
      const branch=guideAlternatives('headache-sah').find(b=>b.id===id)!;
      const step=branch.steps.find(([title])=>title==='Nimodipino junto con otros antihipertensivos')!;
      expect(step[1]).toContain('pide evitar betabloqueantes (como labetalol) y otros antagonistas del calcio (como nicardipino), salvo que sean imprescindibles y con vigilancia estrecha');
      expect(step[1]).toContain('Si aparece hipotensión, revisar primero el antihipertensivo');
      expect(checksOf('headache-sah',id)).toHaveLength(4);
      expect(checksOf('headache-sah',id).join(' ')).not.toMatch(/labetalol|nicardipino/i);
    }
  });
  it('HSA · el nimodipino no trata cefalea indiferenciada ni hipertensión y no retrasa imagen ni cierre',()=>{
    const text=allGuideText('headache-sah');
    expect(text).toContain('El nimodipino no es tratamiento genérico de cefalea indiferenciada ni de hipertensión y no debe retrasar la imagen diagnóstica ni la vía de cierre del aneurisma');
    expect(text).toContain('No usar terapia antifibrinolítica rutinaria');
    expect(text).toContain('La fenitoína para prevención de crisis debe evitarse');
    expect(text).toContain('Mantener la euvolemia es razonable');
    expect(text).toContain('evitarse el aumento hemodinámico profiláctico');
    expect(text).toContain('anticoagulation-reversal');
    expect(text).toContain('Unidad neurocrítica dedicada en centro de alto volumen');
  });
  // HSA-01 (propietario, 23/12/2026): dos urgencias neuroquirúrgicas que faltaban en la ficha y el plan.
  it('HSA · hidrocefalia aguda: derivación urgente de LCR y consenso ESO con sus votos, fiel al canon',()=>{
    const canon=getCanonicalGuide('headache-sah')!.body;
    for(const text of ['**AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR**','**ESO/EANS/ESMINT 2026 (PICO 7)**',
      'coexists with a decreased level of consciousness (13/13)','when it is obstructive (13/13)',
      'when it is communicating (11/13)','no drainage when consciousness is normal (12/13)'])expect(canon).toContain(text);
    const branch=guideAlternatives('headache-sah').find(b=>b.id==='sah-acute-hydrocephalus')!;
    expect(branch.initial).toContain('Avisar con urgencia a neurocirugía');
    expect(branch.initial).toContain('derivación urgente de LCR mediante drenaje ventricular externo, drenaje lumbar o ambos (AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR)');
    const consensus=branch.steps.find(s=>s[0].startsWith('Elección del drenaje'))![1];
    expect(consensus).toContain('no emite recomendación basada en evidencia (certeza muy baja)');
    expect(consensus).toContain('disminución del nivel de conciencia (13/13)');
    expect(consensus).toContain('drenaje ventricular externo si es obstructiva (13/13)');
    expect(consensus).toContain('primera opción si es comunicante (11/13)');
    expect(consensus).toContain('no drenar si la conciencia es normal (12/13)');
    expect(guideChoices(branch.id).map(c=>c.id)).toEqual(['sah-external-ventricular-drain','sah-lumbar-drainage-communicating']);
    const lumbar=guideChoices(branch.id)[1]!;
    expect(lumbar.confirm).toContain('comunicante');
    expect(lumbar.confirm).toContain('sin edema cerebral importante ni hematoma con efecto masa');
  });
  it('HSA · hematoma con efecto masa: evacuación urgente y pinzado por consenso, fiel al canon',()=>{
    const canon=getCanonicalGuide('headache-sah')!.body;
    for(const text of ['In a salvageable patient with depressed consciousness from a large intraparenchymal hematoma, perform emergency clot evacuation to reduce mortality (**AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R**)',
      'immediate aneurysm clipping and hematoma removal','**expert consensus, 11/13**'])expect(canon).toContain(text);
    const branch=guideAlternatives('headache-sah').find(b=>b.id==='sah-space-occupying-hematoma')!;
    const text=branch.steps.map(s=>s[1]).join(' ');
    expect(branch.initial).toContain('Avisar con urgencia a neurocirugía');
    expect(text).toContain('paciente recuperable con disminución de la conciencia por un hematoma intraparenquimatoso grande');
    expect(text).toContain('evacuación urgente del hematoma para reducir la mortalidad (AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R)');
    expect(text).toContain('pinzado inmediato del aneurisma y evacuación del hematoma');
    expect(text).toContain('consenso de expertos (11/13)');
    expect(guideChoices(branch.id).map(c=>c.id)).toEqual(['sah-emergency-hematoma-evacuation']);
  });
  it('HSA · la vía lumbar queda excluida con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa, en plan y ficha',()=>{
    expect(getCanonicalGuide('headache-sah')!.body).toContain('[Safety note: do not use lumbar drainage or lumbar puncture with obstructive hydrocephalus, significant cerebral edema or a space-occupying hematoma. ESO/EANS/ESMINT 2026 PICO 7 supporting text states the contraindication');
    const rule='No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa';
    for(const id of ['sah-acute-hydrocephalus','sah-space-occupying-hematoma']){
      const branch=guideAlternatives('headache-sah').find(b=>b.id===id)!;
      expect(branch.warning).toContain(rule);
      expect(branch.steps.map(s=>s[1]).join(' ')).toContain('ESO/EANS/ESMINT 2026 PICO 7, texto de apoyo: contraindicado con hidrocefalia obstructiva o edema cerebral importante');
    }
    const sheet=planDocumentText(guideReference('headache-sah'));
    expect(sheet).toContain(rule);
    expect(sheet).toContain('derivación urgente de LCR');
    expect(sheet).toContain('evacuación urgente del hematoma');
    expect(pendingScope['headache-sah']).toContain('Sin indicación individual de drenaje ni de cirugía');
    // La nota acompaña a cada texto que menciona el drenaje lumbar como opción.
    const hydro=guideAlternatives('headache-sah').find(b=>b.id==='sah-acute-hydrocephalus')!;
    expect(hydro.initial).toContain(rule);
    for(const choice of guideChoices(hydro.id))expect(choice.detail).toContain(rule);
    // Las confirmaciones previas a la vía lumbar preguntan por el mismo edema que el aviso.
    expect(checksOf('headache-sah',hydro.id).join(' ')).toContain('edema cerebral importante');
    expect(guideChoices(hydro.id).find(c=>c.id==='sah-lumbar-drainage-communicating')!.confirm).toContain('sin edema cerebral importante ni hematoma con efecto masa');
    expect(allGuideText('headache-sah')).not.toContain('ninguna de las dos guías la imprime');
  });
  it('HSA · no haber avisado aún a neurocirugía no es criterio que excluya la rama urgente',()=>{
    for(const id of ['sah-acute-hydrocephalus','sah-space-occupying-hematoma']){
      expect(checksOf('headache-sah',id).join(' ')).not.toMatch(/avisado/i);
      expect(build('headache-sah',id).initial.join(' ')).toContain('Avisar con urgencia a neurocirugía');
    }
  });
  it('HSA · no mezcla el plan de migraña ni triptanes',()=>{
    const text=allGuideText('headache-sah');
    expect(text).not.toMatch(/migra[ñn]a|tript[áa]n|sumatript[áa]n/i);
    expect(getCanonicalGuide('headache-sah')!.body).not.toMatch(/migra[ñn]a|tript[áa]n|sumatript[áa]n/i);
  });
  it('trauma · el ácido tranexámico separa pauta de guía y pauta de ficha con aviso de off-label',()=>{
    const branch=guideAlternatives('trauma-major-hemorrhage').find(b=>b.id==='trauma-txa')!;
    const guideline=branch.steps.find(s=>s[0]==='Pauta de guía')!;
    const label=branch.steps.find(s=>s[0].startsWith('Ficha del producto'))!;
    expect(guideline[1]).toContain('1 g IV en 10 min seguido de 1 g IV en 8 h, lo antes posible y dentro de las 3 horas del traumatismo');
    expect(guideline[1]).not.toContain('CIMA 53939 §4.2');
    expect(label[0]).toContain('off-label en trauma');
    expect(label[1]).toContain('off-label');
    expect(label[1]).toContain('Pautas de ficha (CIMA 53939 §4.2), distintas de la pauta de guía');
    expect(label[1]).toContain('0.5–1 g IV 2–3 veces al día');
    expect(label[1]).toContain('1 g IV cada 6–8 h (aprox. 15 mg por kg)');
    expect(label[1]).toContain('máximo 1 mL/min');
    expect(label[1]).not.toContain('1 g IV en 10 min seguido de 1 g IV en 8 h');
    expect(branch.warning).toContain('No esperar ROTEM/TEG para dar ácido tranexámico');
    expect(branch.warning).toContain('1 mg por kg y hora');
    expect(branch.warning).toContain('El uso en trauma es off-label respecto a la ficha nacional');
    const option=guideChoices('trauma-txa').find(c=>c.id==='trauma-txa-guideline')!;
    expect(option.label).toContain('off-label');
    expect(option.detail).toContain('Uso en trauma off-label respecto a la ficha nacional; pauta de ficha distinta (CIMA 53939 §4.2)');
    expect(option.detail).toContain('1 g IV en 10 min seguido de 1 g IV en 8 h');
    expect(option.detail).toContain('0.5–1 g IV 2–3 veces al día');
    expect(option.detail).toContain('1 g IV cada 6–8 h (aprox. 15 mg por kg)');
  });
  it('trauma · andexanet alfa es opción condicionada, con advertencia trombótica y sin preferencia sobre PCC',()=>{
    const option=guideChoices('trauma-reversal').find(c=>c.id==='trauma-andexanet-conditional')!;
    expect(option.label).toContain('opción condicionada por disponibilidad, sin preferencia sobre PCC');
    expect(option.confirm).toContain('disponibilidad');
    expect(option.confirm).toContain('advertencia de riesgo trombótico mayor');
    expect(option.confirm).toContain('no lo propongo con preferencia sobre PCC');
    expect(option.detail).toContain('solo una opción condicionada por disponibilidad con advertencia de riesgo trombótico mayor y sin preferencia sobre PCC');
    expect(option.detail).toContain('apixabán o rivaroxabán');
    expect(option.detail).toContain('eventos trombóticos arteriales y venosos a menudo <72 h');
    expect(option.detail).toContain('no es adecuado antes de cirugía urgente');
    expect(option.detail).toContain('no se recomienda para edoxabán o enoxaparina');
    const branch=guideAlternatives('trauma-major-hemorrhage').find(b=>b.id==='trauma-reversal')!;
    expect(branch.warning).toContain('No administrar andexanet alfa con preferencia sobre PCC');
    expect(branch.warning).toContain('advertencia de riesgo trombótico mayor');
    const text=allGuideText('trauma-major-hemorrhage');
    expect(text).not.toMatch(/preferir andexanet|andexanet (?:como|de) primera|primera (?:línea|elección)[^.]*andexanet/i);
    expect(text).toContain('VKA con PCC precoz más vitamina K1 5–10 mg IV');
    expect(text).toContain('no el algoritmo histórico general DGS ROTEM/PCC');
  });
  it('trauma · no fija paquete universal, no demora por ROTEM/TEG y mantiene control, fibrinógeno, calcio y plaquetas',()=>{
    const text=allGuideText('trauma-major-hemorrhage');
    expect(text).toContain('No fijar como requisito universal el paquete antiguo DGS 4 CE + 4 PFC + 1 CPP');
    expect(text).toContain('FFP:pRBC de al menos 1:2');
    expect(text).toContain('Clauss sea ≤1.5 g/L');
    expect(text).toContain('concentrado de fibrinógeno inicial 3–4 g');
    expect(text).toContain('1.1–1.3 mmol/L');
    expect(text).toContain('10 mL de cloruro cálcico al 10% contiene sustancialmente más calcio elemental que 10 mL de gluconato cálcico al 10%; no sustituir volúmenes iguales');
    expect(text).toContain('>50 x 10^9/L');
    expect(text).toContain('>100 x 10^9/L');
    expect(text).toContain('Evitar transfusión plaquetaria rutinaria en pacientes con antiagregantes y hemorragia activa');
    expect(text).toContain('No esperar ROTEM/TEG para el control de hemorragia inmediatamente indicado ni para dar ácido tranexámico');
    expect(text).toContain('una FAST negativa no excluye hemorragia');
    expect(text).toContain('Prevenir/tratar activamente la hipotermia');
    expect(text).toContain('no es primera línea');
    expect(text).toContain('no apoyado en hemorragia intracraneal traumática aislada');
  });
});

describe('IMP-12 2B · detector de velocidad de perfusión intravenosa de nimodipino',()=>{
  it('detecta las variantes sintéticas positivas con unidades y tiempos',()=>{
    const positives=[
      'Nimodipino IV 1 mg/hora',
      'Nimodipino IV 1 mL/hora',
      'Nimodipino IV 1 ml/hora',
      'Nimodipino IV 1 mg por hora',
      'Nimodipino IV 0.1 mcg/kg/min',
      'Nimodipino IV 0.1 ug/kg/h',
      'Nimodipino IV 0.2 microgramos/kg/min',
      'Nimodipino IV 1 mg/h',
      '1 mg/hora de nimodipino',
    ];
    for(const text of positives)expect(NIMODIPINE_RATE.test(text),text).toBe(true);
  });
  it('no detecta nada en el texto real de la guía ni en dosis o concentraciones sin tiempo',()=>{
    expect(allGuideText('headache-sah')).not.toMatch(NIMODIPINE_RATE);
    expect(allGuideText('headache-sah')).not.toMatch(RATE_FIGURE);
    for(const text of ['Nimodipino 0.2 mg/mL','Nimodipino 30 mg por vía oral',
      'No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional'])
      expect(NIMODIPINE_RATE.test(text),text).toBe(false);
  });
});

// Lista explícita por guía tomada de la sección canónica; cada cifra ya aparece hoy en la guía.
const CANON_REVERSE_FIGURES:Record<Key,readonly string[]>={
  'headache-sah':['6 h','12 h','24 h','<24 h','160-180 mm hg','~160 mm hg','map <65 mm hg','<=10%','2 h',
    '<=7 d','>7 d','>=70','>=35','>30'],
  'trauma-major-hemorrhage':['80-90 mm hg','50-60 mm hg','gcs <=8','>=80 mm hg','70-90 g/l','0.9%',
    'ffp:prbc','1:2','1.5 g/l','3-4 g','1.1-1.3 mmol/l','>50 x 10^9/l','>100 x 10^9/l','5-10 mg',
    '1 g','10 min','8 h','3 h','0.5-1 g','2-3 times','6-8 h','15 mg/kg','1 ml/min','25-50 mg/kg','2-4 g','<72 h'],
};

describe('IMP-12 2B · cobertura inversa de cifras canónicas críticas',()=>{
  it.each(KEYS)('%s · cada cifra crítica listada aparece en canon y guía',key=>{
    const canon=normalize(getCanonicalGuide(key)!.body);
    const own=normalize(allGuideText(key));
    const figures=CANON_REVERSE_FIGURES[key];
    expect(figures.length).toBeGreaterThanOrEqual(10);
    for(const figure of figures){
      expect(canon,`cifra ausente del canon: ${figure}`).toContain(figure);
      expect(own,`cifra canónica ausente de la guía: ${figure}`).toContain(figure);
    }
  });
  it('trauma · ácido tranexámico conserva la secuencia canónica de 1 g en 10 min + 1 g en 8 h dentro de 3 h',()=>{
    const own=normalize(allGuideText('trauma-major-hemorrhage'));
    const canon=normalize(getCanonicalGuide('trauma-major-hemorrhage')!.body);
    expect(own).toContain('1 g iv en 10 min seguido de 1 g iv en 8 h, lo antes posible y dentro de las 3 h del traumatismo');
    expect(canon).toContain('1 g iv over 10 min, followed by 1 g iv over 8 h');
    expect(canon).toContain('within 3 h of injury');
  });
});

describe('IMP-12 2B · contrato de selección de alternativas',()=>{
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
