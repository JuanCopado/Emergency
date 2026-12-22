import {describe,it,expect} from 'vitest';
import {emptyState,makeDoc,upsertDoc} from '../integration/engine';
import {buildClinicalHistory} from './clinicalHistory';
import {toPlanInput,planInputGate,payloadContentHash} from './contract';
import {numericCells} from '../numericReconciliation';
import {structuredDecimal} from '../../lib/clinicalNumber';
import type {ReconReceipt} from '../factReconciliation';

describe('NUM D · history JSON retains source, interpretation and the closed draft contract',()=>{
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
