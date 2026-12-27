// P1 seguridad transversal: una dosis contraindicada o no elegible nunca aparece como tratamiento aplicable ni pasa a documentos.
import {describe,it,expect} from 'vitest';
import {render} from '@testing-library/react';
import {emptyFourContext,fourSources,verifiedFourPlan,type FourContext} from '../treatment-plans/verifiedFourPlan';
import {applicability,reviewProjection,reviewedActionsText,actionChecks,sharedReasons,allowActionReview} from '../treatment-plans/actionReview';
import {PlanTreatments} from '../treatment-plans/PlanReviewSections';

const base:FourContext={...emptyFourContext,caseText:'CASO SINTÉTICO TEP-SHOCK-01',weight:'80',crcl:'80',sbp:'78',spo2:'88',allergy:'none',scope:'standard',
 respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',hit:'no',riskReviewed:true,lyticClear:true,branch:'shock',option:'alteplase'};
const pe=(patch:Partial<FourContext>={})=>verifiedFourPlan('embolia-pulmonar',{...base,...patch});
const items=(p:ReturnType<typeof pe>)=>reviewProjection({...p,primarySource:p.sourceIds[0]??''});
const item=(p:ReturnType<typeof pe>,id:string)=>items(p).find(i=>i.id==='treatment:'+id);
const review={reviewedIds:[] as string[],complete:false,record:()=>{},allEligible:false,reviewComplete:()=>{},transferred:false,sharedReasons:new Set<string>()};
const ui=(p:ReturnType<typeof pe>)=>render(<PlanTreatments lines={p.lines} items={items(p)} sources={fourSources} review={review} description="d"/>);

describe('TEP en shock · hemorragia mayor activa · anticoagulación reciente · alteplasa seleccionada',()=>{
 const regression=()=>pe({bleeding:'yes',recentAnticoagulant:'yes'});
 it('alteplasa y HNF posterior quedan CONTRAINDICADAS y EXCLUIDAS, no aplicables',()=>{
  const p=regression();
  for(const id of ['pe-alteplase','pe-ufh-after-lysis']){const a=item(p,id)!;expect(a.status).toBe('CONTRAINDICADO');expect(applicability(a)).toBe('EXCLUIDO');}
  expect(p.missing.join(' ')).toContain('CONTRAINDICADAS');
 });
 it('la interfaz no muestra la dosis como tratamiento aplicable; queda como referencia excluida plegada',()=>{
  ui(regression());
  const applicable=[...document.querySelectorAll('[data-applicability="APLICABLE"]')];
  expect(applicable.map(el=>el.getAttribute('data-medication'))).not.toContain('pe-alteplase');
  expect(applicable.some(el=>/mg TOTALES/.test(el.textContent??''))).toBe(false);
  const excluded=document.querySelector('[data-medication="pe-alteplase"]')!;
  expect(excluded.getAttribute('data-applicability')).toBe('EXCLUIDO');
  expect(excluded.textContent).toContain('EXCLUIDO · CONTRAINDICADO');
  expect(excluded.querySelector('[data-exclusion-reason]')?.textContent).toContain('CONTRAINDICADAS');
  expect(excluded.querySelector('details')?.hasAttribute('open')).toBe(false);
  expect(excluded.querySelector('details')?.textContent).toContain('100 mg TOTALES');
  expect(excluded.querySelector('button[data-review-action]')?.hasAttribute('disabled')).toBe(true);
 });
 it('el texto documental no traslada la pauta excluida',()=>{
  const t=reviewedActionsText(items(regression()),fourSources);
  expect(t).toContain('Alteplasa · TEP de alto riesgo · CONTRAINDICADO');
  expect(t).toContain('EXCLUIDO PARA ESTE CASO · pauta no trasladada');
  expect(t).not.toMatch(/mg TOTALES/);expect(t).not.toContain('Bolo10 mg');
 });
 it('solo anticoagulación reciente (sin hemorragia) → REFERENCIA pendiente, no contraindicación automática',()=>{
  const a=item(pe({recentAnticoagulant:'yes'}),'pe-alteplase')!;
  expect(a.status).toBe('PENDIENTE DE DATOS');expect(applicability(a)).toBe('REFERENCIA');
  expect(reviewedActionsText(items(pe({recentAnticoagulant:'yes'})),fourSources)).not.toMatch(/mg TOTALES/);
 });
 it('hemorragia sin aclarar → REFERENCIA pendiente (lo desconocido no es negativo ni contraindicación)',()=>{
  expect(item(pe({bleeding:''}),'pe-alteplase')!.status).toBe('PENDIENTE DE DATOS');
 });
 it('control elegible: sin hemorragia ni anticoagulación → alteplasa APLICABLE con dosis de ficha',()=>{
  const p=pe();const a=item(p,'pe-alteplase')!;expect(applicability(a)).toBe('APLICABLE');
  ui(p);expect(document.querySelector('[data-medication="pe-alteplase"]')?.getAttribute('data-applicability')).toBe('APLICABLE');
  expect(reviewedActionsText(items(p),fourSources)).toContain('100 mg TOTALES');
 });
 it('cambio de caso: de elegible a hemorragia activa retira la aplicabilidad',()=>{
  expect(applicability(item(pe(),'pe-alteplase')!)).toBe('APLICABLE');
  expect(applicability(item(pe({bleeding:'yes'}),'pe-alteplase')!)).toBe('EXCLUIDO');
 });
 it('rama estable con hemorragia activa: anticoagulantes excluidos',()=>{
  const p=pe({branch:'intermediate',sbp:'120',option:'enoxaparin',bleeding:'yes'});
  expect(item(p,'enoxaparin')?.status).toBe('CONTRAINDICADO');
 });
});

const brady=(patch:Partial<FourContext>={})=>verifiedFourPlan('bradicardia',{...base,branch:'unstable',framework:'erc',advancedBlock:'no',denervated:'no',asystoleRisk:'no',bradyCause:'unknown',atropineGiven:'0',secondary:'none',option:'',sbp:'75',...patch});
describe('Bradicardia sintomática',()=>{
 it('inestable sin bloqueo avanzado: atropina APLICABLE con la dosis del marco',()=>{
  const a=item(brady(),'atropine')!;expect(applicability(a)).toBe('APLICABLE');
  expect(reviewedActionsText(items(brady()),fourSources)).toContain('0.5 mg (500 microgramos) por bolo');
 });
 it('bloqueo de alto grado QRS ancho/trasplante: atropina visible como NO INDICADO con motivo, sin pauta trasladada y sin bloquear el plan',()=>{
  const p=brady({advancedBlock:'yes'});const a=item(p,'atropine')!;
  expect(a.status).toBe('NO INDICADO');expect(applicability(a)).toBe('EXCLUIDO');expect(a.exclusion).toContain('NO INDICADA');
  expect(a.reasons).toEqual([]);expect(allowActionReview(a)).toBe(true);
  expect(p.missing.join(' ')).not.toContain('NO INDICADA');
  const t=reviewedActionsText(items(p),fourSources);
  expect(t).toContain('Atropina · ERC/RCUK · NO INDICADO');expect(t).not.toContain('0.5 mg (500 microgramos)');
  ui(p);const card=document.querySelector('[data-medication="atropine"]')!;
  expect(card.getAttribute('data-applicability')).toBe('EXCLUIDO');expect(card.querySelector('details')?.hasAttribute('open')).toBe(false);
 });
 it('bloqueo avanzado sin aclarar: atropina no aparece como aplicable',()=>{
  const p=brady({advancedBlock:''});const a=item(p,'atropine');
  expect(a).toBeUndefined();expect(p.missing.join(' ')).toContain('Aclarar si hay bloqueo AV de alto grado');
 });
 it('marco sin elegir con bloqueo avanzado: no se fabrica una dosis de referencia',()=>{
  expect(item(brady({advancedBlock:'yes',framework:''}),'atropine')).toBeUndefined();
 });
});

describe('avisos sin repetición y bloqueos acotados',()=>{
 it('sin texto libre: el aviso común se muestra una vez y no en cada tarjeta',()=>{
  const p=pe({caseText:'',recentAnticoagulant:'yes'});const all=items(p);
  const shared=new Set([...sharedReasons(all)].filter(r=>p.missing.includes(r)));
  expect(shared.has('Añadir el caso sintético concreto.')).toBe(true);
  render(<PlanTreatments lines={p.lines} items={all} sources={fourSources} review={{...review,sharedReasons:shared}} description="d"/>);
  expect(document.body.textContent?.split('Añadir el caso sintético concreto.').length).toBe(1);
  expect(document.querySelectorAll('[data-common-pending]').length).toBeGreaterThan(0);
 });
 it('sin texto libre: el algoritmo queda disponible; los tratamientos pasan a REFERENCIA; el plan no se cierra',()=>{
  const p=pe({caseText:''});const all=items(p);
  expect(all.filter(i=>/^(initial|monitoring|destination):/.test(i.id)).every(i=>i.reasons.length===0)).toBe(true);
  expect(all.filter(i=>i.id.startsWith('treatment:')).every(i=>applicability(i)==='REFERENCIA')).toBe(true);
  expect(p.missing).toContain('Añadir el caso sintético concreto.');
 });
 it('un pendiente específico de un fármaco no bloquea las demás opciones',()=>{
  const p=pe({branch:'intermediate',sbp:'120',option:'enoxaparin',hit:'yes'});
  const others=items(p).filter(i=>i.id.startsWith('initial:'));
  expect(others.every(i=>allowActionReview(i))).toBe(true);
 });
});

describe('contrato genérico de exclusión',()=>{
 it('una exclusión no se propaga a grupos ni a "*"',()=>{
  const {blocks,exclude}=actionChecks();exclude('a','x');
  const r=reviewProjection({actions:[],lines:[{id:'a',name:'A',dose:'1',route:'',timing:'',administration:'',condition:'',sources:[]},{id:'b',name:'B',dose:'2',route:'',timing:'',administration:'',condition:'',sources:[]}],blocks,initial:[],monitoring:[],destination:[],warnings:[],primarySource:''});
  expect(r.find(i=>i.id==='treatment:a')?.status).toBe('CONTRAINDICADO');expect(r.find(i=>i.id==='treatment:b')?.status).toBe('CONDICIONAL');
 });
});
