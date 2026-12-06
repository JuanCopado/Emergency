import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {expect,it} from 'vitest';
import {Empiric} from '../clinical-guides/Empiric';

it.each([false,true])('keeps focus, dose context and sources together (pt=%s)',pt=>{
 const {container}=render(<MemoryRouter><Empiric pt={pt} id="empiric-antibiotics"/></MemoryRouter>);
 const cards=()=>container.querySelectorAll('[data-focus]');
 expect(cards()).toHaveLength(8);
 expect(screen.getAllByTestId('allergy-option')).toHaveLength(8);
 expect(screen.getAllByText(pt?'Quando intensificar':'Cuándo escalar')).toHaveLength(8);
 cards().forEach(card=>expect(card.querySelector('a[href^="https://"]')).toBeTruthy());
 fireEvent.click(screen.getByRole('button',{name:/Urin/}));
 expect(cards()).toHaveLength(1);
 expect(cards()[0]).toHaveTextContent('IDSA 2025');
 expect(screen.getByTestId('allergy-option')).toHaveTextContent(/aztreonam 2 g/i);
 expect(screen.getByTestId('allergy-option')).toHaveTextContent(/ceftazidima/);
 expect(cards()[0]).toHaveTextContent('1 g IV / 24 h');
 fireEvent.click(screen.getByRole('button',{name:/Meníngeo/}));
 expect(cards()[0]).toHaveTextContent('Listeria');
 expect(cards()[0]).not.toHaveTextContent('1 g IV / 24 h');
 fireEvent.click(screen.getByRole('button',{name:'Ver todos'}));
 expect(cards()).toHaveLength(8);
});
