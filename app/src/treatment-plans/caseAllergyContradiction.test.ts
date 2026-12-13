// C47 acta de Juan, decisión F: alergia en el texto del caso frente a «sin alergia» en el selector (plan independiente). Datos ficticios.
import {describe, expect, it} from 'vitest';
import {emptyFrequentContext,verifiedFrequentPlan} from './verifiedFrequentPlan';
import {allergyConfirmationPatch,allergyGate,allergyStatePatch,caseAllergyHold,readAllergyAudit,type AllergyContext} from './caseAllergyContradiction';

const base='CASO SINTÉTICO · varón 52 a, NAC lóbulo inferior derecho, PA 124/76, SpO2 96 %, peso 78 kg, ClCr 95 mL/min.';
const plan=(caseText:string,option:'amoxicillin'|'doxycycline',extra:Record<string,string|boolean>={})=>verifiedFrequentPlan('nac-no-grave',{...emptyFrequentContext,caseText,age:'52',weight:'78',crcl:'95',
  scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option,support:'none',...extra} as never);
const held=(p:ReturnType<typeof plan>,id:string)=>p.blocks.some(block=>block.reason.startsWith('Alergia escrita en el caso')&&(block.targets.includes(id)||block.targets.includes('*')));
const anyHold=(p:ReturnType<typeof plan>,id:string)=>p.blocks.some(block=>/conflicto de alergia|Alergia escrita en el caso/u.test(block.reason)&&(block.targets.includes(id)||block.targets.includes('treatments')));
const amox=[{id:'amoxicillin',name:'Amoxicilina',dose:'500 mg',route:'Oral',timing:'Cada8 h5 días; revisar respuesta/sensibilidad.'}];

describe('F · alergia del texto frente a selector «none»', () => {
  it('alérgeno identificable y mapeable (penicilina → amoxicilina): se retiene solo el afectado', () => {
    const text=base+' Alergia a penicilina (exantema).';
    expect(held(plan(text,'amoxicillin'),'amoxicillin')).toBe(true);
    expect(held(plan(text,'doxycycline'),'doxycycline')).toBe(false);
    expect(held(plan(text,'doxycycline'),'treatments')).toBe(false);
  });
  it('reactividad ya declarada: alergia a amoxicilina retiene también ampicilina de la misma clase cerrada', () => {
    const hold=caseAllergyHold(base+' Alergia a amoxicilina.',[{id:'amp',name:'Ampicilina',dose:'1 g',route:'VO',timing:'cada 8 h'}]);
    expect(hold.scope).toBe('affected');
    expect(hold.affected).toEqual(['amp']);
  });
  it('alérgeno genérico («alergia a medicamentos»): se retienen todos', () => {
    const text=base+' Alergia a medicamentos.';
    expect(held(plan(text,'doxycycline'),'doxycycline')).toBe(true);
    expect(held(plan(text,'doxycycline'),'treatments')).toBe(true);
  });
  it('alérgeno identificable pero no mapeable a ninguna línea (látex): se retienen todos', () => {
    const hold=caseAllergyHold(base+' Alergia al látex.',[{id:'doxycycline',name:'Doxiciclina',dose:'100 mg',route:'VO',timing:'cada 12 h'}]);
    expect(hold.scope).toBe('all');
  });
  it('sin alergia escrita, o negación general explícita: no retiene por este motivo', () => {
    expect(caseAllergyHold(base,[]).scope).toBe('none');
    expect(caseAllergyHold(base+' Sin alergias medicamentosas conocidas.',[]).scope).toBe('none');
  });
  it('línea mixta «sin alergias conocidas salvo penicilina» no se lee como negación general', () => {
    expect(caseAllergyHold(base+' Sin alergias conocidas salvo penicilina.',[]).scope).not.toBe('none');
  });
});

describe('F · liberación: solo conciliación + confirmación médica específica, y nada más', () => {
  const text=base+' Alergia a penicilina (exantema).';
  const ctx=(extra:AllergyContext={}):AllergyContext=>({caseText:text,allergy:'none',...extra});
  const confirm=(context:AllergyContext,agent='penicilinas (bencilpenicilina, amoxicilina)')=>
    allergyConfirmationPatch(context,amox,{reconciled:true,agent,by:'Médico ficticio',now:'2026-12-12T10:00:00Z',sourceRef:'Informe de alergias ficticio 2026-12-01'});

  it('la revisión general (reviewed) no libera la acción retenida', () => {
    const p=plan(text,'amoxicillin',{reviewed:true,products:true,criteria:true});
    expect(held(p,'amoxicillin')).toBe(true);
  });
  it('confirmación completa libera; sin conciliar, sin médico o con principio activo genérico no', () => {
    const patch=confirm(ctx())!;
    expect(allergyGate({...ctx(),...patch},amox).released).toBe(true);
    expect(allergyConfirmationPatch(ctx(),amox,{reconciled:false,agent:'penicilinas',by:'Médico',now:'t'})).toBeNull();
    expect(allergyConfirmationPatch(ctx(),amox,{reconciled:true,agent:'penicilinas',by:'',now:'t'})).toBeNull();
    expect(allergyConfirmationPatch(ctx(),amox,{reconciled:true,agent:'medicamentos',by:'Médico',now:'t'})).toBeNull();
  });
  it('integrado en el plan: confirmación vigente libera lo afectado; sin ella sigue retenido', () => {
    const real=plan(text,'amoxicillin').lines;
    const patch=allergyConfirmationPatch(ctx(),real,{reconciled:true,agent:'penicilinas (bencilpenicilina, amoxicilina)',by:'Médico ficticio',now:'2026-12-12T10:00:00Z',sourceRef:'Informe de alergias ficticio 2026-12-01'})!;
    expect(held(plan(text,'amoxicillin',patch),'amoxicillin')).toBe(false);
    expect(held(plan(text,'amoxicillin'),'amoxicillin')).toBe(true);
  });
  it('editar el texto invalida la confirmación y la deja auditada; revertir no la restaura', () => {
    const patch=confirm(ctx())!;
    const confirmed={...ctx(),...patch};
    const edited={...confirmed,caseText:text+' Edad 53.'};
    expect(allergyGate(edited,amox).released).toBe(false);
    const invalidation=allergyStatePatch(edited,amox,'2026-12-12T11:00:00Z')!;
    expect(invalidation.allergyConfirmFp).toBe('');
    const afterEdit={...edited,...invalidation};
    expect(readAllergyAudit(afterEdit).map(e=>e.action)).toEqual(['confirmada','invalidada']);
    const reverted={...afterEdit,caseText:text};
    expect(allergyGate(reverted,amox).released).toBe(false);
    expect(held(plan(text,'amoxicillin',{...patch,allergyConfirmFp:''}),'amoxicillin')).toBe(true);
  });
  it('quitar la alergia del texto tras el conflicto no libera: el conflicto queda registrado', () => {
    const latched=ctx({allergyLatched:'yes'});
    const cleaned={...latched,caseText:base};
    expect(allergyGate(cleaned,amox).released).toBe(false);
    expect(allergyGate(cleaned,amox).targets).toBe('all');
    expect(anyHold(plan(base,'doxycycline',{allergyLatched:'yes'}),'doxycycline')).toBe(true);
  });
  it('cambiar la línea afectada invalida: la confirmación de amoxicilina no sirve para otra línea', () => {
    const patch=confirm(ctx())!;
    const other=[{id:'amoxicillin',name:'Amoxicilina/clavulánico',dose:'875 mg',route:'Oral',timing:'cada 8 h'}];
    const gate=allergyGate({...ctx(),...patch},other);
    expect(gate.fp).not.toBe(patch.allergyConfirmFp);
    expect(gate.released).toBe(false);
  });
  // Reproducción Codex f69d5359: NAC no grave, penicilina escrita, selector Ninguna, amoxicilina y paracetamol.
  const edited='CASO SINTÉTICO · varón 52 a, NAC lóbulo inferior derecho. Sin alergias conocidas.';
  const latchedAffected=():AllergyContext=>{
    const patch=allergyStatePatch(ctx(),amox,'2026-12-12T09:00:00Z')!;
    return {...ctx(),...patch};
  };
  it('1 · tras editar a «Sin alergias conocidas», confirmar doxiciclina no libera amoxicilina; exige correspondencia', () => {
    const state={...latchedAffected(),caseText:edited};
    const wrong=allergyConfirmationPatch(state,amox,{reconciled:true,agent:'doxiciclina',by:'Médico ficticio',now:'2026-12-12T10:00:00Z'});
    expect(wrong).toBeNull();
    const ok=allergyConfirmationPatch(state,amox,{reconciled:true,agent:'penicilinas',by:'Médico ficticio',now:'2026-12-12T10:00:00Z'});
    expect(ok).not.toBeNull();
    expect(allergyGate({...state,...ok},amox).released).toBe(true);
    expect(allergyGate({...state,allergyReconciled:'yes',allergyConfirmBy:'M',allergyConfirmAt:'t',allergyConfirmAgent:'doxiciclina'},amox).missing.join(' ')).toMatch(/corresponda/);
  });
  it('2 · editar y revertir tras confirmar invalida y exige nueva conciliación explícita (sin heredar casilla)', () => {
    const confirmed={...ctx(),...confirm(ctx())!};
    const afterEdit={...confirmed,caseText:text+' Edad 53.'};
    const invalid:AllergyContext={...afterEdit,...allergyStatePatch(afterEdit,amox,'2026-12-12T11:00:00Z')!};
    expect(invalid.allergyReconciled).toBe('');
    const reverted={...invalid,caseText:text};
    const gate=allergyGate(reverted,amox);
    expect(gate.released).toBe(false);
    expect(gate.missing.join(' ')).toMatch(/conciliación explícita/);
    expect(allergyGate(confirmed,amox).evidence).not.toBe(allergyGate(afterEdit,amox).evidence);
    expect(allergyConfirmationPatch(reverted,amox,{reconciled:false,agent:'penicilinas',by:'Médico ficticio',now:'t',sourceRef:'Informe'})).toBeNull();
  });
  it('3 · conflicto positivo con selector Ninguna exige fuente prevalente además de la confirmación específica', () => {
    expect(allergyConfirmationPatch(ctx(),amox,{reconciled:true,agent:'penicilinas',by:'Médico ficticio',now:'t'})).toBeNull();
    const withSource=allergyConfirmationPatch(ctx(),amox,{reconciled:true,agent:'penicilinas',by:'Médico ficticio',now:'t',sourceRef:'Informe ficticio'});
    expect(withSource).not.toBeNull();
    expect(allergyGate({...ctx(),...withSource},amox).released).toBe(true);
    expect(allergyGate({...ctx(),...withSource,allergySourceRef:''},amox).released).toBe(false);
  });
  it('4 · tras editar se conserva el alcance selectivo: amoxicilina retenida, paracetamol independiente disponible', () => {
    const state:AllergyContext={...latchedAffected(),caseText:edited,allergy:'none'};
    const snapshotPlan=plan(edited,'amoxicillin',{support:'paracetamol',allergyLatched:'yes',allergyLatchSnapshot:String(state.allergyLatchSnapshot)});
    expect(anyHold(snapshotPlan,'amoxicillin')).toBe(true);
    expect(anyHold(snapshotPlan,'paracetamol')).toBe(false);
    expect(anyHold(snapshotPlan,'treatments')).toBe(false);
    expect(allergyGate(state,amox).targets).toEqual(['amoxicillin']);
  });
  it('revisión selectiva: con alergia afectada solo se retiene lo afectado; el resto sigue revisable', () => {
    const p=plan(text,'doxycycline');
    expect(anyHold(p,'doxycycline')).toBe(false);
  });
});
