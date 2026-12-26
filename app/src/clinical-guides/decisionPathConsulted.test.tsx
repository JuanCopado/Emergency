import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { DecisionPath } from './DecisionPath';

const audit = (id: string) => {
  const view = render(<MemoryRouter><DecisionPath id={id} pt={false} /></MemoryRouter>);
  const text = screen.getByTestId('source-audit').textContent;
  view.unmount();
  return text;
};

it('shows the real consultation date of a module added after the December audit', () => {
  expect(audit('pediatric-fever-3-months-5-years')).toContain('Consulta bibliográfica · 26/12/2026');
  expect(audit('bronchiolitis')).toContain('Consulta bibliográfica · 03/12/2026');
});
