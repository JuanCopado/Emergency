import {describe,it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc} from '../integration/engine';
import {buildClinicalHistory} from './clinicalHistory';
import {toPlanInput,planInputGate,payloadContentHash} from './contract';
import {numericCells} from '../numericReconciliation';
import {structuredDecimal} from '../../lib/clinicalNumber';
import type {ReconReceipt} from '../factReconciliation';
import {renderHistory} from './historyDocument';

describe('NUM D · history JSON retains source, interpretation and the closed draft contract',()=>{
  it.each(['decimal','integer'] as const)('renders the %s choice beside its source without duplicate observations or stale clarification',interpretation=>{
    const state=upsertDoc(emptyState(),makeDoc({id:'synthetic-import',name:'Synthetic imported text',kind:'paste',text:'ClCr 1.000 mL/min. Na 1.000 mmol/L.'}));
    const original=buildClinicalHistory(state).reconciliation.crcl,cell=numericCells(original.observations[0]!)[0]!;
    const expected=interpretation==='integer'?'1000':'1';
    const quantity=structuredDecimal(expected,'mL/min',{kind:'explicit_choice',raw:'1.000',interpretation})!;
    const choice:ReconReceipt={field:'crcl',value:'',fingerprint:original.fingerprint,numericSourceFingerprint:original.numericSourceFingerprint,numericChoices:{[cell.key]:quantity}};
    const selected=buildClinicalHistory(state,[choice]).reconciliation.crcl;
    const history=buildClinicalHistory(state,[{...choice,value:expected,fingerprint:selected.fingerprint}]);
    const renal=history.labs.find(row=>row.key==='clcr')!;
    expect(renal.values).toHaveLength(1);
    expect(renal.values[0]).toMatchObject({originalValue:'1.000',value:expected,numericResolution:quantity,confirmed:true});
    for(const language of ['es','en','pt'] as const)expect(renderHistory(history,{language})).toContain(`1.000 mL/min → ${expected} mL/min`);
    expect(history.conflicts.filter(conflict=>conflict.code==='number_ambiguous').map(conflict=>conflict.params.name)).toEqual(['Na']);
    expect(state.docs[0]!.text).toBe('ClCr 1.000 mL/min. Na 1.000 mmol/L.');
    const payload=toPlanInput(history);
    expect(payload.labs.find(lab=>lab.key==='clcr')).toMatchObject({original_value:'1.000',value:expected,numeric_quantity:quantity});
    expect(planInputGate(payload).calculationsAllowed).toBe(false);
  });
  it('exports exact numeric evidence without replacing the source quotation or opening the consumer',()=>{
    const state=upsertDoc(emptyState(),makeDoc({id:'synthetic-import',name:'Synthetic imported text',kind:'paste',text:'Peso 70.125 kg.'}));
    const original=buildClinicalHistory(state).reconciliation.weight;
    const cell=numericCells(original.observations[0]!)[0]!;
    const quantity=structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
    const choice:ReconReceipt={field:'weight',value:'',fingerprint:original.fingerprint,numericSourceFingerprint:original.numericSourceFingerprint,numericChoices:{[cell.key]:quantity}};
    const selected=buildClinicalHistory(state,[choice]).reconciliation.weight;
    const history=buildClinicalHistory(state,[{...choice,value:'70.125',fingerprint:selected.fingerprint}]);
    const payload=JSON.parse(JSON.stringify(toPlanInput(history)));
    const numeric=payload.critical.find((entry:{field:string})=>entry.field==='weight').numeric_observations[0];
    expect(numeric).toMatchObject({value:'70.125',original_value:'70.125',literal:'Peso 70.125 kg.',doc:'synthetic-import',quantities:[quantity]});
    expect(payload.content_hash).toBe(payloadContentHash(payload));
    expect(planInputGate(payload).calculationsAllowed).toBe(false);
    expect(planInputGate(payload).reasons).toContain('contract_not_agreed');
    numeric.quantities[0].whole='71';
    expect(planInputGate(payload).reasons).toContain('content_changed_after_review');
  });
});
