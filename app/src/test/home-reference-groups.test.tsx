import titles from '../clinical-guides/titles.json';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import Home from '../pages/Home';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import canonical from '../data/generatedClinicalGuides.json';
import { renderAt } from './render';

afterEach(cleanup);
it('opens an existing reference family with counts derived from its current catalog', async () => {
  await renderAt('/', [{ path: '/', element: <Home /> }, { path: '/clinical', element: <ClinicalLibrary /> }], 'es');
  const count = canonical.filter(g => g.bundle === 'modules/cardiovascular.md').length;
  const group = screen.getByTestId('reference-group-cardiovascular');
  expect(group).toHaveTextContent(`${count} guías`);
  expect(screen.queryByText('Próximamente')).toBeNull();
  fireEvent.click(group);
  expect(await screen.findByText(titles['vasoactive-inotrope-infusions'][0]!)).toBeInTheDocument();
  expect(screen.queryByText(titles['status-epilepticus'][0]!)).toBeNull();
  const cards=document.querySelectorAll('a.card[href^="/clinical/"]');
  expect(cards).toHaveLength(count);
  for(const g of canonical.filter(g=>g.bundle==='modules/cardiovascular.md'))expect([...cards].some(a=>a.getAttribute('href')==='/clinical/'+g.id)).toBe(true);
});
