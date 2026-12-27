import {describe,it,expect} from 'vitest';
import {emptyFourContext,verifiedFourPlan,metalyseStrokeBand,type FourContext,type FourCondition} from '../treatment-plans/verifiedFourPlan';
const patient=(patch:Partial<FourContext>={}):FourContext=>({...emptyFourContext,caseText:'CASO SINTÉTICO',weight:'70',crcl:'80',sbp:'120',spo2:'96',allergy:'none',scope:'standard',respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',hit:'no',riskReviewed:true,...patch});
const pe=(patch:Partial<FourContext>={})=>verifiedFourPlan('embolia-pulmonar',patient({branch:'intermediate',option:'enoxaparin',...patch}));
const cap=(patch:Partial<FourContext>={})=>verifiedFourPlan('neumonia-grave',patient({branch:'severe',capConfirmed:true,resistance:'low',mrsa:'no',steroid:'include',steroidContra:'no',...patch}));
const brady=(patch:Partial<FourContext>={})=>verifiedFourPlan('bradicardia',patient({branch:'unstable',framework:'erc',advancedBlock:'no',denervated:'no',asystoleRisk:'no',bradyCause:'unknown',atropineGiven:'0',secondary:'none',...patch}));
const stroke=(patch:Partial<FourContext>={})=>verifiedFourPlan('ictus-isquemico',patient({branch:'ivt',option:'tenecteplase',imaging:'no-bleed',onsetMinutes:'120',dbp:'80',glucose:'100',glucoseUnit:'mgdl',nihss:'6',disabling:'yes',lyticClear:true,...patch}));
describe('four complete initial proposals, source-specific and case-gated',()=>{
 it('retains shared candidate gates and requires a reviewed actual scenario',()=>{
  for(const key of ['embolia-pulmonar','neumonia-grave','bradicardia','ictus-isquemico'] as FourCondition[]){
   const p=verifiedFourPlan(key,emptyFourContext);expect(p.runtimeAllowed).toBe(false);expect(p.missing.length).toBeGreaterThan(0);
   expect(verifiedFourPlan(key,patient({allergy:'present'})).missing.join(' ')).toContain('alergias');
  }
 });
 it('uses one PE anticoagulant, preserves the acute DOAC schedule and excludes unstable oral use',()=>{
  const p=pe({branch:'low',option:'apixaban'});expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['apixaban']);
  expect(p.lines[0]?.dose).toContain('10 mg');expect(p.lines[0]?.dose).toContain('7 días');expect(p.lines[0]?.administration).toContain('FA2.5');
  expect(pe({branch:'incipient',option:'apixaban'}).missing.join(' ')).toContain('bajo riesgo');
  expect(pe({branch:'low',option:'rivaroxaban',crcl:'29'}).missing.join(' ')).toContain('ClCr≥30');
  expect(pe({sbp:'80'}).missing.join(' ')).toContain('incompatible');
  expect(pe({recentAnticoagulant:'yes'}).missing.join(' ')).toContain('no duplicar');
 });
 it.each([[15,'Cada24 h'],[29.9,'Cada24 h'],[30,'Cada12 h'],[80,'Cada12 h']])('selects enoxaparin interval at ClCr%s',(crcl,frequency)=>{
   const p=pe({crcl:String(crcl)});expect(p.missing).toEqual([]);expect(p.lines[0]?.dose).toContain('70 mg');expect(p.lines[0]?.timing).toContain(frequency);
 });
 it('does not silently use enoxaparin below15 or fondaparinux below30, or heparin with HIT',()=>{
  expect(pe({crcl:'14'}).missing.join(' ')).toContain('no recomendada');
  expect(pe({option:'fondaparinux',crcl:'29'}).missing.join(' ')).toContain('contraindicado');
  expect(pe({hit:'yes'}).missing.join(' ')).toContain('TIH');
 });
 it.each([[49,5],[50,7.5],[100,7.5],[101,10]])('uses the exact fondaparinux weight band%s',(weight,dose)=>{
  const p=pe({option:'fondaparinux',weight:String(weight)});expect(p.missing).toEqual([]);expect(p.lines[0]?.dose).toBe(`${dose} mg por dosis`);
 });
 it('keeps stable UFH and the postlysis phase separate',()=>{
  const p=pe({option:'ufh'});expect(p.lines[0]?.dose).toContain('5600 U');expect(p.lines[0]?.dose).toContain('1260 U/h');
  const q=pe({branch:'shock',option:'alteplase',lyticClear:true});expect(q.missing).toEqual([]);
  expect(q.lines.map(l=>l.id)).toEqual(['noradrenaline','pe-alteplase','pe-ufh-after-lysis']);
  expect(q.lines.find(l=>l.id==='pe-ufh-after-lysis')?.dose).toContain('NO bolo automático');
  expect(q.lines.find(l=>l.id==='pe-ufh-after-lysis')?.timing).toContain('DESPUÉS');
  expect(q.lines.find(l=>l.id==='pe-alteplase')?.dose).toBe('100 mg TOTALES:10 mg bolo y 90 mg de perfusión');
 });
 it('keeps PE alteplase lower-weight total distinct from stroke and does not produce negative doses from invalid weights',()=>{
  expect(pe({branch:'shock',option:'alteplase',lyticClear:true,weight:'60'}).lines.find(l=>l.id==='pe-alteplase')?.dose).toBe('90 mg TOTALES:10 mg bolo y 80 mg de perfusión');
  expect(stroke({option:'alteplase',weight:'60'}).lines[0]?.dose).toBe('54 mg TOTAL: 5.4 mg bolo + 48.6 mg perfusión');
  const bad=pe({branch:'shock',option:'alteplase',lyticClear:true,weight:'2'});expect(bad.missing.join(' ')).toContain('intervalo operativo');
  expect(bad.lines.find(l=>l.id==='pe-alteplase')?.dose).toBe('Peso pendiente');
 });
 it('cannot clear PE lysis with a generic bleed-negative checkbox alone',()=>{
  expect(pe({branch:'shock',option:'alteplase',lyticClear:false}).missing.join(' ')).toContain('lista completa');
  expect(pe({branch:'shock',option:'alteplase',lyticClear:true,bleeding:'yes'}).missing.join(' ')).toContain('hemorragia');
 });
 it('reuses accepted antibiotic/renal logic for severe CAP and never duplicates steroids in shock',()=>{
  const p=cap();expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['ceftriaxone','azithromycin','cap-hydrocortisone']);
  expect(p.lines[2]?.dose).toContain('200 mg');expect(p.monitoring.join(' ')).toContain('≥5 días');
  const q=cap({branch:'shock',obesity:'no'});expect(q.missing).toEqual([]);expect(q.lines.filter(l=>l.id.includes('hydrocortisone'))).toHaveLength(1);
  expect(q.lines.some(l=>l.id==='cap-hydrocortisone')).toBe(false);
  expect(cap({steroidContra:'yes'}).missing.join(' ')).toContain('influenza');
  const omit=cap({steroid:'omit',steroidContra:'yes'});expect(omit.missing).toEqual([]);expect(omit.lines.some(l=>l.id.includes('hydrocortisone'))).toBe(false);
 });
 it('preserves renal-specific extended infusion exclusions in the CAP projection',()=>{
  expect(cap({resistance:'esbl',crcl:'25',betaMode:'extended'}).missing.join(' ')).toContain('no cubre este ClCr');
  const p=cap({resistance:'esbl',crcl:'25',betaMode:'smpc',betaReason:'CASO SINTÉTICO: ClCr25'});
  expect(p.missing).toEqual([]);expect(p.lines.find(l=>l.id==='meropenem')?.dose).toContain('500 mg');expect(p.lines.some(l=>l.id==='ceftriaxone')).toBe(false);
 });
 it('never mixes ERC and AHA atropine boluses and retains the accumulated total',()=>{
  expect(brady().lines.find(l=>l.id==='atropine')?.dose).toBe('0.5 mg (500 microgramos) por bolo');
  expect(brady({framework:'aha'}).lines.find(l=>l.id==='atropine')?.dose).toBe('1 mg (1000 microgramos) por bolo');
  expect(brady({atropineGiven:'3'}).lines.some(l=>l.id==='atropine')).toBe(false);
  expect(brady({framework:'aha',atropineGiven:'0.5'}).missing.join(' ')).toContain('coherencia');
  // P1: with high-grade block the atropine line is kept only as an explained NO INDICADO exclusion (never applicable).
  const blocked=brady({advancedBlock:'yes',atropineGiven:''});
  expect(blocked.blocks.some(b=>b.exclusion==='NO INDICADO'&&b.targets.includes('atropine'))).toBe(true);
 });
 it('does not add vasoactives to stable bradycardia or the wrong framework and blocks ischaemic isoprenaline',()=>{
  expect(brady({branch:'stable',secondary:'adrenaline'}).lines).toEqual([]);
  expect(brady({secondary:'dopamine'}).missing.join(' ')).toContain('marco seleccionado');
  expect(brady({secondary:'isoprenaline',ischaemia:'yes'}).missing.join(' ')).toContain('isquemia');
  const iso=brady({secondary:'isoprenaline',ischaemia:'no',weight:'100'}).lines.find(l=>l.id==='isoprenaline');
  expect(iso?.dose).toContain('dosis fija');expect(iso?.dose).not.toContain('nunca por kg');
  expect(iso?.administration).toContain('0,01 microgramos/kg/min');expect(iso?.condition).toContain('NO administrar junto con adrenalina');
  const d=brady({framework:'aha',secondary:'dopamine'}).lines.find(l=>l.id==='dopamine');expect(d?.timing).toContain('350–1400 microgramos/min');
 });
 it.each([[59.9,15],[60,17.5],[69.9,17.5],[70,20],[79.9,20],[80,22.5],[89.9,22.5],[90,25],[150,25]])('binds EMA25mg stroke bands at weight%s',(weight,dose)=>{expect(metalyseStrokeBand(weight)).toBe(dose);});
 it('does not mislabel EMA bands as continuous .25mg/kg or import STEMI doses',()=>{
  const p=stroke();expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['stroke-tenecteplase']);
  expect(p.lines[0]?.dose).toBe('20 mg (4 mL a5 mg/mL)');expect(p.lines[0]?.timing).toContain('tabla por bandas');
  expect(stroke({weight:'50'}).missing.join(' ')).toContain('≤50 kg');
  const a=stroke({option:'alteplase',weight:'150'}).lines[0];expect(a?.dose).toBe('90 mg TOTAL: 9 mg bolo + 81 mg perfusión');
 });
 it.each([{onsetMinutes:'271'},{sbp:'185'},{dbp:'110'},{glucose:'59'},{recentAnticoagulant:'yes'},{imaging:'bleed'},{disabling:'no'},{lyticClear:false}])('cannot validate IVT with an unresolved exclusion%j',patch=>{
  expect(stroke(patch).missing.length).toBeGreaterThan(0);
 });
 it('does not combine IVT with early antiplatelets and verifies DAPT eligibility separately',()=>{
  const p=stroke({branch:'dapt',priorIVTHours:'none',swallow:'safe',cardioembolic:'no',nihss:'3',disabling:'no'});
  expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['aspirin','clopidogrel']);expect(p.lines[1]?.timing).toContain('21 días');
  expect(stroke({branch:'dapt',priorIVTHours:'received'}).missing.join(' ')).toContain('no haber recibido IVT');
  expect(stroke({branch:'dapt',priorIVTHours:'none',swallow:'safe',cardioembolic:'no',nihss:'4',disabling:'no'}).missing.join(' ')).toContain('NIHSS0–3');
  const post=stroke({branch:'post-ivt',priorIVTHours:'12'});expect(post.missing).toEqual([]);expect(post.lines).toEqual([]);expect(post.warnings.join(' ')).toContain('no se incluye AAS');
  expect(stroke({branch:'post-ivt',priorIVTHours:'24',controlImaging:'pending'}).missing.join(' ')).toContain('imagen');
 });
 it('separates BP control from lysis and does not lower pressure routinely',()=>{
  const p=stroke({branch:'bp',sbp:'200',dbp:'115',contraBP:'no'});expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['nicardipine']);
  expect(p.lines[0]?.dose).toBe('Inicio5 mg/h');expect(stroke({branch:'bp',contraBP:'no'}).missing.join(' ')).toContain('no impide');
 });
 it('does not use a pre-IVT BP label to bypass other reperfusion exclusions',()=>{
  for(const patch of [{onsetMinutes:'1440'},{disabling:'no'},{recentAnticoagulant:'yes'},{lyticClear:false}]){
   const p=stroke({branch:'bp',sbp:'200',dbp:'105',contraBP:'no',...patch});expect(p.missing.length).toBeGreaterThan(0);
  }
 });
 it('does not ignore product-specific NIHSS/glucose exclusions or early post-IVT hemorrhage',()=>{
  for(const option of ['tenecteplase','alteplase'])for(const patch of [{nihss:'26'},{nihss:''},{nihss:'2.5'},{glucose:'401'}])expect(stroke({option,...patch}).missing.length).toBeGreaterThan(0);
  expect(stroke({branch:'post-ivt',priorIVTHours:'12',controlImaging:'bleed'}).missing.join(' ')).toContain('protocolo hemorrágico');
 });
});
