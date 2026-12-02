import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { ClinicalNoteDraftProvider, useNoteDraftField } from './draft';
import FinalTextExportNotice from './FinalTextExportNotice';
import type { NoteField } from './textStructuring';

const EMPTY: Record<NoteField, string> = { chief: '', hpi: '', pmh: '', meds: '', allergies: '', exam: '', problems: '', plan: '' };

function Harness({ current, onReview }: { current: Record<NoteField, string>; onReview: () => void }) {
  const [finalText, setFinalText] = useNoteDraftField('workspaceFinal');
  return <>
    <textarea aria-label="synthetic final document" value={finalText} onChange={event => setFinalText(event.target.value)} />
    <FinalTextExportNotice current={current} onReview={onReview} />
  </>;
}

function setup(finalText: string, current = EMPTY) {
  const onReview = vi.fn();
  render(<ClinicalNoteDraftProvider><Harness current={current} onReview={onReview} /></ClinicalNoteDraftProvider>);
  fireEvent.change(screen.getByLabelText('synthetic final document'), { target: { value: finalText } });
  return { onReview };
}

beforeEach(async () => { await i18n.changeLanguage('es'); });
afterEach(cleanup);

describe('final document discrepancies at the export destination', () => {
  it('does not add a warning when the supported final fields match the note', () => {
    setup('Motivo de consulta: SYNTHETIC_REVIEWED', { ...EMPTY, chief: 'SYNTHETIC_REVIEWED' });
    expect(screen.queryByTestId('final-text-export-notice')).toBeNull();
  });

  it.each([
    ['Pruebas complementarias:\nSYNTHETIC_LAB 12 g/dL', /Pruebas complementarias/],
    ['Evolución:\nSYNTHETIC_REASSESSMENT', /Evolución/],
  ])('keeps a notice when only an unsupported final section is present: %s', (text, section) => {
    const { onReview } = setup(text);
    const notice = screen.getByTestId('final-text-export-notice');
    expect(notice.textContent).toMatch(section);
    fireEvent.click(within(notice).getByRole('button'));
    expect(onReview).toHaveBeenCalledTimes(1);
  });

  it('makes an explicitly empty section visible without silently erasing the structured value', () => {
    const current = { ...EMPTY, allergies: 'SYNTHETIC_ALLERGY' };
    setup('Alergias:', current);
    expect(screen.getByTestId('final-text-export-notice').textContent).toMatch(/Alergias/);
    expect(current.allergies).toBe('SYNTHETIC_ALLERGY');
  });

  it('shows pending supported edits and offers a return to the final-text review', () => {
    const { onReview } = setup('Motivo de consulta: SYNTHETIC_NEW', { ...EMPTY, chief: 'SYNTHETIC_OLD' });
    expect(screen.getByTestId('final-text-export-notice').textContent).toMatch(/Motivo de consulta/);
    fireEvent.click(screen.getByTestId('final-text-export-review'));
    expect(onReview).toHaveBeenCalledTimes(1);
  });
});
