import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(cleanup);
const at = [{ path: '/calculator', element: <Calculator /> }];
const type = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });

it('norepinephrine 70 kg 100 mcg/kg/min: exact 10500 mL/h is shown AND a strong plausibility alert appears, separate from the result', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  type('calc-weight', '70');
  type('calc-dose', '100');
  expect(screen.getByTestId('rate-display').textContent).toMatch(/10[.,\s]?500/);
  const strong = await screen.findByTestId('plausibility-high');
  expect(strong).toHaveAttribute('data-level', 'strong');
  expect(strong).toHaveAttribute('role', 'alert');
  expect(strong.textContent).toMatch(/no es un máximo/);
  expect(screen.getByTestId('plausibility').textContent).toMatch(/resultado matemático es correcto/i);
});

it('10 mcg/kg/min (decimal slip) and 1 mcg/kg/min raise strong / warning; usual 0.1 raises no alert (only the neutral note)', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  type('calc-weight', '70');
  type('calc-dose', '10');
  expect((await screen.findByTestId('plausibility-high')).getAttribute('data-level')).toBe('strong');
  type('calc-dose', '1');
  expect(screen.getByTestId('plausibility-high').getAttribute('data-level')).toBe('warn');
  type('calc-dose', '0.1');
  expect(screen.queryByTestId('plausibility-high')).toBeNull();
  expect(screen.getByTestId('plausibility-ok').getAttribute('data-level')).toBe('info');
});

it('reverse direction: a weight typed ten times too small yields an implausible delivered dose', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  const radios = screen.getAllByRole('radio', { hidden: true }).filter((r) => (r as HTMLInputElement).name === 'calc-direction');
  fireEvent.click(radios.find((r) => (r as HTMLInputElement).value === 'reverse')!);
  type('calc-weight', '7');
  type('calc-rate', '60');
  expect(screen.getByTestId('dose-display').textContent).toMatch(/5[.,]7/);
  expect((await screen.findByTestId('plausibility-high')).getAttribute('data-level')).toBe('warn');
});

it('custom concentration with a x1000 unit error is flagged on the preparation, not only on the dose', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  const custom = screen.getAllByRole('radio').find((r) => (r as HTMLInputElement).value === 'custom')!;
  fireEvent.click(custom);
  type('custom-amount', '8');
  type('custom-volume', '200');
  expect(screen.queryByTestId('plausibility-conc')).toBeNull();
  type('custom-amount', '8000');
  type('calc-weight', '70');
  type('calc-dose', '0.1');
  expect(await screen.findByTestId('plausibility-conc')).toBeInTheDocument();
});

it('a usual dose with documented references shows no plausibility block and no unverifiable-limits notice', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  type('calc-weight', '70');
  type('calc-dose', '0.1');
  expect(screen.queryByTestId('plausibility-none')).toBeNull();
});
