import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DiagnosisTools from '../clinical-note/DiagnosisTools';

const show = (moduleId: string, weightKg?: string) => render(<MemoryRouter><DiagnosisTools moduleId={moduleId} weightKg={weightKg} /></MemoryRouter>);

describe('Diagnosis tools cited by the canon', () => {
  it('links the sepsis module to the existing norepinephrine calculator with the case weight only', () => {
    show('sepsis-shock', '70');
    expect(screen.getByTestId('diagnosis-tool-norepinephrine')).toHaveAttribute('href', '/calculator?drug=norepinephrine&weight=70');
  });
  it('offers nothing for a module without a canon-cited tool', () => {
    show('anaphylaxis');
    expect(screen.queryByTestId('diagnosis-tools')).toBeNull();
  });
});
