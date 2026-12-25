import {copdNivAssessment} from '../treatment-plans/copdNiv';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import i18n, {LANGUAGES} from '../i18n';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { usePlanContext } from '../treatment-plans/usePlanReview';
import { emptyAcuteContext, verifiedAcutePlan, type AcuteContext } from '../treatment-plans/verifiedAcutePlan';
import { contextForPlan, type EpisodePlanFacts } from '../treatment-plans/episodePlanFacts';
import PlanNumericField from '../treatment-plans/PlanNumericField';
import { readPlanNumber } from '../treatment-plans/planNumeric';
import { structuredDecimal } from '../lib/clinicalNumber';

afterEach(cleanup);
const selected=()=>structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
const patient:AcuteContext={...emptyAcuteContext,caseText:'CASO FICTICIO NUM D',weight:'70.1250',crcl:'80',sbp:'120',spo2:'96',allergy:'none',scope:'standard',phenotype:'sepsis',focus:'urine',resistance:'low',mrsa:'no',respiratoryRisk:'no',preparationVerified:true,contextReviewed:true,betaMode:'smpc',betaReason:'CASO FICTICIO'};
it('preserves clinical lines, actions and arithmetic against the same unambiguous exact quantity',()=>{
  const before=verifiedAcutePlan('sepsis-shock',patient);
  const resolved=JSON.parse(JSON.stringify({...patient,weight:'70.125',numericEntries:{weight:selected()}}));
  const after=verifiedAcutePlan('sepsis-shock',resolved);
  expect(after.lines).toEqual(before.lines);expect(after.actions).toEqual(before.actions);
  expect(readPlanNumber(resolved,'weight',1,500)).toBe(70.125);
  expect(readPlanNumber({...resolved,numericEntries:{weight:{...selected(),unit:'mg'}}},'weight',1,500)).toBeNull();
  expect(readPlanNumber({...patient,weight:'70.125'},'weight',1,500)).toBeNull();
});
it('does not inherit a manual resolution when an episode fact or source revision replaces it',()=>{
  const local={...patient,weight:'70.125',numericEntries:{weight:selected()}};
  const facts:EpisodePlanFacts={caseText:patient.caseText,values:{weight:'70.125'},facts:{},conflicts:[],blocking:false,allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
  expect(contextForPlan(local,facts).numericEntries).toEqual({});
  expect(readPlanNumber(contextForPlan(local,facts),'weight',1,500)).toBeNull();
  expect(contextForPlan(local,{...facts,values:{},caseText:'OTRO CASO'}).numericEntries).toEqual({});
});
function Flow(){
  const {draft,setDraft,reset}=useClinicalNoteDraft();
  const [context,setContext]=usePlanContext<AcuteContext>('sepsis-shock',{...emptyAcuteContext,caseText:'CASO FICTICIO'});
  return <><PlanNumericField label="SYNTHETIC" field="weight" context={context} scope={draft.encounter+':'+draft.planFactSourceRevision}
    onChange={(weight,numericEntries)=>setContext(old=>({...old,weight,numericEntries,contextReviewed:false}))}/>
    <output data-testid="value">{String(readPlanNumber(context,'weight',1,500))}</output>
    <output data-testid="review">{String(context.contextReviewed)}</output>
    <button onClick={()=>setContext(old=>({...old,contextReviewed:true}))}>REVIEW</button>
    <button onClick={()=>setDraft(old=>({...old,pmh:old.pmh?'':'EDICIÓN FICTICIA'}))}>HISTORY</button>
    <button onClick={reset}>NEW</button></>;
}
it.each(LANGUAGES)('$code · explicit choice, identical paste, history edit/revert and new episode invalidate review',async({code})=>{
  await act(async()=>{await i18n.changeLanguage(code);});
  render(<ClinicalNoteDraftProvider><Flow/></ClinicalNoteDraftProvider>);
  const input=screen.getByLabelText('SYNTHETIC') as HTMLInputElement;
  const choose=()=>{fireEvent.change(input,{target:{value:'70.125'}});fireEvent.click(screen.getByRole('button',{name:'70.125 kg'}));};
  choose();expect(screen.getByTestId('value')).toHaveTextContent('70.125');
  fireEvent.click(screen.getByRole('button',{name:'REVIEW'}));expect(screen.getByTestId('review')).toHaveTextContent('true');
  input.setSelectionRange(0,input.value.length);fireEvent.paste(input,{clipboardData:{getData:()=> '70.125'}});
  expect(screen.getByTestId('value')).toHaveTextContent('null');expect(screen.getByTestId('review')).toHaveTextContent('false');
  fireEvent.click(screen.getByRole('button',{name:'70.125 kg'}));
  fireEvent.click(screen.getByRole('button',{name:'HISTORY'}));fireEvent.click(screen.getByRole('button',{name:'HISTORY'}));
  expect(screen.getByTestId('value')).toHaveTextContent('null');expect(input).toHaveValue('');
  choose();fireEvent.click(screen.getByRole('button',{name:'NEW'}));
  expect(input).toHaveValue('');expect(screen.getByTestId('value')).toHaveTextContent('null');
});

it('retains the separate NIV guide contract and rejects an incompatible structured CO2 unit',()=>{
  const input={guideline:'ers-ats',ph:'7.1250',co2:'60.1250',co2Unit:'mmhg',optimalTreatment:'yes',respRate:'26',gcs:'15',vomiting:'no',airway:'preserved',haemodynamic:'stable',arrest:'no',nivFailure:'no',expertTeam:'yes'};
  const ph=structuredDecimal('7.125','',{kind:'explicit_choice',raw:'7.125',interpretation:'decimal'})!;
  const co2=structuredDecimal('60.125','mmHg',{kind:'explicit_choice',raw:'60.125',interpretation:'decimal'})!;
  const resolved={...input,ph:'7.125',co2:'60.125',numericEntries:{ph,co2}};
  expect(copdNivAssessment(resolved)).toEqual(copdNivAssessment(input));
  expect(copdNivAssessment({...resolved,numericEntries:{ph,co2:{...co2,unit:'kPa'}}}).state).toBe('PENDIENTE_DE_DATOS');
});
