import {describe,expect,it} from 'vitest';
import {reconcile,type ReconReceipt,type ReconSource} from './factReconciliation';
import {numericCells} from './numericReconciliation';
import {structuredDecimal} from '../lib/clinicalNumber';

const source=(text='Peso 70.125 kg.'):ReconSource=>({id:'source',docId:'synthetic-document',order:1,text});
function choose(sources:ReconSource[],field:'weight'|'bp'='weight',interpretation:'decimal'|'integer'='decimal'){
  const state=reconcile(sources)[field];
  const numericChoices=Object.fromEntries(state.observations.flatMap(observation=>numericCells(observation).map(cell=>[
    cell.key,structuredDecimal(interpretation==='decimal'?cell.raw:cell.raw.replace('.',''),cell.contract.unit,{kind:'explicit_choice',raw:cell.raw,interpretation})!,
  ])));
  return {field,value:'',fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices} satisfies ReconReceipt;
}
describe('NUM D · immutable source interpretation and separate medical receipt',()=>{
  it('does not calculate until both the quantity and medical value are explicitly confirmed',()=>{
    const sources=[source()];
    expect(reconcile(sources).weight).toMatchObject({calcAllowed:false,options:[]});
    const receipt=choose(sources);
    const pending=reconcile(sources,[receipt]).weight;
    expect(pending).toMatchObject({calcAllowed:false,candidate:'70.125',status:'correction_pending_review'});
    const confirmed=reconcile(sources,[{...receipt,value:'70.125',fingerprint:pending.fingerprint}]).weight;
    expect(confirmed).toMatchObject({calcAllowed:true,value:'70.125',status:'reconciled'});
    expect(confirmed.observations[0]).toMatchObject({literal:sources[0]!.text,written:'70.125 kg',originalValue:'70.125',docId:'synthetic-document'});
    expect(sources[0]!.text).toBe('Peso 70.125 kg.');
    expect(reconcile(sources,[{...receipt,value:'70.125'}]).weight.calcAllowed).toBe(false);
  });
  it('rejects an out-of-contract weight interpretation and forged metadata',()=>{
    const sources=[source()];
    const integer=choose(sources,'weight','integer');
    expect(reconcile(sources,[integer]).weight.numericChoices).toEqual({});
    const valid=choose(sources),key=Object.keys(valid.numericChoices)[0]!;
    for(const forged of [{...valid.numericChoices[key]!,unit:'mg'},{...valid.numericChoices[key]!,whole:'71'}])
      expect(reconcile(sources,[{...valid,numericChoices:{[key]:forged}}]).weight.calcAllowed).toBe(false);
  });
  it('revalidates restored JSON and discards decisions after literal, document, unit or value edits',()=>{
    const sources=[source()],receipt=choose(sources),pending=reconcile(sources,[receipt]).weight;
    const confirmed={...receipt,value:'70.125',fingerprint:pending.fingerprint};
    expect(reconcile(JSON.parse(JSON.stringify(sources)),JSON.parse(JSON.stringify([confirmed]))).weight.calcAllowed).toBe(true);
    for(const edited of [{...source(),text:'Peso actual 70.125 kg.'},{...source(),docId:'other'},source('Peso 71.125 kg.'),source('Peso 70.125 lb.')]){
      const state=reconcile([edited],[confirmed]).weight;
      expect(state.numericChoices).toEqual({});
      expect(state.calcAllowed).toBe(false);
    }
    expect(reconcile(sources,[]).weight.calcAllowed).toBe(false);
  });
  it.each(['Peso +70.125 kg.','Peso -70.125 kg.','Peso 1 70.125 kg.','Peso 70,125 kg.','Peso 70.125.1 kg.','Peso 70.125e2 kg.'])(
    'never offers two interpretations of a malformed token: %s',text=>{
      const state=reconcile([source(text)]).weight;
      expect(state.observations.flatMap(numericCells)).toEqual([]);
      expect(state.calcAllowed).toBe(false);
    });
  it('requires independent choices for both BP components and retains their original quote',()=>{
    const sources=[source('PA 1.000/2.000 mmHg.')],receipt=choose(sources,'bp','integer');
    const keys=Object.keys(receipt.numericChoices);expect(keys).toHaveLength(2);
    expect(reconcile(sources,[{...receipt,numericChoices:{[keys[0]!]:receipt.numericChoices[keys[0]!]!}}]).bp.calcAllowed).toBe(false);
    const pending=reconcile(sources,[receipt]).bp;
    expect(pending).toMatchObject({candidate:'1000/2000',calcAllowed:false});
    const confirmed=reconcile(sources,[{...receipt,value:'1000/2000',fingerprint:pending.fingerprint}]).bp;
    expect(confirmed.calcAllowed).toBe(true);
    expect(confirmed.observations[0]!.literal).toBe('PA 1.000/2.000 mmHg.');
    // Interpretation is not a clinical range approval; the plan applies its own bounds.
  });
});
