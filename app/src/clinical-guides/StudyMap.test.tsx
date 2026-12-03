import { expect,it } from 'vitest';
import { renderAt } from '../test/render';
import { canonicalGuides } from './canonical';
import titles from './titles.json';
import ClinicalGuides from '../pages/ClinicalGuides';
it('covers every guide in both languages',()=>{
  for(const g of canonicalGuides) expect(titles[g.id as keyof typeof titles]).toEqual([expect.any(String),expect.any(String)]);
});
it.each(['es','pt'] as const)('keeps original and navigation for sedation in %s',async lang=>{
  const {container}=await renderAt('/guides/sedoanalgesia',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
  expect(container.querySelectorAll('article[id^="study-"]')).toHaveLength(7);
  expect(container.querySelector('details .canonical-body')).toHaveTextContent('Choose the least depth');
  expect(container.querySelector('#study-5')).toHaveTextContent(lang==='es'?'Rescate':'Resgate');
});
