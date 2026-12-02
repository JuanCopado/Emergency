import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import News2Result from '../components/News2Result';
import { renderAt } from './render';

describe('NEWS2 result presentation', () => {
  it('shows the contract band and components as readable text, never raw keys', async () => {
    await renderAt('/x', [{ path: '/x', element: <News2Result result={{ total: 11, trigger_band: 'high_7_or_more', components: { systolic_bp: 2, spo2: 2 }, single_parameter_score_3: false, spo2_scale: 1, warning: 'NEWS2 supports detection of deterioration; it does not diagnose sepsis and must not delay clinical escalation.' }} /> }], 'es');
    const view = screen.getByTestId('news2-summary');
    expect(view.textContent).toContain('Riesgo alto (7 o más)');
    expect(view.textContent).toContain('Presión arterial sistólica (TAS)');
    expect(view.textContent).not.toMatch(/high_7_or_more|trigger band|registry/);
  });
});
