import { useEffect, useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import Calculator from '../pages/Calculator';
import { ClinicalNoteDraftProvider, useNoteDraftField } from '../clinical-note/draft';
import { renderAt } from './render';

afterEach(cleanup);

function Episode({ weight }: { weight: string }) {
  const [, setWeight] = useNoteDraftField('therapyWeight');
  const [ready, setReady] = useState(false);
  useEffect(() => { setWeight(weight); setReady(true); }, [setWeight, weight]);
  return ready ? <Calculator /> : null;
}
const at = (weight: string) => [{ path: '/calculator', element: <ClinicalNoteDraftProvider><Episode weight={weight} /></ClinicalNoteDraftProvider> }];

it('pre-fills an empty calculator weight from the current episode, marks it and drops the mark when edited', async () => {
  await renderAt('/calculator?drug=norepinephrine', at('64'));
  expect(await screen.findByDisplayValue('64')).toBeInTheDocument();
  expect(screen.getByText(/episode|episodio/i)).toBeInTheDocument();
  fireEvent.change(screen.getByDisplayValue('64'), { target: { value: '70' } });
  expect(screen.queryByText(/Taken from the current episode|Tomado del episodio/i)).toBeNull();
});

it('never pre-fills an invalid episode weight, and never overrides a weight carried in the link', async () => {
  await renderAt('/calculator?drug=norepinephrine', at('500'));
  expect(await screen.findByTestId('calc-weight')).toHaveValue('');
  cleanup();
  await renderAt('/calculator?drug=norepinephrine&weight=82', at('64'));
  expect(await screen.findByDisplayValue('82')).toBeInTheDocument();
});
