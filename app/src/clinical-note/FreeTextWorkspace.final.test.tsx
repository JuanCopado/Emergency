import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import FreeTextWorkspace from './FreeTextWorkspace';
import { ClinicalNoteDraftProvider } from './draft';
import type { FinalNoteField, FinalNoteValues } from './textStructuring';

const EMPTY: FinalNoteValues = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '', tests: '', evolution: '' };
const initial = { ...EMPTY, tests: 'SYNTHETIC_PREVIOUS 12 g/dL', evolution: 'SYNTHETIC_PREVIOUS_COURSE' };

function Harness({ applied, reviewPlan, locked = false }: { applied: (next: FinalNoteValues, changed: FinalNoteField[]) => void; reviewPlan: () => void; locked?: boolean }) {
  const [current, setCurrent] = useState(initial);
  return <>
    <output data-testid="synthetic-current">{JSON.stringify(current)}</output>
    <FreeTextWorkspace current={current} finalCurrent={current} onApply={vi.fn()} onApplyFinal={(next, changed) => { applied(next, changed); setCurrent(next); }} structuredPlanActive={locked} onReviewStructuredPlan={reviewPlan} onGoExport={vi.fn()} hasIdentifier={() => false} />
  </>;
}

async function setup(locked = false) {
  const user = userEvent.setup();
  const applied = vi.fn(); const reviewPlan = vi.fn();
  render(<ClinicalNoteDraftProvider><Harness applied={applied} reviewPlan={reviewPlan} locked={locked} /></ClinicalNoteDraftProvider>);
  return { user, applied, reviewPlan };
}

beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('reviewing final-text destinations', () => {
  it('keeps a corrected generated final pending until its new original is reviewed even after restructuring', async () => {
    const { user, applied } = await setup();
    const original = screen.getByTestId('free-text-original');
    const final = screen.getByTestId('free-text-final');
    fireEvent.change(original, { target: { value: 'Antecedentes: original A' } });
    await user.click(screen.getByTestId('free-text-structure'));
    await user.click(screen.getByTestId('free-text-generate'));
    fireEvent.change(final, { target: { value: 'Antecedentes: corrección manual A' } });
    fireEvent.change(original, { target: { value: 'Antecedentes: original B' } });
    await user.click(screen.getByTestId('free-text-structure'));
    for (const action of ['free-text-use-final', 'free-text-copy', 'free-text-download']) {
      expect(screen.getByTestId(action)).toBeDisabled();
    }
    expect(final).toHaveValue('Antecedentes: corrección manual A');
    fireEvent.change(final, { target: { value: 'Antecedentes: corrección manual B' } });
    expect(screen.getByTestId('free-text-use-final')).toBeDisabled();
    expect(applied).not.toHaveBeenCalled();
    await user.click(screen.getByTestId('free-text-acknowledge-source'));
    expect(screen.getByTestId('free-text-copy')).toBeEnabled();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByTestId('free-text-use-final'));
    expect(applied).toHaveBeenCalledWith(expect.objectContaining({ pmh: 'corrección manual B' }), ['pmh']);
    fireEvent.change(original, { target: { value: 'Antecedentes: original C' } });
    expect(screen.getByTestId('free-text-copy')).toBeDisabled();
    await user.click(screen.getByTestId('free-text-structure'));
    await user.click(screen.getByTestId('free-text-generate'));
    expect((final as HTMLTextAreaElement).value).toContain('original C');
    expect(screen.getByTestId('free-text-download')).toBeEnabled();
  });

  it('keeps a final written directly by the clinician independent of pasted originals', async () => {
    const { user, applied } = await setup();
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Antecedentes: final escrito a mano' } });
    fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Antecedentes: otro original' } });
    await user.click(screen.getByTestId('free-text-structure'));
    expect(screen.queryByTestId('free-text-acknowledge-source')).toBeNull();
    expect(screen.getByTestId('free-text-copy')).toBeEnabled();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByTestId('free-text-use-final'));
    expect(applied).toHaveBeenCalledWith(expect.objectContaining({ pmh: 'final escrito a mano' }), ['pmh']);
  });

  it('shows literal before/after values for tests and course and preserves the note when replacement is cancelled', async () => {
    const { user, applied } = await setup();
    const text = 'Pruebas complementarias:\nSYNTHETIC_REVIEWED 12,1 g/dL; Na 134 mmol/L\nEvolución:\nSYNTHETIC_NO_CHANGE — sin mejoría';
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: text } });
    const summary = screen.getByTestId('free-text-changes');
    const rows = within(summary).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    for (const row of rows) await user.click(row.querySelector('summary')!);
    expect(summary).toHaveTextContent('SYNTHETIC_PREVIOUS 12 g/dL');
    expect(summary).toHaveTextContent('SYNTHETIC_REVIEWED 12,1 g/dL; Na 134 mmol/L');
    expect(summary).toHaveTextContent('SYNTHETIC_NO_CHANGE — sin mejoría');
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getByTestId('free-text-use-final'));
    expect(applied).not.toHaveBeenCalled();
    expect(screen.getByTestId('synthetic-current')).toHaveTextContent(JSON.stringify(initial));
    expect(screen.getByTestId('free-text-final')).toHaveValue(text);
  });

  it('applies mapped fields, makes the remaining Plan explicit and provides a direct review action', async () => {
    const { user, applied, reviewPlan } = await setup(true);
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Pruebas:\nSYNTHETIC_NEW_TEST\nPlan:\nSYNTHETIC_PLAN' } });
    const warnings = screen.getByTestId('free-text-final-warnings');
    expect(warnings).toHaveTextContent('aún no se ha aplicado');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByTestId('free-text-use-final'));
    expect(applied).toHaveBeenCalledWith(expect.objectContaining({ tests: 'SYNTHETIC_NEW_TEST', plan: '' }), ['tests']);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('aún no se ha aplicado'));
    expect(screen.getByTestId('free-text-status').closest('div')).toContainElement(screen.getByTestId('free-text-final'));
    expect(screen.getByTestId('free-text-status')).toHaveTextContent('aún no se ha aplicado');
    await user.click(screen.getByTestId('free-text-review-plan'));
    expect(reviewPlan).toHaveBeenCalledOnce();
  });

  it('does not mark a proposal Plan applied when its only destination is an active structured plan', async () => {
    const { user, applied } = await setup(true);
    fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Plan:\nSYNTHETIC_PLAN' } });
    await user.click(screen.getByTestId('free-text-structure'));
    await user.click(screen.getByTestId('free-text-apply'));
    expect(screen.getByTestId('free-text-status')).toHaveTextContent('aún no se ha aplicado');
    expect(within(screen.getByRole('article', { name: 'Plan' })).queryByText('✓')).toBeNull();
    expect(applied).not.toHaveBeenCalled();
  });
});
