import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import {structuredDecimal} from '../lib/clinicalNumber';
import {useState} from 'react';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import i18n,{LANGUAGES} from '../i18n';
import messages from '../i18n/numericInput.json';
import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {clinicalNumber,numericText,type NumericEntry} from '../lib/clinicalNumber';
import {useNumericEntries} from '../lib/useNumericEntries';
afterEach(cleanup);
function Harness(){
 const [raw,setRaw]=useState('');const n=useNumericEntries('audit');
 const value=n.entry('weight',raw,'kg');
 return <><ClinicalNumericInput aria-label="weight" scope="audit:weight" contract={{unit:'kg',minimum:'1',maximum:'180'}} value={value} onChange={v=>{n.remember('weight',v);setRaw(numericText(v));}}/>
 <output data-testid="engine">{clinicalNumber(value,{unit:'kg',minimum:'1',maximum:'180'})??'BLOCKED'}</output></>;
}
it.each(LANGUAGES)('H1 $code: language invalidates a choice, including after returning to the original language',async({code})=>{
 await act(()=>i18n.changeLanguage(code));render(<Harness/>);
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'70.125'}});
 fireEvent.click(screen.getByRole('button',{name:'70.125 kg'}));expect(screen.getByTestId('engine')).toHaveTextContent('70.125');
 await act(()=>i18n.changeLanguage(code==='en'?'es':'en'));
 expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
 expect(screen.getByRole('button',{name:'70.125 kg'})).toBeEnabled();
 await act(()=>i18n.changeLanguage(code));expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
});
it('H6 H7: contextual controls, disabled reason, invalid fraction and same-unit external reset',async()=>{
 await act(()=>i18n.changeLanguage('en'));
 let external!:(v:NumericEntry)=>void;
 function Controlled(){const [value,setValue]=useState<NumericEntry>('70.125');external=setValue;return <ClinicalNumericInput aria-label="dose" scope="drug:dose" contract={{unit:'kg',minimum:'1',maximum:'180'}} value={value} onChange={setValue}/>;}
 render(<Controlled/>);
 const disabled=screen.getByRole('button',{name:'70125 kg'});expect(disabled).toBeDisabled();
 expect(disabled).toHaveAccessibleDescription(`dose ${messages.en[3]}`);
 expect(screen.getByRole('group')).toHaveAttribute('aria-live','polite');
 act(()=>external('5'));fireEvent.click(screen.getByRole('button',{name:/^Decimal/}));
 const fraction=screen.getByRole('textbox',{name:'dose Fractional part'});
 fireEvent.change(fraction,{target:{value:'x'}});expect(fraction).toHaveAttribute('aria-invalid','true');expect(fraction).toHaveAccessibleDescription(messages.en[3]);
 fireEvent.change(fraction,{target:{value:'5'}});expect(fraction).toHaveValue('5');
 act(()=>external('10'));expect(screen.queryByRole('textbox',{name:'dose Fractional part'})).toBeNull();expect(screen.getByRole('textbox',{name:'dose'})).toHaveValue('10');
});

it('H1: stored vital choices lose effective support on language change and never revive on return',async()=>{
 await act(()=>i18n.changeLanguage('es'));
 function Probe(){const {draft,setDraft}=useClinicalNoteDraft();return <><button onClick={()=>setDraft(d=>({...d,clinicianReviewed:true,vitalSets:[{time_label:'12:00',bp:null,hr:null,rr:null,spo2:1,oxygen:null,temperature_c:null,gcs:null,source:'clinician_entry',numeric_provenance:{spo2:structuredDecimal('1','%',{kind:'explicit_choice',raw:'1.000',interpretation:'decimal'})!}}]}))}>seed</button><output data-testid="stored">{JSON.stringify({rows:draft.vitalSets,review:draft.clinicianReviewed})}</output></>;}
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);fireEvent.click(screen.getByRole('button',{name:'seed'}));
 await act(()=>i18n.changeLanguage('en'));let state=JSON.parse(screen.getByTestId('stored').textContent!);
 expect(state.rows[0].spo2).toBeNull();expect(state.rows[0].numeric_review_pending).toBe(true);expect(state.rows[0].numeric_provenance.spo2.origin.raw).toBe('1.000');expect(state.review).toBe(false);
 await act(()=>i18n.changeLanguage('es'));state=JSON.parse(screen.getByTestId('stored').textContent!);expect(state.rows[0].spo2).toBeNull();expect(state.rows[0].numeric_review_pending).toBe(true);
});
it('H8 H10: choosing a unit preserves original text and withdraws the old structured interpretation',async()=>{
 await act(()=>i18n.changeLanguage('en'));
 function Unit(){const [unit,setUnit]=useState('mmol/L');const [value,setValue]=useState<NumericEntry>('1.000');return <><button onClick={()=>setUnit('mg/dL')}>unit</button><ClinicalNumericInput retainSourceTextOnUnitChange aria-label="value" scope="sample" contract={{unit}} value={value} onChange={setValue}/><output data-testid="unit-engine">{clinicalNumber(value,{unit})??'BLOCKED'}</output></>;}
 render(<Unit/>);fireEvent.click(screen.getByRole('button',{name:'1 mmol/L'}));expect(screen.getByTestId('unit-engine')).toHaveTextContent('1');fireEvent.click(screen.getByRole('button',{name:'unit'}));expect(screen.getByRole('textbox',{name:'value'})).toHaveValue('1.000');expect(screen.getByTestId('unit-engine')).toHaveTextContent('BLOCKED');
});

it('H1: a choice expires while its control is hidden and cannot revive in the original language',async()=>{
 await act(()=>i18n.changeLanguage('es'));
 function Hidden(){const [show,setShow]=useState(true),[raw,setRaw]=useState('');const n=useNumericEntries('hidden');const value=n.entry('value',raw,'kg');return <><button onClick={()=>setShow(v=>!v)}>toggle</button>{show&&<ClinicalNumericInput aria-label="hidden-weight" scope="hidden" contract={{unit:'kg'}} value={value} onChange={v=>{n.remember('value',v);setRaw(numericText(v));}}/>}<output data-testid="hidden-engine">{clinicalNumber(value,{unit:'kg'})??'BLOCKED'}</output></>;}
 render(<Hidden/>);fireEvent.change(screen.getByRole('textbox'),{target:{value:'1.000'}});fireEvent.click(screen.getByRole('button',{name:'1 kg'}));fireEvent.click(screen.getByRole('button',{name:'toggle'}));
 await act(()=>i18n.changeLanguage('en'));expect(screen.getByTestId('hidden-engine')).toHaveTextContent('BLOCKED');await act(()=>i18n.changeLanguage('es'));expect(screen.getByTestId('hidden-engine')).toHaveTextContent('BLOCKED');fireEvent.click(screen.getByRole('button',{name:'toggle'}));expect(screen.getByRole('button',{name:'1 kg'})).toBeEnabled();
});
