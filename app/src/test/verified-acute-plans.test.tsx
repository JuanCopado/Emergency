import { fireEvent,render,screen,within } from '@testing-library/react';
import { describe,it,expect } from 'vitest';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import { adultSources } from '../treatment-plans/adultPlanModel';
import { clinicalText } from '../treatment-plans/clinicalText';
import { acuteEvidence,emptyAcuteContext,mrsaRiskCriteria,nitrateConfirmation,verifiedAcutePlan,type AcuteContext } from '../treatment-plans/verifiedAcutePlan';

const patient=(patch:Partial<AcuteContext>={}):AcuteContext=>({...emptyAcuteContext,caseText:'CASO SINTÉTICO',weight:'70',crcl:'80',sbp:'120',spo2:'96',allergy:'none',scope:'standard',phenotype:'sepsis',focus:'urine',resistance:'low',mrsa:'no',respiratoryRisk:'no',preparationVerified:true,contextReviewed:true,betaMode:'smpc',betaReason:'CASO SINTÉTICO: restricción de acceso para perfusión prolongada',...patch});
const sepsis=(patch:Partial<AcuteContext>={})=>verifiedAcutePlan('sepsis-shock',patient(patch));
const eap=(patch:Partial<AcuteContext>={})=>verifiedAcutePlan('edema-agudo-pulmon',patient({phenotype:'congestion',priorLoop:'no',furoDose:'20',...patch}));
describe('source-bound complete initial acute proposals',()=>{
 it('formats readable clinical quantities without changing decimal values or established abbreviations',()=>{
   expect(clinicalText('Inicio20–25 microgramos/min cada15–30 min; ClCr20; PDE5; SpO₂; 2,5mg')).toBe('Inicio 20–25 microgramos/min cada 15–30 min; ClCr 20; PDE5; SpO₂; 2,5 mg');
 });
 it('keeps loading and extended maintenance profiles together and blocks unsupported renal extrapolation',()=>{
   const p=sepsis({focus:'abdomen',betaMode:'extended'});expect(p.missing).toEqual([]);
   expect(p.lines[0]?.administration).toContain('inmediatamente después');expect(p.lines[0]?.timing).toContain('cada8 h');
   const m=sepsis({resistance:'esbl',betaMode:'extended'});expect(m.lines[0]?.administration).toContain('mantenimiento4 h tras carga');
   expect(m.lines[0]?.administration).toContain('durante3 h');
   expect(sepsis({focus:'abdomen',betaMode:'extended',crcl:'20'}).missing.join(' ')).toContain('no cubre este ClCr');
   expect(sepsis({resistance:'esbl',betaMode:'extended',crcl:'25'}).missing.join(' ')).toContain('no cubre este ClCr');
   expect(sepsis({focus:'abdomen',betaReason:''}).missing.join(' ')).toContain('motivo');
 });
 it('replaces free-text antimicrobial gaps with mutually selected renal-aware treatment, not all antibiotics',()=>{
   const urine=sepsis();expect(urine.missing).toEqual([]);expect(urine.lines.map(l=>l.id)).toEqual(['ceftriaxone']);
   const lung=sepsis({focus:'lung'});expect(lung.lines.map(l=>l.id)).toEqual(['ceftriaxone','azithromycin']);
   const abdominal=sepsis({focus:'abdomen'});expect(abdominal.lines.map(l=>l.id)).toEqual(['piptazo']);
   expect(abdominal.lines[0]?.timing).toBe('Cada 6 h');
   expect(sepsis({focus:'lung',resistance:'esbl'}).lines.map(l=>l.id)).toEqual(['meropenem','azithromycin']);
 });
 it.each([[51,'1000 mg por dosis','Cada 8 h'],[50,'1000 mg por dosis','Cada 12 h'],[26,'1000 mg por dosis','Cada 12 h'],[25,'500 mg por dosis','Cada 12 h'],[10,'500 mg por dosis','Cada 12 h'],[9,'500 mg por dosis','Cada 24 h']])('uses the meropenem renal table at ClCr%s',(crcl,dose,timing)=>{
   const drug=sepsis({crcl:String(crcl),resistance:'esbl'}).lines.find(l=>l.id==='meropenem');
   expect(drug?.dose).toBe(dose);expect(drug?.timing).toBe(timing);
 });
 it.each([[41,'Cada 6 h'],[40,'Cada 8 h'],[20,'Cada 8 h'],[19,'Cada 12 h']])('caps particularly-severe piptazo maintenance by renal function%s',(crcl,timing)=>{
   const p=sepsis({focus:'abdomen',crcl:String(crcl)});expect(p.lines.find(l=>l.id==='piptazo')?.timing).toBe(timing);
 });
 it('never applies an unqualified renal dose or automatic allergy substitution',()=>{
   const p=sepsis({crcl:'',resistance:'esbl',allergy:'present'});expect(p.missing.join(' ')).toContain('ClCr');
   expect(p.missing.join(' ')).toContain('alergia');expect(p.lines.find(l=>l.id==='meropenem')?.timing).toBe('Intervalo pendiente');
   expect(sepsis({scope:'complex'}).missing.join(' ')).toContain('diálisis');
   expect(sepsis({crcl:'Infinity'}).missing.join(' ')).toContain('ClCr');
 });
 it('does not give fluids/pressor/steroid to every sepsis and does not give actual-weight fluids in obesity',()=>{
   expect(sepsis().lines.some(l=>['crystalloid','noradrenaline','hydrocortisone'].includes(l.id))).toBe(false);
   const shock=sepsis({phenotype:'shock',obesity:'no'});
   expect(shock.lines.find(l=>l.id==='crystalloid')?.dose).toContain('2100');
   expect(shock.lines.find(l=>l.id==='noradrenaline')?.administration).toContain('2.63–7.88 mL/h');
   expect(shock.lines.some(l=>l.id==='hydrocortisone')).toBe(false);
   const obese=sepsis({phenotype:'shock',weight:'150',obesity:'yes',resuscitationWeight:'70'});
   expect(obese.lines.find(l=>l.id==='crystalloid')?.dose).toContain('2100');
   expect(sepsis({phenotype:'shock',obesity:'yes'}).missing.join(' ')).toContain('peso ideal/ajustado');
 });
 it('retains the exact norepinephrine base/product constraint and no adjuvants outside shock',()=>{
   expect(sepsis({phenotype:'shock',weight:'50',obesity:'no'}).missing.join(' ')).toContain('>50 kg');
   const p=sepsis({hydrocortisone:true,vasopressin:true});expect(p.lines.some(l=>['hydrocortisone','vasopressin'].includes(l.id))).toBe(false);
   const q=sepsis({phenotype:'shock',obesity:'no',hydrocortisone:true,vasopressin:true});
   expect(q.lines.find(l=>l.id==='vasopressin')?.dose).toContain('0.03 unidades/min');
   expect(q.lines.find(l=>l.id==='hydrocortisone')?.dose).toContain('200 mg/día');
 });
 it('caps MRSA loading and enforces infusion time without fabricating fixed maintenance',()=>{
   const p=sepsis({mrsa:'yes',weight:'150'}).lines.find(l=>l.id==='vancomycin');
   expect(p?.dose).toContain('3000 mg');expect(p?.administration).toContain('300 min');expect(p?.timing).toContain('AUC');
   expect(sepsis({mrsa:'yes',weight:''}).missing.join(' ')).toContain('peso real');
 });
 it('supplies a separately attributed EAP regimen, with no routine nitrate/pressor or historical ESC mixing',()=>{
   const p=eap();expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual(['furosemide']);
   expect(p.lines[0]?.dose).toBe('20 mg iniciales');expect(p.sourceIds).toEqual(expect.arrayContaining(['nice','furo']));
   expect(p.sourceIds.some(s=>s.includes('esc'))).toBe(false);expect(acuteEvidence.resolution.eap).toContain('licencia');
   expect(eap({priorLoop:'yes',priorDose:'',furoDose:'40'}).missing.join(' ')).toContain('equivalente oral');
 });
 it('does not turn a daily ceiling or arbitrary prior text into an initial bolus',()=>{
   const bad=eap({priorLoop:'yes',priorDose:'cualquier texto',furoDose:'1500'});
   expect(bad.missing.join(' ')).toContain('equivalente oral');expect(bad.lines.find(l=>l.id==='furosemide')?.dose).toBe('Dosis inicial pendiente');
   const example=eap({priorLoop:'yes',priorDose:'80',loopFactor:'2.5',furoDose:'1500'});
   expect(example.missing).toEqual([]);expect(example.lines.find(l=>l.id==='furosemide')?.dose).toBe('100 mg por administración; 200 mg/24 h en total');
   expect(example.lines.find(l=>l.id==='furosemide')?.timing).toContain('cada12 h');
   expect(eap({priorLoop:'yes',priorDose:'1000',loopFactor:'2.5'}).missing.join(' ')).toContain('no puede exceder');
 });
 it('does not issue nitrate with hypotension/contraindications or a diuretic indiscriminately in shock',()=>{
   const p=eap({phenotype:'hypertensive',sbp:'80',nitrateContra:'yes'});
   expect(p.missing.join(' ')).toContain('hipotensión');expect(p.missing.join(' ')).toContain('PDE5');
   const q=eap({phenotype:'shock',dobutamine:true});expect(q.lines.map(l=>l.id)).toEqual(['noradrenaline','dobutamine']);
   expect(q.warnings.join(' ')).toContain('no se añade furosemida');
   const h=eap({phenotype:'hypertensive',nitrateContra:'no',sbp:'180',nitrateHemodynamics:nitrateConfirmation('180')});expect(h.missing).toEqual([]);
   expect(h.lines.find(l=>l.id==='nitroglycerin')?.dose).toContain('20–25');
 });
 it('separates oxygen targets and withholds automatic oxygen in normoxaemia',()=>{
   expect(eap().lines.some(l=>l.id==='oxygen')).toBe(false);
   expect(eap({spo2:'80'}).lines.find(l=>l.id==='oxygen')?.dose).toContain('15 L/min');
   expect(eap({spo2:'86',respiratoryRisk:'yes'}).lines.find(l=>l.id==='oxygen')?.timing).toContain('88–92%');
 });
 it('shows the accepted MRSA risk criteria as help only, with the text of the sepsis profile',()=>{
   const source=adultSources.find(item=>item.key==='sepsis-shock')!;
   const definition=source.requiredInputs.find(item=>item.startsWith('high_mrsa_risk_criteria'))!;
   expect(mrsaRiskCriteria.map(rule=>rule.slice(0,6))).toEqual(['SRG-01','SRG-02','SRG-03','SRG-04','SRG-05']);
   for(const rule of mrsaRiskCriteria)expect(definition).toContain(rule);
   render(<AdultTreatmentPlans/>);
   fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'sepsis-shock'}});
   const help=screen.getByTestId('mrsa-risk-criteria');
   for(const rule of mrsaRiskCriteria)expect(help).toHaveTextContent(rule);
   expect(help).toHaveTextContent('La aplicación no los evalúa ni elige la cobertura');
   expect(within(help).queryAllByRole('checkbox')).toHaveLength(0);
   expect(screen.getByLabelText('Cobertura SARM justificada')).toHaveValue('');
   fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'edema-agudo-pulmon'}});
   expect(screen.queryByTestId('mrsa-risk-criteria')).toBeNull();
 });
 it('renders the whole source-bound plan, validates once, and invalidates it after every edit',()=>{
   render(<AdultTreatmentPlans/>);
   fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'sepsis-shock'}});
   const fields:Record<string,string>={'Caso de evaluación · entrada libre':'CASO SINTÉTICO: sepsis urinaria','Peso real (kg)':'70','ClCr revisado (mL/min)':'80','Presión sistólica (mmHg)':'120','SpO₂ (%)':'96','Alergias a los tratamientos propuestos':'none','Contexto clínico de este candidato':'standard','Riesgo de insuficiencia respiratoria hipercápnica':'no','Situación hemodinámica':'sepsis','Foco infeccioso':'urine','Riesgo microbiológico y opción empírica':'low','Cobertura SARM justificada':'no'};
   for(const [name,value] of Object.entries(fields))fireEvent.change(screen.getByLabelText(name),{target:{value}});
   fireEvent.click(screen.getByRole('checkbox',{name:/He comprobado productos/}));
   fireEvent.click(screen.getByRole('checkbox',{name:/He revisado el caso completo/}));
   const button=screen.getByRole('button',{name:'Validar plan completo'});expect(button).toBeDisabled();
   for(const action of document.querySelectorAll('[data-review-action]'))fireEvent.click(action);
   expect(button).toBeEnabled();
   expect(within(screen.getByRole('region',{name:'Plan conjunto con dosis'})).getByText('2 g por dosis')).toBeVisible();
   fireEvent.click(button);expect(screen.getByRole('status')).toHaveTextContent('Plan completo revisado en simulación');
   fireEvent.change(screen.getByLabelText('ClCr revisado (mL/min)'),{target:{value:'20'}});
   expect(screen.getByRole('status')).toHaveTextContent('pendiente');expect(button).toBeDisabled();
   fireEvent.change(screen.getByLabelText('ClCr revisado (mL/min)'),{target:{value:'80'}});expect(button).toBeDisabled();
 });
});
