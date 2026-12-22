import {confirmEpisodeWeight} from '../test/writtenWeight';
import {describe,it,expect} from 'vitest';
import {emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan,type PlanFactReceipt} from './episodePlanFacts';
import {numericCells} from '../clinical-note/numericReconciliation';
import {structuredDecimal} from '../lib/clinicalNumber';
import {readPlanNumber} from './planNumeric';
const blank={episodeId:'synthetic-A',sourceRevision:3,workspaceText:'Mujer 64 años. Peso 70.125 kg.',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
describe('NUM D · source to confirmed fact to existing plan',()=>{
  it('requires a separate interpretation and review then carries exact provenance to the plan',()=>{
    const state=episodePlanFacts(blank).reconciliation.weight!;
    const cell=numericCells(state.observations[0]!)[0]!;
    const quantity=structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
    const choice:PlanFactReceipt={field:'weight',value:'',fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices:{[cell.key]:quantity},episodeId:'synthetic-A',sourceRevision:3};
    const pending=episodePlanFacts({...blank,reconciliationReceipts:[choice]});
    expect(pending.values.weight).toBeUndefined();
    const medical={...choice,value:'70.125',fingerprint:pending.reconciliation.weight!.fingerprint};
    const confirmed=episodePlanFacts({...blank,reconciliationReceipts:[medical]});
    expect(confirmed.values.weight).toBe('70.125');
    expect(confirmed.numericEntries?.weight).toEqual(quantity);
    expect(readPlanNumber(contextForPlan({weight:'80',caseText:''},confirmed),'weight')).toBe(70.125);
    for(const source of [{...blank,sourceRevision:4},{...blank,episodeId:'synthetic-B'},{...blank,workspaceText:'Mujer 64 años. Peso 71.125 kg.'}]){
      const changed=episodePlanFacts({...source,reconciliationReceipts:[medical]});
      expect(changed.numericEntries?.weight).toBeUndefined();
      expect(readPlanNumber(contextForPlan({weight:'80',caseText:''},changed),'weight')).toBeNull();
    }
  });
  it('keeps a validated unambiguous token through canonical normalization and JSON restoration',()=>{
    const facts=confirmEpisodeWeight({...blank,workspaceText:'Mujer 64 años. Peso 70.1250 kg.'});
    expect(facts.numericEntries?.weight?.origin).toEqual({kind:'validated_text',raw:'70.1250'});
    const restored=JSON.parse(JSON.stringify(facts));
    expect(readPlanNumber(contextForPlan({weight:'',caseText:''},restored),'weight')).toBe(70.125);
    restored.numericEntries.weight.origin.raw='70.125';
    expect(readPlanNumber(contextForPlan({weight:'',caseText:''},restored),'weight')).toBeNull();
  });
  it('exposes both readings of an ambiguous form value instead of treating it as missing',()=>{
    const form={...blank,workspaceText:'',therapyWeight:'70.125'};
    const state=episodePlanFacts(form).reconciliation.weight!;
    const cell=numericCells(state.observations[0]!)[0]!;
    const quantity=structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
    const choice:PlanFactReceipt={field:'weight',value:'',fingerprint:state.fingerprint,numericSourceFingerprint:state.numericSourceFingerprint,numericChoices:{[cell.key]:quantity},episodeId:form.episodeId,sourceRevision:3};
    const pending=episodePlanFacts({...form,reconciliationReceipts:[choice]});
    const confirmed=episodePlanFacts({...form,reconciliationReceipts:[{...choice,value:'70.125',fingerprint:pending.reconciliation.weight!.fingerprint}]});
    expect(readPlanNumber(contextForPlan({weight:'',caseText:''},confirmed),'weight')).toBe(70.125);
  });
});

it('preserves a manual form quantity into episode facts without reinterpreting canonical display text, while narrative conflicts still block',()=>{
 const quantity=structuredDecimal('70.125','kg',{kind:'explicit_choice',raw:'70.125',interpretation:'decimal'})!;
 const source={...blank,workspaceText:'Mujer 64 años.',therapyWeight:'70.125',noteNumericEntries:{therapyWeight:quantity}};
 const facts=episodePlanFacts(source);
 expect(facts.values.weight).toBe('70.125');expect(facts.numericEntries?.weight).toEqual(quantity);
 expect(readPlanNumber(contextForPlan({weight:'',caseText:''},facts),'weight')).toBe(70.125);
 const conflict=episodePlanFacts({...source,workspaceText:'Mujer 64 años. Peso 80 kg.'});
 expect(conflict.values.weight).toBeUndefined();expect(conflict.conflicts).toContain('weight');
 const tampered=episodePlanFacts({...source,noteNumericEntries:{therapyWeight:{...quantity,unit:'mg'}}});
 expect(tampered.values.weight).toBeUndefined();
});
