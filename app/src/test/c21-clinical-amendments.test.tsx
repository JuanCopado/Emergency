import {describe,it,expect} from 'vitest';
import {emptyFourContext,verifiedFourPlan,type FourContext} from '../treatment-plans/verifiedFourPlan';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import {copdNivAssessment,type NivInput} from '../treatment-plans/copdNiv';
import {reviewProjection} from '../treatment-plans/actionReview';
import fourEvidence from '../treatment-plans/fourPlanEvidence.json';

// Casos SINTÉTICOS C21. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

const strokeBase=(patch:Partial<FourContext>={}):FourContext=>({...emptyFourContext,caseText:'CASO SINTÉTICO C21',weight:'70',crcl:'80',sbp:'150',spo2:'96',allergy:'none',scope:'standard',respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',hit:'no',riskReviewed:true,branch:'antiplatelet',imaging:'no-bleed',onsetMinutes:'600',dbp:'80',glucose:'120',nihss:'8',disabling:'yes',swallow:'safe',priorIVTHours:'none',cardioembolic:'no',...patch});
const stroke=(patch:Partial<FourContext>={})=>verifiedFourPlan('ictus-isquemico',strokeBase(patch));
const action=(p:{actions:{id:string}[]},id:string)=>p.actions.find(a=>a.id===id) as {status:string;detail:string;title:string}|undefined;
const blockedFor=(p:{blocks:{targets:readonly string[];reason:string}[]},id:string)=>p.blocks.filter(b=>b.targets.includes(id));

describe('C21 · ictus isquémico (MED-ICTUS-DISFAGIA-PA-20261205 v2.1 C21)',()=>{
 it('caso 1: EVT anterior mTICI 3 con orden PAS <140 en primeras 72 h sin otra indicación → COR 3: Harm, no habilitado',()=>{
  const p=stroke({evtStatus:'success-anterior',evtHours:'12',bpTarget:'intensive-lt140',bpIndication:'none',antihypertensive:'yes'});
  const a=action(p,'stroke-bp-intensive');
  expect(a?.status).toBe('CONTRAINDICADO');expect(a?.title).toContain('COR 3: Harm');expect(a?.detail).toContain('mTICI 3 no lo justifica');
  expect(p.lines.some(l=>l.id==='nicardipine')).toBe(false);
 });
 it('frontera: 72 h exactas sigue bloqueado; 73 h pasa a individualización sin habilitar',()=>{
  expect(action(stroke({evtStatus:'success-anterior',evtHours:'72',bpTarget:'intensive-lt140',bpIndication:'none'}),'stroke-bp-intensive')?.status).toBe('CONTRAINDICADO');
  const later=stroke({evtStatus:'success-anterior',evtHours:'73',bpTarget:'intensive-lt140',bpIndication:'none'});
  expect(action(later,'stroke-bp-intensive')?.status).toBe('CONDICIONAL');expect(blockedFor(later,'stroke-bp-intensive').length).toBe(1);
 });
 it('EVT exitosa sin horas registradas → pendiente de datos, nunca habilitado',()=>{
  const p=stroke({evtStatus:'success-anterior',bpTarget:'intensive-lt140',bpIndication:'none'});
  expect(action(p,'stroke-bp-intensive')?.status).toBe('PENDIENTE DE DATOS');expect(blockedFor(p,'stroke-bp-intensive').length).toBe(1);
 });
 it('caso 2: PAS espontánea 128 sin antihipertensivos post-EVT mTICI 3 → no bloquea por la cifra',()=>{
  const ref=stroke({evtStatus:'success-anterior',evtHours:'12',sbp:'150',antihypertensive:'no',bpTarget:'none'});
  const p=stroke({evtStatus:'success-anterior',evtHours:'12',sbp:'128',antihypertensive:'no',bpTarget:'none'});
  expect(p.missing).toEqual(ref.missing);expect(action(p,'stroke-bp-intensive')).toBeUndefined();
  expect(p.warnings.join(' ')).toContain('no bloquea el plan ni obliga a vasopresores');
  expect(p.lines.some(l=>l.id==='noradrenaline')).toBe(false);
 });
 it('alerta separada: antihipertensivo activo con PAS 128 en primeras 72 h post-EVT, sin bloqueo',()=>{
  const p=stroke({evtStatus:'success-anterior',evtHours:'12',sbp:'128',antihypertensive:'yes',bpTarget:'none'});
  expect(p.warnings.join(' ')).toContain('Alerta: antihipertensivo activo');expect(action(p,'stroke-bp-intensive')).toBeUndefined();
 });
 it('frontera: indicación independiente documentada → objetivo individualizado sin atribuirlo a TICI y sin habilitación automática',()=>{
  const p=stroke({evtStatus:'success-anterior',evtHours:'12',bpTarget:'intensive-lt140',bpIndication:'documented'});
  const a=action(p,'stroke-bp-intensive');expect(a?.status).toBe('CONDICIONAL');expect(a?.detail).toContain('no se atribuye a la recanalización mTICI');
  const review=reviewProjection({actions:p.actions,lines:p.lines,blocks:p.blocks,initial:p.initial,monitoring:p.monitoring,destination:p.destination,warnings:p.warnings,primarySource:'stroke2026'});
  expect(review.find(r=>r.id==='decision:stroke-bp-intensive')?.status).toBe('PENDIENTE DE DATOS');
 });
 it('post-IVT: PAS <140 intensiva → COR 3: No Benefit (clase distinta de post-EVT)',()=>{
  const a=action(stroke({branch:'post-ivt',priorIVTHours:'6',controlImaging:'no-bleed',evtStatus:'none',bpTarget:'intensive-lt140',bpIndication:'none'}),'stroke-bp-intensive');
  expect(a?.status).toBe('NO INDICADO');expect(a?.title).toContain('COR 3: No Benefit');expect(a?.detail).toContain('<180/105');
 });
 it('negativo: sin objetivo intensivo propuesto no se añade ninguna acción nueva',()=>{
  expect(action(stroke({evtStatus:'success-anterior',evtHours:'12',bpTarget:'standard'}),'stroke-bp-intensive')).toBeUndefined();
 });
 it('caso 3: insulina IV intensiva 80–130 → COR 3: No Benefit y objetivo 140–180 con COR 2a (errata corregida)',()=>{
  const p=stroke({glucose:'168',insulinIntensive:'requested'});
  const a=action(p,'stroke-glucose-intensive');expect(a?.status).toBe('NO INDICADO');expect(a?.title).toContain('COR 3: No Benefit');
  expect(a?.detail).toContain('140–180 mg/dL (COR 2a, LOE C-LD)');expect(a?.detail).not.toContain('COR 1');
  const g=action(p,'stroke-glucose');expect(g?.detail).toContain('<60 mg/dL (COR 1, LOE C-LD)');expect(g?.detail).toContain('140–180 mg/dL (COR 2a, LOE C-LD)');
  expect(p.lines.some(l=>/insulin/i.test(l.id))).toBe(false);
 });
 it('conserva disfagia, vía oral y sondaje: cribado previo a vía oral y antiagregante oral retenido si deglución no segura',()=>{
  const p=stroke({swallow:'unsafe'});
  expect(action(p,'stroke-swallow')?.status).toBe('INDICADO');expect(action(p,'stroke-catheter')?.status).toBe('NO INDICADO');
  expect(blockedFor(p,'aspirin').some(b=>b.reason.includes('deglución'))).toBe(true);
  expect(fourEvidence.sources.stroke2026.section).toContain('4.5');
 });
 it('no habilita asistencia: runtimeAllowed=false',()=>{expect(stroke().runtimeAllowed).toBe(false);});
});

const niv=(patch:Partial<NivInput>={}):NivInput=>({guideline:'ers-ats',ph:'7,30',co2:'60',co2Unit:'mmhg',optimalTreatment:'',respRate:'28',gcs:'15',vomiting:'no',airway:'preserved',haemodynamic:'stable',arrest:'no',nivFailure:'no',expertTeam:'yes',...patch});

describe('C21 · EPOC VNI (MED-EPOC-O2-VNI-GUARD-20261205 v2.2 C21)',()=>{
 it('ERS/ATS: frontera pH 7,35 + PaCO₂ 45 no dispara; 45,1 sí; pH 7,36 no',()=>{
  expect(copdNivAssessment(niv({ph:'7.35',co2:'45'})).state).toBe('SIN_CRITERIO_GASOMETRICO_VNI');
  expect(copdNivAssessment(niv({ph:'7.35',co2:'45.1'})).state).toBe('ESTADO_1_RECOMENDACION_VNI');
  expect(copdNivAssessment(niv({ph:'7.36',co2:'60'})).state).toBe('SIN_CRITERIO_GASOMETRICO_VNI');
 });
 it('BTS/ICS: pH 7,35 no cumple <7,35; pCO₂ 6,5 no cumple >6,5; 6,6 con pH 7,34 tras tratamiento óptimo → Estado 1',()=>{
  const bts=(patch:Partial<NivInput>)=>copdNivAssessment(niv({guideline:'bts-ics',co2Unit:'kpa',optimalTreatment:'yes',...patch}));
  expect(bts({ph:'7.34',co2:'6.5'}).state).toBe('SIN_CRITERIO_GASOMETRICO_VNI');
  expect(bts({ph:'7.35',co2:'6.6'}).state).toBe('SIN_CRITERIO_GASOMETRICO_VNI');
  expect(bts({ph:'7.34',co2:'6.6'}).state).toBe('ESTADO_1_RECOMENDACION_VNI');
  expect(bts({ph:'7.34',co2:'6.6',optimalTreatment:'no'}).state).toBe('PENDIENTE_DE_DATOS');
 });
 it('no convierte unidades ni mezcla umbrales: kPa con ERS/ATS y mmHg con BTS/ICS quedan pendientes',()=>{
  expect(copdNivAssessment(niv({co2:'6.0',co2Unit:'kpa'})).state).toBe('PENDIENTE_DE_DATOS');
  expect(copdNivAssessment(niv({guideline:'bts-ics',co2:'50',co2Unit:'mmhg',optimalTreatment:'yes'})).state).toBe('PENDIENTE_DE_DATOS');
  expect(copdNivAssessment(niv({guideline:''})).state).toBe('PENDIENTE_DE_DATOS');
 });
 it('acidosis grave colaboradora (pH 7,21, GCS 15, sin vómitos) → Estado 2, nunca IOT automática',()=>{
  const r=copdNivAssessment(niv({ph:'7.21',co2:'80'}));expect(r.state).toBe('ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO');expect(r.reasons.join(' ')).toContain('No ordena intubación automática');
  expect(copdNivAssessment(niv({ph:'7.25',co2:'80'})).state).toBe('ESTADO_1_RECOMENDACION_VNI');
 });
 it('GCS 7 hipercápnico sin vómitos ni inestabilidad → Estado 2; GCS 8 no activa la regla',()=>{
  const r=copdNivAssessment(niv({gcs:'7'}));expect(r.state).toBe('ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO');expect(r.reasons.join(' ')).toContain('no es por sí solo contraindicación absoluta');
  expect(copdNivAssessment(niv({gcs:'8'})).state).toBe('ESTADO_1_RECOMENDACION_VNI');
 });
 it('GCS 7 con vómitos incoercibles → Estado 3 (contraindicación real de VNI)',()=>{
  expect(copdNivAssessment(niv({gcs:'7',vomiting:'yes'})).state).toBe('ESTADO_3_CONTRAINDICACION_VNI_VIA_AEREA');
 });
 it('Estado 3 por vía aérea perdida, parada, shock refractario o fracaso de VNI; no VNI ciega',()=>{
  for(const patch of [{airway:'lost'},{arrest:'yes'},{haemodynamic:'refractory'},{nivFailure:'yes'}])expect(copdNivAssessment(niv(patch)).state).toBe('ESTADO_3_CONTRAINDICACION_VNI_VIA_AEREA');
 });
 it('Estado 2 sin equipo experto: exige solicitarlo o trasladar',()=>{
  expect(copdNivAssessment(niv({gcs:'7',expertTeam:'no'})).reasons.join(' ')).toContain('solicitarlos o trasladar');
 });
 const copd=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('epoc-agudizado',{...emptyFrequentContext,caseText:'CASO SINTÉTICO C21',age:'70',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,spo2:'90',branch:'stable',steroid:'include',antibiotic:'none',...patch});
 const gas={nivGuideline:'ers-ats',gasPh:'7.30',gasCo2:'60',gasCo2Unit:'mmhg',respRate:'28',gcs:'15',vomiting:'no',airway:'preserved',haemodynamic:'stable',arrest:'no',nivFailure:'no',expertTeam:'yes'};
 it('integración en el plan: estados separados en acciones; Estado 2 no validable automáticamente',()=>{
  expect(action(copd(gas),'copd-niv')?.status).toBe('CONDICIONAL');
  const s2=copd({...gas,gcs:'7'});expect(action(s2,'copd-niv')?.title).toContain('Estado 2');expect(blockedFor(s2,'copd-niv').length).toBe(1);
  const s3=copd({...gas,gcs:'7',vomiting:'yes'});expect(action(s3,'copd-niv')?.status).toBe('CONTRAINDICADO');expect(action(s3,'copd-airway')?.status).toBe('CONDICIONAL');
  expect(s2.nivState).toBe('ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO');expect(s2.runtimeAllowed).toBe(false);
 });
 it('regresión: EPOC estable sin datos gasométricos conserva el comportamiento previo; fallo ventilatorio exige los datos',()=>{
  const p=copd();expect(action(p,'copd-niv')).toBeUndefined();expect(p.missing).toEqual([]);
  const f=copd({branch:'failure'});expect(action(f,'copd-niv')?.status).toBe('PENDIENTE DE DATOS');
  expect(frequentFields('epoc-agudizado',{...emptyFrequentContext,nivGuideline:'bts-ics'}).some(x=>x.key==='optimalTreatment')).toBe(true);
  expect(frequentEvidence.sources.ersAtsNiv.url).toBe('https://doi.org/10.1183/13993003.02426-2016');expect(frequentEvidence.sources.btsNiv.url).toBe('https://doi.org/10.1136/thoraxjnl-2015-208209');
 });
});

describe('C21 · gastroenteritis aguda (MED-GASTRO-SEGURIDAD-FARMACOS-20261208 v2.2 C21)',()=>{
 const gastro=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('gastroenteritis-adulto',{...emptyFrequentContext,caseText:'CASO SINTÉTICO C21',age:'28',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option:'loperamide',diarrheaRisk:'no',...patch});
 it('15 años con diarrea acuosa afebril → FUERA_DE_ALCANCE_PLAN_ADULTO sin pauta de loperamida',()=>{
  const p=gastro({age:'15'});
  expect(p.scopeStatus).toBe('FUERA_DE_ALCANCE_PLAN_ADULTO');expect(p.lines).toEqual([]);expect(p.missing.join(' ')).toContain('FUERA_DE_ALCANCE_PLAN_ADULTO');
  expect(action(p,'gastro-adult-scope')?.status).toBe('CONTRAINDICADO');expect(p.lines.some(l=>l.id==='loperamide')).toBe(false);
 });
 it('frontera: 17 años fuera de alcance; 18 años dentro',()=>{
  expect(gastro({age:'17'}).scopeStatus).toBe('FUERA_DE_ALCANCE_PLAN_ADULTO');
  const adult=gastro({age:'18'});expect(adult.scopeStatus).toBeNull();expect(adult.lines.map(l=>l.id)).toEqual(['ors','loperamide']);
 });
 it('adulto con diarrea acuosa: conserva las reglas ya aprobadas en este candidato (sin dosis nuevas)',()=>{
  const p=gastro();expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['ors','loperamide']);
  const lop=p.lines.find(l=>l.id==='loperamide');expect(lop?.dose).toBe('4 mg inicial;2 mg tras cada deposición líquida');expect(lop?.timing).toContain('12 mg/24 h');
 });
 it('adulto con diarrea sanguinolenta → bloqueo de loperamida sin mostrar pauta',()=>{
  const p=gastro({age:'35',diarrheaRisk:'yes'});
  expect(p.lines.some(l=>l.id==='loperamide')).toBe(false);expect(action(p,'gastro-loperamide')?.status).toBe('CONTRAINDICADO');expect(p.missing.length).toBeGreaterThan(0);
  expect(p.lines.map(l=>l.id)).toEqual(['ors']);
 });
 it('fuente IDSA Rec. 47 separada de la ficha técnica',()=>{
  expect(frequentEvidence.sources.diarrheaPediatric.section).toContain('Rec. 47');expect(frequentEvidence.sources.loperamide.title).toContain('SmPC');
 });
});
