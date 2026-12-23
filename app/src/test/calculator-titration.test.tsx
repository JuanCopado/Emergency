import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { drugs } from '../data';
import i18n from '../i18n';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(cleanup);
const at = [{ path: '/calculator', element: <Calculator /> }];
const fields = () => ['Desde', 'Hasta', 'Paso'].map(name => screen.getByRole('textbox', { name }) as HTMLInputElement);
const choose = (id: string) => fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: id } });

it('every drug keeps its own titration range and table when it is chosen after any other', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
  const expected = new Map<string, string[]>();
  for (const drug of drugs) {
    cleanup();
    await renderAt(`/calculator?drug=${drug.id}`, at, 'es');
    expected.set(drug.id, fields().map(field => field.value));
  }
  cleanup();
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  for (const id of [...expected.keys(), ...[...expected.keys()].reverse()]) {
    choose(id);
    expect([id, ...fields().map(field => field.value)]).toEqual([id, ...expected.get(id)!]);
    expect(expected.get(id)!.every(Boolean)).toBe(true);
  }
}, 60_000);

it('a range typed for one drug is not carried to the next one, and a change of language keeps it', async () => {
  await renderAt('/calculator?drug=norepinephrine', at, 'es');
  fireEvent.change(fields()[0]!, { target: { value: '0.2' } });
  await act(async () => { await i18n.changeLanguage('pt'); });
  await act(async () => { await i18n.changeLanguage('es'); });
  expect(fields()[0]!.value).toBe('0.2');
  choose('vasopressin');
  expect(fields()[0]!.value).toBe('0.01');
});
