import { describe, expect, it } from 'vitest';
import { createPlanTransfer, FINAL_EVOLUTION_SOURCE, FINAL_TESTS_SOURCE, getFinalPlanText, planTransferMatches, readFinalDocumentFields, rewriteFinalDocumentFields, snapshotFinalCollections, undoFinalDocumentFields, undoPlanTransfer, type FinalDocumentCollections } from './finalDocument';
import type { ClinicalNotePayload, ReportItem } from './types';
import { syntheticTherapeuticPlan, SYNTHETIC_THERAPY_SELECTION } from '../test/fixtures/therapeuticPlan';

function report(text: string, source = 'external-synthetic-source', kind = 'laboratory_report'): ReportItem {
  return { kind, time_label: '09:10', provenance: 'clinician_entry', source_reference: source, official_report: text,
    ai_interpretation: null, findings: null, impression: null, limitations: ['SYNTHETIC_LIMITATION'],
    privacy_checked: true, burned_in_identifiers_checked: true, routed_modules: ['synthetic-route'] };
}
function collection(): FinalDocumentCollections {
  return {
    reports: { laboratory: [report('OWN OLD', 'texto-libre'), report('EXTERNAL LAB')], blood_gas: [], ecg: [], imaging: [], microbiology: [], other: [report('EXTERNAL OTHER')] },
    timeline: [{ time_label: '09:00', event: 'EXTERNAL COURSE', source: 'external-course' }, { time_label: '09:01', event: 'OWN COURSE OLD', source: FINAL_EVOLUTION_SOURCE }],
  };
}

describe('final document contributions', () => {
  it('replaces only owned entries and uses literal generic tests and course without inferred timing', () => {
    const current = collection();
    const values = { tests: 'RX sintética sin hallazgos\nNa 140 mmol/L · μg · 中文', evolution: 'Mejoría referida; hora no indicada.' };
    const next = rewriteFinalDocumentFields(current, values, ['tests', 'evolution']);
    expect(next.reports.laboratory).toEqual([current.reports.laboratory[1]]);
    expect(next.reports.other[0]).toEqual(current.reports.other[0]);
    expect(next.reports.other[1]).toMatchObject({ kind: 'clinical_note_text', provenance: 'clinician_entry', official_report: values.tests, source_reference: FINAL_TESTS_SOURCE, time_label: null });
    expect(next.timeline).toEqual([current.timeline[0], { time_label: '', event: values.evolution, source: FINAL_EVOLUTION_SOURCE }]);
    expect(readFinalDocumentFields(next)).toEqual(values);
    expect(current.reports.laboratory[0]?.official_report).toBe('OWN OLD');
  });

  it('does not replace an attested report even if its source text happens to match our marker', () => {
    const current = collection();
    const original = { official_report: 'ATTESTED', ai_interpretation: null, findings: null, impression: null, limitations: [] };
    const attested: ReportItem = { ...report('ATTESTED', FINAL_TESTS_SOURCE), acceptance_provenance: { contract_version: '1.0', upload_id: 'synthetic', source_sha256: 'a'.repeat(64), prepared_integrity_token: 'synthetic', original, accepted: original, edited_fields: [] } };
    current.reports.other.push(attested);
    const next = rewriteFinalDocumentFields(current, { tests: 'NEW', evolution: '' }, ['tests']);
    expect(next.reports.other).toContainEqual(attested);
    expect(readFinalDocumentFields(next).tests).toBe('NEW');
  });

  it('undo restores original buckets, source references, times and metadata while retaining unrelated new entries', () => {
    const original = collection();
    const applied = rewriteFinalDocumentFields(original, { tests: 'NEW', evolution: 'NEW COURSE' }, ['tests', 'evolution']);
    const snapshot = snapshotFinalCollections(original, applied, ['tests', 'evolution']);
    const later = structuredClone(applied);
    later.reports.laboratory.unshift(report('LATER EXTERNAL'));
    later.timeline.push({ time_label: '11:00', event: 'LATER EXTERNAL COURSE', source: 'external-course-2' });
    const undo = undoFinalDocumentFields(later, snapshot);
    expect(undo.restored).toEqual(['tests', 'evolution']);
    expect(undo.preserved).toEqual([]);
    expect(undo.next.reports.laboratory).toContainEqual(original.reports.laboratory[0]);
    expect(undo.next.reports.laboratory).toContainEqual(report('LATER EXTERNAL'));
    expect(undo.next.reports.other).toEqual(original.reports.other);
    expect(undo.next.timeline).toContainEqual(original.timeline[1]);
    expect(undo.next.timeline).toContainEqual(later.timeline[0]);
    expect(undo.next.timeline).not.toContainEqual(later.timeline[1]);
    expect(undo.next.timeline).toContainEqual(later.timeline[2]);
  });

  it('undo preserves later content, metadata changes and deliberate deletion instead of recreating stale entries', () => {
    const original = collection();
    const applied = rewriteFinalDocumentFields(original, { tests: 'NEW', evolution: 'NEW COURSE' }, ['tests', 'evolution']);
    const snapshot = snapshotFinalCollections(original, applied, ['tests', 'evolution']);
    const later = structuredClone(applied);
    later.reports.other[1]!.limitations.push('CORRECTED METADATA');
    later.timeline = later.timeline.filter(item => item.source !== FINAL_EVOLUTION_SOURCE);
    const undo = undoFinalDocumentFields(later, snapshot);
    expect(undo.restored).toEqual([]);
    expect(undo.preserved).toEqual(['tests', 'evolution']);
    expect(undo.next).toEqual(later);
  });
});

describe('explicit plan text transfer', () => {
  const makePlan = () => syntheticTherapeuticPlan({ encounter: { age: { years: 30, months: null } } } as ClinicalNotePayload, SYNTHETIC_THERAPY_SELECTION, { weight_kg: null, allergies_reviewed: true });
  it('keeps the complete text and all other sections unchanged, with generation-bound local evidence', () => {
    const original = makePlan();
    const text = 'Plan sintético literal\nμg · 0,5 · 中文';
    const transfer = createPlanTransfer(original, 'disposition', text);
    expect(transfer.plan.sections).toEqual({ ...original.sections, disposition: text });
    expect(planTransferMatches(transfer.receipt, transfer.plan, text)).toBe(true);
    expect(planTransferMatches(transfer.receipt, transfer.plan, text + '\nCorrección')).toBe(false);
    expect(planTransferMatches(transfer.receipt, { ...transfer.plan, generation_token: 'new-generation' }, text)).toBe(false);
    expect(undoPlanTransfer(transfer.receipt, { ...transfer.plan, generation_token: 'new-generation' }).restored).toBe(false);
    const undone = undoPlanTransfer(transfer.receipt, transfer.plan);
    expect(undone.restored).toBe(true);
    expect(undone.plan).toEqual(original);
  });
  it('preserves corrections or deletion of the chosen section and edits to other sections on undo', () => {
    const original = makePlan();
    const transfer = createPlanTransfer(original, 'medications', 'SYNTHETIC PLAN');
    for (const value of ['', 'LATER CORRECTION']) {
      const later = { ...transfer.plan, sections: { ...transfer.plan.sections, medications: value } };
      expect(undoPlanTransfer(transfer.receipt, later)).toEqual({ plan: later, restored: false });
    }
    const otherEdit = { ...transfer.plan, sections: { ...transfer.plan.sections, monitoring: 'LATER MONITORING' } };
    expect(undoPlanTransfer(transfer.receipt, otherEdit).plan?.sections).toEqual({ ...original.sections, monitoring: 'LATER MONITORING' });
  });
  it('recognises the final document label and joins Plan blocks without touching unclassified text', () => {
    expect(getFinalPlanText('病情计划\n中文原文\nPlan: otra línea', { plan: '病情计划' }).text).toBe('中文原文\notra línea');
    expect(getFinalPlanText('texto sin destino', {})).toEqual({ text: '', plan: '', evolution: [], ignoredFields: ['unassigned'] });
  });
  it('recognises Chinese workspace headings after the interface language changes', () => {
    const text = '病程\nReevaluación literal.\n\n计划\nControl sintético.';
    const parsed = getFinalPlanText(text, { plan: 'Plan', evolution: 'Course' }, { plan: '计划', evolution: '病程' });
    expect(parsed.text).toBe('病程:\nReevaluación literal.\n\n计划:\nControl sintético.');
    expect(parsed.evolution).toEqual(['Reevaluación literal.']);
    expect(parsed.plan).toBe('Control sintético.');
  });
  it.each(['continuar enalapril', 'Reevaluación: completar control'])('keeps literal lines within their evolution block: %s', continuation => {
    const source = getFinalPlanText(`Plan: observación\nEvolución: mejoría parcial\n${continuation}`, {});
    expect(source.text).toBe(`Plan:\nobservación\n\nEvolución:\nmejoría parcial\n${continuation}`);
    expect(source.evolution).toEqual([`mejoría parcial\n${continuation}`]);
  });
  it('keeps reverse and repeated order, exposes excluded blocks and restores the entire chosen section on undo', () => {
    const source = getFinalPlanText('Texto sin destino.\nEvolución: amoxicilina literal\nPruebas: prueba independiente\nPlan: control\nEvolución: sigue estable\nPlan: revisar', {});
    expect(source).toEqual({
      text: 'Evolución:\namoxicilina literal\n\nPlan:\ncontrol\n\nEvolución:\nsigue estable\n\nPlan:\nrevisar',
      plan: 'control\nrevisar', evolution: ['amoxicilina literal', 'sigue estable'], ignoredFields: ['unassigned', 'tests'],
    });
    const original = makePlan();
    const transfer = createPlanTransfer(original, 'reassessment', source.text);
    expect(transfer.plan.sections).toEqual({ ...original.sections, reassessment: source.text });
    expect(planTransferMatches(transfer.receipt, transfer.plan, source.text)).toBe(true);
    expect(planTransferMatches(transfer.receipt, transfer.plan, source.text.replace('sigue estable', 'cambia'))).toBe(false);
    expect(undoPlanTransfer(transfer.receipt, transfer.plan)).toEqual({ plan: original, restored: true });
    expect(getFinalPlanText('Course: clinical course only', {}).text).toBe('Evolución:\nclinical course only');
  });
});
