import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it} from 'vitest';
import {renderAt} from './render';
import Fast from '../pages/Fast';
import SingleDose from '../pages/SingleDose';

it.each(['ketamina','morfina','fentanilo','midazolam'])('shows the independent adult IV choice for %s',async name=>{
 await renderAt('/fast',[{path:'/fast',element:<Fast/>}],'es');
 const input=screen.getByTestId('fast-input');
 fireEvent.change(input,{target:{value:name+' dosis'}});
 fireEvent.submit(input.closest('form')!);
 const panel=screen.getByTestId('fast-single-dose');
 expect(panel.textContent).toContain('Dosis única IV');
 expect(panel.textContent).not.toContain('mL/h');
 expect(panel.querySelector('output')).toBeNull();
 fireEvent.change(input,{target:{value:'otro caso'}});
 expect(screen.queryByTestId('fast-single-dose')).toBeNull();
});
it('does not present an adult reference for an explicit child',async()=>{
 await renderAt('/fast',[{path:'/fast',element:<Fast/>}],'es');
 const input=screen.getByTestId('fast-input');
 fireEvent.change(input,{target:{value:'ketamina 6 años 20 kg'}});
 fireEvent.submit(input.closest('form')!);
 expect(screen.queryByTestId('fast-single-dose')).toBeNull();
});
it('requires confirmation, clears results on every edit and never inherits the pump concentration',()=>{
 render(<SingleDose id="ketamine" name="Ketamina" lang="es" initialWeight="70"/>);
 const panel=screen.getByTestId('fast-single-dose');
 fireEvent.change(within(panel).getByRole('combobox'),{target:{value:'induction'}});
 const dose=within(panel).getByLabelText(/Dosis prescrita/);
 const concentration=within(panel).getByLabelText(/Concentración final/);
 fireEvent.change(dose,{target:{value:'2'}});
 expect(panel.querySelector('output')).toBeNull();
 fireEvent.click(within(panel).getByRole('checkbox'));
 expect(panel.querySelector('output')?.textContent).toContain('140 mg');
 expect(panel.querySelector('output')?.textContent).not.toContain('mL');
 fireEvent.change(concentration,{target:{value:'50'}});
 expect(panel.querySelector('output')).toBeNull();
 fireEvent.click(within(panel).getByRole('checkbox'));
 expect(panel.querySelector('output')?.textContent).toContain('2,8 mL');
 fireEvent.change(dose,{target:{value:'5'}});
 expect(panel.querySelector('output')).toBeNull();
 expect(within(panel).getByRole('alert')).toBeDefined();
});
