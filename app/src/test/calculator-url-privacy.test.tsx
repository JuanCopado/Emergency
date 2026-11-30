import { cleanup, fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(cleanup);
function Where() { const location = useLocation(); return <output data-testid="where">{location.pathname + location.search}</output>; }
const routes = [{ path: '/calculator', element: <><Calculator /><Where /></> }];

it('keeps the typed weight and dose out of the address and rewrites a legacy link that carried them', async () => {
  await renderAt('/calculator?drug=norepinephrine&weight=82&dose=0.05', routes);
  expect(await screen.findByDisplayValue('82')).toBeInTheDocument();
  expect(await screen.findByTestId('calc-result')).toHaveTextContent(/0\.05 mcg\/kg\/min × 82 kg/);
  const url = () => screen.getByTestId('where').textContent ?? '';
  expect(url()).toContain('drug=norepinephrine');
  expect(url()).not.toMatch(/weight|dose|82/);
  fireEvent.change(screen.getByDisplayValue('82'), { target: { value: '91' } });
  expect(await screen.findByTestId('calc-result')).toHaveTextContent(/× 91 kg/);
  expect(url()).not.toMatch(/weight|dose|91/);
});
