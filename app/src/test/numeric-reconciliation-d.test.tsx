import {useState} from 'react';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import i18n,{LANGUAGES} from '../i18n';
import NumericReconciliationChoices from '../clinical-note/NumericReconciliationChoices';
import {unreadNumberText} from '../clinical-note/narrativeNumberError';
import {reconcile,type ReconReceipt} from '../clinical-note/factReconciliation';

afterEach(cleanup);
function Example(){
  const [receipts,setReceipts]=useState<ReconReceipt[]>([]);
  const state=reconcile([{id:'s',docId:'synthetic-document',text:'Peso 70.125 kg.',order:1}],receipts).weight;
  return <><NumericReconciliationChoices state={state} onChange={numericChoices=>setReceipts([{field:'weight',value:'',fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices}])}/>
    <output>{state.calcAllowed?'ALLOWED':'BLOCKED'}</output>
    <p>{state.candidate??'NO_CANDIDATE'}</p></>;
}
it.each(LANGUAGES)('$code: two readings, no automatic selection, explicit choice remains separate from medical review',async({code})=>{
  await act(async()=>{await i18n.changeLanguage(code);});render(<Example/>);
  const decimal=screen.getByRole('button',{name:'70.125 kg'}),integer=screen.getByRole('button',{name:'70125 kg'});
  expect(decimal).toHaveAttribute('aria-pressed','false');expect(integer).toBeDisabled();
  fireEvent.keyDown(decimal,{key:'Enter'});fireEvent.blur(decimal);
  expect(screen.getByText('NO_CANDIDATE')).toBeInTheDocument();
  fireEvent.click(decimal);
  expect(screen.getByText('BLOCKED')).toBeInTheDocument();
  expect(decimal).toHaveAttribute('aria-pressed','true');
  expect(screen.getByText('70.125')).toBeInTheDocument();
  expect(screen.getByRole('group')).toHaveAttribute('data-translation-status','machine_draft_unreviewed');
});
it.each(LANGUAGES)('$code: a weight that is not read is asked for, never offered',async({code})=>{
  await act(async()=>{await i18n.changeLanguage(code);});
  const state=reconcile([{id:'s',docId:'synthetic-document',text:'Peso 72; 5 kg',order:1}]).weight;
  render(<NumericReconciliationChoices state={state} onChange={()=>undefined}/>);
  expect(state.options).toEqual([]);
  expect(screen.getByTestId('weight-rewrite')).toHaveTextContent(unreadNumberText(code));
  expect(screen.queryByRole('button')).toBeNull();
});
