import {clinicalNumber} from '../lib/clinicalNumber';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import * as api from '../clinical-note/api';
import i18n from '../i18n';
import { THERAPY_COPY } from '../clinical-note/therapyCopy';
import type { FlowReconciliation, TherapeuticFlow, TherapeuticFlowRequest, TherapeuticFlowResponse, TherapySelection } from '../clinical-note/types';
import { renderAt } from './render';
import { syntheticTherapeuticPlan, syntheticTherapeuticReview } from './fixtures/therapeuticPlan';

/** Synthetic backend answer for the flow endpoint: the plan from the request, and the normalised note it was built on. */
function flowResponse(request: TherapeuticFlowRequest): TherapeuticFlowResponse {
  const diagnosis = request.intent.diagnosis;
  const selection: TherapySelection = { label: diagnosis?.label ?? '', module_id: diagnosis?.module_id ?? null, selection: diagnosis?.origin === 'episode' ? 'diagnostic' : 'manual' };
  return {
    blocked: false, issues: [], plan: syntheticTherapeuticPlan(request.note, selection, request.context),
    flow: { completeness: 'partial_coverage', recognized: { query: '', drug: null, age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false } },
    context_note: request.note,
  };
}

beforeEach(() => {
  vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear();
  vi.spyOn(api, 'getTherapyCatalog').mockResolvedValue({ modules: [{ id: 'synthetic-module', title: 'SYNTHETIC_REFERENCE', populations: ['adult','pediatric'], source_language: 'original' }] });
  vi.spyOn(api, 'generateTherapeuticFlow').mockImplementation(async request => flowResponse(request));
  vi.spyOn(api, 'validateTherapeuticPlan').mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview() });
  vi.spyOn(api, 'previewTherapeuticFlow').mockResolvedValue({ blocked: false, reviewed: false, issues: [], sections: [], text: 'SYNTHETIC_SERVER_PREVIEW' });
  vi.spyOn(api, 'preflightClinicalNote').mockResolvedValue({ blocked: false, findings: [] });
  vi.spyOn(api, 'exportClinicalNote').mockResolvedValue({ filename: 'synthetic.pdf', blob: new Blob(['SYNTHETIC'], { type: 'application/pdf' }) });
  vi.spyOn(api, 'downloadBlob').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function change(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
function tab(name: string) { fireEvent.click(screen.getByTestId(`note-tab-${name}`)); }
async function openPlan(months = false) {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'es');
  tab('history');
  if (months) change('Unidad de edad', 'months');
  change('Edad', months ? '8' : '44');
  change('Motivo de consulta', 'SYNTHETIC_CASE');
  tab('plan');
  await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
  change('Diagnóstico o patología', 'SYNTHETIC_DIAGNOSIS');
  change('Referencia clínica', 'synthetic-module');
  change('Peso (kg)', months ? '8.2' : '70');
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.allergies }));
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.privacy }));
}
function recheckPrivacy(){
  const privacy = screen.getByRole('checkbox', {name:THERAPY_COPY.es.privacy});
  expect(privacy).not.toBeChecked();
  fireEvent.click(privacy);
}
async function generate() {
  fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
  await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
}
function confirm() {
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.individualized }));
  fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.safety }));
}
// After an edit the same control is labelled «Validar cambios» (spec item 4); it is still the validation action.
async function validate() {
  confirm(); fireEvent.click(screen.getByRole('button', { name: /^Validar (pauta|cambios)$/ }));
  await screen.findByRole('button', { name: 'Pauta validada' });
}
function reviewForExport() {
  tab('export');
  const reviewed=screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ });
  if(!(reviewed as HTMLInputElement).checked) fireEvent.click(reviewed);
}
function openPreview() {
  const details = screen.getByTestId<HTMLDetailsElement>('therapy-preview');
  details.open = true;
  fireEvent(details, new Event('toggle'));
  return within(details);
}

describe('Exact therapeutic plan review', () => {
  it('keeps prohibitions within their own therapeutic section when reviewing medication', async () => {
    await openPlan();
    tab('history');
    fireEvent.change(screen.getByLabelText(/^Alergias/), { target: { value: 'penicilina\nmetformina' } });
    tab('plan');
    recheckPrivacy();
    await generate();
    fireEvent.click(screen.getByRole('button', { name: 'Editar pauta' }));
    change('Medicación y pauta completa', 'No administrar:\n- metformina 500 mg cada 12 h');
    change('Monitorización', '- amoxicilina 500 mg cada 8 h');
    const findings = screen.getByTestId('medication-review');
    expect(findings).toHaveTextContent(/amoxicilina.*alergia a.*penicilina/i);
    expect(findings).not.toHaveTextContent('metformina');
  });

  it('uses the note output language for transfer headings and preserves the clinician text', async () => {
    await openPlan();
    fireEvent.change(screen.getByTestId('note-output-language'), { target: { value: 'pt-PT' } });
    await generate();
    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Evolución:\nMejoría parcial.\n\nPlan:\nControl sintético.' } });
    fireEvent.click(screen.getByTestId('free-text-review-plan'));
    expect(screen.getByTestId('final-plan-source').textContent).toBe('Evolução:\nMejoría parcial.\n\nPlano:\nControl sintético.');
  });

  it('carries a changed source warning to Export and Plan, and keeps undo available for an earlier transfer', async () => {
    await openPlan();
    await generate();
    tab('text');
    const paste = (value: string) => fireEvent.change(screen.getByTestId('free-text-original'), { target: { value } });
    paste('Plan: indicación sintética inicial');
    fireEvent.click(screen.getByTestId('free-text-structure'));
    fireEvent.click(screen.getByTestId('free-text-generate'));
    paste('Plan: indicación sintética corregida');
    tab('export');
    expect(screen.getByTestId('final-text-export-notice')).toHaveTextContent('El original ha cambiado');
    tab('plan');
    expect(screen.getByTestId('final-plan-apply')).toBeDisabled();
    expect(screen.getByTestId('final-plan-target')).toBeDisabled();
    fireEvent.click(within(screen.getByTestId('final-plan-transfer')).getByRole('button', { name: 'Revisar texto final' }));
    expect(screen.getByTestId('free-text-final')).toHaveFocus();
    fireEvent.click(screen.getByTestId('free-text-acknowledge-source'));
    tab('plan');
    fireEvent.change(screen.getByTestId('final-plan-target'), { target: { value: 'disposition' } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByTestId('final-plan-apply'));
    tab('text');
    paste('Plan: nueva revisión sintética');
    tab('plan');
    expect(screen.getByTestId('final-plan-undo')).toBeEnabled();
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.queryByTestId('final-plan-undo')).toBeNull();
    expect(screen.getByTestId('final-plan-target')).toBeDisabled();
  });

  it('transfers final course into the selected section with a new review and presentation-only export metadata', async () => {
    const course = 'iniciar amoxicilina 500 mg cada 8 h';
    await openPlan();
    tab('history');
    fireEvent.change(screen.getByLabelText(/^Alergias/), { target: { value: 'penicilina' } });
    tab('text');
    fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: `Evolución: ${course}` } });
    fireEvent.click(screen.getByTestId('free-text-structure'));
    fireEvent.click(screen.getByTestId('free-text-apply'));
    tab('plan');
    recheckPrivacy();
    await generate();
    await validate();
    const clinicalTimeline = [{ time_label: '', event: course, source: 'texto-libre:evolution' }];
    expect(vi.mocked(api.validateTherapeuticPlan).mock.calls[0]![0].timeline).toEqual(clinicalTimeline);

    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: `Bloque sin clasificar.\nEvolución: ${course}\nPruebas: resultado sintético\nPlan: revisión sintética` } });
    fireEvent.click(screen.getByTestId('free-text-review-plan'));
    const transferText = `Evolución:\n${course}\n\nPlan:\nrevisión sintética`;
    expect(screen.getByTestId('final-plan-source').textContent).toBe(transferText);
    expect(screen.getByTestId('final-plan-transfer-ignored')).toHaveTextContent('Pruebas complementarias');
    fireEvent.change(screen.getByTestId('final-plan-target'), { target: { value: 'disposition' } });
    const previous = screen.getByTestId('final-plan-current-target').textContent;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByTestId('final-plan-apply'));
    expect(screen.getByTestId('final-plan-undo')).toHaveFocus();
    recheckPrivacy();
    expect(screen.getByTestId('medication-review')).toHaveTextContent(/amoxicilina.*alergia a.*penicilina/i);
    expect(screen.queryByTestId('therapy-alerts-stale')).not.toBeInTheDocument();
    reviewForExport();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
    tab('plan');
    await validate();
    const reviewed = vi.mocked(api.validateTherapeuticPlan).mock.calls[1]![0];
    expect(reviewed.timeline).toEqual(clinicalTimeline);
    expect(reviewed.therapeutic_plan?.sections.disposition).toBe(transferText);
    reviewForExport();
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(api.downloadBlob).toHaveBeenCalledTimes(1));
    const [displayedNote, format, document, transfer] = vi.mocked(api.exportClinicalNote).mock.calls[0]!;
    expect([format, document]).toEqual(['pdf', 'full']);
    expect(displayedNote.timeline).toEqual(clinicalTimeline);
    expect(displayedNote.therapeutic_review?.validation_token).toBeTruthy();
    expect(transfer).toEqual({ field: 'disposition', source_text: transferText, evolution: [course] });
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    await waitFor(() => expect(api.downloadBlob).toHaveBeenCalledTimes(2));
    const [canonicalNote, jsonFormat, , jsonTransfer] = vi.mocked(api.exportClinicalNote).mock.calls[1]!;
    expect(jsonFormat).toBe('json');
    expect(canonicalNote.timeline).toEqual(clinicalTimeline);
    expect(canonicalNote.therapeutic_plan?.sections.disposition).toBe(transferText);
    expect(jsonTransfer).toBeUndefined();
    fireEvent.click(screen.getByTestId('export-professional-pdf'));
    await waitFor(() => expect(api.downloadBlob).toHaveBeenCalledTimes(3));
    const [professionalNote, professionalFormat, professionalPart, professionalTransfer] = vi.mocked(api.exportClinicalNote).mock.calls[2]!;
    expect([professionalFormat, professionalPart, professionalTransfer]).toEqual(['pdf', 'professional', transfer]);
    expect(professionalNote.timeline).toEqual(clinicalTimeline);

    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Evolución: corrección posterior sintética' } });
    expect(screen.getByTestId('free-text-use-final')).toBeDisabled();
    expect(screen.getByTestId('free-text-review-plan')).toBeEnabled();
    tab('export');
    expect(screen.getByTestId('final-text-export-plan')).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(api.downloadBlob).toHaveBeenCalledTimes(4));
    expect(vi.mocked(api.exportClinicalNote).mock.calls[3]![3]).toBeUndefined();
    fireEvent.click(screen.getByTestId('final-text-export-plan'));
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByLabelText('Destino y seguimiento')).toHaveValue(previous);
    expect(screen.getByTestId('final-plan-target')).toHaveFocus();
    expect(screen.getByRole('complementary', { name: 'Cronología clínica' })).toHaveTextContent('amoxicilina');
  });

  it('reviews the effective plan, including transferred text outside the medication section', async () => {
    await openPlan();
    tab('history');
    fireEvent.change(screen.getByLabelText(/^Medicación habitual/), { target: { value: 'metformina\nenalapril' } });
    tab('plan');
    change('Plan médico', 'continuar metformina');
    expect(screen.getByTestId('medication-review')).toHaveTextContent('enalapril');
    expect(screen.getByTestId('medication-review')).not.toHaveTextContent('metformina');

    vi.mocked(api.generateTherapeuticFlow).mockImplementationOnce(async request => {
      const response = flowResponse(request);
      response.plan!.sections.reassessment = 'Reevaluación: completar control';
      return response;
    });
    recheckPrivacy();
    await generate();
    expect(screen.getByTestId('medication-review')).toHaveTextContent('metformina');
    expect(screen.getByTestId('medication-review')).toHaveTextContent('enalapril');
    await validate();

    tab('text');
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Plan:\ncontinuar enalapril' } });
    fireEvent.click(screen.getByTestId('free-text-review-plan'));
    fireEvent.change(screen.getByTestId('final-plan-target'), { target: { value: 'disposition' } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByTestId('final-plan-apply'));
    recheckPrivacy();
    expect(screen.getByTestId('medication-review')).toHaveTextContent('metformina');
    expect(screen.getByTestId('medication-review')).not.toHaveTextContent('enalapril');

    reviewForExport();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
    tab('plan');
    await validate();
    reviewForExport();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    await waitFor(() => expect(api.exportClinicalNote).toHaveBeenCalledTimes(1));
    const exported = vi.mocked(api.exportClinicalNote).mock.calls[0]![0];
    expect(exported.therapeutic_plan?.sections.disposition).toBe('continuar enalapril');
    expect(exported.therapeutic_plan?.sections.reassessment).toBe('Reevaluación: completar control');
    expect(exported.assessment.treatment_suggestions).toEqual([]);

    tab('plan');
    fireEvent.click(screen.getByTestId('final-plan-undo'));
    expect(screen.getByTestId('medication-review')).toHaveTextContent('enalapril');
  });

  it('requires explicit medical confirmation, turns green, exports one plan and invalidates any later clinical edit', async () => {
    await openPlan(); await generate();
    expect(screen.getByRole('button', { name: 'Validar pauta' })).toBeDisabled();
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Pendiente de validación médica');
    expect(screen.getByLabelText('Medicación y pauta completa')).toHaveAttribute('readonly');
    await validate();
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Revisión médica vigente');
    expect(screen.getByRole('button', { name: 'Pauta validada' })).toHaveClass('bg-emerald-700');
    const validation = vi.mocked(api.validateTherapeuticPlan).mock.calls[0]!;
    expect(validation[1]).toEqual({ individualized: true, medication_safety_reviewed: true });
    expect(validation[0].therapeutic_plan?.medication_safety.actionable).toBe(false);
    tab('export');
    expect(screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(api.downloadBlob).toHaveBeenCalledTimes(1));
    const exported = vi.mocked(api.exportClinicalNote).mock.calls[0]![0];
    expect(exported.therapeutic_review?.validation_token).toBe('synthetic-validation-token');
    expect(exported.assessment.treatment_suggestions).toEqual([]);
    expect(exported.therapeutic_plan?.sections.medications).toBe('SYNTHETIC_MEDICATION_REGIMEN');
    expect(exported.therapeutic_plan?.medication_safety).toMatchObject({ status: 'REVIEW_REQUIRED', actionable: false });
    tab('history'); change('Motivo de consulta', 'SYNTHETIC_EDITED_CASE');
    tab('export'); fireEvent.click(screen.getByRole('checkbox', { name: /El médico ha revisado y valida/ }));
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
    tab('plan');
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Pendiente');
    expect(screen.getByText(THERAPY_COPY.es.alertsStaleBanner)).toBeInTheDocument();
  });

  it('lets the physician edit sections without altering source metadata, then revalidate that exact text', async () => {
    await openPlan(); await generate(); await validate();
    fireEvent.click(screen.getByRole('button', { name: 'Editar pauta' }));
    change('Medicación y pauta completa', 'SYNTHETIC_PHYSICIAN_EDIT');
    expect(screen.queryByRole('button', { name: 'Pauta validada' })).not.toBeInTheDocument();
    recheckPrivacy();
    expect(screen.queryByTestId('therapy-alerts-stale')).not.toBeInTheDocument();
    expect(screen.getByTestId('therapy-alerts-edited')).toHaveTextContent(THERAPY_COPY.es.alertsEditedTextBanner);
    expect(screen.getByRole('button', { name: 'Validar cambios' })).toBeInTheDocument();
    vi.mocked(api.validateTherapeuticPlan).mockResolvedValue({ blocked: false, issues: [], review: syntheticTherapeuticReview('edited') });
    await validate();
    const sent = vi.mocked(api.validateTherapeuticPlan).mock.calls[1]![0].therapeutic_plan!;
    expect(sent.sections.medications).toBe('SYNTHETIC_PHYSICIAN_EDIT');
    expect(sent.reference_text).toBe('SYNTHETIC_CANONICAL_REFERENCE_UNCHANGED');
    expect(sent.source_refs[0]?.sha256).toBe('a'.repeat(64));
    expect(sent.generation_token).toBe('synthetic-generation-token');
    expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(1);
  });

  it('sends the declared coexisting diagnoses, shows the rule status block and marks the proposal obsolete after editing them', async () => {
    const withRules = (request: TherapeuticFlowRequest): TherapeuticFlowResponse => {
      const base = flowResponse(request);
      const reconciliation: FlowReconciliation = { policy: {}, confirmed_coexisting: request.facts?.coexisting_diagnoses ?? [], differential_hypotheses_merged: false, evaluation_state: 'not_evaluable_missing_data',
        rules: [{ conflict_id: 'CONF-05-SYNTHETIC', severity: 'critical', activation: 'active_in_acute_calculator', reason: 'SYNTHETIC_RULE_REASON', coexisting_pair: ['a', 'b'], clinical_conflict_es: 'x', required_action_es: 'y', evidence_paths: [], evidence_checked_here: false }] };
      const flow = { ...base.flow, reconciliation };
      // As in the service, the plan carries the same flow block, so the status survives applying the proposal.
      return { ...base, plan: base.plan && { ...base.plan, flow }, flow };
    };
    vi.mocked(api.generateTherapeuticFlow).mockImplementation(async request => withRules(request));
    await openPlan();
    fireEvent.change(screen.getByTestId('flow-coexisting'), { target: { value: ' SYNTHETIC_CKD \n\nSYNTHETIC_DM2 ' } });
    recheckPrivacy();
    await generate();
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    expect(request.facts?.coexisting_diagnoses).toEqual(['SYNTHETIC_CKD', 'SYNTHETIC_DM2']);
    expect(await screen.findByTestId('flow-reconciliation')).toBeInTheDocument();
    expect(screen.getByTestId('flow-reconciliation-rule').textContent).toContain('SYNTHETIC_RULE_REASON');
    fireEvent.change(screen.getByTestId('flow-coexisting'), { target: { value: 'SYNTHETIC_CKD' } });
    expect(screen.getByText(THERAPY_COPY.es.alertsStaleBanner)).toBeInTheDocument();
  });

  it('sends pediatric age in months exclusively, uses explicit weight and requires regeneration after a context change', async () => {
    await openPlan(true); await generate(); await validate();
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    change(THERAPY_COPY.es.flowQuery, 'SYNTHETIC_UNRELATED_QUERY');
    expect(request.note.encounter.age).toEqual({ years: null, months: 8 });
    expect(request.context).toEqual({ weight_kg:8.2,allergies_reviewed:true,numeric_provenance:{weight_kg:expect.objectContaining({schema:'clinical-decimal/v1',unit:'kg',origin:{kind:'validated_text',raw:'8.2'}})}});
    // Only what the physician recorded: reviewed allergies with none listed, medication not recorded (never a negative).
    expect(request.facts).toMatchObject({ allergy_status: 'reviewed_none', medication_status: 'unknown' });
    expect(screen.getByText('Pediatría')).toBeInTheDocument();
    change('Peso (kg)', '9');
    const c = THERAPY_COPY.es;
    const warning = within(screen.getByTestId('therapy-alerts-stale'));
    expect(warning.getAllByRole('status')).toHaveLength(1);
    expect(warning.getByRole('status')).toHaveTextContent(c.alertsStaleBanner);
    expect(screen.queryByText(c.sourceChanged)).not.toBeInTheDocument();
    const refresh = warning.getByRole('button', { name: c.regenerate });
    expect(screen.getAllByRole('button', { name: c.regenerate })).toEqual([refresh]);
    change('Peso (kg)', '-9');
    expect(refresh).toBeDisabled();
    change('Peso (kg)', '9');
    recheckPrivacy();
    expect(refresh).toBeEnabled();
    confirm(); expect(screen.getByRole('button', { name: 'Validar pauta' })).toBeDisabled();
    vi.mocked(api.generateTherapeuticFlow).mockImplementationOnce(async request => {
      const response = flowResponse(request);
      response.plan!.sections.medications = 'SYNTHETIC_PROPOSED_MEDICATION';
      return response;
    });
    fireEvent.click(refresh);
    expect(refresh).toBeDisabled();
    await waitFor(() => expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(2));
    // A proposal over an existing plan waits for an explicit apply; the physician's plan is not replaced silently.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Usar esta propuesta' })).toBeEnabled());
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    fireEvent.click(screen.getByRole('button', { name: 'Usar esta propuesta' }));
    await waitFor(() => expect(screen.queryByTestId('therapy-alerts-stale')).not.toBeInTheDocument());
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_PROPOSED_MEDICATION');
    const refreshed = vi.mocked(api.generateTherapeuticFlow).mock.calls[1]![0];
    expect(refreshed.context.weight_kg).toBe(9);
    expect(refreshed.intent.query).toBeUndefined();
    expect(refreshed.intent.diagnosis?.module_id).toBe('synthetic-module');
  });

  it('discards a suggestion arriving after the case changes', async () => {
    let resolve!: (value: TherapeuticFlowResponse) => void;
    const delayed = new Promise<TherapeuticFlowResponse>(done => { resolve = done; });
    vi.mocked(api.generateTherapeuticFlow).mockReturnValueOnce(delayed);
    await openPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    change('Peso (kg)', '72');
    await act(async () => { resolve(flowResponse(request)); await delayed; });
    expect(screen.queryByLabelText('Medicación y pauta completa')).not.toBeInTheDocument();
    recheckPrivacy();
    expect(screen.getByRole('button', { name: 'Preparar pauta' })).toBeEnabled();
  });

  it('prepares the explicitly selected diagnostic candidate rather than automatically choosing the first result', async () => {
    vi.spyOn(api,'analyzeClinicalNote').mockImplementation(async note=>({
      blocked:false,issues:[],signals:[],note,
      medication_safety_gate:{status:'REVIEW_REQUIRED',actionable:false,required_module:'medication-selection-safety',message:'SYNTHETIC'},
      assessment:{problem_representation:null,active_problems:[],likely_diagnoses:[
        {diagnosis:'SYNTHETIC_SELECTED_DIAGNOSIS',confidence:'moderate',evidence_for:[],evidence_against:[],missing_discriminating_data:[],source_modules:['synthetic-module']},
      ],differential_diagnoses:[],must_not_miss:[],suggested_tests:[],treatment_suggestions:[],disposition:[],reassessment:[],contradictions_to_clarify:[],limitations:[]},
    }));
    await openPlan();
    // The diagnosis is established explicitly by the physician; a candidate alone is not a confirmed diagnosis.
    fireEvent.click(screen.getByRole('radio', { name: THERAPY_COPY.es.statusEstablished }));
    tab('diagnostic');
    fireEvent.click(screen.getByRole('button',{name:'Actualizar apoyo diagnóstico'}));
    await screen.findByText('SYNTHETIC_SELECTED_DIAGNOSIS');
    expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
    tab('plan'); recheckPrivacy(); tab('diagnostic');
    fireEvent.click(screen.getByRole('button',{name:'Preparar pauta'}));
    await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
    expect(vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0].intent.diagnosis).toEqual({label:'SYNTHETIC_SELECTED_DIAGNOSIS',module_id:'synthetic-module',status:'established',origin:'episode'});
  });

  it('keeps a late proposal out of a new episode and clears its review context', async () => {
    let resolve!: (value: TherapeuticFlowResponse) => void;
    const delayed=new Promise<TherapeuticFlowResponse>(done=>{resolve=done;});
    vi.mocked(api.generateTherapeuticFlow).mockReturnValueOnce(delayed);
    vi.spyOn(window,'confirm').mockReturnValue(true);
    await openPlan();
    const encounter=screen.getByTestId('note-encounter').textContent;
    fireEvent.click(screen.getByRole('button',{name:'Preparar pauta'}));
    const request=vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    fireEvent.click(screen.getByRole('button',{name:'Nueva nota'}));
    await act(async()=>{resolve(flowResponse(request));await delayed;});
    expect(screen.getByTestId('note-encounter').textContent).not.toBe(encounter);
    tab('plan');
    expect(screen.getByLabelText('Diagnóstico o patología')).toHaveValue('');
    expect(screen.queryByLabelText('Medicación y pauta completa')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox',{name:THERAPY_COPY.es.privacy})).not.toBeChecked();
  });

  it('never turns green from a validation response after an edit', async () => {
    let resolve!: (value: Awaited<ReturnType<typeof api.validateTherapeuticPlan>>) => void;
    const delayed = new Promise<Awaited<ReturnType<typeof api.validateTherapeuticPlan>>>(done => { resolve = done; });
    vi.mocked(api.validateTherapeuticPlan).mockReturnValueOnce(delayed);
    await openPlan(); await generate(); confirm();
    fireEvent.click(screen.getByRole('button', { name: 'Validar pauta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Editar pauta' }));
    change('Monitorización', 'SYNTHETIC_EDIT_DURING_VALIDATION');
    await act(async () => { resolve({ blocked: false, issues: [], review: syntheticTherapeuticReview() }); await delayed; });
    expect(screen.queryByRole('button', { name: 'Pauta validada' })).not.toBeInTheDocument();
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Pendiente');
    reviewForExport(); expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  });

  it.each(['preflight','export'] as const)('does not download a stale note edited during %s', async stage => {
    let release!: () => void;
    const delayed = new Promise<void>(done => { release = done; });
    if (stage === 'preflight') vi.mocked(api.preflightClinicalNote).mockImplementationOnce(async () => { await delayed; return { blocked: false, findings: [] }; });
    else vi.mocked(api.exportClinicalNote).mockImplementationOnce(async () => { await delayed; return { filename: 'stale.pdf', blob: new Blob(['SYNTHETIC']) }; });
    await openPlan(); await generate(); await validate(); reviewForExport();
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    if (stage === 'export') await waitFor(() => expect(api.exportClinicalNote).toHaveBeenCalledTimes(1));
    tab('history'); change('Motivo de consulta', 'SYNTHETIC_CHANGED_DURING_EXPORT');
    await act(async () => { release(); await delayed; });
    expect(api.downloadBlob).not.toHaveBeenCalled();
    if (stage === 'preflight') expect(api.exportClinicalNote).not.toHaveBeenCalled();
  });

  it.each(['preflight','export'] as const)('revokes the current therapeutic receipt when %s authoritatively rejects it', async stage=>{
    await openPlan();await generate();await validate();
    expect(screen.getByRole('button',{name:'Pauta validada'})).toBeInTheDocument();
    if(stage==='preflight') vi.mocked(api.preflightClinicalNote).mockResolvedValueOnce({blocked:true,findings:[{severity:'STOP',code:'THERAPY_SOURCE_CHANGED',message:'SYNTHETIC_SOURCE_CHANGED'}]});
    else vi.mocked(api.exportClinicalNote).mockRejectedValueOnce(new api.ClinicalApiResponseError(422,'SYNTHETIC_RECEIPT_REJECTED','THERAPY_REVIEW_INVALID'));
    tab('export');
    expect(screen.getByRole('button',{name:'PDF'})).toBeEnabled();
    fireEvent.click(screen.getByRole('button',{name:'PDF'}));
    await screen.findByRole('alert');
    expect(api.downloadBlob).not.toHaveBeenCalled();
    expect(screen.getByRole('button',{name:'PDF'})).toBeDisabled();
    expect(screen.getByRole('checkbox',{name:/El médico ha revisado y valida/})).not.toBeChecked();
    tab('plan');
    expect(screen.queryByRole('button',{name:'Pauta validada'})).not.toBeInTheDocument();
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Pendiente');
    expect(screen.getByText(THERAPY_COPY.es.sourceChanged)).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Validar pauta'})).toBeDisabled();
  });

  it('keeps an invalid receipt or a changed language from authorizing output', async () => {
    await openPlan(); await generate();
    vi.mocked(api.validateTherapeuticPlan).mockResolvedValueOnce({ blocked: true, issues: [{severity:'STOP',code:'SYNTHETIC',message:'SYNTHETIC_REVIEW_REJECTED'}], review: null });
    confirm(); fireEvent.click(screen.getByRole('button', { name: 'Validar pauta' }));
    await screen.findByText('SYNTHETIC_REVIEW_REJECTED');
    expect(screen.queryByRole('button', { name: 'Pauta validada' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Validar pauta' }));
    await screen.findByRole('button', { name: 'Pauta validada' });
    await act(async () => { await i18n.changeLanguage('en'); });
    expect(screen.getByTestId('therapy-review-state')).toHaveTextContent('Medical validation pending');
    expect(screen.getByText(THERAPY_COPY.en.alertsStaleBanner)).toBeInTheDocument();
  });

  it('does not let the old general review checkbox bypass an unvalidated manual treatment', async () => {
    await openPlan(); change('Plan médico', 'SYNTHETIC_MANUAL_TREATMENT');
    reviewForExport();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
    expect(api.exportClinicalNote).not.toHaveBeenCalled();
    expect(screen.getByText(THERAPY_COPY.es.reviewNeeded)).toBeInTheDocument();
  });

  it('does not mistake unchanged canonical text for patient identifiers but screens every clinical edit', async () => {
    vi.mocked(api.generateTherapeuticFlow).mockImplementationOnce(async request=>{
      const response=flowResponse(request);
      response.plan!.sections.initial_actions='Use patient-specific assessment and address barriers to care.';
      return response;
    });
    await openPlan(); await generate();
    expect(screen.queryByText(/STOP: posible identificador/)).not.toBeInTheDocument();
    await validate();
    fireEvent.click(screen.getByRole('button',{name:'Editar pauta'}));
    change('Actuaciones iniciales','Use patient-specific assessment. Nombre: Juan Perez');
    confirm();
    expect(screen.getByRole('button',{name:/^Validar (pauta|cambios)$/})).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('STOP');
    expect(api.validateTherapeuticPlan).toHaveBeenCalledTimes(1);
  });

  it('refreshes an obsolete server preview in place while keeping stale copy and export disabled', async () => {
    const c = THERAPY_COPY.es;
    await openPlan(); await generate();
    const preview = openPreview();
    expect(await preview.findByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_SERVER_PREVIEW');
    expect(preview.getByTestId('therapy-preview-state')).toHaveTextContent(c.previewPending);
    expect(preview.getByRole('button', { name: c.previewCopy })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Editar pauta' }));
    change('Monitorización', 'SYNTHETIC_EDIT_AFTER_PREVIEW');
    expect(preview.getByText(c.previewStale)).toBeVisible();
    expect(preview.getByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_SERVER_PREVIEW');
    expect(preview.getByRole('button', { name: c.previewCopy })).toBeDisabled();
    vi.mocked(api.previewTherapeuticFlow).mockResolvedValueOnce({ blocked: false, reviewed: false, issues: [], sections: [], text: 'SYNTHETIC_UPDATED_PREVIEW' });
    const refresh = preview.getByRole('button', { name: c.previewRefresh });
    fireEvent.click(refresh);
    expect(refresh).toBeDisabled();
    expect(preview.getByText(c.previewLoading)).toBeVisible();
    await waitFor(() => expect(preview.getByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_UPDATED_PREVIEW'));
    expect(vi.mocked(api.previewTherapeuticFlow).mock.calls[1]![0].therapeutic_plan?.sections.monitoring).toBe('SYNTHETIC_EDIT_AFTER_PREVIEW');
    expect(preview.queryByText(c.previewStale)).not.toBeInTheDocument();
    expect(preview.getByRole('button', { name: c.previewCopy })).toBeEnabled();
    reviewForExport();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Word (.docx)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
  });

  it('binds preview requests to review and discharge changes and discards a late response from the old note', async () => {
    const c = THERAPY_COPY.es;
    type Response = Awaited<ReturnType<typeof api.previewTherapeuticFlow>>;
    let resolve!: (value: Response) => void;
    const delayed = new Promise<Response>(done => { resolve = done; });
    await openPlan(); await generate();
    vi.mocked(api.previewTherapeuticFlow).mockReturnValueOnce(delayed);
    const preview = openPreview();
    expect(preview.getByText(c.previewLoading)).toBeVisible();
    await validate();
    expect(preview.getByRole('button', { name: c.previewRefresh })).toBeEnabled();
    vi.mocked(api.previewTherapeuticFlow).mockResolvedValueOnce({ blocked: false, reviewed: true, issues: [], sections: [], text: 'SYNTHETIC_REVIEWED_PREVIEW' });
    fireEvent.click(preview.getByRole('button', { name: c.previewRefresh }));
    expect(await preview.findByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_REVIEWED_PREVIEW');
    expect(preview.getByTestId('therapy-preview-state')).toHaveTextContent(c.previewValidated);

    await act(async () => { resolve({ blocked: false, reviewed: false, issues: [], sections: [], text: 'SYNTHETIC_OLD_DRAFT_PREVIEW' }); await delayed; });
    expect(preview.getByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_REVIEWED_PREVIEW');
    tab('discharge');
    change('Instrucciones para el paciente', 'SYNTHETIC_NEW_DISCHARGE_INSTRUCTIONS');
    tab('plan');
    const reopened = openPreview();
    expect(reopened.getByText(c.previewStale)).toBeVisible();
    expect(reopened.getByRole('button', { name: c.previewCopy })).toBeDisabled();
    expect(api.previewTherapeuticFlow).toHaveBeenCalledTimes(2);
  });

  it('lets the physician retry a failed preview and identifies blocked server findings in an alert', async () => {
    const c = THERAPY_COPY.es;
    await openPlan(); await generate();
    vi.mocked(api.previewTherapeuticFlow).mockRejectedValueOnce(new Error('SYNTHETIC_PREVIEW_ERROR'));
    const preview = openPreview();
    expect(await preview.findByRole('alert')).toHaveTextContent('SYNTHETIC_PREVIEW_ERROR');
    vi.mocked(api.previewTherapeuticFlow).mockResolvedValueOnce({ blocked: true, reviewed: false,
      issues: [{ severity: 'STOP', code: 'SYNTHETIC_STOP', message: 'SYNTHETIC_BLOCKING_ISSUE' }], sections: [], text: '' });
    fireEvent.click(preview.getByRole('button', { name: c.previewRefresh }));
    const alert = await preview.findByTestId('therapy-preview-blocking-issues');
    const blocked = within(alert);
    expect(blocked.getByRole('heading', { name: c.flowBlockingIssuesTitle })).toBeVisible();
    expect(alert).toHaveRole('alert');
    expect(blocked.getByRole('listitem')).toHaveTextContent('SYNTHETIC_BLOCKING_ISSUE');
    expect(preview.queryByText('SYNTHETIC_PREVIEW_ERROR')).not.toBeInTheDocument();
    expect(preview.queryByRole('button', { name: c.previewCopy })).not.toBeInTheDocument();

    change(c.weight, '71');
    expect(preview.getByText(c.previewStale)).toBeVisible();
    expect(preview.queryByRole('alert')).not.toBeInTheDocument();
    vi.mocked(api.previewTherapeuticFlow).mockRejectedValueOnce(new Error('SYNTHETIC_LATEST_PREVIEW_ERROR'));
    fireEvent.click(preview.getByRole('button', { name: c.previewRefresh }));
    expect(await preview.findByRole('alert')).toHaveTextContent('SYNTHETIC_LATEST_PREVIEW_ERROR');
    expect(preview.queryByText('SYNTHETIC_BLOCKING_ISSUE')).not.toBeInTheDocument();
  });

  it('reports clipboard failures and success and clears feedback when the preview becomes stale', async () => {
    const c = THERAPY_COPY.es;
    userEvent.setup();
    const copyText = vi.spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('SYNTHETIC_CLIPBOARD_UNAVAILABLE'))
      .mockResolvedValue(undefined);
    await openPlan(); await generate();
    const preview = openPreview();
    await preview.findByTestId('therapy-preview-text');
    const copy = preview.getByRole('button', { name: c.previewCopy });
    fireEvent.click(copy);
    expect(await preview.findByText(c.previewCopyError)).toBeVisible();
    fireEvent.click(copy);
    expect(await preview.findByText(c.previewCopySuccess)).toBeVisible();
    expect(copyText).toHaveBeenCalledWith('SYNTHETIC_SERVER_PREVIEW');

    let finishCopy!: () => void;
    const pending = new Promise<void>(resolve => { finishCopy = resolve; });
    copyText.mockReturnValueOnce(pending);
    fireEvent.click(copy);
    change(c.weight, '71');
    expect(preview.getByRole('button', { name: c.previewCopy })).toBeDisabled();
    vi.mocked(api.previewTherapeuticFlow).mockResolvedValueOnce({ blocked: false, reviewed: false, issues: [], sections: [], text: 'SYNTHETIC_LATEST_SERVER_PREVIEW' });
    fireEvent.click(preview.getByRole('button', { name: c.previewRefresh }));
    await waitFor(() => expect(preview.getByTestId('therapy-preview-text')).toHaveTextContent('SYNTHETIC_LATEST_SERVER_PREVIEW'));
    const newCopy = preview.getByRole('button', { name: c.previewCopy });
    expect(newCopy).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(newCopy);
    expect(copyText).toHaveBeenCalledTimes(3);

    await act(async () => { finishCopy(); await pending; });
    expect(preview.queryByText(c.previewCopySuccess)).not.toBeInTheDocument();
    expect(preview.queryByText(c.previewCopyError)).not.toBeInTheDocument();
    expect(newCopy).not.toHaveAttribute('aria-disabled');
    fireEvent.click(newCopy);
    expect(await preview.findByText(c.previewCopySuccess)).toBeVisible();
    expect(copyText).toHaveBeenLastCalledWith('SYNTHETIC_LATEST_SERVER_PREVIEW');
  });

  it('rejects a non-canonical isoprenaline amount visibly and never sends the preparation facts', async () => {
    await openPlan();
    change('Consulta o petición', 'perfusión de isoprenalina, BAV completo, 80 años');
    change('Cantidad (mg)', '2,5');
    expect(screen.getByText(THERAPY_COPY.es.prepInvalid)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await waitFor(() => expect(screen.getAllByRole('alert').some(el=>el.textContent?.includes(THERAPY_COPY.es.prepInvalid))).toBe(true));
    expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Cantidad (mg)')).toHaveValue('2,5');
    expect(screen.getByLabelText('Consulta o petición')).toHaveValue('perfusión de isoprenalina, BAV completo, 80 años');
  });

  it('sends a manual label without a catalogue module as the canonical query, with the explicit status and origin', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], 'es');
    tab('history'); change('Edad', '44'); change('Motivo de consulta', 'SYNTHETIC_CASE');
    tab('plan');
    change('Diagnóstico o patología', 'EAP');
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.allergies }));
    fireEvent.click(screen.getByRole('checkbox', { name: THERAPY_COPY.es.privacy }));
    fireEvent.click(screen.getByRole('button', { name: 'Preparar pauta' }));
    await waitFor(() => expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(1));
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    expect(request.intent.query).toBe('EAP');
    expect(request.intent.diagnosis).toBeUndefined();
    expect(request.intent.diagnosis_status).toBe('hypothesis');
    expect(request.intent.diagnosis_origin).toBe('direct');
  });

  it('sends the established status from the radio with the isoprenaline query and no preparation the physician did not enter', async () => {
    await openPlan();
    fireEvent.click(screen.getByRole('radio', { name: THERAPY_COPY.es.statusEstablished }));
    change('Consulta o petición', 'perfusión de isoprenalina, BAV completo, 80 años');
    recheckPrivacy();
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await waitFor(() => expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(1));
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    expect(request.intent.query).toBe('perfusión de isoprenalina, BAV completo, 80 años');
    expect(request.intent.diagnosis_status).toBe('established');
    expect(request.intent.diagnosis_origin).toBe('direct');
    expect(request.facts?.infusion_preparation).toBeUndefined();
    expect(request.facts?.infusion_proposal).toBeUndefined();
    // The age is never read as weight: no weight is sent for the fixed dose.
    expect(request.context.weight_kg).toBe(70);
  });

  it('requires re-evaluation on the FAST proposal alerts after a case edit and keeps STOP visible', async () => {
    const c = THERAPY_COPY.es;
    await openPlan();
    await generate();
    vi.mocked(api.generateTherapeuticFlow).mockImplementationOnce(async request => {
      const response = flowResponse(request);
      response.flow.alerts = [
        { code: 'SYNTHETIC_CLEAR', state: 'clear_within_coverage', severity: 'REVIEW', affected: 'plan',
          message: 'SYNTHETIC_COVERAGE_MESSAGE', action: 'SYNTHETIC_COVERAGE_ACTION', source_refs: [] },
        { code: 'SYNTHETIC_STOP', state: 'detected', kind: 'contraindication', severity: 'STOP', affected: 'plan',
          message: 'SYNTHETIC_STOP_MESSAGE', action: 'SYNTHETIC_STOP_ACTION', source_refs: [] },
      ];
      return response;
    });
    change(c.flowQuery, 'SYNTHETIC_FAST_QUERY');
    fireEvent.click(screen.getByRole('button', { name: c.flowRun }));

    const result = within(await screen.findByTestId('flow-result'));
    expect(result.getAllByTestId('flow-alert-status').map(node => node.textContent)).toEqual([
      expect.stringContaining(c.alertDetected), expect.stringContaining(c.alertClear),
    ]);
    expect(result.getByRole('button', { name: c.flowApply })).toBeEnabled();

    change(c.weight, '71');

    expect(screen.getByText(c.flowStale)).toBeVisible();
    expect(result.queryByText(c.alertClear, { exact: false })).not.toBeInTheDocument();
    expect(result.getAllByTestId('flow-alert-status')).toHaveLength(2);
    for (const status of result.getAllByTestId('flow-alert-status')) {
      expect(status).toHaveTextContent(c.alertReevaluate);
    }
    expect(result.getByText(c.alertSeverityStop)).toBeVisible();
    expect(result.getByText('SYNTHETIC_STOP_ACTION')).toBeVisible();
    expect(result.getByRole('button', { name: c.flowApply })).toBeDisabled();
  });

  it('marks a FAST proposal stale when only the query changes and keeps the existing plan', async () => {
    const c = THERAPY_COPY.es;
    await openPlan();
    await generate();
    const initialQuery = 'Consulta sintética alfa';
    change(c.flowQuery, initialQuery);
    fireEvent.click(screen.getByRole('button', { name: c.flowRun }));

    const result = within(await screen.findByTestId('flow-result'));
    const apply = result.getByRole('button', { name: c.flowApply });
    expect(apply).toBeEnabled();
    change(c.flowQuery, `  ${initialQuery}  `);
    expect(apply).toBeEnabled();

    change(c.flowQuery, 'Consulta sintética beta');

    expect(screen.getByText(c.flowStale)).toBeVisible();
    expect(apply).toBeDisabled();
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(2);
    change(c.flowQuery, ' ');
    expect(apply).toBeDisabled();
  });

  it.each([false, true])('regenerates an applied FAST plan from its visible query with manual selection %s', async hasSelection => {
    const c = THERAPY_COPY.es;
    await openPlan();
    if (!hasSelection) {
      change(c.module, '');
      change(c.diagnosis, '');
    }
    const query = 'SYNTHETIC_FAST_QUERY';
    change(c.flowQuery, query);
    if (!hasSelection) recheckPrivacy();
    fireEvent.click(screen.getByRole('button', { name: c.flowRun }));
    await screen.findByDisplayValue('SYNTHETIC_MEDICATION_REGIMEN');
    await validate();

    change(c.weight, '71');
    const warning = within(screen.getByTestId('therapy-alerts-stale'));
    const refresh = warning.getByRole('button', { name: c.regenerate });
    recheckPrivacy();
    expect(refresh).toBeEnabled();
    change(c.flowQuery, ' ');
    expect(refresh).toBeDisabled();
    const currentQuery = 'SYNTHETIC_FAST_QUERY_UPDATED';
    change(c.flowQuery, currentQuery);
    vi.mocked(api.generateTherapeuticFlow).mockImplementationOnce(async request => {
      const response = flowResponse(request);
      response.plan!.sections.medications = 'SYNTHETIC_FAST_REPLACEMENT';
      return response;
    });
    fireEvent.click(refresh);

    const apply = within(await screen.findByTestId('flow-result')).getByRole('button', { name: c.flowApply });
    expect(vi.mocked(api.generateTherapeuticFlow).mock.calls[1]![0]).toMatchObject({
      intent: { query: currentQuery },
      context: { weight_kg: 71 },
    });
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
    expect(screen.getByRole('button', { name: 'Validar pauta' })).toBeDisabled();
    expect(apply).toBeEnabled();
    change(c.flowQuery, 'SYNTHETIC_FAST_QUERY_AFTER_RESPONSE');
    expect(apply).toBeDisabled();
    change(c.flowQuery, currentQuery);
    expect(apply).toBeEnabled();
    fireEvent.click(apply);
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_FAST_REPLACEMENT');
    expect(screen.queryByTestId('therapy-alerts-stale')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Validar pauta' })).toBeDisabled();
  });

  it('discards a late FAST response when the query changed before the first plan', async () => {
    const c = THERAPY_COPY.es;
    let resolve!: (value: TherapeuticFlowResponse) => void;
    const delayed = new Promise<TherapeuticFlowResponse>(done => { resolve = done; });
    vi.mocked(api.generateTherapeuticFlow).mockReturnValueOnce(delayed);
    await openPlan();
    change(c.flowQuery, 'Consulta sintética alfa');
    fireEvent.click(screen.getByRole('button', { name: c.flowRun }));
    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];

    change(c.flowQuery, 'Consulta sintética beta');
    await act(async () => { resolve(flowResponse(request)); await delayed; });

    expect(screen.queryByTestId('flow-result')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(c.medications)).not.toBeInTheDocument();
    expect(screen.getByLabelText(c.flowQuery)).toHaveValue('Consulta sintética beta');
    expect(screen.getByRole('button', { name: c.flowRun })).toBeEnabled();
  });

  it('prepares the selected reference directly when a different FAST query remains in the field', async () => {
    const c = THERAPY_COPY.es;
    await openPlan();
    change(c.flowQuery, 'Consulta sintética conservada');

    await generate();

    const request = vi.mocked(api.generateTherapeuticFlow).mock.calls[0]![0];
    expect(request.intent.diagnosis?.module_id).toBe('synthetic-module');
    expect(request.intent.query).toBeUndefined();
    expect(screen.getByLabelText(c.flowQuery)).toHaveValue('Consulta sintética conservada');
    expect(screen.getByLabelText(c.medications)).toHaveValue('SYNTHETIC_MEDICATION_REGIMEN');
  });

  it('renders the service infusion proposal with its own rates and sends only the chosen volume, never a weight', async () => {
    const proposal: NonNullable<TherapeuticFlow['infusion_proposal']> = {
      drug: 'isoprenaline', dose_unit: 'microgram/min', initial_dose_mcg_min: 5, dose_mcg_min: 5, amount_mg: 1, base_amount_mg: 1, concentration_multiplier: 1,
      selected_final_volume_ml: null,
      options: [
        { final_volume_ml: 100, concentration_mcg_ml: 10, rate_ml_h: 30, base_concentration_mcg_ml: 10, base_rate_ml_h: 30 },
        { final_volume_ml: 250, concentration_mcg_ml: 4, rate_ml_h: 75, base_concentration_mcg_ml: 4, base_rate_ml_h: 75 },
        { final_volume_ml: 500, concentration_mcg_ml: 2, rate_ml_h: 150, base_concentration_mcg_ml: 2, base_rate_ml_h: 150 },
      ],
      weight_required: false, stock_assumed: false, operational_preparation_confirmed: false,
      ampoule_message: 'SYNTHETIC_AMPOULE_MESSAGE',
      owner_decision: { id: 'OWNER-ISOPRENALINE-FIXED-20261129', version: 1, path: 'SYNTHETIC_PATH', record_digest: '0'.repeat(64) },
      medication_text_digest: '0'.repeat(64),
    };
    vi.mocked(api.generateTherapeuticFlow).mockImplementation(async request => {
      const response = flowResponse(request);
      const rawVolume = request.facts?.infusion_proposal?.final_volume_ml;
      const volume = typeof rawVolume==='object'?clinicalNumber(rawVolume,{unit:'mL'}):rawVolume??null;
      const flow: TherapeuticFlow = { ...response.flow, infusion_proposal: { ...proposal, selected_final_volume_ml: volume } };
      if (response.plan) response.plan.flow = flow;
      return { ...response, flow };
    });
    await openPlan();
    change('Consulta o petición', 'perfusión de isoprenalina, BAV completo, 80 años');
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await screen.findByTestId('flow-infusion-proposal');
    expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('flow-infusion-not-evaluable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /250 mL/ }));
    await waitFor(() => expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(2));
    const second = vi.mocked(api.generateTherapeuticFlow).mock.calls[1]![0];
    expect(second.facts?.infusion_proposal).toEqual({ final_volume_ml: 250 });
    expect(second.facts?.infusion_proposal).not.toHaveProperty('weight_kg');
    expect(second.facts?.infusion_preparation).toBeUndefined();
  });

  it('a dose confirmed for one request never travels with another', async () => {
    vi.mocked(api.generateTherapeuticFlow).mockImplementation(async request => request.facts?.infusion_proposal?.dose_mcg_min !== undefined ? flowResponse(request) : {
      blocked: true, issues: [{ code: 'FLOW_DOSE_CONFIRMATION_REQUIRED', severity: 'REVIEW', message: 'SYNTHETIC_DOSE' }], plan: null,
      flow: { completeness: 'missing_data', recognized: { query: '', drug: 'isoprenaline', age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false, requested_dose_mcg_min: 10 }, dose_to_confirm: { value: 10, unit: 'microgram/min', origin: 'request_text' } },
    });
    await openPlan();
    const sent = () => vi.mocked(api.generateTherapeuticFlow).mock.calls.at(-1)![0].facts?.infusion_proposal;
    change('Consulta o petición', 'isoprenalina 10 mcg/min, BAV completo');
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    const confirm = await screen.findByRole('button', { name: 'Confirmo isoprenalina 10 mcg/min' });
    expect(sent()).toBeUndefined();
    expect(screen.getByTestId('flow-dose-quote').textContent).toBe('«isoprenalina 10 mcg/min, BAV completo»');
    fireEvent.click(confirm);
    await waitFor(() => expect(sent()).toEqual({ dose_mcg_min: 10 }));
    change('Consulta o petición', 'isoprenalina 10 mcg/min, BAV completo, segunda petición');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Consultar' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await waitFor(() => expect(api.generateTherapeuticFlow).toHaveBeenCalledTimes(3));
    expect(sent()?.dose_mcg_min).toBeUndefined();
  });

  it('the initial dose is confirmed beside the request before any infusion, and the confirmation stays with the volume chosen', async () => {
    vi.mocked(api.generateTherapeuticFlow).mockImplementation(async request => request.facts?.infusion_proposal?.dose_mcg_min !== undefined ? flowResponse(request) : {
      blocked: true, issues: [{ code: 'FLOW_DOSE_CONFIRMATION_REQUIRED', severity: 'REVIEW', message: 'SYNTHETIC_DOSE' }], plan: null,
      flow: { completeness: 'missing_data', recognized: { query: '', drug: 'isoprenaline', age_years: null, weight_kg: null, diagnosis: null, unknown_drug_request: false, requested_dose_mcg_min: null }, dose_to_confirm: { value: 5, unit: 'microgram/min', origin: 'emergency_initial' } },
    });
    await openPlan();
    change('Consulta o petición', 'isoprenalina según peso, BAV completo');
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    const confirm = await screen.findByRole('button', { name: 'Confirmo isoprenalina 5 mcg/min' });
    expect(screen.getByTestId('flow-dose-quote').textContent).toBe('«isoprenalina según peso, BAV completo»');
    expect(screen.queryByTestId('flow-infusion-proposal')).toBeNull();
    fireEvent.click(confirm);
    await waitFor(() => expect(vi.mocked(api.generateTherapeuticFlow).mock.calls.at(-1)![0].facts?.infusion_proposal).toEqual({ dose_mcg_min: 5 }));
  });

  it.each(['es','en','pt','zh'] as const)('provides a complete %s interface without changing canonical source text', async lang => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote/> }], lang);
    tab('plan');
    expect(screen.getByRole('heading', { name: THERAPY_COPY[lang].title })).toBeInTheDocument();
    expect(screen.getByLabelText(THERAPY_COPY[lang].diagnosis)).toBeInTheDocument();
    expect(Object.keys(THERAPY_COPY[lang]).sort()).toEqual(Object.keys(THERAPY_COPY.en).sort());
    expect(Object.values(THERAPY_COPY[lang]).every(value=>value.trim())).toBe(true);
    await screen.findByRole('option', { name: 'SYNTHETIC_REFERENCE' });
  });
});

it('does not revive a reviewed plan by undoing a coexisting diagnosis edit', async()=>{
  await openPlan(); await generate(); await validate();
  const input=screen.getByTestId('flow-coexisting');
  for(const value of ['SYNTHETIC','']) fireEvent.change(input,{target:{value}});
  expect(screen.getByRole('checkbox',{name:THERAPY_COPY.es.privacy})).not.toBeChecked();
  expect(screen.queryByRole('button',{name:'Pauta validada'})).toBeNull();
  reviewForExport();
  expect(screen.getByRole('button',{name:'JSON'})).toBeDisabled();
});

it('rejects an in-flight validation on discharge edit and requires privacy before retry', async()=>{
  let resolve!: (value: Awaited<ReturnType<typeof api.validateTherapeuticPlan>>) => void;
  const pending = new Promise<Awaited<ReturnType<typeof api.validateTherapeuticPlan>>>(done=>{resolve=done;});
  vi.mocked(api.validateTherapeuticPlan).mockReturnValueOnce(pending);
  await openPlan(); await generate(); confirm();
  fireEvent.click(screen.getByRole('button',{name:'Validar pauta'}));
  expect(api.validateTherapeuticPlan).toHaveBeenCalledOnce();
  tab('discharge');
  const field=within(screen.getByTestId('discharge-editor')).getAllByRole('textbox')[0]!;
  fireEvent.change(field,{target:{value:'SYNTHETIC'}});
  await act(async()=>{resolve({blocked:false,issues:[],review:syntheticTherapeuticReview()});await pending;});
  tab('export');
  expect(screen.getByRole('checkbox',{name:/El médico ha revisado/})).not.toBeChecked();
  tab('plan');
  expect(screen.getByRole('button',{name:'Validar pauta'})).toBeDisabled();
  recheckPrivacy();
  expect(screen.getByRole('button',{name:'Validar pauta'})).toBeEnabled();
});
