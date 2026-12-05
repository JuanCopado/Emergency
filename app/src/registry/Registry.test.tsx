import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import DrugList from '../pages/DrugList';
import { renderAt } from '../test/render';
import { normalize } from './registryIndex';
import es0 from './es0.json';
import es1 from './es1.json';
import es2 from './es2.json';
import pt from './pt.json';

it.each([['ES', [...es0,...es1,...es2]], ['PT', pt]] as const)('checks %s product and route records', (_,data) => {
  for (const term of ['metamizol','ketorolaco','paracetamol']) {
    expect(data.some(x => normalize(String(x[0])).includes(normalize(term)) &&
      Array.isArray(x[2]) && x[2].some(route => /intravenosa/i.test(route)))).toBe(true);
  }
  expect(data.some(x => /nolotil/i.test(String(x[1])))).toBe(true);
  expect(data.some(x => /toradol/i.test(String(x[1])))).toBe(true);
  expect(data.every(x => x[0] && x[1] && Array.isArray(x[2]) && x[4])).toBe(true);
});

it('keeps the search in memory and separates the two markets', async () => {
  await renderAt('/drugs', [{path:'/drugs',element:<DrugList />}], 'es');
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'cetorolaco IV'}});
  fireEvent.click(screen.getByRole('button',{name:'Registro de medicamentos'}));
  const portugal = await screen.findByRole('button',{name:'Portugal'}, {timeout:10000});
  fireEvent.click(portugal);
  expect(screen.getAllByText(/PT · Toradol/i).length).toBeGreaterThan(0);
  expect(screen.queryByText(/ES · TORADOL/i)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'España'}));
  expect(screen.getAllByText(/ES · TORADOL/i).length).toBeGreaterThan(0);
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'paracetamol endovenoso'}});
  expect(screen.getAllByText(/ES · PARACETAMOL/i).length).toBeGreaterThan(0);
  expect(screen.queryByText(/^VÍA ORAL$/i)).toBeNull();
},15000);
