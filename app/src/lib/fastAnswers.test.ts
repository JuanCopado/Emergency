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

describe('bedside formulas, CaO2 and blood-gas intent', () => {
  it('reads each bedside formula with strict units in the four languages', () => {
    expect(values('formula', 'map', 'presión arterial media: TA 120/80')).toEqual({ SBP: '120', DBP: '80' });
    expect(values('formula', 'shock-index-formula', 'índice de shock: FC 110 lpm, TA 90/60')).toEqual({ HR: '110', SBP: '90', DBP: '60' });
    expect(values('formula', 'spo2-fio2', 'SpO2/FiO2: SpO2 94 %, FiO2 0,4')).toEqual({ SpO2: '94', FiO2: '0.4' });
    expect(values('formula', 'bmi', 'IMC: 80 kg, talla 1,75 m')).toEqual({ weight_kg: '80', height_m: '1.75' });
    expect(amb('formula', 'bmi', 'IMC: 80 kg, talla 175 cm')).toContainEqual({ field: 'height_m', reason: 'unit_unsupported' });
    expect(values('formula', 'ibw-devine', 'ideal body weight: male, height 175 cm')).toEqual({ height_cm: '175', sex: '"male"' });
    expect(values('formula', 'bsa-mosteller', 'superfície corporal: 80 kg, altura 175 cm')).toEqual({ height_cm: '175', weight_kg: '80' });
    expect(values('formula', 'bsa-mosteller', '体表面积：80公斤，身高 175 cm')).toEqual({ height_cm: '175', weight_kg: '80' });
    expect(values('formula', 'cao2', 'CaO2: hemoglobina 14 g/dL, SaO2 98 %, PaO2 95 mmHg, gasometría arterial')).toEqual({ Hb: '14', SaO2: '98', PaO2: '95', sample_type: '"arterial"' });
    expect(amb('formula', 'cao2', 'hemoglobina 14 g/dL, SaO2 0,98, PaO2 95 mmHg')).toContainEqual({ field: 'SaO2', reason: 'unit_missing' });
  });
  it('offers the blood-gas formulas whose inputs are all written, and only those', () => {
    const ids = (text: string) => detectAnswers(text).map(r => r.id);
    expect(ids('gasometría arterial: HCO3 14 mmol/L, PaO2 80 mmHg, FiO2 0,4')).toEqual(['winter-pco2', 'pao2-fio2']);
    expect(ids('acidosis metabólica: Na 140 mmol/L, Cl 108 mmol/L, HCO3 14 mmol/L')).toEqual(['anion-gap', 'winter-pco2']);
    expect(ids('blood gas: Hb 14 g/dL, SaO2 98 %, PaO2 95 mmHg')).toEqual(['cao2']);
    expect(ids('gasometría sin valores')).toEqual([]);
    expect(ids('SOFA: PAM 60 mmHg, PaFi 180')).toEqual(['sofa']);
    expect(ids('presión arterial media TA 120/80')).toEqual([{ kind: 'formula', id: 'map' }].map(r => r.id));
  });
});

describe('GRACE, YEARS, Glasgow-Blatchford and NIHSS reading', () => {
  it('reads GRACE inputs, Killip in roman or Arabic and explicit negations', () => {
    expect(values('score', 'grace-2', '70 años, FC 90, TA 130/80, creatinina 1,1 mg/dL, Killip II, sin parada cardíaca al ingreso, desviación del ST, troponina elevada'))
      .toEqual({ age: '70', heart_rate_bpm: '90', systolic_bp_mmHg: '130', diastolic_bp_mmHg: '80', creatinine_mg_dL: '1.1', killip_class: '2', cardiac_arrest_at_admission: 'false', st_segment_deviation: 'true', elevated_cardiac_biomarkers: 'true' });
    expect(values('score', 'grace-2', 'Killip 3, troponina negativa')).toEqual({ killip_class: '3', elevated_cardiac_biomarkers: 'false' });
    expect(values('score', 'grace-2', 'sin elevación del ST').st_segment_deviation).toBe('false');
    expect(amb('score', 'grace-2', 'Killip V creatinina 1,1')).toContainEqual({ field: 'creatinine_mg_dL', reason: 'unit_missing' });
    expect(values('score', 'grace-2', 'Killip V').killip_class).toBeUndefined();
  });
  it('reads YEARS with the D-dimer only in ng/mL FEU and never converts DDU or other units', () => {
    expect(values('score', 'years-pe', 'YEARS: sin signos de TVP, hemoptisis, TEP como diagnóstico más probable, dímero D 450 ng/mL FEU'))
      .toEqual({ clinical_signs_dvt: 'false', hemoptysis: 'true', pe_most_likely: 'true', d_dimer_ng_mL_feu: '450' });
    expect(values('score', 'years-pe', 'YEARS: sem sinais de TVP, hemoptise, TEP como diagnóstico mais provável, dímero D 450 ng/mL FEU')).toEqual({ clinical_signs_dvt: 'false', hemoptysis: 'true', pe_most_likely: 'true', d_dimer_ng_mL_feu: '450' });
    for (const text of ['dímero D 450 ng/mL', 'dímero D 450 ng/mL DDU', 'dímero D 0,45 µg/mL', 'dímero D 450']) {
      expect(values('score', 'years-pe', text).d_dimer_ng_mL_feu).toBeUndefined();
      expect(amb('score', 'years-pe', text).length).toBeGreaterThan(0);
    }
  });
  it('reads Glasgow-Blatchford: urea in mmol/L, BUN apart, sex, pressure and findings', () => {
    expect(values('score', 'glasgow-blatchford', 'urea 10 mmol/L, hemoglobina 9 g/dL, varón, TA 95/60, FC 110, melenas, sin síncope, sin hepatopatía, sin insuficiencia cardíaca'))
      .toEqual({ urea_mmol_L: '10', hemoglobin_g_dL: '9', sex: '"male"', systolic_bp_mmHg: '95', diastolic_bp_mmHg: '60', pulse_bpm: '110', melena: 'true', syncope: 'false', hepatic_disease: 'false', heart_failure: 'false' });
    expect(amb('score', 'glasgow-blatchford', 'urea 48 mg/dL')).toContainEqual({ field: 'urea_mmol_L', reason: 'unit_unsupported' });
    expect(values('score', 'glasgow-blatchford', 'BUN 20 mg/dL').bun_mg_dL).toBe('20');
    expect(values('score', 'glasgow-blatchford', 'upper GI bleed, male, hemoglobin 8.5 g/dL, BP 100/60, HR 105, melaena')).toMatchObject({ sex: '"male"', hemoglobin_g_dL: '8.5', systolic_bp_mmHg: '100', pulse_bpm: '105', melena: 'true' });
  });
  it('reads NIHSS items by name or code, UN, and absence as zero only where absence means zero', () => {
    const out = values('score', 'nihss', 'NIHSS: 1a 0, 1b 1, 1c 0, mirada 1, campos visuales 2, paresia facial 1, brazo izquierdo 0, brazo derecho 3, pierna izquierda 0, pierna derecha 2, ataxia 0, sensibilidad 1, lenguaje 1, disartria 1, extinción 0');
    expect(out).toEqual({ 'items.1a_loc': '0', 'items.1b_loc_questions': '1', 'items.1c_loc_commands': '0', 'items.2_best_gaze': '1', 'items.3_visual': '2', 'items.4_facial_palsy': '1', 'items.5a_left_arm': '0', 'items.5b_right_arm': '3', 'items.6a_left_leg': '0', 'items.6b_right_leg': '2', 'items.7_limb_ataxia': '0', 'items.8_sensory': '1', 'items.9_best_language': '1', 'items.10_dysarthria': '1', 'items.11_extinction_inattention': '0' });
    expect(values('score', 'nihss', 'sin disartria, sin ataxia')).toEqual({ 'items.10_dysarthria': '0', 'items.7_limb_ataxia': '0' });
    expect(values('score', 'nihss', 'sin debilidad en el brazo izquierdo')).toEqual({});
    expect(values('score', 'nihss', 'brazo derecho UN')['items.5b_right_arm']).toBe('"UN"');
    expect(amb('score', 'nihss', 'brazo derecho 7')).toContainEqual({ field: 'items.5b_right_arm', reason: 'out_of_range' });
    expect(values('score', 'nihss', 'right arm 2, left leg 1, dysarthria 0')).toMatchObject({ 'items.5b_right_arm': '2', 'items.6a_left_leg': '1', 'items.10_dysarthria': '0' });
    expect(values('score', 'nihss', '右上肢 2，左下肢 1，构音障碍 0')).toMatchObject({ 'items.5b_right_arm': '2', 'items.6a_left_leg': '1', 'items.10_dysarthria': '0' });
  });
  it('detects them by name or natural wording without taking an age for YEARS or Blatchford for Glasgow', () => {
    expect(detectAnswers('GRACE 70 años')).toEqual([{ kind: 'score', id: 'grace-2' }]);
    expect(detectAnswers('hemorragia digestiva alta').map(r => r.id)).toEqual(['glasgow-blatchford']);
    expect(detectAnswers('Glasgow-Blatchford').map(r => r.id)).toEqual(['glasgow-blatchford']);
    expect(detectAnswers('Glasgow-Blatchford y GCS 14').map(r => r.id)).toEqual(['glasgow-coma', 'glasgow-blatchford']);
    expect(detectAnswers('NIHSS nivel de consciencia 0').map(r => r.id)).toEqual(['nihss']);
    expect(detectAnswers('algoritmo YEARS').map(r => r.id)).toEqual(['years-pe']);
    expect(detectAnswers('YEARS: hemoptisis').map(r => r.id)).toEqual(['years-pe']);
    expect(detectAnswers('72 years: dolor torácico')).toEqual([]);
    expect(detectAnswers('paciente de 72 years old')).toEqual([]);
    expect(detectAnswers('72 años con dolor').map(r => r.id)).not.toContain('years-pe');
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
