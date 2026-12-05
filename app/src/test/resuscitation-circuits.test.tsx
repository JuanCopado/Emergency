import titles from '../clinical-guides/titles.json';
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import ClinicalGuides from '../pages/ClinicalGuides';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import { getCanonicalGuide } from '../clinical-guides/canonical';
import { renderAt } from './render';

const cases = [
  ['Adulto · arritmia con pulso', 'adult-arrhythmias'],
  ['Adulto · parada cardíaca', 'adult-cardiac-arrest'],
  ['Pediatría · arritmia con circulación', 'pediatric-arrhythmias'],
  ['Pediatría · parada o indicación de RCP', 'pediatric-cardiac-arrest'],
] as const;

for (const base of ['/guides', '/clinical'] as const) {
  it(`${base} presents approved monitoring without a fifth algorithm or automatic selection`, async () => {
    await renderAt(`${base}/arrhythmias-cardiac-arrest`, [{
      path: `${base}/:id`, element: base === '/guides' ? <ClinicalGuides /> : <ClinicalLibrary />,
    }], 'en');
    const table = screen.getByRole('table', { name: 'Monitoring by resuscitation context' });
    expect(within(table).getAllByRole('row')).toHaveLength(5);
    expect(table).toHaveTextContent('ECG, blood pressure, perfusion and hemodynamic stability');
    expect(table).toHaveTextContent('Rhythm, CPR quality and capnography when appropriate');
    expect(table).toHaveTextContent('Physiological reassessment and the matching post-resuscitation pathway');
    expect(table).toHaveTextContent('Pediatric algorithm; do not transfer adult doses or energies');
    const nav = table.closest('nav')!;
    expect(nav).toHaveTextContent('Isolated ETCO₂ must not determine termination of resuscitation');
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(nav.querySelector('input, button, select')).toBeNull();
    expect(nav).toHaveTextContent('CLINICALLY_PENDING');
  });
  it.each(cases)(`${base} opens the correct existing circuit for %s`, async (label, id) => {
    const { container } = await renderAt(`${base}/arrhythmias-cardiac-arrest`, [{
      path: `${base}/:id`, element: base === '/guides' ? <ClinicalGuides /> : <ClinicalLibrary />,
    }], 'es');
    // A child may require CPR while a pulse is still detectable: the entry must
    // retain this exception and the neonatal exclusion before navigation.
    const safety = container.querySelector('[data-testid=guide-safety-context]');
    expect(safety).toHaveTextContent('<60/min y mala perfusión persistente pese a soporte respiratorio adecuado');
    expect(safety).toHaveTextContent('aunque el pulso sea detectable');
    expect(safety).toHaveTextContent('La transición al nacer requiere el circuito neonatal');
    const nav = screen.getByRole('navigation', { name: 'Circuitos de reanimación' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    const target = getCanonicalGuide(id);
    expect(target).toBeDefined();
    const link = within(nav).getByRole('link', { name: new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
    expect(link).toHaveAttribute('href', `${base}/${id}`);
    expect(link).toHaveTextContent({green:'Verde',yellow:'Amarillo',red:'Rojo'}[target!.status]);
    expect(link).not.toHaveTextContent(/\b(green|yellow|red)\b/i);
    fireEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: titles[id as keyof typeof titles][0]! })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Circuitos de reanimación' })).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid=guide-learning-steps] li')).toBeInTheDocument();
    expect(container.querySelector('.canonical-body')).toBeNull();
  });
}
