import {act,cleanup,fireEvent,screen} from '@testing-library/react';
import {renderAt} from './render';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {displayDigits,displaySeparator,documentDisplay} from '../lib/displayDecimal';
import {WORLD_COUNTRY_CODES} from '../context/world-countries';
import {parseDecimal} from '../lib/format';
import Calculator from '../pages/Calculator';
import {LANGUAGES} from '../i18n';
import {contextStorageKey,defaultContext,loadContext,saveContext} from '../context/reference-context';
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks()});
describe.each(LANGUAGES)('$code integration',({code,intl})=>{
 it.each(['ES','MX','PT','CO','GB','US','CR',null])('declared %s',async region=>{
   const ctx=region?{...defaultContext,mode:'declared',countryCode:region}:defaultContext;
   localStorage.setItem(contextStorageKey,JSON.stringify(ctx));
   await renderAt('/calculator?drug=levosimendan',[{path:'/calculator',element:<Calculator/>}],code);
   expect(loadContext()).toEqual({value:ctx,recovered:false});
   fireEvent.change(screen.getByTestId('calc-weight'),{target:{value:'70'}});
   const shown=screen.getByTestId('rate-display').textContent.trim();
   act(()=>window.dispatchEvent(new Event('beforeprint')));
   const printed=screen.getByTestId('calc-print-sheet').textContent;
   const locale=region?(['ES','PT','CO'].includes(region)?'es-ES':'en-US'):intl;
   const sep=new Intl.NumberFormat(locale,{numberingSystem:'latn'}).formatToParts(1.5).find(x=>x.type==='decimal')!.value;
   expect(printed.includes(shown+' mL/h')).toBe(true);
   expect(shown.includes(sep)).toBe(true);
   act(()=>window.dispatchEvent(new Event('afterprint')));
 });
});

it('separates human output, machine values and canonical inputs across declared territories',()=>{
  for (const code of WORLD_COUNTRY_CODES) {
    const sep = displaySeparator('es',code);
    expect(displaySeparator('en',code)).toBe(sep);
    expect(displayDigits('12345.678900','zh',code)).toBe('12345'+(sep)+'678900');
    expect(displayDigits('0.5','pt',code)).toBe('0'+(sep)+'5');
  }
  expect(parseDecimal('0,5')).toBeNull();
  expect(parseDecimal('0.5')).toBe(0.5);
});
it('never localizes a JSON export or derives a declared country from the language',()=>{
  for(const countryCode of ['LI','VA','UA','CR','MX','ES','PT','CO','GB','US']){
    localStorage.setItem(contextStorageKey,JSON.stringify({...defaultContext,mode:'declared',countryCode}));
    expect(documentDisplay('es','json')).toEqual({});
    for(const format of ['pdf','docx']){
      const want=['CR','MX','GB','US'].includes(countryCode)?{}:{display_decimal:','};
      expect(documentDisplay('en',format)).toEqual(want);
      expect(documentDisplay('es',format)).toEqual(want);
    }
  }
});

it('updates an open result on country change without changing the entered weight', async ()=>{
  await renderAt('/calculator?drug=levosimendan',[{path:'/calculator',element:<Calculator/>}],'en');
  const weight=screen.getByTestId('calc-weight');
  fireEvent.change(weight,{target:{value:'70'}});
  const rate=()=>screen.getByTestId('rate-display').textContent;
  const initial=rate();
  expect(initial).toContain('.');
  act(()=>saveContext({...defaultContext, mode:'declared',countryCode:'ES'}));
  expect(rate()).toBe(initial.replace('.',','));
  act(()=>saveContext({...defaultContext, mode:'declared',countryCode:'MX'}));
  expect(rate()).toBe(initial);
  expect(weight).toHaveValue('70');
  for (const code of ['CA','ZA']) expect(displaySeparator('es', code)).toBe('.');
});

it.each(['ES','US'])('preserves a small positive rate on screen and print (%s)',async countryCode=>{
  saveContext({...defaultContext,mode:'declared',countryCode});
  await renderAt('/calculator?drug=norepinephrine',[{path:'/calculator',element:<Calculator/>}],'es');
  fireEvent.change(screen.getByTestId('calc-weight'),{target:{value:'70'}});
  fireEvent.change(screen.getByTestId('calc-dose'),{target:{value:'0.00001'}});
  const sep=countryCode==='ES'?',':'.';
  expect(screen.getByTestId('rate-display').textContent?.trim()).toBe('0'+sep+'00105');
  act(()=>window.dispatchEvent(new Event('beforeprint')));
  const printed=screen.getByTestId('calc-print-sheet').textContent!;
  expect(printed).toContain('0'+sep+'00105');
  expect(printed).not.toContain('0'+sep+'0011');
  act(()=>window.dispatchEvent(new Event('afterprint')));
  const reverse=screen.getAllByRole('radio',{hidden:true}).find(r=>(r as HTMLInputElement).value==='reverse');
  fireEvent.click(reverse!);
  fireEvent.change(screen.getByTestId('calc-rate'),{target:{value:'0.01'}});
  expect(screen.getByTestId('dose-display').textContent?.trim()).toMatch(new RegExp('^0['+sep+']000095'));
  fireEvent.change(screen.getByTestId('calc-weight'),{target:{value:'25'}});
  fireEvent.change(screen.getByTestId('calc-rate'),{target:{value:'1'}});
  expect(screen.getByTestId('dose-display').textContent?.trim()).toBe('0'+sep+'027');
  expect(displaySeparator('es_ES',null)).toBe(',');
});
