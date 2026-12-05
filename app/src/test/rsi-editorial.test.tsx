import { describe, expect, it } from 'vitest';
import { render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RapidSequenceIntubation } from '../clinical-guides/RapidSequenceIntubation';
import { PediatricAirwayBrief } from '../clinical-guides/PediatricAirwayBrief';

describe('RSI teaching sheets', () => {
  it.each([
    ['es', 'etomidato', '0,2–0,3', 'Tubo sin confirmar'],
    ['pt-PT', 'etomidato', '0,2–0,3', 'Posição por confirmar'],
    ['en', 'etomidate', '0.2–0.3', 'Tube unconfirmed'],
    ['ja', 'etomidate', '0.2–0.3', 'Tube unconfirmed'],
  ])('keeps roles, units, rescue decisions and resolvable citations in %s', (lang, induction, dose, rescue) => {
    const {container} = render(<MemoryRouter><RapidSequenceIntubation lang={lang}/></MemoryRouter>);
    const card = within(container);
    expect(card.getByTestId('guide-learning-steps').children).toHaveLength(6);
    const table = within(card.getByRole('table'));
    const rows = table.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent(induction);
    expect(rows[0]).toHaveTextContent(dose + ' mg/kg');
    for (const row of rows) {
      expect(row).toHaveTextContent('mg/kg');
      expect(within(row).getAllByRole('link').length).toBeGreaterThan(0);
    }
    expect(card.getByRole('figure')).toHaveTextContent(rescue);
    expect(card.getByRole('figure')).toHaveTextContent('CO₂');
    for (const anchor of container.querySelectorAll<HTMLAnchorElement>('a[href^="#rsi-ref-"]')) {
      const reference = container.querySelector(anchor.hash);
      expect(reference?.querySelector('a[href^="https://"]')).toBeTruthy();
    }
    expect(container.querySelector('a[href="/guides/pediatric-airway-rsi"]')).toBeTruthy();
    expect(container.querySelector('iframe, embed, object')).toBeNull();
  });

  it.each([['es', '1,2–1,6'], ['pt-PT', '1,2–1,6'], ['en', '1.2–1.6']])(
    'keeps the separate paediatric reference range and sepsis caution in %s', (lang, range) => {
      const {container} = render(<PediatricAirwayBrief lang={lang}/>);
      const sheet = within(container).getByTestId('pediatric-airway-brief');
      expect(sheet).toHaveTextContent(range + ' mg/kg');
      expect(sheet).toHaveTextContent(/etomidat/);
      expect(within(sheet).getAllByRole('link')).toHaveLength(3);
      expect(within(sheet).getByRole('figure')).toHaveTextContent('PEEP');
    });
});
