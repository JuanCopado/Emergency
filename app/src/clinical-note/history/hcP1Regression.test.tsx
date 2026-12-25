/**
 * P1 regressions with the exact synthetic cases of the Antigravity retest (05/12/2026) and the order of 06/12/2026
 * (HC-PLAN-01, HC-PT-01, HC-CLASIF-01, HC-LIBRE-01, HC-LIBRE-02). Fictitious data only.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { emptyState, makeDoc, upsertDoc } from '../integration/engine';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../draft';
import { buildClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';
import { planInputGate, reviewHash, toPlanInput } from './contract';
import ClinicalHistoryWorkspace from './ClinicalHistoryWorkspace';

const AG_BATCH_1 = [
  'Mulher 64 anos. Acude por disnea súbita y dolor torácico pleurítico desde hace 3 horas.',
  'HTA, DM2 en tratamiento con metformina 850 mg/12h. Tomaba apixabán el año pasado.',
  'Alergia a penicilina.',
  'Peso 78 kg.',
  'POCUS: ventrículo derecho dilatado, sin derrame pericárdico.',
  'Não se descarta tromboembolismo pulmonar. Iniciado O2 em cânula nasal 3 L/min, paracetamol 1 g EV.',
].join('\n');
const AG_BATCH_2 = 'Nega alergia à dipirona.\nCorreção: peso real medido 80 kg (não 78 kg).';

const stateOf = (...texts: string[]) => texts.reduce((state, text, index) => upsertDoc(state, makeDoc({ id: `b${index + 1}`, name: `${index + 1}`, kind: 'paste', text })), emptyState());
const all = (history: ReturnType<typeof buildClinicalHistory>) => [...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified];
const entry = (history: ReturnType<typeof buildClinicalHistory>, text: RegExp) => all(history).find(item => text.test(item.text));

beforeAll(async () => { await i18n.changeLanguage('es'); });

describe('HC-PLAN-01 · corrected weight 78 -> 80 kg', () => {
  const history = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2));

  it('keeps both statements with source, 78 kg superseded and 80 kg pending review; no value usable for calculation', () => {
    expect(history.reconciliation.weight).toMatchObject({ status: 'correction_pending_review', candidate: '80', value: null, calcAllowed: false });
    expect(entry(history, /^Peso 78 kg/)?.reconciliation?.role).toBe('superseded');
    expect(entry(history, /^Correção: peso real/)?.reconciliation?.role).toBe('correction_pending');
    // The correction is shown with the vitals, not lost as unclassified text.
    expect(history.vitals.map(item => item.text)).toEqual(['Peso 78 kg.', 'Correção: peso real medido 80 kg (não 78 kg).']);
    expect(history.unclassified).toEqual([]);
    const text = renderHistory(history, { language: 'es' });
    expect(text).toContain('Peso 78 kg. (peso 78 kg: sustituido por una corrección posterior; no se usa en cálculos)');
    expect(text).toContain('peso: corrección escrita a 80 kg (sustituye a 78 kg); pendiente de confirmación médica, cálculo dependiente bloqueado');
    expect(text).toContain('¿Confirma la corrección de peso (80 kg)?');
  });

  it('after a receipt bound to the exact data only 80 kg is current; a new change invalidates it', () => {
    const receipt = { field: 'weight' as const, value: '80', fingerprint: history.reconciliation.weight.fingerprint };
    const confirmed = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2), [receipt]);
    expect(confirmed.reconciliation.weight).toMatchObject({ status: 'reconciled', value: '80', calcAllowed: true });
    expect(confirmed.conflicts.some(conflict => conflict.code === 'fact_reconciliation')).toBe(false);
    // The correction states two weights (80, not 78): each value has its own mark with its figure (Work C7).
    expect(renderHistory(confirmed, { language: 'es' })).toContain('(não 78 kg). (peso 80 kg: valor vigente confirmado por el médico) (peso 78 kg: sustituido por una corrección posterior; no se usa en cálculos)');
    const changed = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2, 'Peso 83 kg.'), [receipt]);
    expect(changed.reconciliation.weight).toMatchObject({ status: 'conflicted', calcAllowed: false, value: null });
  });

  it('two weights without clarification are conflicted, with the focal question and no usable value', () => {
    const conflicted = buildClinicalHistory(stateOf('Peso 78 kg.', 'Peso 80 kg.'));
    expect(conflicted.reconciliation.weight).toMatchObject({ status: 'conflicted', value: null, calcAllowed: false });
    expect(renderHistory(conflicted, { language: 'es' })).toContain('¿Cuál es el peso actual (78 kg / 80 kg)?');
  });

  it('the plan contract 0.2.0-draft never opens calculations, even reviewed and reconciled', () => {
    const receipt = { field: 'weight' as const, value: '80', fingerprint: history.reconciliation.weight.fingerprint };
    const age = history.reconciliation.age;
    // The age of the text is a critical value too: unconfirmed, it keeps its own reason in the gate.
    expect(age).toMatchObject({ value: null, unconfirmed: true, calcAllowed: false });
    const onlyWeight = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2), [receipt]);
    expect(planInputGate(toPlanInput(onlyWeight, { episode: 'ep-p1', version: onlyWeight.version, hash: reviewHash(onlyWeight) }, 'ep-p1')).reasons).toEqual(['contract_not_agreed', 'critical_values_unreconciled']);
    const ageReceipt = { field: 'age' as const, value: age.candidate!, fingerprint: age.fingerprint, ...(age.numericSourceFingerprint ? { numericSourceFingerprint: age.numericSourceFingerprint } : {}) };
    const confirmed = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2), [receipt, ageReceipt]);
    const payload = toPlanInput(confirmed, { episode: 'ep-p1', version: confirmed.version, hash: reviewHash(confirmed) }, 'ep-p1');
    expect(payload.contract).toMatchObject({ version: '0.2.0-draft', runtime_allowed: false });
    expect(payload.receipt.reviewed).toBe(true);
    expect(payload.critical.find(field => field.field === 'weight')).toMatchObject({ state: 'reconciled', value: '80', calc_allowed_by_history: true });
    expect(planInputGate(payload)).toEqual({ calculationsAllowed: false, reasons: ['contract_not_agreed'] });
    const pending = toPlanInput(history);
    const weight = pending.critical.find(field => field.field === 'weight')!;
    expect(weight.superseded_fact_ids).toHaveLength(2);
    expect(pending.facts.find(fact => fact.text === 'Peso 78 kg.')?.state).toBe('superseded');
    expect(planInputGate(pending).reasons).toEqual(['contract_not_agreed', 'no_valid_human_receipt', 'critical_values_unreconciled', 'material_conflicts_open']);
  });
});

describe('HC-PT-01 · allergy polarity and medication status', () => {
  const history = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2));
  const text = renderHistory(history, { language: 'es' });

  it('a specific denial is not an allergy nor «no allergies»; the true allergy is kept, once', () => {
    expect(entry(history, /^Nega alergia/)?.allergyPolarity).toBe('denied');
    expect(entry(history, /^Alergia a penicilina/)?.allergyPolarity).toBe('allergic');
    expect(text).toMatch(/Alergias:\n- Alergia a penicilina\. ⟨aportación 1⟩\nAlergias negadas expresamente \(negación específica; no equivale a «sin alergias»\):\n- Nega alergia à dipirona\. ⟨aportación 2⟩/);
    expect(text.match(/Alergia a penicilina/g)).toHaveLength(1);
    expect(text).not.toMatch(/sin alergias conocidas|sem alergias/i);
  });

  it('current, past and administered medication are told apart, with literal doses', () => {
    expect(text).toContain('Medicación actual citada en antecedentes (fragmento literal):\n- metformina 850 mg/12h ⟨aportación 1⟩');
    expect(text).toContain('Medicación previa o suspendida (no actual):\n- Tomaba apixabán el año pasado. ⟨aportación 1⟩');
    expect(text).toContain('Tratamientos realizados:\n- Iniciado O2 em cânula nasal 3 L/min, paracetamol 1 g EV. ⟨aportación 1⟩');
    expect(history.medMentions[0]?.provenance.quote).toBe('metformina 850 mg/12h');
  });

  it('«no consta» stays different from a written denial', () => {
    expect(renderHistory(buildClinicalHistory(stateOf('Dolor torácico.')), { language: 'es' })).toContain('Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).');
    expect(renderHistory(buildClinicalHistory(stateOf('Nega alergia à dipirona.')), { language: 'es' })).toContain('Alergias: no consta');
  });
});

describe('HC-CLASIF-01 / HC-LIBRE-02 · segmentation and temporality', () => {
  const history = buildClinicalHistory(stateOf(AG_BATCH_1, AG_BATCH_2));

  it('suspicion and treatments written after a POCUS report are not part of the ultrasound', () => {
    expect(history.studies.map(study => study.text)).toEqual(['ventrículo derecho dilatado, sin derrame pericárdico.']);
    expect(entry(history, /^Não se descarta/)).toMatchObject({ section: 'diagnoses', certainty: 'suspected', negated: false });
    expect(entry(history, /^Iniciado O2/)).toMatchObject({ section: 'treatments_given', temporality: 'current' });
    expect(renderHistory(history, { language: 'es' })).toContain('- Não se descarta tromboembolismo pulmonar. (no confirmado)');
  });

  it('an illness of 3 hours is the current complaint, never «antecedente, no actual»', () => {
    expect(entry(history, /^Acude por disnea/)).toMatchObject({ section: 'chief', temporality: 'current' });
    expect(renderHistory(history, { language: 'es' })).not.toContain('desde hace 3 horas. (antecedente, no actual)');
  });

  it('negatives: a real exclusion stays ruled out and a real past history stays past', () => {
    const other = buildClinicalHistory(stateOf('Se descarta tromboembolismo pulmonar.', 'Infarto de miocardio hace 5 años.'));
    expect(entry(other, /^Se descarta/)?.certainty).toBe('ruled_out');
    expect(entry(other, /^Infarto/)?.temporality).toBe('past');
  });
});

function Harness() {
  const [tab, setTab] = useState<'text' | 'export'>('text');
  const { reset } = useClinicalNoteDraft();
  return (
    <>
      <button onClick={() => setTab(tab === 'text' ? 'export' : 'text')}>tab</button>
      <button onClick={reset}>nuevo</button>
      {tab === 'text' ? <ClinicalHistoryWorkspace /> : <p>export</p>}
    </>
  );
}
const addBatch = (text: string) => {
  fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('hc-add'));
};

describe('HC-LIBRE-01 · the history survives tab changes; a new episode starts empty', () => {
  it('keeps batches, draft, corrections and review state across tabs, and clears them only with a new episode', () => {
    render(<ClinicalNoteDraftProvider><Harness /></ClinicalNoteDraftProvider>);
    addBatch(AG_BATCH_1);
    addBatch(AG_BATCH_2);
    fireEvent.change(screen.getByTestId('hc-input'), { target: { value: 'borrador sin añadir' } });
    // Reconciliation is required before any dependent use, then confirmed explicitly, with the sentences it was read from.
    expect(screen.getByTestId('hc-recon-quote-weight').textContent).toMatch(/«[^»]*78 kg[^»]*».*«[^»]*80 kg[^»]*»/s);
    expect(within(screen.getByTestId('hc-recon-weight')).getByTestId('hc-recon-superseded').textContent).toContain('78 kg');
    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    expect(screen.getByTestId('hc-recon-confirmed').textContent).toContain('80 kg');
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByText('tab'));
    expect(screen.queryByTestId('hc-workspace')).toBeNull();
    fireEvent.click(screen.getByText('tab'));
    expect(screen.getAllByTestId('hc-batch')).toHaveLength(2);
    expect((screen.getByTestId('hc-input') as HTMLTextAreaElement).value).toBe('borrador sin añadir');
    expect(screen.getByTestId('hc-recon-confirmed').textContent).toContain('80 kg');
    expect((screen.getByTestId('hc-reviewed') as HTMLInputElement).checked).toBe(true);
    // A new episode is explicit and does not carry anything over.
    fireEvent.click(screen.getByText('nuevo'));
    expect(screen.queryAllByTestId('hc-batch')).toHaveLength(0);
    expect((screen.getByTestId('hc-input') as HTMLTextAreaElement).value).toBe('');
  });

  it('a review is invalidated when the weight is changed again after confirmation', () => {
    render(<ClinicalNoteDraftProvider><Harness /></ClinicalNoteDraftProvider>);
    addBatch(AG_BATCH_1);
    addBatch(AG_BATCH_2);
    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    addBatch('Peso 83 kg.');
    expect((screen.getByTestId('hc-reviewed') as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByTestId('hc-recon-confirmed')).toBeNull();
    expect(screen.getAllByTestId('hc-recon-confirm-weight').map(button => button.textContent)).toEqual(['Usar 80 kg como vigente', 'Usar 83 kg como vigente']);
  });
});

describe('UX-PR220-02/03/06 (Antigravity UX retest 06/12/2026) · reconciliation state, allergy polarity and touch targets', () => {
  it('shows a jump link while data are open, a resolved panel after confirmation, marks the superseded figure, distinguishes allergy from denial and gives 44 px summaries', () => {
    render(<ClinicalNoteDraftProvider><Harness /></ClinicalNoteDraftProvider>);
    addBatch(AG_BATCH_1);
    addBatch(AG_BATCH_2);
    const panel = screen.getByTestId('hc-recon');
    expect(panel.getAttribute('role')).toBe('alert');
    expect(panel.className).toContain('border-danger');
    expect(screen.getByTestId('hc-recon-jump').getAttribute('href')).toBe('#hc-recon');
    // The replaced 78 kg sentence carries the same mark as the document; the correction is pending.
    const exam = within(screen.getByTestId('hc-section-exam'));
    expect(exam.getByText('Peso 78 kg.').parentElement?.textContent).toMatch(/sustituido por una corrección posterior/);
    expect(exam.getByText(/^Correção: peso real/).parentElement?.textContent).toMatch(/corrección pendiente de confirmación médica/);
    const allergies = within(screen.getByTestId('hc-section-allergies_meds'));
    expect(allergies.getByText('Alergia a penicilina.').parentElement?.querySelector('[data-testid="hc-allergy-active"]')?.textContent).toBe('alergia');
    expect(allergies.getByText('Nega alergia à dipirona.').parentElement?.querySelector('[data-testid="hc-allergy-denied"]')?.textContent).toBe('negada');
    expect(allergies.getByText('Alergia a penicilina.').parentElement?.querySelector('[data-testid="hc-allergy-denied"]')).toBeNull();
    for (const summary of screen.getByTestId('hc-workspace').querySelectorAll('summary')) expect(summary.className).toContain('min-h-[44px]');
    fireEvent.click(screen.getByTestId('hc-recon-confirm-weight'));
    expect(panel.getAttribute('role')).toBe('status');
    expect(panel.className).toContain('border-ok');
    expect(panel.textContent).toContain('Datos críticos confirmados');
    expect(panel.textContent).not.toContain('hasta su confirmación');
    expect(screen.queryByTestId('hc-recon-jump')).toBeNull();
    expect(exam.getByText(/^Correção: peso real/).parentElement?.textContent).toMatch(/valor vigente confirmado por el médico/);
  });
});

describe('Work 08/12 · the history panel marks only the reconciled field of a fragment that states two values', () => {
  it('«Peso 80 kg. ClCr vigente: 45 mL/min.» superseded by a confirmed 82 kg: the mark names the weight 80 kg, never the clearance', () => {
    render(<ClinicalNoteDraftProvider><Harness /></ClinicalNoteDraftProvider>);
    addBatch('Varón de 62 años con dolor torácico. Peso 78 kg.');
    addBatch('Evolución: Peso 80 kg. ClCr vigente: 45 mL/min.');
    addBatch('Pesaje definitivo en báscula: Peso 82 kg.');
    fireEvent.click(screen.getAllByTestId('hc-recon-confirm-weight').find(button => button.textContent?.includes('82'))!);
    const item = screen.getByText('Peso 80 kg. ClCr vigente: 45 mL/min.').parentElement!;
    const marks = [...item.querySelectorAll('[data-testid="hc-mark"]')].map(mark => mark.textContent);
    expect(marks).toEqual(['(peso 80 kg: sustituido por una corrección posterior; no se usa en cálculos)']);
    expect(item.textContent).not.toMatch(/aclaramiento|creatinina/);
  });
});
