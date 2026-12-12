// C47 acta de Juan, decisión F: alergia en el texto del caso frente a «sin alergia» en el selector (plan independiente). Datos ficticios.
import {describe, expect, it} from 'vitest';
import {emptyFrequentContext,verifiedFrequentPlan} from './verifiedFrequentPlan';
import {allergyFingerprint,allergyReleased,caseAllergyHold} from './caseAllergyContradiction';

const base='CASO SINTÉTICO · varón 52 a, NAC lóbulo inferior derecho, PA 124/76, SpO2 96 %, peso 78 kg, ClCr 95 mL/min.';
const plan=(caseText:string,option:'amoxicillin'|'doxycycline',extra:Record<string,string|boolean>={})=>verifiedFrequentPlan('nac-no-grave',{...emptyFrequentContext,caseText,age:'52',weight:'78',crcl:'95',
  scope:'standard',allergy:'none',redFlags:'no',reviewed:true,products:true,criteria:true,option,support:'none',...extra} as never);
const held=(p:ReturnType<typeof plan>,id:string)=>p.blocks.some(block=>block.reason.startsWith('Alergia escrita en el caso')&&(block.targets.includes(id)||block.targets.includes('*')));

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

describe('F · revalidación: tres condiciones, cualquier cambio invalida', () => {
  const hold=caseAllergyHold('Alergia a penicilina.',[{id:'amoxicillin',name:'Amoxicilina',dose:'500 mg',route:'VO',timing:'cada 8 h'}]);
  const fp=allergyFingerprint('Alergia a penicilina.','none',hold.affected);
  const ok={sourceReconciled:true,medicalConfirmation:{by:'Médico ficticio',at:'2026-12-11T10:00',fingerprint:fp},fingerprint:fp};
  it('con las tres condiciones y huella vigente se libera', () => {
    expect(allergyReleased(hold,ok,'Alergia a penicilina.','none')).toBe(true);
  });
  it('falta conciliación de fuente, confirmación médica o ambas: sigue retenido', () => {
    expect(allergyReleased(hold,{...ok,sourceReconciled:false},'Alergia a penicilina.','none')).toBe(false);
    expect(allergyReleased(hold,{...ok,medicalConfirmation:null},'Alergia a penicilina.','none')).toBe(false);
    expect(allergyReleased(hold,undefined,'Alergia a penicilina.','none')).toBe(false);
  });
  it('un cambio en el texto o en el selector invalida la aprobación previa', () => {
    expect(allergyReleased(hold,ok,'Alergia a penicilina y sulfamidas.','none')).toBe(false);
    expect(allergyReleased(hold,ok,'Alergia a penicilina.','present')).toBe(false);
  });
  it('integrado en el plan: confirmación vigente libera el afectado; huella obsoleta lo retiene', () => {
    const text=base+' Alergia a penicilina (exantema).';
    const live=caseAllergyHold(text,[{id:'amoxicillin',name:'Amoxicilina',dose:'500 mg',route:'Oral',timing:'Cada8 h5 días; revisar respuesta/sensibilidad.'}]);
    const good=allergyFingerprint(text,'none',live.affected);
    const released=plan(text,'amoxicillin',{allergyReconciled:'yes',allergyConfirmBy:'Médico ficticio',allergyConfirmAt:'2026-12-11T10:00',allergyConfirmFp:good});
    expect(released.blocks.some(block=>block.reason.startsWith('Alergia escrita en el caso'))).toBe(false);
    const stale=plan(text+' Edad 53.','amoxicillin',{allergyReconciled:'yes',allergyConfirmBy:'Médico ficticio',allergyConfirmAt:'2026-12-11T10:00',allergyConfirmFp:good});
    expect(held(stale,'amoxicillin')).toBe(true);
  });
});
