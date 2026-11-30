import { describe, expect, it } from 'vitest';
import { detectAnswers, extractAnswer } from './fastAnswers';

const values = (kind: 'score' | 'formula', id: string, text: string) => extractAnswer({ kind, id }, text).values;
const amb = (kind: 'score' | 'formula', id: string, text: string) => extractAnswer({ kind, id }, text).ambiguities;

// Synthetic cases NOT used during FAST direct-answer implementation. Values/phrasing differ from existing tests.
describe('FAST direct answers - new synthetic validation', () => {
  it('GRACE 2.0: new synthetic case with arrest, no ST deviation, Killip I', () => {
    const out = values('score', 'grace-2', 'mujer 62 anos, FC 110, TA 95/60, creatinina 1.8 mg/dL, Killip I, parada cardiaca al ingreso, sin desviacion del ST, troponina elevada');
    expect(out).toEqual({ age: '62', heart_rate_bpm: '110', systolic_bp_mmHg: '95', diastolic_bp_mmHg: '60', creatinine_mg_dL: '1.8', killip_class: '1', cardiac_arrest_at_admission: 'true', st_segment_deviation: 'false', elevated_cardiac_biomarkers: 'true' });
    expect(detectAnswers('calcular GRACE 2.0 en ingreso')).toEqual([{ kind: 'score', id: 'grace-2' }]);
  });

  it('YEARS: new synthetic case, high D-dimer FEU, PE most likely', () => {
    const out = values('score', 'years-pe', 'YEARS: sin signos de TVP, sin hemoptisis, TEP como diagnostico mas probable, dimero D 1200 ng/mL FEU');
    expect(out.clinical_signs_dvt).toBe('false');
    expect(out.hemoptysis).toBe('false');
    expect(out.pe_most_likely).toBe('true');
    expect(out.d_dimer_ng_mL_feu).toBe('1200');
    expect(amb('score', 'years-pe', 'dimero D 1200 mg/L FEU').length).toBeGreaterThan(0);
  });

  it('Glasgow-Blatchford: new synthetic female case with syncope and hepatic disease', () => {
    const out = values('score', 'glasgow-blatchford', 'mujer, urea 12 mmol/L, hemoglobina 7.2 g/dL, TA 88/50, FC 120, sin melenas, sincope, hepatopatia, sin insuficiencia cardiaca');
    expect(out).toMatchObject({ sex: '"female"', urea_mmol_L: '12', hemoglobin_g_dL: '7.2', systolic_bp_mmHg: '88', pulse_bpm: '120', melena: 'false', syncope: 'true', hepatic_disease: 'true', heart_failure: 'false' });
  });

  it('NIHSS: new synthetic case with UN and explicit zeros', () => {
    const out = values('score', 'nihss', 'NIHSS: 1a 1, 1b 2, 1c 0, mirada 0, campos visuales 1, paresia facial 2, brazo izquierdo UN, brazo derecho 1, pierna izquierda 2, pierna derecha 0, ataxia 0, sensibilidad 2, lenguaje 0, disartria 2, extincion 1');
    expect(out['items.1a_loc']).toBe('1');
    expect(out['items.5a_left_arm']).toBe('"UN"');
    expect(out['items.10_dysarthria']).toBe('2');
    expect(out['items.11_extinction_inattention']).toBe('1');
  });

  it('SOFA: new synthetic respiratory/renal case', () => {
    const out = values('score', 'sofa', 'SOFA: PaFi 250, sin ventilacion mecanica, plaquetas 150 x10^9/L, bilirrubina 1.0 mg/dL, PAM 72 mmHg, Glasgow 14, creatinina 1.5 mg/dL');
    expect(out.pao2_fio2_mmHg).toBe('250');
    expect(out.respiratory_support).toBe('false');
    expect(out.platelets_10e3_uL).toBe('150');
    expect(out.gcs).toBe('14');
    expect(out.creatinine_mg_dL).toBe('1.5');
  });

  it('HEART: new synthetic moderate risk case', () => {
    const out = values('score', 'heart', 'moderately suspicious history, nonspecific repolarization, 55 years, 2 risk factors, troponin 1 x ULN');
    expect(out.history).toBe('"moderately_suspicious"');
    expect(out.ecg).toBe('"nonspecific_repolarization"');
    expect(out.age).toBe('55');
    expect(out.risk_factor_count).toBe('2');
    expect(out.troponin_multiple_uln).toBe('1');
  });

  it('Wells PE and PERC: new synthetic negative/positive mix', () => {
    const wells = values('score', 'wells-pe', 'FC 95, sin hemoptisis, signos clinicos de TVP, sin TVP previa, sin cancer activo, TEP mas probable que diagnostico alternativo');
    expect(wells).toMatchObject({ heart_rate_bpm: '95', hemoptysis: 'false', clinical_signs_dvt: 'true', previous_dvt_pe: 'false', active_cancer: 'false', pe_more_likely_than_alternative: 'true' });
    const perc = values('score', 'perc', '52 anos, FC 92, SpO2 95%, hemoptisis, sin estrógenos');
    expect(perc.age).toBe('52');
    expect(perc.heart_rate_bpm).toBe('92');
    expect(perc.hemoptysis).toBe('true');
    expect(perc.estrogen_use).toBe('false');
  });

  it('Formula answers: new synthetic renal, anion gap, P/F, QTc', () => {
    expect(values('formula', 'ckd-epi-2021', 'hombre 58 anos creatinina 1.4 mg/dL')).toEqual({ Scr: '1.4', age: '58', sex: '"male"' });
    expect(values('formula', 'anion-gap', 'anion gap: Na 138 mmol/L, Cl 104 mmol/L, HCO3 18 mmol/L')).toEqual({ Na: '138', Cl: '104', HCO3: '18' });
    expect(values('formula', 'pao2-fio2', 'PaO2 60 mmHg FiO2 0.8 gasometria arterial')).toEqual({ PaO2: '60', FiO2: '0.8', sample_type: '"arterial"' });
    expect(values('formula', 'qtc-bazett', 'QT 460 ms FC 88 lpm')).toEqual({ QT: '460', HR: '88' });
  });
});
