import {describe,it,expect} from 'vitest';
import {emptyFourContext,verifiedFourPlan,type FourContext} from '../treatment-plans/verifiedFourPlan';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import {copdNivAssessment,type NivInput} from '../treatment-plans/copdNiv';
import {loperamideProfiles,resolveLoperamide} from '../treatment-plans/loperamideProfiles';
import {reviewProjection,reviewedActionsText} from '../treatment-plans/actionReview';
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
 const gastro=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('gastroenteritis-adulto',{...emptyFrequentContext,caseText:'CASO SINTÉTICO C21',age:'28',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option:'loperamide',diarrheaRisk:'no',jurisdiction:'GB',loperamideProduct:'uk-ipca-14912',...patch});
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
  const lop=p.lines.find(l=>l.id==='loperamide');expect(lop?.dose).toBe('4 mg inicial; 2 mg tras cada deposición líquida');expect(lop?.sources).toContain('loperamide');expect(lop?.timing).toContain('12 mg/24 h');
 });
 it('adulto con diarrea sanguinolenta → bloqueo de loperamida sin mostrar pauta',()=>{
  const p=gastro({age:'35',diarrheaRisk:'yes'});
  expect(p.lines.some(l=>l.id==='loperamide')).toBe(false);expect(action(p,'gastro-loperamide')?.status).toBe('CONTRAINDICADO');expect(p.missing.length).toBeGreaterThan(0);
  expect(p.lines.map(l=>l.id)).toEqual(['ors']);
 });
 // B1 (PR228): resolución por jurisdicción + producto/formulación + modalidad. Sin perfil verificado → sin dosis.
 const lop=(p:ReturnType<typeof gastro>)=>p.lines.find(l=>l.id==='loperamide');
 it.each([
  ['GB','uk-ipca-14912','12 mg/24 h','loperamide'],
  ['ES','es-fortasec-56523','16 mg/día (8 cápsulas)','loperamideFortasec'],
  ['ES','es-salvacolina-82401','16 mg/día (8 comprimidos)','loperamideSalvacolina'],
  ['US','us-rx-anda073192','16 mg/día (8 cápsulas)','loperamideUsRx'],
 ])('perfil verificado %s/%s → máximo de su propia ficha',(jurisdiction,product,max,source)=>{
  const p=gastro({jurisdiction,loperamideProduct:product});
  expect(p.missing).toEqual([]);expect(lop(p)?.timing).toContain(max);expect(lop(p)?.sources).toEqual([source,'diarrhea']);
  expect(action(p,'gastro-loperamide-product')).toBeUndefined();
 });
 it.each([
  ['','',''],['GB','',''],['ES','',''],['US','',''],['other','',''],['other','uk-ipca-14912',''],
  ['US','us-otc','OTC'],['ES','uk-ipca-14912',''],['GB','es-fortasec-56523',''],['US','es-salvacolina-82401',''],['ES','us-rx-anda073192',''],['ES','producto-inventado',''],['XX','uk-ipca-14912',''],
 ])('sin resolver (jurisdicción=%j, producto=%j) → PENDIENTE DE DATOS sin dosis',(jurisdiction,product,word)=>{
  const p=gastro({jurisdiction,loperamideProduct:product});
  expect(lop(p)).toBeUndefined();expect(p.lines.map(l=>l.id)).toEqual(['ors']);
  expect(action(p,'gastro-loperamide-product')?.status).toBe('PENDIENTE DE DATOS');
  expect(p.missing.join(' ')).toContain('PENDIENTE DE DATOS');if(word)expect(p.missing.join(' ')).toContain(word);
  expect(JSON.stringify(p.lines)).not.toMatch(/\b(12|16) mg/);
 });
 it('negativos: UK 14912 nunca 16 mg; Fortasec ES nunca 12 mg; ningún perfil sin fuente propia',()=>{
  const uk=lop(gastro())!,fortasec=lop(gastro({jurisdiction:'ES',loperamideProduct:'es-fortasec-56523'}))!;
  expect(`${uk.name} ${uk.timing}`).not.toMatch(/16 mg/);expect(`${fortasec.name} ${fortasec.timing}`).not.toMatch(/12 mg/);
  for(const profile of loperamideProfiles)expect(frequentEvidence.sources).toHaveProperty(profile.source);
  expect(loperamideProfiles.find(p=>p.id==='uk-ipca-14912')?.maxMgPerDay).toBe(12);
  expect(loperamideProfiles.filter(p=>p.id!=='uk-ipca-14912').every(p=>p.maxMgPerDay===16)).toBe(true);
 });
 it('sangre/fiebre prevalece sobre el producto; <18 prevalece sobre todo; SRO se conserva',()=>{
  const blood=gastro({diarrheaRisk:'yes',jurisdiction:'ES',loperamideProduct:'es-fortasec-56523'});
  expect(lop(blood)).toBeUndefined();expect(action(blood,'gastro-loperamide')?.status).toBe('CONTRAINDICADO');expect(blood.lines.map(l=>l.id)).toEqual(['ors']);
  const teen=gastro({age:'15',jurisdiction:'US',loperamideProduct:'us-rx-anda073192'});
  expect(teen.lines).toEqual([]);expect(teen.scopeStatus).toBe('FUERA_DE_ALCANCE_PLAN_ADULTO');
  expect(resolveLoperamide('US','us-otc').status).toBe('pending');
 });
 it('el selector de producto solo ofrece productos de la jurisdicción elegida',()=>{
  const keys=(c:Partial<FrequentContext>)=>frequentFields('gastroenteritis-adulto',{...emptyFrequentContext,option:'loperamide',...c});
  expect(keys({}).map(f=>f.key)).toEqual(['option','diarrheaRisk','jurisdiction']);
  expect(keys({jurisdiction:'ES'}).find(f=>f.key==='loperamideProduct')?.options?.map(o=>o[0])).toEqual(['es-fortasec-56523','es-salvacolina-82401']);
  expect(keys({jurisdiction:'other'}).some(f=>f.key==='loperamideProduct')).toBe(false);
 });
 it('fuente IDSA Rec. 47 separada de la ficha técnica',()=>{
  expect(frequentEvidence.sources.diarrheaPediatric.section).toContain('Rec. 47');expect(frequentEvidence.sources.loperamide.title).toContain('SmPC');
 });
});

// B2 (PR228 · orden 7535849887): guardas aprobadas de hipoglucemia v2 y cistitis v2.1, sin dosis nuevas.
const freqBase={...emptyFrequentContext,caseText:'CASO SINTÉTICO C21-B2',age:'60',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true};
describe('C21-B2 · hipoglucemia v2 (MED-HIPOGLUCEMIA-RECUR-DESTINO-20261205)',()=>{
 const hypo=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('hipoglucemia-adulto',{...freqBase,glucose:'54',glucoseUnit:'mgdl',swallow:'safe',option:'oral',thiamineRisk:'no',hypoDischarge:'basal-usual',postGlucose:'135',postGlucoseUnit:'mgdl',hypoRecovered:'yes',...patch});
 it('positiva: 79 años, glibenclamida, glucosa IV → bloquea alta precoz',()=>{
  const p=hypo({age:'79',glucose:'42',swallow:'unsafe',option:'iv10',hypoDischarge:'high'});
  expect(action(p,'hypo-early-discharge')?.status).toBe('CONTRAINDICADO');expect(p.missing.join(' ')).toContain('Alta precoz bloqueada');
  expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose']);
 });
 it('negativa: DM1 con basal habitual, episodio tras ejercicio, estable → alta sin falso bloqueo y aviso de mantener basal',()=>{
  const p=hypo();expect(p.missing).toEqual([]);expect(action(p,'hypo-early-discharge')).toBeUndefined();
  expect(action(p,'hypo-basal-discharge')?.detail).toContain('No suspender la insulina basal en DM1');
 });
 it('destino sin aclarar → PENDIENTE DE DATOS',()=>{expect(hypo({hypoDischarge:''}).missing.join(' ')).toContain('destino');});
 it('tiamina en alcoholismo/desnutrición sin retrasar glucosa y sin dosis emitida',()=>{
  const p=hypo({thiamineRisk:'yes',wernickeSuspected:'no',swallow:'unsafe',option:'iv20'});
  expect(action(p,'hypo-thiamine')?.status).toBe('CONDICIONAL');expect(action(p,'hypo-thiamine')?.detail).toContain('sin retrasar la glucosa');
  expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose']);expect(p.lines.some(l=>/tiamin|thiamin/i.test(l.id))).toBe(false);
  expect(hypo({thiamineRisk:''}).missing.join(' ')).toContain('tiamina');
 });
 it('hidrato lento solo tras ≥72 mg/dL, consciencia y tolerancia; vía oral bloqueada si no segura',()=>{
  expect(action(hypo(),'hypo-slow-carb')?.status).toBe('CONDICIONAL');
  const unsafe=hypo({swallow:'unsafe'});expect(unsafe.lines.some(l=>l.id==='oral-glucose')).toBe(false);expect(action(unsafe,'hypo-oral-route')?.status).toBe('CONTRAINDICADO');
 });
});
describe('C21-B2 · cistitis v2.1 (MED-CISTITIS-EXCLUSION-RENAL-20261208)',()=>{
 const uti=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('cistitis-no-complicada',{...freqBase,age:'40',sex:'woman',option:'nitrofurantoin',egfr:'80',support:'none',...patch});
 it('negativa: varón 52 años en España, ClCr 72 → ITU en varón, Furantoína NO INDICADO (fuera de ficha), sin pauta',()=>{
  const p=uti({age:'52',sex:'man',jurisdiction:'ES',crcl:'72',egfr:''});
  expect(action(p,'uti-male')?.status).toBe('CONDICIONAL');expect(action(p,'uti-male-nitro-es')?.status).toBe('NO INDICADO');expect(action(p,'uti-male-nitro-es')?.detail).toContain('fuera de ficha');expect(p.lines).toEqual([]);expect(p.missing.length).toBeGreaterThan(0);
 });
 it('positiva: mujer en España, ClCr 38 y BLEE → sin etiqueta off-label, sin autoprescripción, valoración médica MDR',()=>{
  const p=uti({jurisdiction:'ES',crcl:'38',egfr:''});
  const a=action(p,'uti-nitro-30-44');expect(a?.status).toBe('CONDICIONAL');expect(a?.detail).toContain('No etiquetar como fuera de ficha');expect(a?.detail).toContain('multirresistente');
  expect(p.lines.some(l=>l.id==='nitrofurantoin')).toBe(false);expect(p.missing.length).toBeGreaterThan(0);
 });
 it('España: métrica ClCr, no eGFR; <30 bloqueo duro; ≥45 sin dosis del producto español no verificada',()=>{
  expect(uti({jurisdiction:'ES',crcl:'',egfr:'80'}).missing.join(' ')).toContain('ClCr');
  expect(action(uti({jurisdiction:'ES',crcl:'29'}),'uti-nitro-renal')?.status).toBe('CONTRAINDICADO');
  const ok=uti({jurisdiction:'ES',crcl:'60'});expect(ok.lines.some(l=>l.id==='nitrofurantoin')).toBe(false);expect(action(ok,'uti-nitro-es-product')?.status).toBe('PENDIENTE DE DATOS');
  expect(frequentFields('cistitis-no-complicada',{...freqBase,option:'nitrofurantoin',jurisdiction:'ES'}).some(f=>f.key==='crcl')).toBe(true);
 });
 it('fuera de España: eGFR (MHRA) <30 bloqueo duro; 45 conserva la pauta aprobada',()=>{
  const low=uti({egfr:'29'});expect(action(low,'uti-nitro-renal')?.status).toBe('CONTRAINDICADO');expect(low.lines.some(l=>l.id==='nitrofurantoin')).toBe(false);
  const ok=uti({egfr:'45'});expect(ok.missing).toEqual([]);expect(ok.lines.map(l=>l.id)).toEqual(['nitrofurantoin']);
 });
 it('fuente AEMPS registrada',()=>{expect(frequentEvidence.sources.nitroAemps.section).toContain('4.4');});
});
describe('C21-B3 · normoglucemia en ictus no es hiperglucemia persistente',()=>{
 it('glucemia 110 mg/dL: sin insulina, sin estado INDICADO para corrección',()=>{
  const p=stroke({glucose:'110',glucoseUnit:'mgdl'});
  expect(action(p,'stroke-glucose')?.status).not.toBe('INDICADO');expect(p.lines.some(l=>/insulin/i.test(l.id))).toBe(false);
  expect(action(p,'stroke-glucose-intensive')).toBeUndefined();
 });
});

// Auditoría PR228 7536671486: P1-1/P1-2/P1-3 y P2-1. Solo guardas y visibilidad; sin dosis nuevas.
describe('C21 auditoría · P1-1 loperamida con riesgo sin aclarar',()=>{
 const g=(patch:Partial<FrequentContext>)=>verifiedFrequentPlan('gastroenteritis-adulto',{...freqBase,age:'30',option:'loperamide',jurisdiction:'ES',loperamideProduct:'es-fortasec-56523',...patch});
 it.each(['','desconocido'])('Fortasec ES, diarrheaRisk=%j → sin línea ni dosis; PENDIENTE DE DATOS',risk=>{
  const p=g({diarrheaRisk:risk});
  expect(p.lines.map(l=>l.id)).toEqual(['ors']);expect(JSON.stringify(p.lines)).not.toMatch(/mg\/día|tras cada deposición/);
  expect(action(p,'gastro-loperamide')?.status).toBe('PENDIENTE DE DATOS');expect(p.missing.length).toBeGreaterThan(0);
 });
 it('diarrheaRisk=no conserva la línea; yes la bloquea',()=>{
  expect(g({diarrheaRisk:'no'}).lines.map(l=>l.id)).toEqual(['ors','loperamide']);
  expect(action(g({diarrheaRisk:'yes'}),'gastro-loperamide')?.status).toBe('CONTRAINDICADO');
 });
});
describe('C21 auditoría · P1-2 cistitis fuera de alcance sin líneas',()=>{
 const u=(patch:Partial<FrequentContext>)=>verifiedFrequentPlan('cistitis-no-complicada',{...freqBase,age:'45',support:'none',...patch});
 it.each([
  [{sex:'man',jurisdiction:'ES',option:'fosfomycin',crcl:'80'}],
  [{sex:'other',option:'fosfomycin',crcl:'80'}],
  [{sex:'man',jurisdiction:'GB',option:'nitrofurantoin',egfr:'80'}],
  [{sex:'',option:'fosfomycin',crcl:'80'}],
 ] as [Partial<FrequentContext>][])('%j → sin líneas de cistitis simple, bloqueo conservado',patch=>{
  const p=u(patch);expect(p.lines.filter(l=>['fosfomycin','nitrofurantoin'].includes(l.id))).toEqual([]);expect(p.missing.length).toBeGreaterThan(0);
  const exclusion=patch.sex==='man'?action(p,'uti-male'):action(p,'uti-out-of-scope');expect(exclusion).toBeDefined();
 });
 it('mujer no gestante conserva las pautas aprobadas',()=>{
  expect(u({sex:'woman',option:'fosfomycin',crcl:'80'}).lines.map(l=>l.id)).toEqual(['fosfomycin']);
 });
 it('P2-1: fuera de España no se aplica la regla AEMPS del varón',()=>{expect(action(u({sex:'man',jurisdiction:'GB',option:'nitrofurantoin',egfr:'80'}),'uti-male-nitro-es')).toBeUndefined();});
});
describe('C21 auditoría · P1-3 hidrato lento con guarda real',()=>{
 const h=(patch:Partial<FrequentContext>)=>verifiedFrequentPlan('hipoglucemia-adulto',{...freqBase,glucose:'54',glucoseUnit:'mgdl',swallow:'safe',option:'oral',thiamineRisk:'no',hypoDischarge:'basal-usual',postGlucoseUnit:'mgdl',hypoRecovered:'yes',...patch});
 const st=(patch:Partial<FrequentContext>)=>action(h(patch),'hypo-slow-carb')?.status;
 it.each([['69','PENDIENTE DE DATOS'],['70','CONDICIONAL'],['71','CONDICIONAL'],['72','CONDICIONAL'],['73','CONDICIONAL']])('recontrol %s mg/dL → %s',(v,s)=>expect(st({postGlucose:v})).toBe(s));
 it.each([['3.9','PENDIENTE DE DATOS'],['4.0','CONDICIONAL'],['4','CONDICIONAL']])('recontrol %s mmol/L → %s (sin conversión)',(v,s)=>expect(st({postGlucose:v,postGlucoseUnit:'mmol'})).toBe(s));
 // PR228 7542791393: «Redondea a 72» solo para 70–71 mg/dL, con el valor medido conservado y etiquetado.
 it.each(['70','71'])('franja %s mg/dL → redondeo operativo a 72 etiquetado, valor medido conservado',v=>{const p=h({postGlucose:v});const d=`${action(p,'hypo-slow-carb')?.detail}`;
  expect(d).toContain(`Recontrol medido ${v} mg/dL (valor original conservado)`);expect(d).toContain('redondeo operativo a 72 mg/dL');expect(p.missing).toEqual([]);});
 it.each([['69'],['72']])('%s mg/dL sin etiqueta de redondeo',v=>{expect(`${action(h({postGlucose:v}),'hypo-slow-carb')?.detail}`).not.toContain('redondeo');});
 it('franja 70–71 mantiene las guardas de recuperación y deglución',()=>{const p=h({postGlucose:'71',hypoRecovered:'no'});expect(action(p,'hypo-slow-carb')?.status).toBe('PENDIENTE DE DATOS');expect(action(p,'hypo-slow-carb')?.detail).toContain('valor original conservado');});
 it('mmol/L sin redondeo ni conversión: 3,9 sigue PENDIENTE',()=>{expect(`${action(h({postGlucose:'3.9',postGlucoseUnit:'mmol'}),'hypo-slow-carb')?.detail}`).not.toContain('redondeo');});
 it('73 mg/dL con somnolencia o vómitos (no recuperado) → PENDIENTE y bloqueado',()=>{const p=h({postGlucose:'73',hypoRecovered:'no'});expect(action(p,'hypo-slow-carb')?.status).toBe('PENDIENTE DE DATOS');expect(p.missing.join(' ')).toContain('hidrato lento');});
 it('sin medida posterior o sin unidad → PENDIENTE y bloqueado',()=>{
  expect(h({postGlucose:''}).missing.join(' ')).toContain('recontrol');expect(st({postGlucose:'90',postGlucoseUnit:''})).toBe('PENDIENTE DE DATOS');
 });
});

// A-B2 / C-B2 aprobadas por el propietario (PR228 7536732756; acta 1-ah2qgnya1O12VTAbcQAJkZkLM2Wc0adtF0sDdxKt2o).
describe('A-B2 · tiamina en Wernicke sospechado, separada de la profilaxis',()=>{
 const w=(patch:Partial<FrequentContext>)=>verifiedFrequentPlan('hipoglucemia-adulto',{...freqBase,glucose:'50',glucoseUnit:'mgdl',swallow:'unsafe',option:'iv10',thiamineRisk:'yes',hypoDischarge:'basal-usual',postGlucose:'110',postGlucoseUnit:'mgdl',hypoRecovered:'yes',...patch});
 const line=(p:ReturnType<typeof w>)=>p.lines.find(l=>l.id==='thiamine-wernicke');
 it('sospecha + producto verificado + preparación/monitorización comprobadas → 500 mg IV cada 8 h, inicialmente 3 días; la glucosa sigue primero',()=>{
  const p=w({wernickeSuspected:'yes',thiamineProduct:'verified',wernickeReadiness:'yes',thiamineProductRef:'Presentación ficticia QA-TIA-01 · ficha/protocolo QA-REF'});
  expect(p.missing).toEqual([]);expect(line(p)?.name).toContain('QA-TIA-01');expect(line(p)?.administration).toContain('QA-REF');expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose','thiamine-wernicke']);
  expect(line(p)?.dose).toBe('500 mg');expect(line(p)?.timing).toContain('Cada 8 h, inicialmente 3 días');expect(line(p)?.timing).toContain('no suspender automáticamente');
  expect(line(p)?.sources).toEqual(['dhscAlcohol16']);expect(action(p,'hypo-thiamine')).toBeUndefined();
  expect(`${line(p)?.administration}`).not.toMatch(/\d+\s*mL|mL\/h|minutos/);
 });
 it.each([[{thiamineProduct:'unverified',wernickeReadiness:'yes'}],[{thiamineProduct:'verified',wernickeReadiness:'no'}],[{thiamineProduct:'',wernickeReadiness:''}]] as [Partial<FrequentContext>][])('producto o preparación sin verificar %j → PENDIENTE sin dosis',patch=>{
  const p=w({wernickeSuspected:'yes',...patch});
  expect(line(p)).toBeUndefined();expect(action(p,'hypo-wernicke')?.status).toBe('PENDIENTE DE DATOS');expect(p.missing.join(' ')).toContain('Wernicke');
  expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose']);
 });
 it('sin sospecha → solo profilaxis CONDICIONAL, sin línea de 500 mg',()=>{
  const p=w({wernickeSuspected:'no'});expect(line(p)).toBeUndefined();expect(action(p,'hypo-thiamine')?.detail).toContain('No es tratamiento de Wernicke');
 });
 it('sospecha sin aclarar → retención; sin alcoholismo/desnutrición no aparece la rama',()=>{
  expect(w({wernickeSuspected:''}).missing.join(' ')).toContain('Wernicke');
  const none=w({thiamineRisk:'no',wernickeSuspected:'yes',thiamineProduct:'verified',wernickeReadiness:'yes'});expect(line(none)).toBeUndefined();
 });
 it('los campos de Wernicke solo aparecen con riesgo y sospecha',()=>{
  const keys=(c:Partial<FrequentContext>)=>frequentFields('hipoglucemia-adulto',{...emptyFrequentContext,...c}).map(f=>f.key);
  expect(keys({thiamineRisk:'no'})).not.toContain('wernickeSuspected');expect(keys({thiamineRisk:'yes'})).toContain('wernickeSuspected');
  expect(keys({thiamineRisk:'yes',wernickeSuspected:'yes'})).toEqual(expect.arrayContaining(['thiamineProduct','thiamineProductRef','wernickeReadiness']));
 });
 // Auditoría 7537030244: trazabilidad de la presentación, profilaxis no sustitutiva y guardas generales.
 const ok:Partial<FrequentContext>={wernickeSuspected:'yes',thiamineProduct:'verified',wernickeReadiness:'yes',thiamineProductRef:'Presentación ficticia QA-TIA-01 · ficha/protocolo QA-REF'};
 it.each(['','  ','ab'])('verificado sin identidad/referencia de la presentación (%j) → sin dosis de Wernicke',ref=>{
  const p=w({...ok,thiamineProductRef:ref});expect(line(p)).toBeUndefined();expect(action(p,'hypo-wernicke')?.detail).toContain('referencia de ficha/protocolo');
  expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose']);
 });
 it('sospecha de Wernicke sin aclarar → sin profilaxis validable; acción PENDIENTE y retención',()=>{
  const p=w({wernickeSuspected:''});expect(action(p,'hypo-thiamine')).toBeUndefined();
  expect(action(p,'hypo-wernicke')?.status).toBe('PENDIENTE DE DATOS');expect(p.actions.some(a=>/tiamina/i.test(a.title)&&a.status==='CONDICIONAL')).toBe(false);
  expect(p.missing.join(' ')).toContain('Wernicke');expect(p.lines.map(l=>l.id)).toEqual(['iv-glucose']);
 });
 it.each([
  ['edad 17',{age:'17'}],['alcance fuera',{scope:'pregnancy'}],['productos sin verificar',{products:false}],['criterios sin comprobar',{criteria:false}],
  ['revisión pendiente',{reviewed:false}],['alergia presente',{allergy:'present'}],['alergia sin aclarar',{allergy:'unknown'}],
 ] as [string,Partial<FrequentContext>][])('guarda general (%s) → sin línea de 500 mg; la glucosa IV no se retrasa por la guarda de tiamina',(_n,patch)=>{
  const p=w({...ok,...patch});expect(line(p)).toBeUndefined();expect(action(p,'hypo-wernicke')?.status).toBe('PENDIENTE DE DATOS');
  expect(p.lines[0]?.id).toBe('iv-glucose');expect(p.missing.length).toBeGreaterThan(0);
 });
 it('control: con vía oral segura la glucosa oral sigue disponible aunque Wernicke esté retenido',()=>{
  const p=w({...ok,swallow:'safe',option:'oral',thiamineProductRef:''});expect(line(p)).toBeUndefined();expect(p.lines[0]?.id).toBe('oral-glucose');
 });

});
describe('C-B2 · TMP-SMX en varón con ITU baja localizada',()=>{
 const m=(patch:Partial<FrequentContext>)=>verifiedFrequentPlan('cistitis-no-complicada',{...freqBase,age:'52',sex:'man',jurisdiction:'ES',maleProfile:'localized',urineCulture:'susceptible',tmpSafety:'yes',tmpProduct:'septrin-forte-58501',crcl:'72',support:'none',...patch});
 const tmp=(p:ReturnType<typeof m>)=>p.lines.find(l=>l.id==='tmp-smx');
 // Auditoría 7537030244: ninguna guarda general puede coexistir con la dosis.
 it.each([
  ['edad 17',{age:'17'}],['edad vacía',{age:''}],['alcance fuera',{scope:'pregnancy'}],['productos sin verificar',{products:false}],['criterios sin comprobar',{criteria:false}],
  ['revisión pendiente',{reviewed:false}],['banderas rojas sí',{redFlags:'yes'}],['banderas rojas sin aclarar',{redFlags:''}],
  ['alergia presente con tmpSafety sí',{allergy:'present',tmpSafety:'yes'}],['alergia sin aclarar',{allergy:'unknown'}],['caso vacío',{caseText:''}],
 ] as [string,Partial<FrequentContext>][])('guarda general (%s) → sin línea TMP-SMX y PENDIENTE',(_n,patch)=>{
  const p=m(patch);expect(tmp(p)).toBeUndefined();expect(p.lines).toEqual([]);expect(action(p,'uti-tmp-pending')?.status).toBe('PENDIENTE DE DATOS');expect(p.missing.length).toBeGreaterThan(0);
 });
 it('apto, ClCr 72, Septrin Forte ES → 160/800 mg cada 12 h × 7 días; Furantoína NO INDICADO',()=>{
  const p=m({});expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['tmp-smx']);
  expect(tmp(p)?.dose).toBe('160 mg/800 mg (1 comprimido)');expect(tmp(p)?.timing).toContain('Cada 12 h durante 7 días');
  expect(tmp(p)?.sources).toEqual(['eauMenUti','septrinForte']);expect(action(p,'uti-male-nitro-es')?.status).toBe('NO INDICADO');
 });
 it.each([['31',true],['30',false],['15',false],['14.9',false],['14',false]])('frontera renal ClCr %s → línea %s',(crcl,shown)=>{
  const p=m({crcl});expect(Boolean(tmp(p))).toBe(shown);if(!shown)expect(p.missing.length).toBeGreaterThan(0);
 });
 // PR228 7542791393: ajuste al 50 % con ClCr 15–30 (ambos incluidos) mediante Septrin 80/400 mg, sin fraccionar el Forte.
 it.each([['14.9',false],['15',true],['30',true],['30.1',false]])('Septrin 80/400 con ClCr %s → línea al 50 %%: %s',(crcl,shown)=>{
  const p=m({crcl,tmpProduct:'septrin-80-400-48670'});expect(Boolean(tmp(p))).toBe(shown);
  if(shown){expect(p.missing).toEqual([]);expect(tmp(p)?.dose).toBe('80 mg/400 mg (1 comprimido) · 50 % de la dosis estándar');expect(tmp(p)?.timing).toContain('Cada 12 h durante 7 días');
   expect(tmp(p)?.administration).toContain('sulfametoxazol');expect(action(p,'uti-tmp-renal')?.status).toBe('CONDICIONAL');}
  else expect(action(p,'uti-tmp-pending')?.status).toBe('PENDIENTE DE DATOS');
 });
  // PR228 7543392783: 80/400 identificado con su registro propio AEMPS 48670; el identificador provisional anterior no se reasigna en silencio.
 it('línea 80/400 rotulada con Nº reg. 48670 y fuente propia',()=>{const t=tmp(m({crcl:'20',tmpProduct:'septrin-80-400-48670'}));expect(t?.name).toContain('48670');expect(t?.name).not.toContain('58501');expect(t?.sources).toEqual(['eauMenUti','septrin80400']);});
 it.each(['15','20','30','72'])('identificador anterior septrin-80-400-58501 con ClCr %s → sin línea, PENDIENTE que pide reseleccionar 48670',crcl=>{
  const p=m({crcl,tmpProduct:'septrin-80-400-58501'});expect(tmp(p)).toBeUndefined();expect(p.missing.length).toBeGreaterThan(0);
  expect(action(p,'uti-tmp-pending')?.detail).toContain('identificador de producto anterior');expect(action(p,'uti-tmp-pending')?.detail).toContain('48670');
 });
 it('selector ES ofrece Forte 58501 y 80/400 48670, sin el identificador anterior',()=>{
  const f=frequentFields('cistitis-no-complicada',{...emptyFrequentContext,sex:'man',jurisdiction:'ES'}).find(x=>x.key==='tmpProduct');
  expect(f?.options?.map(o=>o[0])).toEqual(['septrin-forte-58501','septrin-80-400-48670']);
 });
 it.each(['15','30'])('ClCr %s con Septrin Forte → sin fraccionar: PENDIENTE que pide 80/400',crcl=>{const p=m({crcl});expect(tmp(p)).toBeUndefined();expect(action(p,'uti-tmp-pending')?.detail).toContain('Septrin 80/400');});
 it('ClCr 30,1 con Forte → estándar 160/800',()=>{expect(tmp(m({crcl:'30.1'}))?.dose).toBe('160 mg/800 mg (1 comprimido)');});
 it.each([[{allergy:'present'}],[{urineCulture:'no'}],[{tmpSafety:'no'}],[{redFlags:'yes'}]] as [Partial<FrequentContext>][])('ClCr 20 con 80/400 y exclusión %j → sin línea',patch=>{expect(tmp(m({crcl:'20',tmpProduct:'septrin-80-400-48670',...patch}))).toBeUndefined();});
 it('<15 «no se recomienda» sin etiqueta de contraindicación',()=>{
  const at30=action(m({crcl:'30',tmpProduct:'septrin-80-400-48670'}),'uti-tmp-renal');expect(at30?.status).toBe('CONDICIONAL');expect(at30?.detail).toContain('Mitad de la dosis');expect(at30?.detail).toContain('15 y 30');
  const low=action(m({crcl:'14'}),'uti-tmp-renal');expect(low?.status).toBe('NO INDICADO');expect(low?.detail).toContain('No se recomienda');expect(low?.detail).toContain('no se clasifica como contraindicación absoluta');
 });
 it.each([
  [{maleProfile:'excluded'}],[{maleProfile:''}],[{urineCulture:'no'}],[{tmpSafety:'no'}],[{tmpSafety:''}],
  [{jurisdiction:'GB',tmpProduct:''}],[{tmpProduct:''}],[{crcl:''}],
 ] as [Partial<FrequentContext>][])('requisito incumplido %j → sin línea de TMP-SMX, retenido',patch=>{
  const p=m(patch);expect(tmp(p)).toBeUndefined();expect(p.missing.length).toBeGreaterThan(0);expect(action(p,'uti-tmp-pending')?.status).toBe('PENDIENTE DE DATOS');
 });
 it('fiebre/prostatitis → NO INDICADO y derivación',()=>{expect(action(m({maleProfile:'excluded'}),'uti-male-excluded')?.status).toBe('NO INDICADO');});
 it('mujer y perfil «otro» no reciben TMP-SMX; el varón no recibe fosfomicina ni nitrofurantoína',()=>{
  expect(tmp(m({sex:'woman',option:'fosfomycin',support:'none'}))).toBeUndefined();expect(tmp(m({sex:'other'}))).toBeUndefined();
  const p=m({option:'fosfomycin'});expect(p.lines.map(l=>l.id)).toEqual(['tmp-smx']);
  expect(frequentFields('cistitis-no-complicada',{...emptyFrequentContext,sex:'man'}).some(f=>f.key==='option')).toBe(false);
 });
 it('fuentes registradas',()=>{expect(frequentEvidence.sources.septrinForte.section).toContain('4.2');expect(frequentEvidence.sources.septrin80400.url).toContain('/48670/');expect(frequentEvidence.sources.septrin80400.scope).toContain('48.670');expect(frequentEvidence.sources.dhscAlcohol16.url).toContain('gov.uk');expect(frequentEvidence.sources.eauMenUti.section).toContain('Tabla 3');});
});

// PR228 7543392783: lo que entra en la nota/informe revisado (base de PDF/DOCX) conserva valor medido, etiqueta de redondeo y registro 48670.
describe('trazabilidad hasta el texto revisado que alimenta la exportación',()=>{
 const text=(p:ReturnType<typeof verifiedFrequentPlan>)=>reviewedActionsText(reviewProjection({...p,initial:p.definition.initial,monitoring:[],destination:p.definition.followUp,primarySource:p.definition.sources[0]??''}),frequentEvidence.sources);
 const h=(post:string,extra:Partial<FrequentContext>={})=>verifiedFrequentPlan('hipoglucemia-adulto',{...freqBase,glucose:'54',glucoseUnit:'mgdl',swallow:'safe',option:'oral',thiamineRisk:'no',hypoDischarge:'basal-usual',postGlucose:post,postGlucoseUnit:'mgdl',hypoRecovered:'yes',...extra});
 it.each(['70','71'])('recontrol %s mg/dL: valor medido y redondeo operativo en el texto revisado',v=>{const t=text(h(v));expect(t).toContain(`Recontrol medido ${v} mg/dL (valor original conservado)`);expect(t).toContain('redondeo operativo a 72 mg/dL');});
 it.each(['69','72'])('recontrol %s mg/dL: sin etiqueta de redondeo',v=>{expect(text(h(v))).not.toContain('redondeo operativo');});
 it('71 no recuperado: etiqueta conservada junto al pendiente',()=>{const t=text(h('71',{hypoRecovered:'no'}));expect(t).toContain('Recontrol medido 71 mg/dL');expect(t).toContain('PENDIENTE DE DATOS');});
 it('caso renal ClCr 20: registro 48670 y ficha propia en el texto revisado; nunca 58501 para el 80/400',()=>{
  const t=text(verifiedFrequentPlan('cistitis-no-complicada',{...freqBase,age:'52',sex:'man',jurisdiction:'ES',maleProfile:'localized',urineCulture:'susceptible',tmpSafety:'yes',tmpProduct:'septrin-80-400-48670',crcl:'20',support:'none'}));
  expect(t).toContain('Septrin 80/400 mg comprimidos (Nº reg. AEMPS 48670)');expect(t).toContain('80 mg/400 mg (1 comprimido) · 50 % de la dosis estándar');expect(t).toContain('/ft/48670/');
  expect(t).not.toMatch(/80\/400[^\n]*58501/);
 });
});
