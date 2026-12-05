import {expect,it} from 'vitest';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import texts from '../clinical-guides/stroke.review.json';
import languages from '../i18n/locales/languages.json';

it('covers all non-source locales in the stroke review',()=>{
  expect(Object.keys(texts).sort()).toEqual(languages.map(l=>l.code).filter(l=>l!=='en').sort());
});

it.each(Object.entries(texts))('retains all stroke paragraphs in print after collapsing %s',async (locale,entry)=>{
  const {container}=await renderAt('/guides/acute-ischemic-stroke',[{path:'/guides/:id',element:<ClinicalGuides/>}],locale);
  const sheet=container.querySelector('.clinical-guide-sheet')!;
  expect(sheet.querySelector('h1')?.textContent).toBe(entry.title);
  const details=sheet.querySelector('details.no-print')!;
  details.removeAttribute('open');
  expect(entry.body).toHaveLength(5);
  for(const paragraph of entry.body){
    expect(details.textContent).toContain(paragraph);
    expect(details.parentElement?.querySelector(':scope > [class~="print:block"]')?.textContent).toContain(paragraph);
  }
  expect(sheet.textContent).not.toContain('Shared gate');
});
