import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(cleanup);
const at = [{ path: '/calculator', element: <Calculator /> }];
const input = (id: string) => screen.getByTestId(id) as HTMLInputElement;
const type = (id: string, value: string) => fireEvent.change(input(id), { target: { value } });
const custom = () => fireEvent.click(screen.getByText('Custom concentration'));

describe('calculadora · concentración personalizada al cambiar de fármaco', () => {
  it('no arrastra la cantidad ni el volumen del fármaco anterior, ni calcula con ellos', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    custom();
    type('custom-amount', '12.5');
    type('custom-volume', '250');
    expect(screen.getByTestId('rate-display')).toHaveTextContent('8.4');

    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'dopamine' } });
    custom();
    expect(input('custom-amount').value).toBe('');
    expect(input('custom-volume').value).toBe('');
    expect(screen.queryByTestId('rate-display')).not.toBeInTheDocument();
    expect(input('calc-weight').value).toBe('70');
  });

  it('volver al primer fármaco tampoco recupera sus datos', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    custom();
    type('custom-amount', '12.5');
    type('custom-volume', '250');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'dopamine' } });
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'levosimendan' } });
    custom();
    expect(input('custom-amount').value).toBe('');
    expect(input('custom-volume').value).toBe('');
  });

  it('cambiar de preparación sin cambiar de fármaco sí los conserva', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    custom();
    type('custom-amount', '12.5');
    type('custom-volume', '250');
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    expect(screen.queryByTestId('custom-amount')).not.toBeInTheDocument();
    custom();
    expect(input('custom-amount').value).toBe('12.5');
    expect(input('custom-volume').value).toBe('250');
  });

  // The two pairs of drugs whose loading dose shares a unit; between the others the field is rebuilt or disappears.
  it.each([['levosimendan', 'milrinone'], ['milrinone', 'levosimendan'], ['midazolam', 'ketamine'], ['ketamine', 'midazolam']])('dosis de carga: un decimal a medio escribir no pasa de %s a %s', async (from, to) => {
    await renderAt(`/calculator?drug=${from}`, at, 'en');
    const field = () => input('bolus-check').closest('[data-numeric-scope]')!;
    type('bolus-check', '6');
    fireEvent.click(field().querySelector('button')!);
    expect(input('bolus-check').value).toBe('6');
    expect(field().querySelectorAll('input')).toHaveLength(2);

    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: to } });
    expect(input('bolus-check').value).toBe('');
    expect(field().querySelectorAll('input')).toHaveLength(1);
  });

  it('la unidad de la cantidad propia se ajusta al pasar a un fármaco en unidades', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    custom();
    type('custom-amount', '12.5');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'vasopressin' } });
    custom();
    expect(input('custom-amount').value).toBe('');
    expect((document.getElementById('custom-unit') as HTMLSelectElement).value).toBe('units');
  });
});
