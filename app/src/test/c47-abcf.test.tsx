// Acta A/B/C/F (decisiones del propietario, 12/12/2026). Casos SINTÉTICOS. Sin cambios de dosis ni de guardas.
// CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe,expect,it} from 'vitest';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft,useNoteDraftField,type Draft} from '../clinical-note/draft';
import {emptyState,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import type {ClinicalNotePayload} from '../clinical-note/types';
import rawNote from './fixtures/candidate-export-note.json';
import {contextForPlan,episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import {confirmEpisodeWeight,offeredWeight} from './writtenWeight';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import {applicability,reviewProjection} from '../treatment-plans/actionReview';
import {allergenNames,allergyTextConflict,confirmedAbsence,rememberAllergens} from '../treatment-plans/allergyTextConflict';
import {emptyFrequentContext,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import {synchronizeEpisodePlanDocuments} from '../treatment-plans/episodePlanDocuments';
import {candidateExportProjection} from '../treatment-plans/candidatePlanExport';

const blank={episodeId:'synthetic-ABCF',sourceRevision:1,workspaceText:'',integration:emptyState(),age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const LEAD='CASO SINTÉTICO ABCF · Varón de 60 años. ';
const A='Peso 80 kg (basal 78 kg).';
const B1='SpO2 basal 94 %; SpO2 actual 88 %.';
const B2='SpO2 92 % basal y 88 % ahora.';
const C='Peso basal 70 kg, peso 72 kg.';
describe('Acta B · constantes introducidas manualmente',()=>{
  const vital={time_label:'basal',bp:null,hr:null,rr:null,spo2:94,oxygen:null,temperature_c:null,gcs:null,source:'clinician_entry' as const};
  it('excluye la TA basal del cálculo y conserva el literal y origen de la fila',()=>{
    const row={...vital,time_label:'TA basal',bp:'90/60 mmHg'};
    const result=episodePlanFacts({...blank,vitalSets:[row]});
    expect(contextForPlan({sbp:'',dbp:'',spo2:''},result)).toMatchObject({sbp:'',dbp:'',spo2:''});
    expect(result.facts.sbp).toBeUndefined();
    expect(result.facts.dbp).toBeUndefined();
    expect(result.baselines).toEqual(expect.arrayContaining([
      {field:'sbp',value:'90',literal:'90/60 mmHg · TA basal',document:'clinician_entry'},
      {field:'dbp',value:'60',literal:'90/60 mmHg · TA basal',document:'clinician_entry'},
    ]));
    expect(row.bp).toBe('90/60 mmHg');
  });
  it('muestra unidades y origen incluso si la única fila es baseline',()=>{
    const result=episodePlanFacts({...blank,vitalSets:[{...vital,time_label:'Baseline',bp:'90/60'}]});
    expect(result.values).toEqual({});
    render(<MemoryRouter><ClinicalNoteDraftProvider><EpisodeFactsPanel episode={result}/></ClinicalNoteDraftProvider></MemoryRouter>);
    expect(screen.getByTestId('plan-baseline-sbp')).toHaveTextContent('90 mmHg · descartado · procedencia: «90/60 · Baseline» · clinician_entry');
    expect(screen.getByTestId('plan-baseline-dbp')).toHaveTextContent('60 mmHg');
    expect(screen.getByTestId('plan-baseline-spo2')).toHaveTextContent('94 %');
  });
  it.each(['basal','baseline'])('la TA basal posterior (%s) no desplaza ni exige conciliar la TA actual',time_label=>{
    const actual={...vital,time_label:'actual',bp:'124/76',spo2:88};
    const result=episodePlanFacts({...blank,vitalSets:[actual,{...vital,time_label,bp:'90/60'}]});
    expect(result.values).toMatchObject({sbp:'124',dbp:'76',spo2:'88'});
    expect(result.reconciliation.bp).toBeUndefined();
    expect(result.needsReview).not.toContain('bp');
  });
  it('dos TA actuales discordantes siguen requiriendo conciliación sin ofrecer la basal',()=>{
    const current={...vital,time_label:'actual',bp:'124/76'};
    const result=episodePlanFacts({...blank,vitalSets:[current,{...current,bp:'130/80'},{...vital,bp:'90/60'}]});
    expect(result.needsReview).toContain('bp');
    expect(result.reconciliation.bp?.options).toHaveLength(2);
    expect(result.reconciliation.bp?.options).not.toContain('90/60');
  });
  it.each(['','SpO2 actual 88 %'])('excluye la basal del contexto con texto «%s»',workspaceText=>{
    const result=episodePlanFacts({...blank,workspaceText,vitalSets:[vital]});
    expect(contextForPlan({spo2:'',caseText:''},result).spo2).toBe(workspaceText?'88':'');
    expect(result.baselines).toContainEqual({field:'spo2',value:'94',literal:'94 % · basal',document:'clinician_entry'});
    expect(result.notices.some(n=>n.includes('88 %')&&n.includes('94 %'))).toBe(Boolean(workspaceText));
  });
  it('conserva la medición manual actual si otra fila es basal',()=>{
    const result=episodePlanFacts({...blank,vitalSets:[vital,{...vital,time_label:'actual',spo2:88}]});
    expect(result.values.spo2).toBe('88');
  });
});
describe('Acta B · retest compuesto (Work): ninguna basal ni valor imposible se usa como actual',()=>{
  const viaHistory=(text:string)=>episodePlanFacts({...blank,integration:upsertDoc(emptyState(),makeDoc({id:'b1',name:'Aportación 1',kind:'paste',text}))});
  it.each([
    ['Plan: seguimiento.\nSpO2 92 % basal y 88 % ahora','88',false],
    ['Plan: seguimiento.\nCASE B2: SpO2 92 % basal y 88 % ahora','88',false],
    ['Plan: seguimiento.\nSpO2 basal 94 %; SpO2 actual 88 %;','88',false],
    ['SpO2 basal 999 %','',true],
    ['SpO2 actual 999 %','',true],
    ['Plan: seguimiento.\nSpO2 basal 94 %; SpO2 actual 999 %','',true],
    ['SpO2 basal 999 %; SpO2 actual 88 %','88',true],
  ] as const)('«%s» → SpO₂ del plan «%s»',(text,expected,outOfRange)=>{
    for(const result of [episodePlanFacts({...blank,workspaceText:text}),viaHistory(text)]){
      expect(contextForPlan({spo2:'',caseText:''},result).spo2).toBe(expected);
      expect(result.values.spo2??'').toBe(expected);
      expect(result.baselines.some(b=>Number(b.value)>100)).toBe(false);
      expect(result.notices.some(n=>n.includes('999 %')&&n.includes('fuera de rango'))).toBe(outOfRange);
    }
  });
  it.each([-1,100.1,999])('SpO2 bounds: excludes %s from current and baseline facts',spo2=>{
    const row={time_label:'actual',bp:null,hr:null,rr:null,spo2,oxygen:null,temperature_c:null,gcs:null,source:'clinician_entry' as const};
    const result=episodePlanFacts({...blank,vitalSets:[row,{...row,time_label:'basal'}]});
    expect(contextForPlan({spo2:'',caseText:''},result).spo2).toBe('');
    expect(result.baselines).toEqual([]);
    expect(result.conflicts).toContain('spo2');
  });
});
/** Three entry routes of the same text: quick paste (transient), saved paste in the history, and a classic text file. */
const routes:Record<string,(text:string,read?:typeof episodePlanFacts)=>ReturnType<typeof episodePlanFacts>>={
  'pegado rápido':(text,read=episodePlanFacts)=>read({...blank,workspaceText:text}),
  'HC (pegado guardado)':(text,read=episodePlanFacts)=>read({...blank,workspaceText:text,integration:upsertDoc(emptyState(),makeDoc({id:'paste',name:'Pegado',kind:'paste',text}))}),
  'archivo clásico':(text,read=episodePlanFacts)=>read({...blank,integration:upsertDoc(emptyState(),makeDoc({id:'file-1',name:'historia.txt',kind:'text',text}))}),
};

describe.each(Object.entries(routes))('Acta A/B/C · %s',(_route,facts)=>{
  it('A: «Peso 80 kg (basal 78 kg)» ofrece 80 kg, los usa tras confirmarlos y deja 78 kg visible como basal excluido',()=>{
    const f=facts(LEAD+A);
    expect(offeredWeight(f.reconciliation.weight!)).toBe(80);
    expect(f.values.weight).toBeUndefined();
    expect(facts(LEAD+A,confirmEpisodeWeight).values.weight).toBe('80');
    expect(f.conflicts).not.toContain('weight');
    expect(f.baselines).toEqual([expect.objectContaining({field:'weight',value:'78',literal:A})]);
  });
  it('B: SpO₂ actual 88 % frente a basal 94 % → 88 % y alerta de discrepancia, sin equiparar basal con aire ambiente',()=>{
    const f=facts(LEAD+B1);
    expect(f.values.spo2).toBe('88');
    expect(f.baselines).toEqual([expect.objectContaining({field:'spo2',value:'94'})]);
    expect(f.notices.join(' ')).toMatch(/SpO₂ actual 88 % frente a basal 94 %: discrepancia/);
    expect(f.notices.join(' ')).toMatch(/no equivale a aire ambiente/);
  });
  it('B: «SpO2 92 % basal y 88 % ahora» → 88 % actual, 92 % basal y discrepancia',()=>{
    const f=facts(LEAD+B2);
    expect(f.values.spo2).toBe('88');
    expect(f.baselines.map(b=>b.value)).toEqual(['92']);
    expect(f.notices.join(' ')).toMatch(/frente a basal 92 %/);
  });
  it('C: «Peso basal 70 kg, peso 72 kg» ofrece 72 kg, los usa tras confirmarlos y deja 70 kg como basal excluido',()=>{
    const f=facts(LEAD+C);
    expect(offeredWeight(f.reconciliation.weight!)).toBe(72);
    expect(facts(LEAD+C,confirmEpisodeWeight).values.weight).toBe('72');
    expect(f.baselines).toEqual([expect.objectContaining({field:'weight',value:'70',literal:C})]);
  });
});

describe('Acta A/B/C · variantes y límites',()=>{
  const f=(text:string)=>episodePlanFacts({...blank,workspaceText:LEAD+text});
  it('orden inverso y calificativo entre paréntesis sin número',()=>{
    expect(offeredWeight(f('Peso 72 kg, peso basal 70 kg.').reconciliation.weight!)).toBe(72);
    const p=f('SpO2 92 % (basal), 88 % ahora.');
    expect(p.values.spo2).toBe('88');expect(p.baselines.map(b=>b.value)).toEqual(['92']);
  });
  it('redacción que no delimita el valor actual: no se adivina, campo retenido y aviso de confirmación',()=>{
    for(const text of ['Peso 80 kg y 82 kg (basal 78 kg).','SpO2 92 % basal, 88 % y 90 %.']){
      const p=f(text);
      expect(p.values.weight).toBeUndefined();expect(p.values.spo2).toBeUndefined();
      expect(p.notices.join(' ')).toMatch(/no delimita cuál es el valor actual/);
    }
  });
  it('salvaguarda F3 conservada: el mismo número en la cláusula basal y en otra constante queda ambiguo',()=>{
    const p=f('Constantes: PA 124/76 mmHg, SpO2 92 % basal, peso 92 kg.');
    expect(p.values.weight).toBeUndefined();expect(p.conflicts).toContain('weight');expect(p.values.spo2).toBeUndefined();
  });
  it('sin calificativo, los dos pesos siguen como dato discordante (comportamiento previo intacto)',()=>{
    const p=f('Peso 80 kg (78 kg).');
    expect(p.values.weight).toBeUndefined();expect(p.conflicts).toContain('weight');expect(p.baselines).toEqual([]);
  });
  it('solo basal: no se usa como actual y queda trazado',()=>{
    const p=f('Peso basal 70 kg.');
    expect(p.values.weight).toBeUndefined();expect(p.baselines.map(b=>b.value)).toEqual(['70']);
  });
  it('basal igual a la actual: sin alerta de discrepancia; FiO₂ no se confunde con SpO₂',()=>{
    expect(f('SpO2 basal 94 %; SpO2 actual 94 %.').notices).toEqual([]);
    const p=f('FiO2 40 %, SpO2 basal 90 %, SpO2 actual 88 %.');
    expect(p.values.spo2).toBe('88');expect(p.baselines.map(b=>b.value)).toEqual(['90']);
  });
  it('el valor actual llega al contexto del plan tras confirmarlo; la basal nunca',()=>{
    expect(contextForPlan({...emptyFrequentContext},f(A+' '+B1)).weight).toBe('');
    const ctx=contextForPlan({...emptyFrequentContext},confirmEpisodeWeight({...blank,workspaceText:LEAD+A+' '+B1}));
    expect(ctx.weight).toBe('80');expect(ctx.spo2).toBe('88');
  });
});

const PEN='CASO SINTÉTICO C47 · varón 52 a, NAC LID. Alergia a penicilina (exantema). Peso 78 kg, ClCr 95 mL/min.';
const nac=(patch:Partial<FrequentContext>={})=>verifiedFrequentPlan('nac-no-grave',{...emptyFrequentContext,caseText:PEN,age:'52',weight:'78',crcl:'95',
  scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option:'amoxicillin',support:'none',...patch});
const items=(plan:ReturnType<typeof nac>)=>reviewProjection({...plan,initial:plan.definition.initial,monitoring:[],destination:plan.definition.followUp,primarySource:plan.definition.sources[0]??''});
const line=(plan:ReturnType<typeof nac>,id:string)=>items(plan).find(item=>item.id==='treatment:'+id)!;

describe('Acta F · texto del caso con alergia frente a selector «sin alergias»',()=>{
  const asCase=(line:string,reason='neumonía adquirida en la comunidad')=>
    ['Paciente de 45 años, mujer.','Motivo de consulta: '+reason+'.',line,'Plan: amoxicilina 1 g/8 h; reevaluar en 48 h.'].join('\n');
  it.each(['faringoamigdalitis aguda','neumonía adquirida en la comunidad'])('F1: línea explícita tras motivo de consulta (%s)',reason=>{
    const caseText=asCase('Alergia a penicilina documentada (urticaria).',reason);
    const plan=nac({caseText});
    expect(allergyTextConflict(caseText,plan.lines)?.literal).toBe('Alergia a penicilina documentada (urticaria).');
    expect(plan.missing.join(' ')).toMatch(/documenta alergia/i);
    expect(applicability(line(plan,'amoxicillin'))).toBe('REFERENCIA');
  });
  it('F1: principio identificado tras motivo conserva retención selectiva',()=>{
    const caseText=asCase('Alergia a penicilina (urticaria).');
    const plan=nac({caseText});
    expect(allergyTextConflict(caseText,plan.lines)?.mode).toBe('selective');
    expect(applicability(line(plan,'amoxicillin'))).toBe('REFERENCIA');
  });
  it('F2: mención ambigua tras motivo retiene todos los tratamientos',()=>{
    const caseText=asCase('Alergia a medicamentos.');
    const plan=nac({caseText,option:'doxycycline'});
    expect(allergyTextConflict(caseText,plan.lines)?.mode).toBe('all');
    expect(applicability(line(plan,'doxycycline'))).toBe('REFERENCIA');
  });
  it.each(['Sin alergias conocidas.','Niega alergia a penicilina.','Madre con alergia a penicilina.','Antecedentes familiares: madre con alergia a penicilina.'])('Sin imputar al paciente: %s',literal=>{
    const caseText=asCase(literal);
    expect(allergyTextConflict(caseText,nac({caseText}).lines)).toBeNull();
  });
  it.each(['Antecedentes personales: hipertensión.', 'Antecedentes familiares: madre asmática.'])('Distingue alergia familiar y personal tras %s',heading=>{
    for(const family of ['Madre con alergia a penicilina.', 'Madre alérgica a penicilina.']){
      const caseText=heading+'\n'+family;
      expect(allergyTextConflict(caseText,nac({caseText}).lines)).toBeNull();
      const both=caseText+'\nAlergia a amoxicilina.';
      expect(allergyTextConflict(both,nac({caseText:both}).lines)?.literal).toBe('Alergia a amoxicilina.');
    }
  });
  it('lectura de alérgenos: reacción fuera, varios alérgenos separados',()=>{
    expect(allergenNames('Alergia a penicilina (exantema).')).toEqual(['penicilina']);
    expect(allergenNames('Alérgico a amoxicilina y metamizol.')).toEqual(['amoxicilina','metamizol']);
  });
  it('F1: penicilina identificada → se retiene amoxicilina (misma clase) con aviso de conflicto',()=>{
    const plan=nac();
    expect(plan.missing.join(' ')).toMatch(/documenta alergia.*penicilina.*se retiene Amoxicilina/i);
    expect(applicability(line(plan,'amoxicillin'))).toBe('REFERENCIA');
  });
  it('F1: doxiciclina (no afectada) puede continuar; el cierre del conjunto sigue pendiente de conciliar',()=>{
    const plan=nac({option:'doxycycline'});
    expect(applicability(line(plan,'doxycycline'))).toBe('APLICABLE');
    expect(plan.missing.join(' ')).toMatch(/los tratamientos no afectados pueden continuar/);
  });
  it('F2: mención genérica, ambigua o no identificada en la tabla → se retienen TODOS',()=>{
    for(const text of ['CASO SINTÉTICO · varón 52 a, NAC LID. Alergia a medicamentos.','CASO SINTÉTICO · varón 52 a, NAC LID. Alérgico a amoxicilina y metamizol.','CASO SINTÉTICO · varón 52 a, NAC LID. Alergia a betalactámicos.']){
      const plan=nac({caseText:text,option:'doxycycline'});
      expect(plan.missing.join(' ')).toMatch(/se retienen TODOS los tratamientos/);
      expect(applicability(line(plan,'doxycycline'))).toBe('REFERENCIA');
      expect(allergyTextConflict(text,plan.lines)?.mode).toBe('all');
    }
  });
  it('negación general y ausencia de mención: sin retención nueva',()=>{
    expect(nac({caseText:'CASO SINTÉTICO · varón 52 a, NAC LID. Sin alergias conocidas.',option:'doxycycline'}).missing).toEqual([]);
    expect(nac({caseText:'CASO SINTÉTICO · varón 52 a, NAC LID.',option:'doxycycline'}).missing).toEqual([]);
  });
  it('levantamiento 1: selector actualizado de forma concordante → se mantiene la guarda general existente',()=>{
    const plan=nac({allergy:'present',option:'doxycycline'});
    expect(plan.missing).toContain('Aclarar alergia a los fármacos seleccionados; si existe, elegir estrategia apta fuera de este candidato.');
    expect(plan.missing.join(' ')).not.toMatch(/documenta alergia/);
  });
  it('levantamiento 2: confirmación registrada de ausencia de alergia al principio activo y clase, con constancia revisable',()=>{
    const plan=nac({allergyTextResolution:confirmedAbsence('Alergia a penicilina (exantema).')});
    expect(plan.missing).toEqual([]);
    expect(plan.warnings.join(' ')).toMatch(/Conflicto de alergia resuelto por el clínico.*penicilina/);
    expect(items(plan).some(item=>item.id.startsWith('precaution:')&&/resuelto por el clínico/.test(item.detail))).toBe(true);
  });
  it('levantamiento 3: si cambia el alérgeno escrito, la confirmación anterior deja de valer y se reevalúa',()=>{
    const stale=confirmedAbsence('Alergia a penicilina (exantema).');
    const plan=nac({caseText:PEN.replace('penicilina (exantema)','medicamentos'),allergyTextResolution:stale});
    expect(plan.missing.join(' ')).toMatch(/se retienen TODOS/);
    expect(plan.missing).not.toEqual(nac({allergyTextResolution:stale}).missing);
  });
  it('Codex 7642583428 · editar el texto a «Sin alergias conocidas» no levanta la retención por sí solo',()=>{
    const edited='CASO SINTÉTICO C47 · varón 52 a, NAC LID. Sin alergias conocidas. Peso 78 kg, ClCr 95 mL/min.';
    const seen='Alergia a penicilina (exantema).';
    const plan=nac({caseText:edited,allergyTextSeen:seen});
    expect(plan.missing.join(' ')).toMatch(/documentaba alergia.*ya no consta tras una edición.*no levanta la retención/);
    expect(applicability(line(plan,'amoxicillin'))).toBe('REFERENCIA');
    expect(nac({caseText:edited,allergyTextSeen:seen,allergyTextResolution:confirmedAbsence('penicilina')}).missing).toEqual([]);
    expect(nac({caseText:edited,allergyTextSeen:seen,allergy:'present'}).missing.join(' ')).not.toMatch(/documentaba alergia/);
  });
  it('Work 7649717524 · A no identificada → B identificada → negación: nunca se libera la retención por sustitución del texto',()=>{
    const head='CASO SINTÉTICO · varón 52 a, NAC LID. ';
    const textA=head+'Alergia a contraste yodado.',textB=head+'Alergia a penicilina.',textN=head+'Sin alergias conocidas.';
    const seenA=rememberAllergens('','Alergia a contraste yodado.');
    expect(seenA).toBe('contraste yodado');
    expect(nac({caseText:textA,option:'doxycycline'}).missing.join(' ')).toMatch(/se retienen TODOS/);
    // B sustituye a A sin conciliar A: la retención total de A se mantiene y B se añade.
    const planB=nac({caseText:textB,option:'doxycycline',allergyTextSeen:seenA});
    expect(planB.missing.join(' ')).toMatch(/documenta alergia \(«Alergia a penicilina\.»\) y antes documentaba «contraste yodado», sin conciliar.*la sustitución del texto no levanta la retención.*se retienen TODOS/);
    expect(applicability(line(planB,'doxycycline'))).toBe('REFERENCIA');
    // Negación posterior: siguen A y B, y la confirmación de solo uno de ellos no levanta nada.
    const seenAB=rememberAllergens(seenA,'Alergia a penicilina.');
    expect(seenAB).toBe('contraste yodado; penicilina');
    const planN=nac({caseText:textN,option:'doxycycline',allergyTextSeen:seenAB});
    expect(planN.missing.join(' ')).toMatch(/documentaba alergia \(«contraste yodado; penicilina»\).*se retienen TODOS/);
    expect(nac({caseText:textN,option:'doxycycline',allergyTextSeen:seenAB,allergyTextResolution:confirmedAbsence('penicilina')}).missing.join(' ')).toMatch(/se retienen TODOS/);
    expect(nac({caseText:textN,option:'doxycycline',allergyTextSeen:seenAB,allergyTextResolution:confirmedAbsence('contraste yodado; penicilina')}).missing).toEqual([]);
    // Orden inverso (B identificada → A no identificada): pasa de retención selectiva a total, nunca al revés.
    expect(nac({caseText:textA,option:'doxycycline',allergyTextSeen:'penicilina'}).missing.join(' ')).toMatch(/antes documentaba «penicilina».*se retienen TODOS/);
    expect(rememberAllergens('penicilina','Alergia a Penicilina (exantema).')).toBe('penicilina');
  });
  it('decisión del propietario 12/12/2026: alergia escrita a penicilina con cefalosporina en el plan → F2, se retienen TODOS',()=>{
    const pyelo=(caseText:string)=>verifiedFrequentPlan('pielonefritis-estable',{...emptyFrequentContext,caseText,age:'52',weight:'78',crcl:'95',allergy:'none'});
    for(const text of ['CASO SINTÉTICO · mujer 40 a, pielonefritis estable. Alergia a penicilina.','CASO SINTÉTICO · mujer 40 a, pielonefritis estable. Alérgica a amoxicilina (urticaria).']){
      const plan=pyelo(text);
      expect(plan.missing.join(' ')).toMatch(/alergia a penicilina con una cefalosporina en el plan \(decisión del propietario 12\/12\/2026: se trata como F2; no se infiere reactividad cruzada\); se retienen TODOS/);
      expect(allergyTextConflict(text,plan.lines)).toMatchObject({mode:'all',reason:'penicillin-cephalosporin'});
      expect(applicability(items(plan).find(item=>item.id==='treatment:cefalexin')!)).toBe('REFERENCIA');
    }
    // Sin cefalosporina en el plan, F1 sigue igual; alergia a la propia cefalosporina sigue siendo no identificada (F2).
    expect(allergyTextConflict(PEN,nac().lines)).toMatchObject({mode:'selective',reason:'mapped'});
    expect(allergyTextConflict('CASO SINTÉTICO · mujer 40 a. Alergia a cefalosporinas.',pyelo('CASO SINTÉTICO · mujer 40 a. Alergia a cefalosporinas.').lines)?.reason).toBe('unmapped');
    // Sin conflicto texto/selector no se añade nada: la guarda general del selector sigue intacta.
    expect(pyelo('CASO SINTÉTICO · mujer 40 a, pielonefritis estable. Sin alergias conocidas.').missing.join(' ')).not.toMatch(/cefalosporina en el plan/);
  });
  it('anafilaxia conserva su excepción: la adrenalina IM no se retiene por este conflicto',()=>{
    const plan=verifiedFrequentPlan('anafilaxia-adulto',{...emptyFrequentContext,caseText:PEN,age:'52',allergy:'none'});
    expect(plan.missing.join(' ')).not.toMatch(/documenta alergia/);
  });
});

function Scenario({initial}:{initial:string}){
  const [,setText]=useNoteDraftField('workspaceText');
  const [note]=useState(initial);
  return <><button type="button" onClick={()=>setText(note)}>Establecer historia de prueba</button><AdultTreatmentPlans/></>;
}
const open=(initial:string,condition:string)=>{
  render(<MemoryRouter><ClinicalNoteDraftProvider><Scenario initial={initial}/></ClinicalNoteDraftProvider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:'Establecer historia de prueba'}));
  fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:condition}});
};

describe('Acta A/B/C/F · interfaz del plan conectado a la historia',()=>{
  it('muestra el basal excluido (A) y la alerta de discrepancia de SpO₂ (B)',()=>{
    open(LEAD+A+'\n'+B1,'epoc-agudizado');
    const panel=screen.getByRole('region',{name:'Datos de la historia del episodio'});
    // Codex 7642583428 (A/C): actual y basal rotulados por separado; el literal queda como procedencia.
    expect(within(panel).getByTestId('plan-current-weight').textContent).toMatch(/^Actual \(no se usa en el cálculo\): 80 kg/);
    fireEvent.click(within(panel).getByRole('button',{name:/^Es el peso actual del paciente: 80 kg/}));
    expect(screen.getByTestId('plan-current-weight').textContent).toBe('Actual (usado en el cálculo): 80 kg · procedencia: «Peso 80 kg (basal 78 kg).»');
    expect(within(panel).getByTestId('plan-baseline-weight').textContent).toMatch(/^Peso real · basal \(excluido del cálculo\): 78 kg · descartado · procedencia: «Peso 80 kg \(basal 78 kg\)\.»/);
    expect(within(panel).getByTestId('plan-baseline-spo2').textContent).toMatch(/^SpO₂ · basal \(excluido del cálculo\): 94 %/);
    expect(within(panel).getAllByRole('alert').map(node=>node.textContent).join(' ')).toMatch(/SpO₂ actual 88 % frente a basal 94 %/);
  });
  it('C: basal 70 kg visible como descartado',()=>{
    open(LEAD+C,'nac-no-grave');
    fireEvent.click(screen.getByRole('button',{name:/^Es el peso actual del paciente: 72 kg/}));
    expect(screen.getByTestId('plan-current-weight').textContent).toMatch(/^Actual \(usado en el cálculo\): 72 kg · procedencia/);
    expect(screen.getByTestId('plan-baseline-weight').textContent).toMatch(/basal \(excluido del cálculo\): 70 kg · descartado/);
    expect(screen.getByTestId('plan-baseline-weight').textContent).not.toMatch(/: 72 kg/);
  });
  it('F: con alergia escrita y selector «sin alergias» aparece el registro explícito de conciliación',()=>{
    open(PEN,'nac-no-grave');
    fireEvent.change(screen.getByLabelText('Alergia a medicamentos/productos de ESTE plan'),{target:{value:'none'}});
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documenta «Alergia a penicilina \(exantema\)\.»/})).toBeTruthy();
  });
});

describe('Acta F · interfaz del plan independiente (recorrido de Codex 7642583428)',()=>{
  it('F1: la línea tras el motivo exige conciliación en el plan independiente',()=>{
    render(<MemoryRouter><ClinicalNoteDraftProvider><AdultTreatmentPlans/></ClinicalNoteDraftProvider></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'nac-no-grave'}});
    const text='Paciente de 45 años, mujer.\nMotivo de consulta: neumonía adquirida en la comunidad.\nAlergia a penicilina documentada (urticaria).\nPlan: amoxicilina 1 g/8 h; reevaluar en 48 h.';
    fireEvent.change(screen.getByLabelText('Caso de evaluación · entrada libre'),{target:{value:text}});
    fireEvent.change(screen.getByLabelText('Alergia a medicamentos/productos de ESTE plan'),{target:{value:'none'}});
    fireEvent.change(screen.getByLabelText('Antibiótico NAC'),{target:{value:'amoxicillin'}});
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documenta «Alergia a penicilina documentada/})).toBeTruthy();
    expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
  });
  it('la edición del texto mantiene la retención y ofrece el registro de conciliación; la confirmación la levanta',()=>{
    render(<MemoryRouter><ClinicalNoteDraftProvider><AdultTreatmentPlans/></ClinicalNoteDraftProvider></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'nac-no-grave'}});
    const caseBox=()=>screen.getByLabelText('Caso de evaluación · entrada libre');
    fireEvent.change(caseBox(),{target:{value:'CASO SINTÉTICO · varón 52 a, NAC LID. Alergia a penicilina.'}});
    fireEvent.change(screen.getByLabelText('Alergia a medicamentos/productos de ESTE plan'),{target:{value:'none'}});
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documenta «Alergia a penicilina\.»/})).toBeTruthy();
    fireEvent.change(caseBox(),{target:{value:'CASO SINTÉTICO · varón 52 a, NAC LID. Sin alergias conocidas.'}});
    const reconcile=screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documentaba «penicilina»/});
    expect(document.body.textContent).toMatch(/ya no consta tras una edición/);
    fireEvent.change(reconcile,{target:{value:confirmedAbsence('penicilina')}});
    expect(document.body.textContent).not.toMatch(/ya no consta tras una edición/);
    expect(document.body.textContent).toMatch(/Conflicto de alergia resuelto por el clínico/);
  });
});

function NewEpisode(){
  const {reset}=useClinicalNoteDraft();
  return <button type="button" onClick={reset}>Nuevo episodio de prueba</button>;
}
describe('Acta F · secuencias de Work 7649717524 en la interfaz independiente',()=>{
  const head='CASO SINTÉTICO · varón 52 a, NAC LID. ';
  const mount=()=>render(<MemoryRouter><ClinicalNoteDraftProvider><NewEpisode/><AdultTreatmentPlans/></ClinicalNoteDraftProvider></MemoryRouter>);
  const caseBox=()=>screen.getByLabelText('Caso de evaluación · entrada libre');
  const selector=()=>screen.getByLabelText('Alergia a medicamentos/productos de ESTE plan');
  const condition=(value:string)=>fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value}});
  it('A → B → negación en el mismo plan: A y B siguen en el registro de conciliación',()=>{
    mount();condition('nac-no-grave');
    fireEvent.change(caseBox(),{target:{value:head+'Alergia a contraste yodado.'}});
    fireEvent.change(selector(),{target:{value:'none'}});
    fireEvent.change(caseBox(),{target:{value:head+'Alergia a penicilina.'}});
    expect(document.body.textContent).toMatch(/antes documentaba «contraste yodado», sin conciliar/);
    fireEvent.change(caseBox(),{target:{value:head+'Sin alergias conocidas.'}});
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documentaba «contraste yodado; penicilina»/})).toBeTruthy();
    expect(document.body.textContent).toMatch(/se retienen TODOS los tratamientos/);
  });
  it('cambio de plan en el mismo episodio: la alergia vista en otro plan sigue retenida tras borrarla del texto',()=>{
    mount();condition('nac-no-grave');
    fireEvent.change(caseBox(),{target:{value:head+'Alergia a contraste yodado.'}});
    fireEvent.change(selector(),{target:{value:'none'}});
    fireEvent.change(caseBox(),{target:{value:head+'Sin alergias conocidas.'}});
    condition('pielonefritis-estable');
    fireEvent.change(selector(),{target:{value:'none'}});
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documentaba «contraste yodado»/})).toBeTruthy();
    condition('nac-no-grave');
    expect(screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documentaba «contraste yodado»/})).toBeTruthy();
  });
  it('aislamiento entre episodios: un episodio nuevo no hereda alergias del anterior',()=>{
    mount();condition('nac-no-grave');
    fireEvent.change(caseBox(),{target:{value:head+'Alergia a contraste yodado.'}});
    fireEvent.change(selector(),{target:{value:'none'}});
    fireEvent.click(screen.getByRole('button',{name:'Nuevo episodio de prueba'}));
    condition('nac-no-grave');
    fireEvent.change(caseBox(),{target:{value:head+'Sin alergias conocidas.'}});
    fireEvent.change(selector(),{target:{value:'none'}});
    expect(screen.queryByRole('combobox',{name:/Conflicto de alergia/})).toBeNull();
    expect(document.body.textContent).not.toMatch(/contraste yodado/);
  });
});

describe('Acta A/B/C · contrato exportado (JSON que alimenta PDF/DOCX)',()=>{
  it('peso actual 80 kg en el contexto y literales íntegros con la basal en el texto exportado',()=>{
    const note=structuredClone(rawNote) as ClinicalNotePayload;
    note.privacy.direct_identifiers_removed=true;note.privacy.free_text_screened=true;note.clinician_validation.reviewed=true;
    const draft={encounter:'synthetic-export',planFactSourceRevision:1,planFactReceipts:[],adultPlanReview:null,adultPlanRevision:1,adultPlanDocuments:null,adultPlanDrafts:{},
      age:'60',ageUnit:'years',therapyWeight:'',allergies:'',meds:'',integration:emptyState(),vitalSets:[],
      workspaceText:`Paciente de 60 años\nEnfermedad actual: HISTORIA SINTÉTICA. ${A} ${B1}\nAlergias: Penicilina`,
      workspaceFinal:'',workspaceFinalOrigin:null,workspaceFinalEdited:false,plan:'',chief:'',hpi:'',pmh:'',exam:'',problems:'',
      discharge:{report:'',instructions:'INSTRUCCIONES SINTÉTICAS',treatment:'',followUp:'',warningSigns:''},clinicianReviewed:false,therapeuticReview:null,therapyValidatedSnapshot:null} as unknown as Draft;
    const review={condition:'synthetic',title:'SYNTHETIC',text:'Tratamiento sintético\nDOSE_SYNTHETIC',revision:1,stale:false,reviewedActionIds:['treatment:synthetic'],medicationSafetyReviewed:true as const};
    const offered=episodePlanFacts({...draft,episodeId:draft.encounter,sourceRevision:draft.planFactSourceRevision}).reconciliation.weight!;
    expect(offered).toMatchObject({candidate:'80',unconfirmed:true});
    draft.planFactReceipts=[{field:'weight',value:'80',fingerprint:offered.fingerprint,numericSourceFingerprint:offered.numericSourceFingerprint!,episodeId:draft.encounter,sourceRevision:draft.planFactSourceRevision}];
    const d=synchronizeEpisodePlanDocuments(draft,{...draft,adultPlanReview:review});
    note.discharge={report:d.discharge.report,instructions:d.discharge.instructions,treatment:'',follow_up:'',warning_signs:''};
    const p=candidateExportProjection(note,d,{});
    expect(p.context.weight_kg).toBe(80);
    // Sin la confirmación, la exportación no inventa el peso.
    expect(candidateExportProjection(note,{...d,planFactReceipts:[]},{}).context.weight_kg).toBeNull();
    const exported=JSON.stringify(p.note);
    expect(exported).toContain('Peso 80 kg (basal 78 kg).');
    expect(exported).toContain('SpO2 basal 94 %; SpO2 actual 88 %.');
  });
});

// Work 7667246111 (13/12/2026): la conciliación explícita caduca con cada edición de una fuente de la HC.
const HC_HEAD='CASO SINTÉTICO W13 · varón 52 a, NAC LID. Peso 78 kg, ClCr 95 mL/min. ';
function HcSources(){
  const [,setText]=useNoteDraftField('workspaceText');
  const [,setAllergies]=useNoteDraftField('allergies');
  return <>
    <button type="button" onClick={()=>setText(HC_HEAD+'Alergia a penicilina (exantema).')}>HC con penicilina</button>
    <button type="button" onClick={()=>setText(HC_HEAD+'Sin alergias conocidas.')}>HC negada</button>
    <button type="button" onClick={()=>setText(HC_HEAD+'Sin alergias conocidas. Afebril.')}>HC negada editada</button>
    <button type="button" onClick={()=>setAllergies('Sin alergias medicamentosas conocidas')}>Selector HC sin alergias</button>
    <AdultTreatmentPlans/>
  </>;
}
describe('Acta F · caducidad de la conciliación al editar la HC (Work 7667246111)',()=>{
  const press=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
  const reconcile=()=>screen.getByRole('combobox',{name:/Conflicto de alergia: el caso documentaba «penicilina»/}) as HTMLSelectElement;
  const resolved=()=>/Conflicto de alergia resuelto por el clínico/.test(document.body.textContent??'');
  const start=()=>{
    render(<MemoryRouter><ClinicalNoteDraftProvider><HcSources/></ClinicalNoteDraftProvider></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'nac-no-grave'}});
    press('HC con penicilina');press('HC negada');
    fireEvent.change(reconcile(),{target:{value:confirmedAbsence('penicilina')}});
    expect(reconcile().value).toBe(confirmedAbsence('penicilina'));
    expect(resolved()).toBe(true);
  };
  it('A recordado → negación → confirmación → edición de la fuente manteniendo la negación: la confirmación caduca',()=>{
    start();
    press('HC negada editada');
    expect(reconcile().value).toBe('');
    expect(resolved()).toBe(false);
    expect(document.body.textContent).toMatch(/la edición no levanta la retención/);
  });
  it('fuente A → B → A: la confirmación no revive al volver al texto confirmado',()=>{
    start();
    press('HC negada editada');press('HC negada');
    expect(reconcile().value).toBe('');
    expect(resolved()).toBe(false);
  });
  it('cambio del campo de alergias de la HC manteniendo la negación: la confirmación caduca',()=>{
    start();
    press('Selector HC sin alergias');
    expect(reconcile().value).toBe('');
    expect(resolved()).toBe(false);
  });
  it('tras caducar se conserva el alérgeno visto y una nueva confirmación explícita vuelve a levantar la retención',()=>{
    start();
    press('HC negada editada');
    expect(resolved()).toBe(false);
    fireEvent.change(reconcile(),{target:{value:confirmedAbsence('penicilina')}});
    expect(resolved()).toBe(true);
  });
});
