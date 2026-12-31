import {syntheticExport} from './syntheticExport';
// Integration of PR114 transport failures with PR116's typed review refusals.
import { afterEach, expect, it, vi } from 'vitest';
import { calculateReviewedTest, ClinicalApiResponseError, exportClinicalNote, generateTherapeuticFlow, prepareTestCalculation, previewTherapeuticFlow, suggestTherapeuticPlan, validateTherapeuticPlan, type PlanCourseTransfer } from '../clinical-note/api';
import type { ClinicalNotePayload, TestCalculationCandidate, TestReportReference, TherapeuticFlowRequest } from '../clinical-note/types';

const note = {} as ClinicalNotePayload;
const operations = [
  ['suggest', () => suggestTherapeuticPlan(note, { label: 'Synthetic QA', module_id: null, selection: 'manual' }, { weight_kg: null, allergies_reviewed: true })],
  ['validate', () => validateTherapeuticPlan(note, { individualized: true, medication_safety_reviewed: true })],
  ['export', () => exportClinicalNote(note, 'json')],
  ['flow', () => generateTherapeuticFlow({} as TherapeuticFlowRequest)],
  ['preview', () => previewTherapeuticFlow(note)],
  ['tests prepare', () => prepareTestCalculation(note, {} as TestReportReference)],
  ['tests calculate', () => calculateReviewedTest(note, {} as TestCalculationCandidate, { confirmed: true })],
] as const;
afterEach(() => vi.unstubAllGlobals());

it.each(operations)('%s rejects malformed HTTP 200 bodies without exposing their content', async (_name, operation) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('SYNTHETIC_PRIVATE_BODY', { status: 200 })));
  await expect(operation()).rejects.toThrow(/^Invalid backend response$/);
});

it.each(operations)('%s preserves authoritative review error status and code', async (_name, operation) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Synthetic stale review', error_code: 'THERAPY_REVIEW_INVALID' }), { status: 409 })));
  const failure = await operation().catch(error => error);
  expect(failure).toBeInstanceOf(ClinicalApiResponseError);
  expect(failure.status).toBe(409);
  expect(failure.code).toBe('THERAPY_REVIEW_INVALID');
  expect(failure.message).toBe('Synthetic stale review');
});

it('sends the discharge document selector and includes course-transfer metadata only in combined exports', async () => {
  const bodies: unknown[] = [];
  const transfer: PlanCourseTransfer = { field: 'disposition', source_text: 'Synthetic source', evolution: ['Synthetic course'] };
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(await syntheticExport(String(init.body))), { status: 200 });
  }));
  await exportClinicalNote(note, 'docx');
  await exportClinicalNote(note, 'docx', 'patient', transfer);
  await exportClinicalNote(note, 'pdf', 'professional', transfer);
  await exportClinicalNote(note, 'pdf', 'professional-report', transfer);
  expect(bodies).toEqual([
    { note, format: 'docx' },
    { note, format: 'docx', document: 'patient' },
    { note, format: 'pdf', document: 'professional', plan_course_transfer: transfer },
    { note, format: 'pdf', document: 'professional-report' },
  ]);
});

it('sends the chosen calculator to tests/prepare and defaults to the anion gap', async () => {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ blocked: true, issues: [], candidate: null }), { status: 200 });
  }));
  await prepareTestCalculation(note, { bucket: 'laboratory', index: 0 });
  await prepareTestCalculation(note, { bucket: 'laboratory', index: 0 }, 'corrected-calcium');
  expect(bodies.map(body => body.calculator)).toEqual(['anion-gap', 'corrected-calcium']);
});
