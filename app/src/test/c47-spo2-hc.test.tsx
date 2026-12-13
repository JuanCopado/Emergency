// @vitest-environment jsdom
/**
 * C47 B1/B2: principal history component → review → use as report.
 * Synthetic data. Component interaction in jsdom, not a real-browser or physical export check.
 * CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import ClinicalHistoryWorkspace from '../clinical-note/history/ClinicalHistoryWorkspace';

beforeAll(async () => { await i18n.changeLanguage('es'); });

describe('C47 SpO2 · principal history component and reviewed report', () => {
  it.each([
    ['B1', 'SpO2 basal 94 %; SpO2 actual 88 %', ['SpO2 basal 94 %', 'SpO2 actual 88 %'], []],
    ['B2', 'SpO2 92 % basal y 88 % ahora', ['SpO2 92 % basal y 88 % ahora'], []],
    ['case after plan', 'Plan: seguimiento.\nCASE B1: SpO2 basal 94 %; SpO2 actual 88 %', ['CASE B1: SpO2 basal 94 %', 'SpO2 actual 88 %'], ['seguimiento.']],
    // Composite retest requested by Work: B2 with and without prefix, a final separator and plan instructions kept.
    ['B2 after plan', 'Plan: seguimiento.\nSpO2 92 % basal y 88 % ahora', ['SpO2 92 % basal y 88 % ahora'], ['seguimiento.']],
    ['prefixed B2 after plan', 'Plan: seguimiento.\nCASE B2: SpO2 92 % basal y 88 % ahora', ['CASE B2: SpO2 92 % basal y 88 % ahora'], ['seguimiento.']],
    ['B1 with final separator after plan', 'Plan: control ambulatorio.\nSpO2 basal 94 %; SpO2 actual 88 %;', ['SpO2 basal 94 %', 'SpO2 actual 88 %'], ['control ambulatorio.']],
    ['instructions around the observation', 'Plan: control ambulatorio. Reevaluar en 24 h.\nSpO2 basal 94 %; SpO2 actual 88 %. Avisar si empeora.', ['SpO2 basal 94 %', 'SpO2 actual 88 %.'], ['control ambulatorio.', 'Reevaluar en 24 h.', 'Avisar si empeora.']],
  ] as const)('%s keeps the observations in section 6 and requires review before transfer', (_, text, literals, planned) => {
    const onUseAsReport = vi.fn((sent: string) => sent ? 'added' as const : 'exists' as const);
    render(<ClinicalHistoryWorkspace onUseAsReport={onUseAsReport} />);

    fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
    fireEvent.click(screen.getByTestId('hc-add'));

    const exam = screen.getByTestId('hc-section-exam');
    expect(exam).toBeVisible();
    expect(exam.querySelector('h4')?.textContent).toMatch(/^6\. /);
    for (const literal of literals) expect(exam.textContent).toContain(literal);
    expect(screen.queryByTestId('hc-unclassified')).not.toBeInTheDocument();
    const plan = screen.getByTestId('hc-section-plan');
    for (const instruction of planned) expect(plan.textContent).toContain(instruction);
    expect(plan.textContent).not.toContain('SpO2');

    const useReport = screen.getByTestId('hc-use-report');
    expect(useReport).toBeDisabled();
    fireEvent.click(useReport);
    expect(onUseAsReport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('hc-reviewed'));
    expect(useReport).toBeEnabled();
    fireEvent.click(useReport);
    expect(onUseAsReport).toHaveBeenCalledTimes(1);
    const sent = onUseAsReport.mock.calls[0]?.[0] ?? '';
    const start = sent.indexOf('\n6. ');
    const end = sent.indexOf('\n7. ', start + 1);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const sectionSix = sent.slice(start, end);
    for (const literal of literals) {
      expect(sectionSix).toContain(`${literal} ⟨aportación 1⟩`);
      expect(sent.split(literal)).toHaveLength(2);
    }
    const sectionTen = sent.slice(sent.indexOf('\n10. '));
    for (const instruction of planned) expect(sectionTen).toContain(`${instruction} ⟨aportación 1⟩`);
    expect(sectionTen).not.toContain('SpO2');

    // Withdrawing the review closes the transfer gate again.
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    expect(useReport).toBeDisabled();
    fireEvent.click(useReport);
    expect(onUseAsReport).toHaveBeenCalledTimes(1);
  });
});
