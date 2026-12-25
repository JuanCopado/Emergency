// HC-PLAN-01 / HC-PT-01 on the legacy plan adapter (order CIERRE EJECUTIVO P1, 06/12/2026). Synthetic data only.
import {confirmEpisodeWeight,offeredWeight} from '../test/writtenWeight';
import {describe, expect, it} from 'vitest';
import {contextForPlan, episodeActionBlocks, episodePlanFacts} from './episodePlanFacts';
import {emptyState, makeDoc, upsertDoc} from '../clinical-note/integration/engine';

const blank={episodeId:'synthetic-A',sourceRevision:3,workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const CORRECTION='Correção: peso real medido 80 kg (não 78 kg).';
const twoDocs=(second=CORRECTION)=>{
  let state=upsertDoc(emptyState(),makeDoc({id:'n1',name:'Nota 1',kind:'paste',text:'Mulher 64 anos. Peso 78 kg.'}));
  state=upsertDoc(state,makeDoc({id:'n2',name:'Nota 2',kind:'paste',text:second}));
  return {...blank,integration:state};
};
const scenarios={
  'one paste':{...blank,workspaceText:'Mulher 64 anos. Peso 78 kg.\n'+CORRECTION},
  'two documents':twoDocs(),
  'form 78 + written correction':{...blank,therapyWeight:'78',workspaceText:CORRECTION},
};

describe('HC-PLAN-01 · the corrected weight never feeds a calculation before review', () => {
  for(const [name,source] of Object.entries(scenarios)){
    it(`${name}: 78 kg is never used, 80 kg is withheld until confirmation and the plan is blocked`, () => {
      const facts=episodePlanFacts(source);
      expect(facts.values.weight).toBeUndefined();
      expect(facts.conflicts).toContain('weight');
      expect(facts.needsReview).toContain('weight');
      expect(facts.reconciliation.weight).toMatchObject({status:'correction_pending_review',candidate:'80',calcAllowed:false});
      expect(facts.reconciliation.weight?.superseded.map(entry=>entry.value)).toContain('78');
      expect(episodeActionBlocks(facts,[]).some(block=>block.targets.includes('plan'))).toBe(true);
    });
  }

  it('after a receipt bound to the fingerprint only 80 kg is used; a receipt for 78 kg is rejected', () => {
    const pending=episodePlanFacts(twoDocs()).reconciliation.weight!;
    const confirmed=episodePlanFacts({...twoDocs(),reconciliationReceipts:[{field:'weight',value:'80',episodeId:'synthetic-A',sourceRevision:3,fingerprint:pending.fingerprint}]});
    expect(confirmed.values.weight).toBe('80');
    expect(confirmed.conflicts).not.toContain('weight');
    const wrong=episodePlanFacts({...twoDocs(),reconciliationReceipts:[{field:'weight',value:'78',episodeId:'synthetic-A',sourceRevision:3,fingerprint:pending.fingerprint}]});
    expect(wrong.values.weight).toBeUndefined();
  });

  it('a later change invalidates the confirmation', () => {
    const pending=episodePlanFacts(twoDocs()).reconciliation.weight!;
    const receipts=[{field:'weight' as const,value:'80',episodeId:'synthetic-A',sourceRevision:3,fingerprint:pending.fingerprint}];
    let state=twoDocs().integration;
    state=upsertDoc(state,makeDoc({id:'n3',name:'Nota 3',kind:'paste',text:'Peso 82 kg.'}));
    const changed=episodePlanFacts({...blank,integration:state,reconciliationReceipts:receipts});
    expect(changed.values.weight).toBeUndefined();
    expect(changed.conflicts).toContain('weight');
  });

  it.each([
    ['Peso previo, TA 118/76, 69 kg','Peso previo'],['Madre\nPeso: 63 kg','Madre'],['La madre pesa 64 kg. Desfibrilador, peso 6 kg','Desfibrilador'],
    ['Peso 78 kg en 2019','en 2019'],['Sobrino, peso 41 kg','Sobrino'],['Peso 41 kg del sobrino','del sobrino'],
  ])('«%s» is never used by itself and the clinician sees what is written around it', (workspaceText,around) => {
    for(const form of ['NFC','NFD'] as const){
      const facts=episodePlanFacts({...blank,workspaceText:workspaceText.normalize(form)});
      expect(facts.values.weight).toBeUndefined();
      expect(contextForPlan({weight:'',caseText:''},facts).weight).toBe('');
      if(facts.reconciliation.weight)expect(facts.contexts?.weight?.join('\n')).toContain(around);
    }
  });

  it('a confirmation belongs to its sentence, episode and revision; a weight typed in the plan is kept meanwhile', () => {
    const source={...blank,workspaceText:'Peso 72 kg.'};
    const offered=episodePlanFacts(source).reconciliation.weight!;
    const receipt={field:'weight' as const,value:'72',fingerprint:offered.fingerprint,numericSourceFingerprint:offered.numericSourceFingerprint!,episodeId:source.episodeId,sourceRevision:source.sourceRevision};
    const read=(patch:object)=>episodePlanFacts({...source,reconciliationReceipts:[receipt],...patch}).values.weight;
    expect(read({})).toBe('72');
    expect(read({sourceRevision:source.sourceRevision+1})).toBeUndefined();
    expect(read({episodeId:'another'})).toBeUndefined();
    expect(read({workspaceText:'Peso 72 kg (madre de la paciente).'})).toBeUndefined();
    expect(read({reconciliationReceipts:[{...receipt,value:'73'}]})).toBeUndefined();
    expect(read({reconciliationReceipts:[{...receipt,numericSourceFingerprint:undefined}]})).toBeUndefined();
    expect(contextForPlan({weight:'70',caseText:''},episodePlanFacts(source)).weight).toBe('70');
    expect(episodePlanFacts({...source,therapyWeight:'72'}).values.weight).toBe('72');
    expect(episodePlanFacts({...source,therapyWeight:'70'})).toMatchObject({conflicts:['weight'],needsReview:['weight']});
  });

  it('reads the same in both Unicode forms', () => {
    for(const form of ['NFC','NFD'] as const)expect(offeredWeight(episodePlanFacts({...blank,workspaceText:'Bajó 3 kg, peso actual 70 kg'.normalize(form)}).reconciliation.weight!)).toBe(70);
  });

  it('a single uncontested weight is offered, holds nothing else and is used once confirmed', () => {
    const source={...blank,workspaceText:'Mulher 64 anos. Peso 78 kg.'};
    const facts=episodePlanFacts(source);
    expect(offeredWeight(facts.reconciliation.weight!)).toBe(78);
    expect(facts.values.weight).toBeUndefined();
    expect(facts.needsReview).toEqual([]);
    expect(facts.conflicts).toEqual([]);
    expect(confirmEpisodeWeight(source).values.weight).toBe('78');
  });

  it('a corrected creatinine clearance is withheld as well (ClCr, not indexed eGFR)', () => {
    const facts=episodePlanFacts({...blank,workspaceText:'ClCr 45 mL/min.\nCorrección: ClCr 28 mL/min (no 45).'});
    expect(facts.values.crcl).toBeUndefined();
    expect(facts.needsReview).toContain('crcl');
  });
});

describe('HC-PT-01 · a specific allergy denial is not an allergy', () => {
  it('«Nega alergia à dipirona» is not passed as an allergy; the positive penicillin allergy still alerts', () => {
    const facts=episodePlanFacts({...blank,workspaceText:'Alergia a penicilina.\nNega alergia à dipirona.'});
    expect(facts.allergies).toMatch(/penicilina/i);
    expect(facts.allergies).not.toMatch(/dipirona/i);
    expect(facts.values.allergy).toBeUndefined(); // never «none»
    const blocks=episodeActionBlocks(facts,[{id:'amoxi',name:'Amoxicilina',dose:'1 g',route:'VO',timing:'cada 8 h'}]);
    expect(blocks.some(block=>block.targets.includes('amoxi'))).toBe(true);
  });

  it('negative: a general denial still yields the explicit «none»', () => {
    expect(episodePlanFacts({...blank,workspaceText:'Sin alergias medicamentosas conocidas.'}).values.allergy).toBe('none');
  });
});

describe('PR289 · a weight of the text that cannot be read (owner decision of 24/12/2026)', () => {
  const unread=['Peso 72; 5 kg','Paciente de 72 con 50 kg','Creatinina y peso 1,72 kg'];
  it.each(unread)('%s: nothing is offered and nothing is used', text => {
    const facts=episodePlanFacts({...blank,workspaceText:text});
    expect(facts.values.weight).toBeUndefined();
    expect(facts.reconciliation.weight).toMatchObject({status:'conflicted',options:[],calcAllowed:false});
    expect(facts.reconciliation.weight?.observations.some(entry=>entry.weightUnread)).toBe(true);
  });
  it.each(unread)('%s: the typed weight is kept, and used once it is confirmed', text => {
    const source={...blank,workspaceText:text,therapyWeight:'70'}, pending=episodePlanFacts(source).reconciliation.weight!;
    expect(pending).toMatchObject({status:'conflicted',options:['70'],calcAllowed:false});
    const receipt=(value:string)=>episodePlanFacts({...source,reconciliationReceipts:[{field:'weight' as const,value,episodeId:'synthetic-A',sourceRevision:3,fingerprint:pending.fingerprint}]});
    expect(receipt('70').values.weight).toBe('70');
    expect(receipt('5').values.weight).toBeUndefined();
  });
});

describe('HC-PR221-CLN-01 · Gemini ADV-06 · values sharing one unit never reach a plan calculation', () => {
  it('TEP with «78 kg vs 80 kg» and «ClCr 28 vs 45 mL/min»: weight and ClCr are withheld and the plan is blocked', () => {
    const facts=episodePlanFacts({...blank,workspaceText:'TEP confirmado; peso contradictorio (78 kg vs 80 kg) o ClCr contradictorio (28 vs 45 mL/min).'});
    expect(facts.values.weight).toBeUndefined();
    expect(facts.values.crcl).toBeUndefined();
    expect(facts.conflicts).toEqual(expect.arrayContaining(['weight','crcl']));
    expect(facts.reconciliation.crcl).toMatchObject({status:'conflicted',options:['28','45'],calcAllowed:false});
    expect(contextForPlan({weight:'80',crcl:'45',caseText:''},facts)).toMatchObject({weight:'',crcl:''});
    expect(episodeActionBlocks(facts,[]).some(block=>block.targets.includes('plan'))).toBe(true);
  });
});
