import {describe,it,expect} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
import {emptyFrequentContext,frequentEvidence,frequentFields,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import fixtures from './fixtures/frequent-plan-cases.json';
const patient=(patch:Partial<FrequentContext>={}):FrequentContext=>({...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'35',weight:'70',scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,...patch});
const plan=(key:string,patch:Partial<FrequentContext>={})=>verifiedFrequentPlan(key,patient({...fixtures.find(f=>f.key===key)?.patch,...patch}));

describe('frequent adult condition plans, initial and source-bound',()=>{
 it.each(fixtures)('builds the complete selected plan $key',f=>{
  const p=plan(f.key);expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(f.ids);expect(p.lines.some(l=>l.dose.includes(f.doseFragment))).toBe(true);
  expect(p.runtimeAllowed).toBe(false);expect(p.actions[0]?.id).toBe(f.key+"-assessment");expect(p.definition.initial.length).toBeGreaterThan(0);expect(p.definition.followUp.length).toBeGreaterThan(0);
  for(const line of p.lines)for(const s of line.sources)expect(frequentEvidence.sources).toHaveProperty(s);
 });
 it.each(fixtures)('does not clear unreviewed inputs in $key',f=>{
  for(const patch of [{reviewed:false},{products:false},{criteria:false},{age:'17'},{scope:'complex'},{caseText:''}])expect(plan(f.key,patch).missing.length).toBeGreaterThan(0);
 });
 it('keeps twelve unique new module projections and complete source provenance',()=>{
  expect(frequentCatalog).toHaveLength(12);expect(new Set(frequentCatalog.map(x=>x.key)).size).toBe(12);
  expect(frequentEvidence.status).toBe('PENDING_OWNER_ACCEPTANCE');expect(frequentEvidence.runtimeAllowed).toBe(false);
  for(const f of frequentCatalog){expect(f.canonicalPath).toMatch(/^clinical\/modules\//);for(const s of f.sources)expect(frequentEvidence.sources).toHaveProperty(s);expect(verifiedFrequentPlan(f.key,emptyFrequentContext).missing.length).toBeGreaterThan(0);}
 });
 it('preserves GINA2026 moderate/severe doses, oxygen target and postacute controller phase',()=>{
  expect(plan('asma-adulto').lines.map(l=>l.id)).not.toContain('oxygen');
  for(const patch of [{spo2:'91'},{pef:'49'},{pef:'no-posible'},{swallow:'unsafe'}])expect(plan('asma-adulto',patch).missing.length).toBeGreaterThan(0);
  const p=plan('asma-adulto',{branch:'severe',spo2:'89',pef:'30'});expect(p.missing).toEqual([]);expect(p.lines[0]?.dose).toBe('6–10 pulsaciones');expect(p.lines.find(l=>l.id==='oxygen')?.timing).toContain('92–95%');
  expect(p.lines.find(l=>l.id==='controller')?.timing).toContain('12 inhalaciones TOTALES');expect(p.lines.find(l=>l.id==='controller')?.condition).toContain('postexacerbación');
 });
 it('does not import intensive asthma frequency or automatic antibiotics into COPD',()=>{
  const p=plan('epoc-agudizado');expect(p.lines[0]?.timing).toContain('4 veces/día');expect(p.lines.some(l=>['amoxicillin','doxycycline'].includes(l.id))).toBe(false);
  expect(plan('epoc-agudizado',{branch:'failure'}).missing.length).toBeGreaterThan(0);
  expect(plan('epoc-agudizado',{antibiotic:'amoxicillin',purulence:'no',crcl:'80'}).missing.join(' ')).toContain('criterios bacterianos');
  const q=plan('epoc-agudizado',{antibiotic:'doxycycline',purulence:'yes',crcl:'80',steroid:'omit'});expect(q.missing).toEqual([]);expect(q.lines.find(l=>l.id==='doxycycline')?.dose).toContain('100 mg/día días2–5');expect(q.lines.some(l=>l.id==='prednisolone')).toBe(false);
 });
 it('does not combine ATS and NG114 doses or waive renal/symptomatic limits',()=>{
  const p=plan('nac-no-grave',{option:'doxycycline',support:'none'});expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['doxycycline']);expect(p.lines[0]?.timing).toContain('Cada12 h');
  for(const key of ['nac-no-grave','pielonefritis-estable'])expect(plan(key,{crcl:'59'}).missing.length).toBeGreaterThan(0);
  expect(plan('nac-no-grave',{weight:'49'}).missing.join(' ')).toContain('peso≥50');
 });
 it.each(['','0','44','NaN'])('does not give routine nitrofurantoin under the eGFR45 boundary: %s',egfr=>expect(plan('cistitis-no-complicada',{egfr}).missing.length).toBeGreaterThan(0));
 it('preserves EAU5 days, sex scope, and single-dose fosfomycin renal boundary',()=>{
  expect(plan('cistitis-no-complicada',{egfr:'45'}).missing).toEqual([]);expect(plan('cistitis-no-complicada').lines[0]?.timing).toContain('Cada12 h5 días');
  expect(plan('cistitis-no-complicada',{sex:'other'}).missing.length).toBeGreaterThan(0);
  const f=plan('cistitis-no-complicada',{option:'fosfomycin',crcl:'10'});expect(f.missing).toEqual([]);expect(f.lines.map(l=>l.id)).toEqual(['fosfomycin']);expect(f.lines[0]?.dose).toContain('ÚNICA');
  expect(plan('cistitis-no-complicada',{option:'fosfomycin',crcl:'9'}).missing.length).toBeGreaterThan(0);
 });
 it.each(['colico-renal','lumbalgia-aguda'])('does not clear NSAID risk/red flags or add unsuitable routine adjuncts for%s',key=>{
  expect(plan(key,{nsaidSafe:'yes'}).missing.length).toBeGreaterThan(0);expect(plan(key,{redFlags:'yes'}).missing.length).toBeGreaterThan(0);expect(plan(key).lines.map(l=>l.id)).toEqual(['ibuprofen']);
  expect(plan(key).lines[0]?.timing).toContain('1200 mg');
 });
 it('keeps selected migraine combination, product age/interactions and antiemetic boundaries',()=>{
  for(const patch of [{age:'66'},{triptanSafe:'yes'},{metoclopSafe:'yes'},{crcl:'60'},{weight:'19'}])expect(plan('migrana-aguda',patch).missing.length).toBeGreaterThan(0);
  const p=plan('migrana-aguda');expect(p.lines[0]?.timing).toContain('NO repetir');expect(p.lines[0]?.timing).toContain('300 mg');expect(p.lines[2]?.timing).toContain('0,5 mg/kg');
  const q=plan('migrana-aguda',{option:'paracetamol',antiemetic:'none'});expect(q.missing).toEqual([]);expect(q.lines.map(l=>l.id)).toEqual(['paracetamol']);
 });
 it('does not waive current cetirizine renal threshold or mix anaphylaxis with urticaria',()=>{
  expect(plan('urticaria-aguda',{egfr:'59'}).missing.length).toBeGreaterThan(0);expect(plan('urticaria-aguda',{egfr:'60'}).missing).toEqual([]);expect(plan('urticaria-aguda',{redFlags:'yes'}).missing.length).toBeGreaterThan(0);
 });
 it('preserves accepted IM concentration/timing, no absolute adrenaline contraindication and refractory escalation',()=>{
  const p=plan('anafilaxia-adulto',{allergy:'present'});expect(p.missing).toEqual([]);expect(p.lines[0]?.dose).toBe('500 microgramos =0,5 mg =0,5 mL de1 mg/mL');expect(p.lines.some(l=>l.id==='adrenaline-iv')).toBe(false);
  expect(plan('anafilaxia-adulto',{previousIM:'1',elapsedIM:'4'}).missing.length).toBeGreaterThan(0);expect(plan('anafilaxia-adulto',{previousIM:'1',elapsedIM:'5'}).missing).toEqual([]);
  expect(plan('anafilaxia-adulto',{previousIM:'2',elapsedIM:'6'}).missing.join(' ')).toContain('refractario');
 });
 it('requires explicit glucose units, hypoglycaemia and safe oral route; never adds both IV strengths',()=>{
  expect(plan('hipoglucemia-adulto',{glucose:'72'}).missing.length).toBeGreaterThan(0);expect(plan('hipoglucemia-adulto',{glucose:'3',glucoseUnit:'mmol'}).missing).toEqual([]);
  expect(plan('hipoglucemia-adulto',{swallow:'unsafe'}).missing.length).toBeGreaterThan(0);expect(plan('hipoglucemia-adulto',{glucoseUnit:''}).missing.length).toBeGreaterThan(0);
  for(const [option,volume,rate] of [['iv10','200 mL al10%','800'],['iv20','100 mL al20%','400']]){const p=plan('hipoglucemia-adulto',{option,swallow:'unsafe'});expect(p.missing).toEqual([]);expect(p.lines).toHaveLength(1);expect(p.lines[0]?.dose).toContain(volume);expect(p.lines[0]?.timing).toContain(rate);}
  expect(plan('hipoglucemia-adulto',{option:'glucagon',swallow:'unsafe',glucagonSuitable:'no'}).missing.length).toBeGreaterThan(0);
 });
 it('preserves ORS and the product-specific12mg loperamide maximum and inflammatory exclusions',()=>{
  const p=plan('gastroenteritis-adulto');expect(p.lines[1]?.timing).toContain('12 mg/24 h');expect(p.lines[1]?.timing).toContain('48 h');
  expect(plan('gastroenteritis-adulto',{diarrheaRisk:'yes'}).missing.length).toBeGreaterThan(0);expect(plan('gastroenteritis-adulto',{option:'ors'}).lines.map(l=>l.id)).toEqual(['ors']);
 });
 it('renders all18 choices, one review button and invalidates even when an edited case is restored',()=>{
  render(<AdultTreatmentPlans/>);const picker=screen.getByLabelText('Patología del adulto',{exact:false});expect(picker.querySelectorAll('option')).toHaveLength(19);
  fireEvent.change(picker,{target:{value:'asma-adulto'}});
  const values={caseText:'CASO SINTÉTICO',age:'35',scope:'standard',allergy:'none',branch:'moderate',spo2:'96',pef:'60',swallow:'safe',careSetting:'ed',ipratropium:'include'};
  for(const [key,value]of Object.entries(values)){const label=key==='caseText'?'Caso de evaluación · entrada libre':key==='age'?'Edad (años)':key==='scope'?'Alcance del perfil':key==='allergy'?'Alergia a medicamentos/productos de ESTE plan':frequentFields('asma-adulto',patient({branch:'moderate',careSetting:'ed'})).find(f=>f.key===key)!.label;fireEvent.change(screen.getByLabelText(label,{exact:true}),{target:{value}});}
  const checks=screen.getAllByRole('checkbox');for(const check of checks)fireEvent.click(check);
  const button=screen.getByRole('button',{name:'Validar plan completo'});expect(button).toBeDisabled();
   for(const action of document.querySelectorAll('[data-review-action]'))fireEvent.click(action);
   expect(button).toBeEnabled();fireEvent.click(button);expect(screen.getByRole('status')).toHaveTextContent('Plan completo revisado');
  const note=screen.getByLabelText('Caso de evaluación · entrada libre');fireEvent.change(note,{target:{value:'EDITADO'}});fireEvent.change(note,{target:{value:'CASO SINTÉTICO'}});expect(screen.getByRole('status')).toHaveTextContent('pendiente');expect(button).toBeDisabled();
 });
});
