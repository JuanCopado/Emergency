import {expect,it} from 'vitest';
import {canonicalGuides} from '../clinical-guides/canonical';
import paths from '../clinical-guides/decisionPaths.json';
import {hasFlow} from '../clinical-guides/ClinicalFlow';
import {urgent} from '../clinical-guides/UrgentFlow';
import titles from '../clinical-guides/titles.json';
import registry from '../../../clinical/references/evidence-registry.json';
const remaining=canonicalGuides.filter(g=>!hasFlow(g.id,'es')&&!urgent(g.id)&&g.id!=='sedoanalgesia');
it('covers every remaining module exactly once',()=>{
 expect(remaining).toHaveLength(124);
 expect(Object.keys(paths).sort()).toEqual(remaining.map(g=>g.id).sort());
});
it.each(remaining)('checks both branches, destinations and provenance of $id',({id})=>{
 const path=paths[id as keyof typeof paths];
 for(const row of [path.es,path.pt]){
  expect(row).toHaveLength(3);
  expect(row[0]).toMatch(/\?$/);
  expect(new Set(row).size).toBe(3);
  expect(row.every(s=>s.trim().length>10)).toBe(true);
 }
 expect(path.es).not.toEqual(path.pt);
 for(const other of path.related){expect(other).not.toBe(id);expect(titles).toHaveProperty(other)}
 expect(path.checked).toBe(registry.modules[id as keyof typeof registry.modules].last_checked);
 expect(path.reference||path.extra).toMatch(/^https:\/\//);
});
