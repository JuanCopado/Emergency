import {describe, expect, it} from 'vitest';
import {emptyFourContext, fourSources, verifiedFourPlan, type FourContext} from '../treatment-plans/verifiedFourPlan';
import {bradyGuide, bradyReferenceSnapshot} from '../treatment-plans/bradyReference';
import {planDescriptor, referenceDocument} from '../treatment-plans/planDocument';

/**
 * BRA-01 a BRA-10 (27/12/2026; clinical/qa/BRADICARDIA_COTEJO_20261227.md).
 * Aceptación del propietario el 27/12/2026. Nada activado: runtimeAllowed sigue en false.
 */
const base:FourContext={...emptyFourContext,caseText:'CASO SINTÉTICO: bradicardia sintomática',weight:'70',sbp:'90',spo2:'96',
  allergy:'none',scope:'standard',respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,
  framework:'erc',branch:'unstable',advancedBlock:'no',denervated:'no',asystoleRisk:'no',bradyCause:'unknown',atropineGiven:'0',secondary:'none'};
const plan=(patch:Partial<FourContext>={})=>verifiedFourPlan('bradicardia',{...base,...patch});
const line=(p:ReturnType<typeof plan>,id:string)=>p.lines.find(l=>l.id===id);
const text=(p:ReturnType<typeof plan>)=>[...p.warnings,...p.initial,...p.monitoring,...p.destination].join(' ');

describe('BRA-01 · trasplante cardiaco y lesión medular',()=>{
  it('excluye la atropina y ofrece la aminofilina de la guía, con su disponibilidad real',()=>{
    const p=plan({denervated:'yes'});
    const amino=line(p,'aminophylline')!;
    expect(amino.dose).toBe('100–200 mg en inyección intravenosa lenta');
    expect(amino.route).toBe('IV lenta');
    expect(amino.administration).toContain('NO COMERCIALIZADO');
    expect(amino.timing).toContain('no imprime intervalo ni máximo');
    expect(p.blocks.some(b=>b.exclusion==='NO INDICADO'&&b.targets.includes('atropine'))).toBe(true);
    expect(p.blocks.filter(b=>b.targets.includes('atropine')).map(b=>b.reason).join(' ')).toContain('denervado');
    expect(text(p)).toContain('Trasplante cardiaco o lesión medular declarados');
  });
  it('no propone aminofilina sin denervación declarada y bloquea mientras el dato falta',()=>{
    expect(line(plan(),'aminophylline')).toBeUndefined();
    const p=plan({denervated:''});
    expect(line(p,'aminophylline')).toBeUndefined();
    expect(p.missing.join(' ')).toContain('trasplante cardiaco o lesión medular');
  });
  it('separa la denervación del bloqueo de alto grado: cada motivo tiene su texto',()=>{
    expect(text(plan({advancedBlock:'yes'}))).toContain('Bloqueo de alto grado con QRS ancho');
    expect(text(plan({advancedBlock:'yes'}))).not.toContain('Trasplante cardiaco o lesión medular declarados');
  });
});

describe('BRA-02 · causa por betabloqueante o antagonista del calcio',()=>{
  it('ofrece glucagón con las dos pautas por fuente y el aviso de uso fuera de ficha',()=>{
    const g=line(plan({bradyCause:'betaCcb'}),'glucagon')!;
    expect(g.dose).toContain('3–10 mg');
    expect(g.timing).toContain('2–5 mg/h');
    expect(g.timing).toContain('ACC/AHA/HRS2018');
    expect(g.timing).toContain('insulina a dosis altas 1 unidad/kg');
    expect(g.administration).toContain('FUERA DE FICHA');
    expect(g.administration).toContain('3 a 10 viales');
    expect(text(plan({bradyCause:'betaCcb'}))).toContain('protocolo toxicológico');
  });
  it('no propone glucagón sin esa causa y bloquea mientras la causa no se declara',()=>{
    expect(line(plan(),'glucagon')).toBeUndefined();
    expect(line(plan({bradyCause:'other'}),'glucagon')).toBeUndefined();
    expect(plan({bradyCause:''}).missing.join(' ')).toContain('betabloqueante o un antagonista del calcio');
  });
});

describe('BRA-03 · riesgo de asistolia',()=>{
  it('exige declararlo y reproduce los cuatro criterios',()=>{
    expect(plan({asystoleRisk:''}).missing.join(' ')).toContain('pausa ventricular de más de 3 segundos');
    const p=plan({asystoleRisk:'yes'});
    expect(text(p)).toContain('Riesgo de asistolia declarado');
    expect(text(p)).toContain('Mobitz II');
    expect(text(p)).toContain('NO retira esta valoración');
  });
  it('también se declara en la rama sin signos adversos',()=>{
    const p=plan({branch:'stable',asystoleRisk:'yes'});
    expect(p.lines).toEqual([]);
    expect(text(p)).toContain('Riesgo de asistolia declarado');
  });
});

describe('BRA-04 · percusión precordial y ondas P',()=>{
  it('aparecen en la rama con compromiso, con la eficacia no establecida',()=>{
    const t=text(plan());
    expect(t).toContain('50–70 por minuto');
    expect(t).toContain('eficacia NO establecida');
    expect(t).toContain('ondas P');
    expect(t).toContain('la asistolia sin ondas P no se estimula');
  });
  it('no se ofrecen como paso de la bradicardia sin signos adversos',()=>{
    expect(text(plan({branch:'stable'}))).not.toContain('50–70 por minuto');
  });
});

describe('BRA-05 · atropina: discrepancia con la ficha española',()=>{
  it('la guía visible muestra 0,5 mg de la ficha frente a 1 mg del algoritmo AHA, sin elegir una',()=>{
    const a=bradyGuide.find(x=>x.id==='brady-ref-atropine-es')!;
    expect(a.detail).toContain('0,5 mg IV');
    expect(a.detail).toContain('NO recoge 1 mg como dosis inicial');
    expect(a.detail).toContain('no debe retrasar la colocación de un marcapasos externo');
    expect(a.detail).toContain('no son pertinentes en una urgencia potencialmente mortal');
    expect(a.detail).toContain('Serra Pámies');
  });
  it('las dosis del motor no cambian: 0,5 mg en ERC y 1 mg en AHA',()=>{
    expect(line(plan(),'atropine')?.dose).toContain('0.5 mg');
    expect(line(plan({framework:'aha'}),'atropine')?.dose).toContain('1 mg');
    expect(line(plan(),'atropine')?.timing).toContain('máximo acumulado3 mg');
  });
});

describe('BRA-06 y BRA-07 · isoprenalina',()=>{
  it('conserva la dosis fija de la guía y añade la pauta por peso de la ficha vigente',()=>{
    const iso=line(plan({secondary:'isoprenaline',ischaemia:'no'}),'isoprenaline')!;
    expect(iso.dose).toContain('dosis fija');
    expect(iso.dose).not.toContain('nunca por kg');
    expect(iso.administration).toContain('0,01 microgramos/kg/min');
    expect(iso.administration).toContain('máximo de 0,15');
    expect(iso.administration).toContain('4 microgramos/mL');
    expect(iso.administration).toContain('50–60 latidos por minuto');
    expect(iso.sources).toContain('isoprenalinaEs');
  });
  it('declara la contraindicación de administrarla junto con adrenalina',()=>{
    const iso=line(plan({secondary:'isoprenaline',ischaemia:'no'}),'isoprenaline')!;
    expect(iso.condition).toContain('NO administrar junto con adrenalina');
    expect(iso.condition).toContain('alternarlos cada4 h');
    expect(bradyGuide.find(x=>x.id==='brady-ref-isoprenaline-contra')?.status).toBe('CONTRAINDICADO');
  });
  it('mantiene el bloqueo por isquemia activa',()=>{
    expect(plan({secondary:'isoprenaline',ischaemia:'yes'}).missing.join(' ')).toContain('isquemia');
  });
});

describe('BRA-08 · adrenalina y dopamina: indicación de la ficha española',()=>{
  it('la adrenalina avisa de que es uso fuera de ficha y no se combina con isoprenalina',()=>{
    const a=line(plan({secondary:'adrenaline'}),'brady-adrenaline')!;
    expect(a.dose).toContain('2–10 microgramos/min');
    expect(a.administration).toContain('FUERA DE FICHA');
    expect(a.condition).toContain('No combinar con isoprenalina');
    expect(a.sources).toContain('adrenalinaEs');
  });
  it('la dopamina conserva su rango y añade los límites de la ficha',()=>{
    const d=line(plan({framework:'aha',secondary:'dopamine'}),'dopamine')!;
    expect(d.dose).toBe('5–20 microgramos/kg/min');
    expect(d.administration).toContain('2,5 a 50 microgramos/kg/min');
    expect(d.administration).toContain('sin datos de seguridad ni eficacia en pediatría');
    expect(d.sources).toContain('dopaminaEs');
  });
});

describe('BRA-09 y BRA-10 · captura y destino',()=>{
  it('el aviso de captura usa un medio objetivo y no prescribe parámetros eléctricos',()=>{
    const t=text(plan());
    expect(t).toContain('captura MECÁNICA');
    expect(t).toContain('solo 4 (15 %)');
    expect(t).toMatch(/NO se prescribe intensidad, anchura de pulso, frecuencia ni posición/);
  });
  it('el destino inestable nombra la estimulación transvenosa temprana y el reinicio de la RCP',()=>{
    const d=plan().destination.join(' ');
    expect(d).toContain('transvenosa temprana');
    expect(d).toContain('ESC2021 I/C');
    expect(d).toContain('reiniciar la RCP');
  });
});

describe('guía de consulta y documento de referencia',()=>{
  it('la guía es visible sin rellenar el formulario y todas sus fuentes existen',()=>{
    expect(bradyGuide.length).toBeGreaterThanOrEqual(10);
    expect(new Set(bradyGuide.map(a=>a.id)).size).toBe(bradyGuide.length);
    for(const id of bradyReferenceSnapshot.sourceIds)expect(fourSources).toHaveProperty(id);
  });
  it('el documento de referencia incorpora la guía sin inventar la dosis de atropina',()=>{
    const d=referenceDocument(planDescriptor('four','bradicardia','Bradicardia'));
    expect(d.decisions.map(x=>x.title)).toEqual(expect.arrayContaining(['Riesgo de asistolia · criterios','Trasplante cardiaco y lesión medular · aminofilina']));
    expect(d.treatments.some(t=>t.id==='atropine')).toBe(false);
    expect(d.treatments.map(t=>t.id)).toEqual(expect.arrayContaining(['aminophylline','glucagon']));
  });
  it('el plan sigue sin autorización de ejecución',()=>{
    expect(plan().runtimeAllowed).toBe(false);
  });
});
