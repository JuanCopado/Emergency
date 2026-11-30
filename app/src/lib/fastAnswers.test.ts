import { describe, expect, it } from 'vitest';
import { detectAnswers, extractAnswer } from './fastAnswers';

const values = (kind: 'score' | 'formula', id: string, text: string) => extractAnswer({ kind, id }, text).values;
const amb = (kind: 'score' | 'formula', id: string, text: string) => extractAnswer({ kind, id }, text).ambiguities;

describe('formula reading with strict units', () => {
  it('reads the anion gap electrolytes in the four languages', () => {
    for (const text of ['hiato aniónico: Na 140 mmol/L, Cl 100 mmol/L, HCO3 20 mmol/L', 'hiato aniónico: sódio 140 mmol/L, cloro 100 mmol/L, bicarbonato 20 mmol/L',
      'anion gap: sodium 140 mmol/L, chloride 100 mmol/L, bicarbonate 20 mmol/L', '阴离子间隙：钠 140 mmol/L，氯 100 mmol/L，碳酸氢盐 20 mmol/L']) {
      expect(values('formula', 'anion-gap', text)).toEqual({ Na: '140', Cl: '100', HCO3: '20' });
    }
  });
  it('reports a missing or different unit and never converts', () => {
    expect(amb('formula', 'anion-gap', 'Na 140, Cl 100 mmol/L, HCO3 20 mEq/L')).toEqual(expect.arrayContaining([{ field: 'Na', reason: 'unit_missing' }, { field: 'HCO3', reason: 'unit_unsupported' }]));
    expect(values('formula', 'corrected-sodium-glucose', 'sodio 130 mmol/L glucosa 15 mmol/L')).toEqual({ Na: '130' });
    expect(amb('formula', 'corrected-sodium-glucose', 'sodio 130 mmol/L glucosa 15 mmol/L')).toContainEqual({ field: 'glucose', reason: 'unit_unsupported' });
    expect(values('formula', 'corrected-sodium-glucose', 'sodio 130 mmol/L glucosa 540 mg/dL')).toEqual({ Na: '130', glucose: '540' });
  });
  it('reads renal inputs: creatinine, age, weight and sex', () => {
    const text = 'varón de 70 años, 80 kg, creatinina 1,2 mg/dL';
    expect(values('formula', 'cockcroft-gault', text)).toEqual({ Scr: '1.2', age: '70', weight_kg: '80', sex: '"male"' });
    expect(values('formula', 'ckd-epi-2021', 'mujer de 64 años creatinina 0.9 mg/dL')).toEqual({ Scr: '0.9', age: '64', sex: '"female"' });
    expect(values('formula', 'ckd-epi-2021', 'woman, 64 years, creatinine 0.9 mg/dL')).toEqual({ Scr: '0.9', age: '64', sex: '"female"' });
    expect(values('formula', 'cockcroft-gault', '男性，70岁，80公斤，肌酐 1.2 mg/dL')).toMatchObject({ sex: '"male"', age: '70', weight_kg: '80' });
  });
  it('keeps FiO2 as a fraction and the QT in ms with a rate', () => {
    expect(values('formula', 'pao2-fio2', 'PaO2 80 mmHg FiO2 0,4 gasometría arterial')).toEqual({ PaO2: '80', FiO2: '0.4', sample_type: '"arterial"' });
    expect(amb('formula', 'pao2-fio2', 'PaO2 80 mmHg FiO2 40%')).toContainEqual({ field: 'FiO2', reason: 'unit_unsupported' });
    expect(amb('formula', 'pao2-fio2', 'PaO2 80 mmHg FiO2 40')).toContainEqual({ field: 'FiO2', reason: 'out_of_range' });
    expect(values('formula', 'qtc-bazett', 'QT 400 ms FC 75 lpm')).toEqual({ QT: '400', HR: '75' });
    expect(values('formula', 'qtc-bazett', 'QTc 480 ms')).toEqual({});
  });
  it('does not take a blood pressure phrase for an arterial sample and flags ionised calcium', () => {
    expect(values('formula', 'winter-pco2', 'bicarbonato 10 mmol/L, presión arterial 120/80')).toEqual({ HCO3: '10' });
    expect(amb('formula', 'corrected-calcium', 'calcio iónico 1,1 mmol/L calcio 8 mg/dL albúmina 2 g/dL')).toContainEqual({ field: 'Ca', reason: 'ionized_calcium' });
  });
});

describe('score reading beyond NEWS2, CURB-65 and Glasgow', () => {
  it('reads SOFA inputs with their units and never fills the unwritten ones', () => {
    const out = values('score', 'sofa', 'SOFA: PaFi 180, ventilación mecánica, plaquetas 90 x10^9/L, bilirrubina 2,4 mg/dL, PAM 60 mmHg, noradrenalina 0,2 mcg/kg/min, Glasgow 12, creatinina 2,1 mg/dL');
    expect(out).toEqual({ pao2_fio2_mmHg: '180', respiratory_support: 'true', platelets_10e3_uL: '90', bilirubin_mg_dL: '2.4', map_mmHg: '60', 'vasoactive_mcg_kg_min.norepinephrine': '0.2', gcs: '12', creatinine_mg_dL: '2.1' });
    expect(amb('score', 'sofa', 'plaquetas 90')).toContainEqual({ field: 'platelets_10e3_uL', reason: 'unit_missing' });
    expect(values('score', 'sofa', 'sin ventilación mecánica')).toEqual({ respiratory_support: 'false' });
  });
  it('reads Wells and PERC findings: present is yes, negated is no, silent is unknown', () => {
    expect(values('score', 'wells-pe', 'FC 110, hemoptisis, sin signos de TVP, TVP previa, cáncer activo')).toEqual({ heart_rate_bpm: '110', hemoptysis: 'true', clinical_signs_dvt: 'false', previous_dvt_pe: 'true', active_cancer: 'true' });
    expect(values('score', 'wells-pe', 'sin hemoptisis').pe_more_likely_than_alternative).toBeUndefined();
    expect(values('score', 'perc', '45 años, FC 88, SpO2 97%, sin hemoptisis, sin estrógenos')).toEqual({ age: '45', heart_rate_bpm: '88', spo2_percent: '97', hemoptysis: 'false', estrogen_use: 'false' });
    expect(values('score', 'wells-dvt', 'cáncer activo, edema con fóvea, sin venas colaterales superficiales')).toEqual({ active_cancer: 'true', pitting_edema_symptomatic_leg: 'true', collateral_superficial_nonvaricose_veins: 'false' });
  });
  it('reads HEART qualitative and numeric findings in English', () => {
    expect(values('score', 'heart', 'highly suspicious history, ECG normal, 68 years, 3 risk factors, troponin 2 x ULN, known atherosclerotic disease'))
      .toEqual({ history: '"highly_suspicious"', ecg: '"normal"', age: '68', risk_factor_count: '3', troponin_multiple_uln: '2', known_atherosclerotic_disease: 'true' });
  });
});

describe('detecting what to answer', () => {
  it('detects by name, natural wording and unmistakable data', () => {
    expect(detectAnswers('calcular SOFA')).toEqual([{ kind: 'score', id: 'sofa' }]);
    expect(detectAnswers('sofa 2')).toEqual([{ kind: 'score', id: 'sofa-2' }]);
    expect(detectAnswers('probabilidad de TEP con Wells')).toEqual([{ kind: 'score', id: 'wells-pe' }]);
    expect(detectAnswers('Wells').map(r => r.id)).toEqual(['wells-pe', 'wells-dvt']);
    expect(detectAnswers('Wells TVP').map(r => r.id)).toEqual(['wells-dvt']);
    expect(detectAnswers('PERC')).toEqual([{ kind: 'score', id: 'perc' }]);
    expect(detectAnswers('función renal: varón de 70 años, 80 kg, creatinina 1,2 mg/dL').map(r => r.id)).toEqual(['cockcroft-gault', 'ckd-epi-2021']);
    expect(detectAnswers('Cockcroft 70 años').map(r => r.id)).toEqual(['cockcroft-gault']);
    expect(detectAnswers('QTc Bazett QT 400 FC 75').map(r => r.id)).toEqual(['qtc-bazett']);
    expect(detectAnswers('QT corregido').map(r => r.id)).toEqual(['qtc-bazett', 'qtc-fridericia']);
    expect(detectAnswers('Na 140 mmol/L Cl 100 mmol/L HCO3 20 mmol/L')).toEqual([{ kind: 'formula', id: 'anion-gap' }]);
    expect(detectAnswers('hiato aniónico corregido por albúmina').map(r => r.id)).toEqual(['albumin-corrected-anion-gap']);
  });
  it('detects nothing for unrelated, negated or partial text and caps the list', () => {
    expect(detectAnswers('perfusión de noradrenalina 70 kg')).toEqual([]);
    expect(detectAnswers('no calcular cockcroft')).toEqual([]);
    expect(detectAnswers('Na 140 mmol/L')).toEqual([]);
    expect(detectAnswers('news2 curb65 glasgow sofa perc').length).toBe(3);
  });
});
