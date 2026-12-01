import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import InsulinUci from '../pages/InsulinUci';
import { numericInputReason } from '../lib/inputReason';
import { renderAt } from './render';

afterEach(cleanup);
const type = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });

it('numericInputReason explains each rejection and keeps the dot-only decimal policy', () => {
  expect(numericInputReason('0,5')).toBe('comma');
  expect(numericInputReason(',5')).toBe('comma');
  expect(numericInputReason('-3')).toBe('negative');
  expect(numericInputReason('5 mcg')).toBe('letters');
  expect(numericInputReason('0')).toBe('zero');
  expect(numericInputReason('1..2')).toBe('format');
  expect(numericInputReason('0.5')).toBeNull();
  expect(numericInputReason('')).toBeNull();
});

it('calculator: decimal comma in dose and weight gets an explicit reason, not a bare generic message', async () => {
  await renderAt('/calculator?drug=norepinephrine', [{ path: '/calculator', element: <Calculator /> }], 'es');
  type('calc-dose', '0,1');
  expect(await screen.findByText(/Use punto como separador decimal/)).toBeInTheDocument();
  type('calc-weight', '70,5');
  expect(screen.getAllByText(/Use punto como separador decimal/).length).toBe(2);
  type('calc-weight', '200');
  expect(screen.getByText(/entre 1 y 180 kg/)).toBeInTheDocument();
});

it('insulin ICU: the disabled simulate button points to its reason', async () => {
  await renderAt('/insulin', [{ path: '/insulin', element: <InsulinUci /> }], 'es');
  const button = screen.getByRole('button', { name: 'Simular cálculo' });
  expect(button).toBeDisabled();
  const reason = document.getElementById(button.getAttribute('aria-describedby') ?? '');
  expect(reason?.textContent).toMatch(/datos sintéticos/);
});

it('D-07: the tab title follows the screen heading and the language', async () => {
  await renderAt('/calculator?drug=norepinephrine', [{ path: '/calculator', element: <Calculator /> }], 'es');
  await screen.findByRole('heading', { level: 1 });
  const heading = screen.getByRole('heading', { level: 1 }).textContent ?? '';
  await vi.waitFor(() => expect(document.title).toBe(`${heading.replace(/\s+/g, ' ').trim()} · Emergency`));
});
