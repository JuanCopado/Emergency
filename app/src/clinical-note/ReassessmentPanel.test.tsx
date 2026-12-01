import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../i18n';
import { ClinicalNoteDraftProvider } from './draft';
import { ReassessmentPanel } from './ReassessmentPanel';

describe('ReassessmentPanel', () => {
  it('records, shows the latest, rejects a malformed time and removes an entry', () => {
    render(<ClinicalNoteDraftProvider><ReassessmentPanel /></ClinicalNoteDraftProvider>);
    expect(screen.queryByTestId('reassessment-list')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('08:30'), { target: { value: '99:99' } });
    fireEvent.click(screen.getByTestId('reassessment-add'));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByTestId('reassessment-list')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('08:30'), { target: { value: '08:30' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'improved' } });
    fireEvent.click(screen.getByTestId('reassessment-add'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('reassessment-list').querySelectorAll('li')).toHaveLength(1);
    expect(screen.getByTestId('reassessment-latest').textContent).toContain('08:30');
    const remove = screen.getByTestId('reassessment-list').querySelector('button')!;
    fireEvent.click(remove);
    expect(screen.queryByTestId('reassessment-list')).toBeNull();
  });
});
