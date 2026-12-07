import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';
import { planInputGate, toPlanInput } from './contract';

/** Synthetic rows of the shared REG matrix (study states and critical facts). Fictitious data only. */
const build = (...texts: string[]) => buildClinicalHistory(texts.reduce((state, text, i) => upsertDoc(state, makeDoc({ id: `b${i + 1}`, name: `A${i + 1}`, kind: 'paste', text })), emptyState()));
const statuses = (...texts: string[]) => build(...texts).studies.map(study => study.status);
const render = (language: 'es' | 'pt' | 'en', ...texts: string[]) => renderHistory(build(...texts), { language, withSources: false });

describe('REG matrix · study states (parity with the exporter _report_status)', () => {
  it('REG-TEST-01/02/03: «no realizada; pendiente» stays one study, not performed and pending, in ES/PT/EN', () => {
    expect(statuses('TC no realizada; pendiente de realización.')).toEqual(['not_performed_pending']);
    expect(statuses('TC não realizada; pendente de realização.')).toEqual(['not_performed_pending']);
    expect(statuses('CT not performed; pending.')).toEqual(['not_performed_pending']);
  });
  it('REG-TEST-04: a requested CTPA is pending in every language', () => {
    expect(statuses('Angio-TC pulmonar: pendiente de realización.', 'CTPA pending.')).toEqual(['pending', 'pending']);
  });
  it('REG-TEST-05: performed with report pending is never shown as a result', () => {
    expect(statuses('TC realizada; informe pendiente.', 'CT performed; report pending.')).toEqual(['done_report_pending', 'done_report_pending']);
    expect(render('es', 'TC realizada; informe pendiente.')).toContain('Estado: realizada; informe o resultado pendiente');
  });
  it('REG-TEST-06: a written result is quoted, never called an official report', () => {
    const text = render('es', 'TC craneal realizada: sin hemorragia intracraneal ni lesiones isquémicas establecidas.');
    expect(text).toContain('texto aportado del resultado; no es un informe oficial');
  });
  it('REG-TEST-07: result written with a pending follow-up keeps both', () => {
    expect(statuses('TC realizada, informe sin hallazgos; control pendiente.')).toEqual(['done_followup_pending']);
  });
  it('REG-TEST-08: «ya no pendiente» is undetermined, not performed', () => {
    expect(statuses('TC ya no pendiente.', 'CT no longer pending.')).toEqual(['no_longer_pending', 'no_longer_pending']);
  });
  it('REG-TEST-09: pending and resulted mentions of the same study are kept and flagged as conflicting', () => {
    const history = build('Angio-TC pendiente.', 'Angio-TC sin TEP.');
    expect(history.studies.map(study => [study.status, study.pending])).toEqual([['conflicted', false], ['conflicted', false]]);
  });
});

describe('REG matrix · critical facts', () => {
  it('REG-CONC-02A: a creatinine from six months ago is not a current value', () => {
    expect(build('Creatinina 0,9 mg/dL hace 6 meses; sin analítica actual.').reconciliation.creatinine.status).toBe('absent');
  });
  it('REG-CONC-02B: estimated ClCr is kept apart from eGFR, and the mixed sentence is not labelled past', () => {
    const history = build('eGFR 42 mL/min/1,73m2 en informe previo vs ClCr estimado 28 mL/min en paciente de 82 años y 48 kg.');
    expect(history.reconciliation.crcl.value).toBe('28');
    expect(renderHistory(history, { language: 'es', withSources: false })).not.toContain('(antecedente, no actual)');
  });
  it('REG-CONC-03B: the parenthetical unit equivalent is not a second glucose value; the stroke onset stays in the HPI', () => {
    const history = build('Ictus isquémico agudo de 90 min de evolución; glucemia capilar 435 mg/dL (24,1 mmol/L).');
    expect(history.reconciliation.glucose.status).toBe('single');
    expect(history.reconciliation.glucose.value).toBe('435 mg/dl');
    expect(history.sections.hpi.map(entry => entry.text).join(' ')).toContain('Ictus isquémico agudo de 90 min');
  });
  it('REG-CONC-05A/05B: a stopped anticoagulant is past; an active one and its last dose stay as current medication', () => {
    expect(render('es', 'Tomaba apixabán hace un año (suspendido tras cardioversión exitosa).')).toContain('Antecedentes personales:');
    const active = render('es', 'En tratamiento con apixabán 5 mg/12h; última dosis de apixabán hace cuatro horas.');
    expect(active).toContain('- última dosis de apixabán hace cuatro horas.');
    expect(active).not.toContain('TEXTO NO CLASIFICADO');
    expect(active).not.toContain('(antecedente, no actual)');
  });
  it('REG-CONC-06A: the usual home medication is current medication, not a past antecedent', () => {
    const text = render('es', 'Iniciado O2 en cánula nasal 3 L/min y paracetamol 1 g IV en urgencias. En domicilio tomaba enalapril 10 mg/día.');
    expect(text).toMatch(/Medicación habitual:\n- En domicilio tomaba enalapril 10 mg\/día\./);
    expect(text).not.toContain('enalapril 10 mg/día. (antecedente, no actual)');
  });
  it('REG-CONC-01B/01C: discordances and clarification questions are written in the report language (PT/EN)', () => {
    const pt = render('pt', 'Peso 78 kg.', 'Correção: peso real medido 80 kg (não 78 kg).');
    expect(pt).toContain('peso: correção escrita para 80 kg (substitui 78 kg); pendente de confirmação médica, cálculo dependente bloqueado');
    expect(pt).toContain('Confirma a correção de peso (80 kg)?');
    expect(pt).not.toMatch(/corrección escrita|¿Confirma/);
    const en = render('en', 'Weight 78 kg.', 'Weight 80 kg.');
    expect(en).toContain('What is the current weight (78 kg / 80 kg)?');
    expect(en).not.toMatch(/¿|valores distintos/);
  });
  it('REG-PLAN-TEP-01 (Gemini ADV-06): «78 kg vs 80 kg» and «ClCr 28 vs 45 mL/min» keep both values of each field, flagged and blocked', () => {
    const history = build('TEP confirmado; peso contradictorio (78 kg vs 80 kg) o ClCr contradictorio (28 vs 45 mL/min).');
    expect(history.reconciliation.weight).toMatchObject({ status: 'conflicted', options: ['78', '80'], calcAllowed: false });
    expect(history.reconciliation.crcl).toMatchObject({ status: 'conflicted', options: ['28', '45'], calcAllowed: false });
    expect(history.conflicts.map(conflict => conflict.params.field)).toEqual(['weight', 'crcl']);
    expect(planInputGate(toPlanInput(history, null as never, 'ep')).reasons).toEqual(expect.arrayContaining(['critical_values_unreconciled', 'material_conflicts_open']));
  });
  it('the plan-input gate stays closed for every row', () => {
    for (const texts of [['TC no realizada; pendiente de realización.'], ['Glucemia 310 mg/dL.'], ['En tratamiento con apixabán 5 mg/12h.']]) {
      expect(planInputGate(toPlanInput(build(...texts), null as never, 'ep')).calculationsAllowed).toBe(false);
    }
  });
});
