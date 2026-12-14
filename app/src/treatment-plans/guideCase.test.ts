import {describe,expect,it} from 'vitest';
import {applicability,reviewProjection} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {buildGuideCase,guideBranches} from './guideCase';
import {guideKeys,guideReference} from './guideReference';
import type {PlanSnapshot} from './planDocument';

const adult:EpisodePlanFacts={
  caseText:'Episodio ficticio IMP-12',values:{age:'47'},facts:{},conflicts:[],blocking:false,
  allergies:'',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[],
};
const options=guideKeys.flatMap(key=>guideBranches(key).map(branch=>({key,...branch})));
const confirm=(checks:string[])=>Object.fromEntries(checks.map(c=>[c,'yes' as const]));
const project=(p:PlanSnapshot)=>reviewProjection({...p,primarySource:p.sourceIds[0]??''});
function expectHeld(plan:PlanSnapshot){
  expect(plan.missing.length).toBeGreaterThan(0);
  expect([...plan.lines,...plan.initial,...plan.monitoring,...plan.destination,...plan.warnings]).toEqual([]);
  expect(project(plan).some(a=>applicability(a)==='APLICABLE')).toBe(false);
}

describe('IMP-12 · episodios sintéticos, sin órdenes farmacológicas',()=>{
  it('cubre las seis guías con identificadores únicos y sin rama predeterminada',()=>{
    expect(options).toHaveLength(15);
    for(const key of guideKeys){
      const list=guideBranches(key);
      expect(list.length).toBeGreaterThan(1);
      expect(new Set(list.map(b=>b.id)).size).toBe(list.length);
      for(const invalid of ['','constructor','rama-antigua']){
        const plan=buildGuideCase(key,invalid,{},adult);
        expectHeld(plan);
        expect(plan.actions).toEqual([]);
      }
    }
  });
  it.each(options)('$key / $id · solo proyecta la rama revisada y sus referencias',({key,id,checks})=>{
    const plan=buildGuideCase(key,id,confirm(checks),adult);
    expect(plan.missing).toEqual([]);
    expect(plan.blocks).toEqual([]);
    expect(plan.lines).toEqual([]);
    expect(plan.actions.length).toBeGreaterThan(0);
    expect(plan.actions.every(a=>a.id.startsWith(key+'-'+id+'-'))).toBe(true);
    expect([plan.initial,plan.monitoring,plan.destination,plan.warnings].every(group=>group.length)).toBe(true);
    const refs=guideReference(key).sources.map(s=>s.id);
    for(const action of project(plan)){
      expect(action.status).toBe('CONDICIONAL');
      for(const source of action.sources){
        expect(plan.sourceIds).toContain(source);
        expect(refs).toContain(source);
      }
    }
    expect(JSON.stringify(plan)).not.toContain(adult.caseText);
  });
  it.each(options)('$id · una exclusión o un criterio desconocido retiran todas las actuaciones',({key,id,checks})=>{
    const answers=confirm(checks);
    for(const check of checks){
      const pending=buildGuideCase(key,id,{...answers,[check]:undefined},adult);
      expectHeld(pending);
      expect(project(pending).map(applicability)).toEqual(['REFERENCIA']);
      const excluded=buildGuideCase(key,id,{...answers,[check]:'no'},adult);
      expectHeld(excluded);
      expect(project(excluded).map(applicability)).toEqual(['EXCLUIDO']);
    }
  });
  it.each(options)('$id · no continúa con datos contradictorios o edad desconocida, inviable o pediátrica',({key,id,checks})=>{
    const answers=confirm(checks);
    for(const age of [undefined,'','17.99','121','NaN','Infinity','1e2','0x25']){
      expectHeld(buildGuideCase(key,id,answers,{...adult,values:age===undefined?{}:{age}}));
    }
    expectHeld(buildGuideCase(key,id,answers,{...adult,blocking:true}));
    expectHeld(buildGuideCase(key,id,answers,{...adult,conflicts:['age']}));
    expectHeld(buildGuideCase(key,id,answers,{...adult,needsReview:['bp']}));
    expect(buildGuideCase(key,id,answers,{...adult,values:{age:'18'}}).missing).toEqual([]);
  });
  it('separa reposición y redistribución, sin arrastrar comprobaciones ni medicación',()=>{
    const key='potassium-emergencies';
    const answersFor=(id:string)=>confirm(guideBranches(key).find(b=>b.id===id)!.checks);
    const oral=answersFor('hypo-oral');
    const oralPlan=buildGuideCase(key,'hypo-oral',oral,adult);
    expect(oralPlan.sourceIds).toEqual(['c4aa9b6e4cdf51']);
    expect(JSON.stringify(oralPlan)).not.toMatch(/insulina|salbutamol|calcio/iu);
    expectHeld(buildGuideCase(key,'hyper-severe',oral,adult));
    const severe=buildGuideCase(key,'hyper-severe',answersFor('hyper-severe'),adult);
    expect(JSON.stringify(severe)).not.toMatch(/reposición oral/iu);
    expect(severe.monitoring.join(' ')).toContain('glucemia');
  });
});
