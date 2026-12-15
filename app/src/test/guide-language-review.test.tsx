import {expect,it,vi} from 'vitest';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import * as canonical from '../clinical-guides/canonical';
import titles from '../clinical-guides/titles.fr.json';
import axes from '../clinical-guides/axes.fr.json';

it('keeps the French review index aligned with every canonical module',()=>{
  const ids=canonical.canonicalGuides.map(g=>g.id).sort();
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

it('identifies the bilingual original in French without printing the auxiliary source', async () => {
  const {container} = await renderAt('/guides/toxicology', [{path:'/guides/:id',element:<ClinicalGuides/>}], 'fr');
  const source = container.querySelector('details.guide-source');
  expect(source).toHaveClass('no-print');
  expect(source?.querySelector('summary')).toHaveTextContent('espagnol et anglais');
  expect(source?.querySelector('.canonical-body [lang="es"]')).toBeInTheDocument();
});

it('keeps the quick guide warnings without attributing a missing canonical source', async () => {
  const lookup = vi.spyOn(canonical, 'getCanonicalGuide').mockReturnValue(undefined);
  try {
    const {container} = await renderAt('/guides/vf-pvt', [{path:'/guides/:id',element:<ClinicalGuides/>}], 'es');
    expect(container.querySelector('h1')).toHaveTextContent('FV / TV sin pulso');
    expect(container).toHaveTextContent('puntos de alerta');
    expect(container.querySelector('.canonical-body')).toBeNull();
    expect(container.querySelector('[data-testid="guide-locale-treatment"]')).toBeNull();
    expect(container.querySelector('header')).not.toHaveTextContent('ISPAD');
  } finally {
    lookup.mockRestore();
  }
});
