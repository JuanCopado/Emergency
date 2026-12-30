import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import i18n, { LANGUAGES } from '../i18n';
import copy from '../i18n/numericInput.json';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { clinicalNumber, numericText, type NumericEntry } from '../lib/clinicalNumber';

afterEach(cleanup);

function Synthetic({ disabled = false }) {
  const [value, setValue] = useState<NumericEntry>('70');
  const contract = { unit: 'SYN' };
  return <>
    <ClinicalNumericInput aria-label="SYN" scope="test" contract={contract} value={value} onChange={setValue} disabled={disabled} />
    <output data-testid="engine">{numericText(value).trim() ? clinicalNumber(value, contract) ?? 'BLOCKED' : 'OMITTED'}</output>
  </>;
}

it.each(LANGUAGES)('$code: reject a multiline fractional paste before the text input joins digits', async ({ code }) => {
  const user = userEvent.setup();
  await act(async () => { await i18n.changeLanguage(code); });
  const labels = copy[code as keyof typeof copy];
  render(<Synthetic />);
  await user.click(screen.getByRole('button', { name: labels[0] }));
  const part = screen.getByRole('textbox', { name: 'SYN ' + labels[5] });
  await user.click(part);
  await user.paste('125');
  expect(screen.getByTestId('engine')).toHaveTextContent('70.125');
  await user.paste('6\n7');
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  expect(part).toHaveAttribute('aria-invalid', 'true');
  expect(part).toHaveAccessibleDescription(labels[3]);
  await user.clear(part);
  await user.paste('0,1');
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  await user.clear(part);
  await user.paste('005');
  expect(screen.getByTestId('engine')).toHaveTextContent('70.005');
});

it('locks the fractional field and cancel action when the whole control is disabled', async () => {
  await act(async () => { await i18n.changeLanguage('en'); });
  const view = render(<Synthetic />);
  fireEvent.click(screen.getByRole('button', { name: copy.en[0] }));
  view.rerender(<Synthetic disabled />);
  expect(screen.getByRole('textbox', { name: 'SYN ' + copy.en[5] })).toBeDisabled();
  expect(screen.getByRole('button', { name: copy.en[2] })).toBeDisabled();
});

it.each(['7\n0', '7\r0', '7\u20280', '7\u20290', '\r\n', ' ', undefined])('invalid paste %j never becomes optional or joined digits', async raw => {
  await act(async () => { await i18n.changeLanguage('en'); });
  render(<Synthetic />);
  const main = screen.getByRole('textbox', { name: 'SYN' }) as HTMLInputElement;
  const clipboardData = raw === undefined ? null : { getData: () => raw };
  main.select();
  expect(fireEvent.paste(main, { clipboardData })).toBe(false);
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  fireEvent.change(main, { target: { value: '70' } });
  fireEvent.click(screen.getByRole('button', { name: copy.en[0] }));
  const part = screen.getByRole('textbox', { name: 'SYN ' + copy.en[5] });
  fireEvent.change(part, { target: { value: '125' } });
  expect(screen.getByTestId('engine')).toHaveTextContent('70.125');
  expect(fireEvent.paste(part, { clipboardData })).toBe(false);
  expect(screen.getByTestId('engine')).toHaveTextContent('BLOCKED');
  fireEvent.click(screen.getByRole('button', { name: copy.en[2] }));
  expect(screen.getByTestId('engine')).toHaveTextContent('OMITTED');
});
