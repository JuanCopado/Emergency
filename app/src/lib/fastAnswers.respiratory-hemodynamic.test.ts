import { describe, expect, it } from 'vitest';
import { detectAnswers, extractAnswer } from './fastAnswers';

const values = (id: string, text: string) => extractAnswer({ kind: 'formula', id }, text).values;
const amb = (id: string, text: string) => extractAnswer({ kind: 'formula', id }, text).ambiguities;
const ids = (text: string) => detectAnswers(text).filter(ref => ref.kind === 'formula').map(ref => ref.id);

describe('respiratory and haemodynamic direct formulas', () => {
  it('reads ROX in the four languages', () => {
    expect(values('rox', 'índice ROX: SpO2 94 %, FiO2 0,4, FR 22 rpm')).toEqual({ SpO2: '94', FiO2: '0.4', RR: '22' });
    expect(values('rox', 'índice ROX: SpO2 94 %, FiO2 0,4, frequência respiratória 22 /min')).toEqual({ SpO2: '94', FiO2: '0.4', RR: '22' });
    expect(values('rox', 'ROX index: SpO2 94 %, FiO2 0.4, respiratory rate 22 /min')).toEqual({ SpO2: '94', FiO2: '0.4', RR: '22' });
    expect(values('rox', 'ROX指数：血氧饱和度 94 %，吸入氧浓度 0.4，呼吸频率 22')).toEqual({ SpO2: '94', FiO2: '0.4', RR: '22' });
  });
  it('never reads a percentage FiO2 as a fraction', () => {
    expect(values('rox', 'ROX: SpO2 94 %, FiO2 40 %, FR 22')).not.toHaveProperty('FiO2');
  });
  it('reads ventilator values with their unit and refuses millilitres for the litre contract', () => {
    expect(values('static-compliance', 'compliance estática: VT 450 mL, Pplat 22 cmH2O, PEEP 8 cmH2O')).toEqual({ VT_mL: '450', Pplat: '22', PEEP: '8' });
    expect(values('driving-pressure', 'driving pressure: plateau pressure 22 cmH2O, PEEP 8 cmH2O')).toEqual({ Pplat: '22', PEEP: '8' });
    expect(values('minute-ventilation', 'ventilación minuto: volumen corriente 0,5 L, FR 14')).toEqual({ VT_L: '0.5', RR: '14' });
    expect(amb('minute-ventilation', 'ventilación minuto: volumen corriente 500 mL, FR 14')).toContainEqual({ field: 'VT_L', reason: 'unit_unsupported' });
  });
  it('reads haemodynamic values', () => {
    expect(values('svr', 'resistencia vascular sistémica: PAM 70 mmHg, PVC 5 mmHg, gasto cardíaco 5 L/min')).toEqual({ MAP: '70', CVP: '5', CO_L_min: '5' });
    expect(values('cardiac-index', 'índice cardíaco: gasto cardíaco 5 L/min, superficie corporal 1,9 m2')).toEqual({ CO_L_min: '5', BSA_m2: '1.9' });
    expect(values('do2', 'DO2: gasto cardíaco 5 L/min, CaO2 20 mL/dL')).toEqual({ CO_L_min: '5', CaO2_mL_dL: '20' });
    expect(values('alveolar-o2', 'oxígeno alveolar: FiO2 0,21, PaCO2 40 mmHg')).toEqual({ FiO2: '0.21', PaCO2: '40' });
    expect(values('modified-shock-index-formula', 'índice de shock modificado: FC 110, PAM 65 mmHg')).toEqual({ HR: '110', MAP: '65' });
  });
  it('detects each by name in the four languages without confusing close names', () => {
    expect(ids('índice de shock modificado FC 110 PAM 65 mmHg')).toEqual(['modified-shock-index-formula']);
    expect(ids('indice de shock FC 110, PAS 90/60')).toEqual(['shock-index-formula']);
    expect(ids('resistência vascular sistêmica PAM 70 PVC 5 débito cardíaco 5 L/min')).toEqual(['svr']);
    expect(ids('resistencia vascular sistemica PAM 70 PVC 5 gasto cardiaco 5 L/min')).toEqual(['svr']);
    expect(ids('static compliance VT 450 mL Pplat 22 cmH2O PEEP 8 cmH2O')).toEqual(['static-compliance']);
    expect(ids('驱动压 平台压 22 cmH2O PEEP 8 cmH2O')).toEqual(['driving-pressure']);
    expect(ids('gradiente alveolo-arterial PaO2 80 PaCO2 40 FiO2 0,21')).toEqual(['aa-gradient']);
  });
  it('does not take a negated request as a request', () => {
    expect(ids('no necesito el índice ROX')).toEqual([]);
  });
});
