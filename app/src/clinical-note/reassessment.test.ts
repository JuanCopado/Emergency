import { describe, expect, it } from 'vitest';
import { buildDischargeReportDraft } from './dischargeDraft';
import { MAX_REASSESSMENT_NOTE, formatReassessmentLine, latestReassessment, validateReassessment, type Reassessment } from './reassessment';

const labels = { improved: 'Mejor', unchanged: 'Sin cambios', worse: 'Peor', pending: 'Pendiente', noTime: 'Sin hora' };

describe('reassessment record', () => {
  it('accepts a known status, optional HH:MM time and a bounded note', () => {
    expect(validateReassessment({ time: '08:30', status: 'improved', note: ' SpO2 96 % ' })).toEqual({ ok: true, value: { time: '08:30', status: 'improved', note: 'SpO2 96 %' } });
    expect(validateReassessment({ time: '', status: 'worse', note: '' }).ok).toBe(true);
    expect(validateReassessment({ time: '25:00', status: 'worse', note: '' })).toEqual({ ok: false, reason: 'time' });
    expect(validateReassessment({ time: '8:30', status: 'worse', note: '' })).toEqual({ ok: false, reason: 'time' });
    expect(validateReassessment({ time: '', status: 'recovered', note: '' })).toEqual({ ok: false, reason: 'status' });
    expect(validateReassessment({ time: '', status: 'worse', note: 'x'.repeat(MAX_REASSESSMENT_NOTE + 1) })).toEqual({ ok: false, reason: 'note' });
  });

  it('formats a line the physician can review and finds the latest entry', () => {
    const list: Reassessment[] = [{ id: 'a', time: '08:30', status: 'unchanged', note: 'Persiste disnea' }, { id: 'b', time: '', status: 'improved', note: '' }];
    expect(formatReassessmentLine(list[0]!, labels)).toBe('08:30 · Sin cambios · Persiste disnea');
    expect(formatReassessmentLine(list[1]!, labels)).toBe('Sin hora · Mejor');
    expect(latestReassessment(list)?.id).toBe('b');
    expect(latestReassessment([])).toBeNull();
  });

  it('carries the physician records to the discharge report draft under their own heading, and omits it when empty', () => {
    const base = { chief: 'Disnea', hpi: '', pmh: '', allergies: '', chronicMedications: '', exam: '', problems: '', episodeTreatment: [] };
    const heading = { chief: 'Motivo', hpi: 'EA', pmh: 'AP', allergies: 'Alergias', chronicMedications: 'Crónica', exam: 'Exploración', problems: 'Problemas', episodeTreatment: 'Episodio', reassessments: 'Reevaluaciones' };
    const text = buildDischargeReportDraft({ ...base, reassessments: ['08:30 · Mejor · SpO2 96 %'] }, heading);
    expect(text).toContain('Reevaluaciones\n08:30 · Mejor · SpO2 96 %');
    expect(buildDischargeReportDraft({ ...base, reassessments: [] }, heading)).not.toContain('Reevaluaciones');
  });
});
