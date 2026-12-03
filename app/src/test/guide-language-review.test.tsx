import {expect,it} from 'vitest';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import {canonicalGuides} from '../clinical-guides/canonical';
import titles from '../clinical-guides/titles.fr.json';
import axes from '../clinical-guides/axes.fr.json';

it('keeps the French review index aligned with every canonical module',()=>{
  const ids=canonicalGuides.map(g=>g.id).sort();
  expect(Object.keys(titles).sort()).toEqual(ids);
  expect(Object.keys(axes).sort()).toEqual(ids);
  for(const id of Object.keys(axes) as (keyof typeof axes)[]){
    expect(titles[id].trim().length).toBeGreaterThan(2);
    expect(new Set(axes[id].filter(x=>x.trim())).size).toBe(3);
  }
});

it.each(['fr','pt','es'])('keeps the adult sodium review visible in %s',async lang=>{
  const {container}=await renderAt('/guides/sodium-emergencies',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
  const action=container.querySelector('[data-testid="sodium-actions"]');
  expect(action?.closest('details')).toBeNull();
  expect(action?.textContent).toContain('150 mL');
  expect(action?.textContent).toContain('20 min');
  expect(container.querySelector('.sodium-notes')?.textContent).toContain('450 mL/h');
  if(lang==='fr'){
    expect(action?.textContent).toContain('Prévenir une correction excessive');
    expect(container.querySelector('h1')?.textContent).toBe('Urgences liées à la natrémie');
    expect(container.querySelector('.guide-source.no-print')?.hasAttribute('open')).toBe(false);
  }
});
