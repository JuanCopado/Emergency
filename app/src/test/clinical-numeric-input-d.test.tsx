import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import i18n, { LANGUAGES } from '../i18n';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { clinicalNumber, numericText, type NumericEntry } from '../lib/clinicalNumber';
import copy from '../i18n/numericInput.json';
import { simulate } from '../insulin/protocol';

afterEach(cleanup);
function Example({ scope = 'synthetic-a:weight', unit = 'kg' }: { scope?: string; unit?: string }) {
  const [value, setValue] = useState<NumericEntry>('');
  const contract = { unit, minimum: '1', maximum: '180' };
  const number = clinicalNumber(value, contract);
  return <form onSubmit={e => e.preventDefault()}>
    <ClinicalNumericInput aria-label="SYNTHETIC" value={value} onChange={setValue} scope={scope} contract={contract}/>
    <output data-testid="engine">{number === null ? 'BLOCKED' : numericText(value)}</output>
  </form>;
}
it.each(LANGUAGES)('$code: selection is explicit, context changes invalidate it, structured round-trip has no added zero', async ({ code }) => {
  await act(async () => { await i18n.changeLanguage(code); });
  const text = copy[code as keyof typeof copy];
  const view = render(<Example/>);
  const input = screen.getByRole('textbox', { name: 'SYNTHETIC' });
  fireEvent.change(input, { target: { value: '70.125' } });
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  fireEvent.keyDown(input, { key: 'Enter' });
  fireEvent.blur(input);
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  expect(screen.getByRole('button', { name: '70125 kg' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '70.125 kg' }));
  expect(screen.getByTestId('engine')).toHaveTextContent('70.125');
  expect(input).toHaveValue('70.125');
  fireEvent.change(input, { target: { value: '1.000' } });
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  fireEvent.click(screen.getByRole('button', { name: text[2] }));
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: '70' } });
  fireEvent.click(screen.getByRole('button', { name: text[0] }));
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  fireEvent.change(screen.getByRole('textbox', { name: `SYNTHETIC ${text[5]}` }), { target: { value: '125' } });
  expect(screen.getByTestId('engine')).toHaveTextContent('70.125');
  view.rerender(<Example scope="synthetic-b:weight"/>);
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  expect(input).toHaveValue('');
});
it('rejects a forged structured unit and unresolved text at the actual insulin engine boundary', () => {
  const origin = { kind: 'decimal_control' as const };
  const glucose = { schema: 'clinical-decimal/v1' as const, whole: '600', fraction: '', unit: 'mg/dL', origin };
  expect(() => simulate('iv-start', { glucose: { ...glucose, unit: 'mmol/L' } })).toThrow();
  expect(() => simulate('iv-start', { glucose: '1.000' })).toThrow();
  expect(() => simulate('iv-start', { glucose: '1e3' })).toThrow();
});
