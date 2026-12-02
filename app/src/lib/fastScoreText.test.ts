import { describe, expect, it } from 'vitest';
import { detectAnswerScores, extractParams } from './fastScoreText';

describe('NEWS2 reading', () => {
  it('reads each value with its unit from Spanish clinical text', () => {
    const out = extractParams('news2', 'FR 22, saturación 93% con aire ambiente, TA 105/70, FC 110, temperatura 38,5 ºC, alerta');
    expect(out.values).toMatchObject({ respiratory_rate: '22', spo2_percent: '93', supplemental_oxygen: 'false', systolic_bp_mmHg: '105', pulse_bpm: '110', temperature_c: '38.5', consciousness: '"alert"' });
    expect(out.values['spo2_scale']).toBeUndefined();
  });
  it('reads English, Portuguese and Chinese', () => {
    expect(extractParams('news2', 'RR 24, SpO2 90% on oxygen, BP 95/60, HR 120, temp 39.0 C, responds to voice').values)
      .toMatchObject({ respiratory_rate: '24', spo2_percent: '90', supplemental_oxygen: 'true', systolic_bp_mmHg: '95', pulse_bpm: '120', temperature_c: '39', consciousness: '"voice"' });
    expect(extractParams('news2', 'FR 18, saturação 97%, PA 120/80, FC 72, temperatura 36,8 °C, ar ambiente').values)
      .toMatchObject({ respiratory_rate: '18', spo2_percent: '97', pulse_bpm: '72', temperature_c: '36.8', supplemental_oxygen: 'false' });
    expect(extractParams('news2', '呼吸频率 20，血氧饱和度 94%，血压 110/70，心率 88，体温 37.2°C，吸氧').values)
      .toMatchObject({ respiratory_rate: '20', spo2_percent: '94', systolic_bp_mmHg: '110', pulse_bpm: '88', temperature_c: '37.2', supplemental_oxygen: 'true' });
  });
  it('never fills what is absent, negated or conflicting, and never converts units', () => {
    const out = extractParams('news2', 'FR 22, FR 28, sin oxígeno suplementario, temperatura 101 °F, confusión');
    expect(out.values['respiratory_rate']).toBeUndefined();
    expect(out.values['supplemental_oxygen']).toBe('false');
    expect(out.values['temperature_c']).toBeUndefined();
    expect(out.ambiguities).toEqual(expect.arrayContaining([{ field: 'respiratory_rate', reason: 'conflict' }, { field: 'temperature_c', reason: 'unit_temperature' }, { field: 'consciousness', reason: 'confusion_new' }]));
  });
  it('reads new confusion as such', () => {
    expect(extractParams('news2', 'confusión nueva').values['consciousness']).toBe('"new_confusion"');
    expect(extractParams('news2', 'sin confusión').values['consciousness']).toBeUndefined();
  });
});

describe('CURB-65 reading', () => {
  it('needs the urea unit in mmol/L and never converts', () => {
    const ok = extractParams('curb65', 'neumonía, 72 años, confusión, urea 8 mmol/L, FR 32, TA 85/60');
    expect(ok.values).toMatchObject({ age: '72', confusion: 'true', urea_mmol_L: '8', respiratory_rate: '32', systolic_bp_mmHg: '85', diastolic_bp_mmHg: '60' });
    for (const text of ['urea 48 mg/dL', 'urea 8', 'BUN 20 mg/dL']) {
      const out = extractParams('curb65', text);
      expect(out.values['urea_mmol_L']).toBeUndefined();
      expect(out.ambiguities).toContainEqual({ field: 'urea_mmol_L', reason: 'unit_urea' });
    }
  });
  it('treats a negated confusion as absent confusion and a month age as no age', () => {
    expect(extractParams('curb65', 'sin confusión, 80 años').values).toMatchObject({ confusion: 'false', age: '80' });
    expect(extractParams('curb65', 'lactante de 6 meses').values['age']).toBeUndefined();
  });
});

describe('Glasgow reading', () => {
  it('reads components compactly or spelled out, and refuses a bare total', () => {
    expect(extractParams('glasgow-coma', 'E3 V4 M5').values).toEqual({ eye: '3', verbal: '4', motor: '5' });
    expect(extractParams('glasgow-coma', 'apertura ocular 4, verbal 5, motora 6').values).toEqual({ eye: '4', verbal: '5', motor: '6' });
    const total = extractParams('glasgow-coma', 'Glasgow 14');
    expect(total.values).toEqual({});
    expect(total.ambiguities).toContainEqual({ field: 'eye', reason: 'gcs_total_only' });
  });
});

describe('score detection', () => {
  it('detects by name, natural wording and by data, without a calculator name', () => {
    expect(detectAnswerScores('calcula news2')).toEqual(['news2']);
    expect(detectAnswerScores('gravedad de la neumonía: 72 años, urea 8 mmol/L, FR 32')).toEqual(['curb65']);
    expect(detectAnswerScores('E3 V4 M5')).toEqual(['glasgow-coma']);
    expect(detectAnswerScores('FR 22 saturación 93% TA 105/70 FC 110 temperatura 38 °C')).toContain('news2');
  });
  it('does not detect a negated name or unrelated text', () => {
    expect(detectAnswerScores('no news2')).toEqual([]);
    expect(detectAnswerScores('adrenalina perfusión 70 kg')).toEqual([]);
    expect(detectAnswerScores('')).toEqual([]);
  });
  it('recognises TAS as the systolic pressure written alone', () => {
    const out = extractParams('news2', 'NEWS2 FR 24 sat 93 TAS 95 FC 118 temperatura 38,6 alerta aire ambiente');
    expect(out.values).toMatchObject({ systolic_bp_mmHg: '95' });
  });
});
