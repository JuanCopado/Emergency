import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import FinalPlanTransferPanel from './FinalPlanTransferPanel';
import MedicationReviewCard from './MedicationReviewCard';
import { TEXT_WORKSPACE_COPY } from './textWorkspaceCopy';
import { THERAPY_COPY } from './therapyCopy';

const copy = TEXT_WORKSPACE_COPY.es;
const transferProps = {
  text: 'مراجعة المتابعة',
  copy,
  labels: THERAPY_COPY.es,
  sectionLabels: copy.labels,
  current: { initial_actions: '', medications: '', monitoring: '', reassessment: '', disposition: 'ملاحظة سابقة' },
  busy: false,
};

beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('names the compared plan and exposes all finding severities in text', () => {
  const medication = {
    allergies: 'penicilina (exantema)',
    meds: 'amoxicilina 500 mg cada 8 h\nenalapril 10 mg cada 24 h\nenalapril 20 mg cada 24 h\nmetformina 850 mg cada 12 h',
    plan: 'se suspende enalapril',
  };
  const { rerender } = render(<MedicationReviewCard {...medication} planState="free"/>);
  const card = screen.getByRole('region', { name: 'Revisión de medicación habitual frente al plan' });
  expect(card).toHaveTextContent('Se compara con el plan de texto libre.');
  const findings = within(card).getAllByRole('listitem');
  expect(findings.map(finding => finding.textContent)).toEqual(expect.arrayContaining([
    expect.stringMatching(/^Alerta\. .*amoxicilina/),
    expect.stringMatching(/^Advertencia\. .*enalapril/),
    expect.stringMatching(/^Información\. .*metformina/),
  ]));
  expect(findings.every(finding => finding.classList.contains('[overflow-wrap:anywhere]'))).toBe(true);

  rerender(<MedicationReviewCard {...medication} planState="structured_pending"/>);
  expect(card).toHaveTextContent('Se compara con la pauta estructurada pendiente de revisión.');
  rerender(<MedicationReviewCard {...medication} planState="structured_reviewed"/>);
  expect(card).toHaveTextContent('Se compara con la pauta estructurada revisada.');
  rerender(<MedicationReviewCard {...medication} planState="stale"/>);
  expect(card).toHaveTextContent('Se compara con una pauta estructurada desactualizada.');
});

it('restores keyboard focus when a transfer is applied and undone', async () => {
  const user = userEvent.setup();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  function TransferHarness() {
    const [transferred, setTransferred] = useState(false);
    return <FinalPlanTransferPanel {...transferProps} ignoredFields={[]} state={transferred ? 'review_required' : 'pending'}
      canUndo={transferred} transferredTarget={transferred ? 'disposition' : null}
      onApply={() => setTransferred(true)} onUndo={() => { setTransferred(false); return true; }}/>;
  }
  render(<TransferHarness/>);
  const select = screen.getByRole('combobox');
  await user.tab();
  expect(select).toHaveFocus();
  await user.selectOptions(select, 'disposition');
  const apply = screen.getByRole('button', { name: copy.planTransferApply });
  await user.tab();
  expect(apply).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(confirm).toHaveBeenCalledOnce();
  const undo = screen.getByRole('button', { name: copy.planTransferUndo });
  expect(undo).toHaveFocus();
  expect(apply).toBeDisabled();
  await user.keyboard('{Enter}');
  expect(select).toHaveFocus();
  expect(apply).toBeEnabled();
});

it('updates mounted live regions and marks both snippets for automatic bidi direction', async () => {
  const user = userEvent.setup();
  const actions = { canUndo: false, transferredTarget: null, onApply: vi.fn(), onUndo: vi.fn() };
  const { rerender } = render(<FinalPlanTransferPanel {...transferProps} {...actions} state="none" ignoredFields={[]}/>);
  const state = screen.getByTestId('final-plan-transfer-status');
  const ignored = screen.getByTestId('final-plan-transfer-ignored');
  expect(state).toHaveAttribute('role', 'status');
  expect(ignored).toHaveAttribute('role', 'status');
  expect(state).toBeEmptyDOMElement();
  expect(ignored).toBeEmptyDOMElement();
  expect(screen.getByTestId('final-plan-source')).toHaveAttribute('dir', 'auto');

  rerender(<FinalPlanTransferPanel {...transferProps} {...actions} state="pending" ignoredFields={['tests', 'unassigned']}/>);
  expect(screen.getByTestId('final-plan-transfer-status')).toBe(state);
  expect(screen.getByTestId('final-plan-transfer-ignored')).toBe(ignored);
  expect(state).toHaveTextContent(copy.planTransferPending);
  expect(ignored).toHaveTextContent(`Secciones no trasladadas: ${copy.labels.tests}, ${copy.labels.unassigned}.`);
  await user.selectOptions(screen.getByRole('combobox'), 'disposition');
  expect(screen.getByText('ملاحظة سابقة')).toHaveAttribute('dir', 'auto');
});
