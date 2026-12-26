import {compareSample} from './guidePotassium';
import {additionalCoverage,regimens,vancomycinReviewIssue} from './guideRegimens';
import type {Selection} from './guideInterventions';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import {describe,expect,it} from 'vitest';
import {applicability,reviewProjection} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import {buildGuideCase,guideBranches,otherAlternatives} from './guideCase';
import {guideChoices} from './guideInterventions';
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
  it.each([
    ['percutaneous','echo-drain','síndrome de descompresión pericárdica','90df8c7d5c8ad8'],
    ['catheter','catheter-rescue','acodamiento, longitud y posición','b8157262f7b2f1'],
    ['open','open-drain','desplazamiento, fuga, obstrucción o sangrado','b8157262f7b2f1'],
  ])('%s · la seguridad de la preparación no depende de añadir la modalidad',(id,regimen,term,ref)=>{
    const b=options.find(row=>row.id===id)!;
    const build=(selection:Selection)=>buildGuideCase(b.key,id,confirm(b.checks),adult,undefined,selection);
    for(const plan of [build({}),...(id==='percutaneous'?[build({option:'volume',confirmed:true})]:[])]){
      expect(plan.missing).toEqual([]);
      const actions=plan.actions.filter(a=>a.detail.includes(term));
      expect(actions).toHaveLength(1);
      expect(actions[0]).toMatchObject({status:'CONDICIONAL',source:ref});
      expect(plan.sourceIds).toContain(ref);
      expect(plan.actions.some(a=>a.id.includes('-profile-'))).toBe(false);
      expect(JSON.stringify(plan.actions)).not.toContain('pigtail');
    }
    expectHeld(build({regimen}));
    expectHeld(buildGuideCase(b.key,id,{},adult));
  });
  it('cirugía sin acceso percutáneo no proyecta la pauta de drenaje percutáneo',()=>{
    const b=options.find(row=>row.id==='surgical')!;
    const plan=buildGuideCase(b.key,b.id,confirm(b.checks),adult);
    expect(plan.missing).toEqual([]);
    expect(JSON.stringify(plan.actions)).not.toMatch(/PDS|pigtail|30 mL\/24 h/);
  });
  it.each([
    ['hyper-ecg','360 minutos'],['organ-injury','cálculo de la perfusión'],
    ['bacterial-defer','en cuanto sea segura'],['peptic','Verificar erradicación'],
    ['variceal','cuidados intensivos o intermedios'],['percutaneous','neoplásica'],
    ['catheter','vasopresores'],['open','vasopresores'],
  ] as const)('%s · vigilancia y escalada condicionadas a la revisión de rama',(id,detail)=>{
    const b=options.find(row=>row.id===id)!;
    const safe=buildGuideCase(b.key,id,confirm(b.checks),adult);
    expect(safe.missing).toEqual([]);
    expect(project(safe).some(a=>a.detail.includes(detail))).toBe(true);
    expect(safe.lines).toEqual([]);
    expectHeld(buildGuideCase(b.key,id,{},adult));
  });
  it.each(['peptic','catheter','open'])('HDA/N1 · proyección de %s',id=>{
    const branch=options.find(b=>b.id===id)!;
    const p=buildGuideCase(branch.key,id,confirm(branch.checks),adult);
    expect(p.missing).toEqual([]);
    const text=JSON.stringify(p);
    for(const term of id==='peptic'?['24 h','metoclopramida']:['borde inferior','hiperinsuflación dinámica'])expect(text).toContain(term);
  });
  it.each(options)('$id · nunca acepta como descarte la rama elegida ni un motivo libre',({key,id,checks})=>{
    const other=guideBranches(key).find(b=>b.id!==id)!;
    for(const considered of [{[id]:'Recurso no disponible'},{[other.id]:'Texto ajeno al catálogo'},{unknown:'Recurso no disponible'}]){
      const plan=buildGuideCase(key,id,confirm(checks),adult,undefined,{considered});
      expect(plan.missing).toContain('Revisar la alternativa considerada y su motivo.');
      expect(plan.warnings.join(' ')).not.toContain('Texto ajeno');
      expect(plan.warnings.join(' ')).not.toContain('NO seleccionadas');
    }
  });
  it('cubre las catorce guías con identificadores únicos y sin rama predeterminada',()=>{
    expect(options).toHaveLength(66);
    expect(new Set(options.map(b=>b.id)).size).toBe(options.length);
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
  it('ramas y opciones tienen identificadores propios y las alternativas no elegidas no ocultan',()=>{
    const twoC=['adult-arrhythmias','adrenal-crisis'] as const;
    const pairs=guideKeys.flatMap(key=>guideBranches(key).flatMap(branch=>guideChoices(branch.id).map(choice=>({key,branch,choice}))));
    const twoCPairs=pairs.filter(p=>twoC.includes(p.key as typeof twoC[number]));
    const ids=twoCPairs.map(({choice})=>choice.id);
    const branchIds=new Set(guideKeys.flatMap(key=>guideBranches(key).map(branch=>branch.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for(const {key,branch,choice} of pairs){
      expect(choice.id).not.toBe(branch.id);
      expect(new Set(guideChoices(branch.id).map(c=>c.id)).size).toBe(guideChoices(branch.id).length);
      const alternatives=otherAlternatives(key,branch.id,choice.id);
      expect(alternatives.some(a=>a.id===choice.id)).toBe(false);
      for(const sibling of guideChoices(branch.id).filter(c=>c.id!==choice.id))
        expect(alternatives).toContainEqual({id:sibling.id,label:sibling.label});
    }
    for(const id of ids)expect(branchIds.has(id)).toBe(false);
    for(const key of twoC){
      for(const branch of guideBranches(key)){
        const choice=guideChoices(branch.id)[0]!;
        expect(otherAlternatives(key,branch.id)).toContainEqual({id:choice.id,label:choice.label});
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
  it.each([
    ['hypo-oral','1.2','mmol/L','',''],['hypo-iv','6.8','mmol/L','',''],
    ['hyper-severe','2.4','mEq/L','',''],['hyper-ecg','3.9','mmol/L','3.5','5'],
    ['hyper-severe','5.8','mmol/L','3.5','5'],['hyper-severe','6.8','mg','',''],
    ['hyper-severe','6.8','mmol/L','7','8'],['hypo-iv','2.4','','',''],
    ['hypo-iv','','mEq/L','',''],['hypo-oral','3.2','mmol/L','3.5',''],
  ] as const)('retiene %s con cotejo discordante %s %s %s %s',(branch,value,unit,lower,upper)=>{
    const key='potassium-emergencies';
    const answers=confirm(guideBranches(key).find(b=>b.id===branch)!.checks);
    expectHeld(buildGuideCase(key,branch,answers,adult,{value,unit,lower,upper}));
  });
  it.each([
    {origin:'otro'},{origin:'   '},{date:'2026-02-29'},{date:'2026-04-31'},{date:'2026-2-1'},{date:'0000-01-01'},{date:'2026-13-01'},{time:'24:00'},{time:'20:61'},
  ])('no acepta una muestra de potasio con procedencia imposible %j',invalid=>{
    const b=options.find(row=>row.id==='hypo-oral')!;
    const sample={value:'3.2',unit:'mmol/L',lower:'',upper:'',origin:'lab',date:'2024-02-29',time:'00:00'};
    const build=(s:typeof sample)=>buildGuideCase(b.key,b.id,confirm(b.checks),adult,s,{option:'oral-mild',confirmed:true});
    expectHeld(build({...sample,...invalid}));
    expect(build(sample).lines).toHaveLength(1);
  });
  it('retiene transcripciones incompletas, ramas ajenas y gravedad oral discordante',()=>{
    const key='potassium-emergencies';
    const oral=confirm(guideBranches(key).find(b=>b.id==='hypo-oral')!.checks);
    const sample={value:'3.2',unit:'mmol/L',lower:'',upper:'',origin:'lab',date:'2026-12-13',time:'15:10'};
    for(const [option,s] of [['shift',sample],['oral-moderate',sample],['oral-mild',{...sample,time:''}]] as const){
      const result=buildGuideCase(key,'hypo-oral',oral,adult,s,{option,confirmed:true});
      expect(result.lines).toEqual([]);
      expect(result.missing.length).toBeGreaterThan(0);
      expect(result.monitoring.length).toBeGreaterThan(0);
    }
    for(const caseText of ['K+ 6.8 mmol/L','Potasio 3,2','Potasio 3,2 mmol/L. Potasio actual 6,8 mmol/L.'])
      expectHeld(buildGuideCase(key,'hypo-oral',oral,{...adult,caseText},sample,{option:'oral-mild',confirmed:true}));
  });
  it.each(['K⁺','K＋','K +','K\u00a0⁺','K+','K'])('coteja %s sin perder el literal ni la procedencia',label=>{
    const key='potassium-emergencies';
    const answers=confirm(guideBranches(key).find(b=>b.id==='hypo-oral')!.checks);
    const sample={value:'3.2',unit:'mmol/L',lower:'',upper:'',origin:'lab',date:'2026-12-13',time:'15:10'};
    const selection={option:'oral-mild',confirmed:true};
    const first={document:'Analítica',text:'K+ 3,2 mmol/L'};
    const literal=label+' 6,8 mmol/L';
    const second={document:'Historia',text:'Control: '+literal+'.'};
    const build=(reviewLiterals:typeof first[])=>buildGuideCase(key,'hypo-oral',answers,{...adult,reviewLiterals},sample,selection);
    expectHeld(build([first,second]));
    expectHeld(build([second,first]));
    expectHeld(build([{...second,text:label+' 3,2'}]));
    expect(compareSample([second],sample)).toEqual([{document:second.document,literal,discrepancy:true}]);
    expect(build([{...second,text:label+' 3.2 mmol/L'}]).missing).toEqual([]);
    expect(compareSample([{...second,text:'CK⁺ 99 U/L'}],sample)).toEqual([]);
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

describe('HDA · selección explícita por contexto',()=>{
  it.each(['PNCR','P.N.CR. (anafilaxia)','ceftriaxona','amoxicilina'])('profilaxis · conciliar %s antes de proponer ceftriaxona',allergies=>{
    const b=options.find(row=>row.id==='variceal')!;
    const build=(prophylaxis:boolean)=>buildGuideCase(b.key,b.id,confirm(b.checks),{...adult,allergies},undefined,{prophylaxis});
    expectHeld(build(true));
    expect(build(false).missing).toEqual([]);
    expect(JSON.stringify(build(false).actions)).not.toMatch(/ceftriaxona/iu);
  });
  it('HDA · una alergia no relacionada no elige ni impide la profilaxis',()=>{
    const b=options.find(row=>row.id==='variceal')!;
    const build=(prophylaxis:boolean)=>buildGuideCase(b.key,b.id,confirm(b.checks),{...adult,allergies:'látex'},undefined,{prophylaxis});
    expect(build(false).lines).toEqual([]);
    expect(build(true).lines.map(line=>line.name)).toEqual(['Ceftriaxona']);
    expect(build(true).warnings.join(' ')).toContain('Sin vasoactivo individualizado');
    expect(build(true).warnings.join(' ')).toContain('Sin técnica de control del foco seleccionada');
  });
  it('HDA · sin vasoactivo viable no se proyecta la instrucción general',()=>{
    const branch=options.find(b=>b.id==='variceal')!;
    const considered=Object.fromEntries(['terlipressin','octreotide','somatostatin'].map(id=>[id,'Contraindicación presente']));
    expectHeld(buildGuideCase(branch.key,branch.id,confirm(branch.checks),adult,undefined,{considered}));
  });
  it.each(['false','true',1])('D2 · no acepta confirmaciones de tipo incorrecto (%s)',raw=>{
    const b=options.find(row=>row.id==='variceal')!;
    const confirmed=raw as unknown as boolean;
    for(const selection of [{option:'octreotide',confirmed},{focus:'gastric',focusConfirmed:confirmed}]){
      const plan=buildGuideCase(b.key,b.id,confirm(b.checks),adult,undefined,selection);
      expect(plan.missing.length).toBeGreaterThan(0);
      expect(plan.actions.some(a=>a.id.endsWith('-option')||a.id.endsWith('-focus'))).toBe(false);
    }
  });
  it.each(['esophageal','gastric'])('D2 · %s solo admite la confirmación propia del foco',focus=>{
    const build=(selection:Parameters<typeof buildGuideCase>[5],id='variceal')=>buildGuideCase(
      'upper-gi-bleeding',id,confirm(options.find(b=>b.id===id)!.checks),adult,undefined,selection);
    expectHeld(build({option:focus,confirmed:true}));
    expectHeld(build({option:focus,confirmed:true,focusConfirmed:true}));
    expectHeld(build({option:focus,confirmed:true,focus,focusConfirmed:true}));
    expectHeld(build({option:focus,confirmed:true,focus:'octreotide',focusConfirmed:true}));
    expectHeld(build({focus,focusConfirmed:true},'peptic'));
    const pending=build({focus,confirmed:true});
    expect(pending.missing.length).toBeGreaterThan(0);
    expect(pending.actions.some(a=>a.id.endsWith('-focus'))).toBe(false);
    const valid=build({focus,focusConfirmed:true});
    expect(valid.missing).toEqual([]);
    expect(valid.actions.filter(a=>a.id.endsWith('-focus'))).toHaveLength(1);
    expect(valid.warnings.join(' ')).not.toContain('Sin técnica de control del foco seleccionada');
    expect(valid.warnings.join(' ')).toContain('Sin vasoactivo individualizado');
    expect(valid.actions.some(a=>a.id.endsWith('-option'))).toBe(false);
  });
  it.each(['terlipressin','octreotide','somatostatin'])('HDA · %s y control del foco requieren revisiones independientes',option=>{
    const branch=options.find(b=>b.id==='variceal')!;
    const build=(focus:string,focusConfirmed:boolean,considered={})=>buildGuideCase(branch.key,branch.id,
      confirm(branch.checks),adult,undefined,{option,confirmed:true,focus,focusConfirmed,considered});
    for(const focus of ['esophageal','gastric']){
      const plan=build(focus,true);
      expect(plan.missing).toEqual([]);
      expect(plan.actions).toHaveLength(buildGuideCase(branch.key,branch.id,confirm(branch.checks),adult).actions.length+2);
      expect(plan.lines).toEqual([]);
      expect(plan.actions.at(-1)?.source).toBe('d258c7d1edb367');
      expect(plan.actions.at(-2)?.source).toBe('d258c7d1edb367');
      expect(plan.sourceIds).toContain('650cfc0529a898');
      expect(plan.actions.find(a=>a.detail.includes('2–5 días'))?.source).toBe('d258c7d1edb367');
      expect(plan.actions.find(a=>a.detail.includes('alta prevalencia de resistencia'))?.source).toBe('d258c7d1edb367');
      for(const blocked of [build(focus,false),build(focus,true,{[option]:'Contraindicación presente'}),
        build(focus,true,{[focus]:'Contraindicación presente'}),build(option,true),build('ppi-continuous',true)]){
        expect(blocked.missing.length).toBeGreaterThan(0);
        expect(blocked.actions.some(a=>a.id.endsWith('-focus'))).toBe(false);
      }
    }
  });
  it.each([
    ['peptic','ppi-continuous'],['peptic','ppi-intermittent'],
    ['variceal','terlipressin'],['variceal','octreotide'],['variceal','somatostatin'],
  ] as const)('%s · %s sin selección automática ni transferencia entre ramas',(id,option)=>{
    const key='upper-gi-bleeding';
    const build=(branch:string,selected?:string,confirmed=false)=>buildGuideCase(key,branch,
      confirm(options.find(b=>b.id===branch)!.checks),adult,undefined,{option:selected,confirmed});
    const manual=build(id,option,true);
    expect(manual.missing).toEqual([]);
    expect(manual.lines).toEqual([]);
    expect(manual.actions.length).toBe(build(id).actions.length+1);
    for(const blocked of [build(id,option),build(id==='peptic'?'variceal':'peptic',option,true),build(id,'high-risk',true)]){
      expect(blocked.missing.length).toBeGreaterThan(0);
      expect(blocked.actions.some(a=>a.id.endsWith('-option'))).toBe(false);
    }
  });
});

it('hyper-ecg permite revisar por separado protección, redistribución y eliminación',()=>{
  const b=options.find(row=>row.id==='hyper-ecg')!;
  const plan=buildGuideCase(b.key,b.id,confirm(b.checks),adult);
  expect(plan.missing).toEqual([]);
  expect(plan.lines).toEqual([]);
  expect(plan.actions.map(a=>[a.title,a.source])).toEqual([
    ['Protección miocárdica','42e6cd67a52a73'],
    ['Redistribución','b7f77d8a0d0075'],
    ['Eliminación','potassium-emergencies'],
  ]);
  expect(new Set(plan.actions.map(a=>a.id)).size).toBe(3);
  expect(plan.actions[0]?.detail).toContain('circuito de RCP');
  expect(plan.actions[1]?.detail).toContain('Fuera de parada');
  expect(plan.actions[1]?.detail).toContain('glucemia basal');
  expect(plan.actions[2]?.detail).toContain('no omitir el calcio IV');
});

it.each(guideBranches('potassium-emergencies'))('rescate renal condicionado · $id',branch=>{
  const plan=buildGuideCase('potassium-emergencies',branch.id,confirm(branch.checks),adult);
  const details=project(plan).map(a=>a.detail).join(' ');
  if(branch.id.startsWith('hyper-')){
    expect(details).toContain('en hemodiálisis con potasio sérico ≥ 6,5 mmol/L');
    expect(details).toContain('sin esperar');
    expect(details).toContain('riesgo vital desde el inicio o refractaria');
    expect(details.includes('no omitir el calcio IV')).toBe(branch.id==='hyper-ecg');
  }else expect(details).not.toContain('diálisis urgente');
});

describe('KCl IV · producto y revisión renal independientes de la interfaz',()=>{
  const b=options.find(o=>o.id==='hypo-iv')!;
  const sample={value:'2.4',unit:'mmol/L',lower:'',upper:'',origin:'lab',date:'2026-12-13',time:'15:10'};
  const build=(kclProduct:string,kclRenal:string,kclDiuresis='',kclReviewedProduct=kclProduct,braunReview='')=>buildGuideCase(b.key,b.id,confirm(b.checks),adult,sample,
    {option:'pump',confirmed:true,kclProduct,kclRenal,kclDiuresis,kclReviewedProduct,braunReview});
  it('O1 · Braun no hereda la revisión renal como comprobación del resto de la ficha',()=>{
    for(const answer of ['','unknown','true','__proto__'])expectHeld(build('es-60354','clear','verified','es-60354',answer));
    for(const answer of ['allergy','adrenal','hyperkalemia','digitalis-block','shock','acidosis','sparing']){
      const blocked=build('es-60354','clear','verified','es-60354',answer);
      expectHeld(blocked);
      expect(blocked.blocks.some(x=>x.exclusion==='CONTRAINDICADO')).toBe(true);
      expect(blocked.actions.some(a=>a.id.endsWith('-option'))).toBe(false);
    }
  });
  it.each(['','desconocido','__proto__','local','uk-60354','es-61371-otro'])('bloquea producto no verificado %s',id=>expectHeld(build(id,'clear','verified')));
  it.each(['es-60354','es-61371'])('%s · no confundir ajuste y contraindicación',id=>{
    for(const status of ['','hold','true','unknown']){
      const blocked=build(id,status);
      expectHeld(blocked);
      expect(blocked.actions.some(a=>a.id.endsWith('-option'))).toBe(false);
      if(id==='es-60354')expect(blocked.missing.join(' ')).toContain('oliguria postoperatoria');
      if(id==='es-61371')expect(blocked.missing.join(' ')).toContain('reducción individualizada');
    }
    for(const urine of ['','unknown','low','true','postoperative-oliguria']){
      const held=build(id,'clear',urine);
      expectHeld(held);
      expect(held.actions.some(a=>a.id.endsWith('-option'))).toBe(false);
    }
    for(const other of ['',id==='es-60354'?'es-61371':'es-60354'])expectHeld(build(id,'clear','verified',other));
    for(const held of [build(id,'impaired','verified'),build(id,'clear','postoperative-oliguria')]){
      expectHeld(held);
      expect(held.missing.join(' ').includes('Contraindicado')).toBe(id==='es-60354');
      expect(held.blocks.some(block=>block.exclusion==='CONTRAINDICADO'&&block.targets.includes(b.key+'-'+b.id+'-option'))).toBe(id==='es-60354');
      expect(held.actions).toMatchObject([{status:'PENDIENTE DE DATOS'}]);
    }
    const valid=build(id,'clear','verified',id,id==='es-60354'?'excluded':'');
    expect(valid.missing).toEqual([]);
    expect(valid.lines).toEqual([]);
    expect(valid.warnings.join(' ')).toContain('Presentación revisada sin pauta periférica individualizada');
    expect(valid.warnings.join(' ')).not.toContain('Sin presentación de KCl seleccionada');
    const action=valid.actions.find(a=>a.id.endsWith('-option'))!;
    const ref=guideReference(b.key).sources.find(s=>s.id===action.source)!;
    expect(ref.url).toContain('/ft/'+id.slice(3));
    expect(action.detail).toContain('diuresis garantizada y monitorizada');
  });
});

it.each([
  ['percutaneous','guía ofrece resistencia','verificar posición por imagen'],
  ['catheter','intentos ciegos','fijación con sutura'],
  ['open','intentos ciegos','fijación con sutura'],
  ['variceal','2–5 días','profilaxis previa con quinolonas'],
  ['hsv','columna de encefalitis','tras la sesión'],
  ['organ-injury','vasoconstricción periférica','insuficiencia cardiaca manifiesta'],
])('%s · conserva precauciones y rescate sin órdenes', (id,one,two)=>{
  const branch=options.find(o=>o.id===id)!;
  const plan=buildGuideCase(branch.key,id,confirm(branch.checks),adult);
  const text=plan.actions.map(a=>a.detail).join(' ');
  expect(text).toContain(one);
  expect(text).toContain(two);
  expect(plan.lines).toEqual([]);
  if(id==='catheter'||id==='open'){
    const check=branch.checks.find(c=>c.includes('parada traumática'))!;
    expectHeld(buildGuideCase(branch.key,id,{...confirm(branch.checks),[check]:'no'},adult));
  }
});

it.each([
  ['potassium-emergencies','guidelines.ukkidney.org','18.1–18.3','19.6','dialysis'],
  ['cns-infection','NBK614844','A.1','A.2.4','B.2.1','PCR'],
  ['upper-gi-bleeding','PMC11090185','Baveno VII','6.20','intermediate care'],
])('F1 · %s conserva localizadores y criterio en la guía canónica',(id,...terms)=>{
  const body=getCanonicalGuide(id)!.body;
  for(const term of terms)expect(body).toContain(term);
});
describe('IMP-12 · modalidades manuales por producto y fase',()=>{
  const cases=options.flatMap(b=>regimens(b.id).map(p=>({b,p,id:p.id})));
  function simulate({b,p}:typeof cases[number],override:Selection={},weight='70',cl='85',k='6.8',age='47',allergies='',meds=''){
    const sample={value:b.id==='hypo-iv'?'2.4':k,unit:'mmol/L',lower:'3.5',upper:'5.1',origin:'lab',date:'2026-12-13',time:'15:10'};
    return buildGuideCase(b.key,b.id,confirm(b.checks),{...adult,allergies,meds,values:{...adult.values,age,weight,crcl:cl}},sample,{
      option:p.option,confirmed:true,regimen:p.id,reviewedRegimen:p.id,
      ...(p.trandate?{trandateAirway:'excluded',trandateCardiac:'excluded'}:{}),
      kDiluent:'490',kVolume:'500',kAmount:'20',kRate:'10',kDaily:'60',kConcentration:'40',kclProduct:p.product,kclReviewedProduct:p.product,kclRenal:'clear',kclDiuresis:'verified',braunReview:'excluded',
      ...(b.key==='tension-pneumothorax'?{side:'derecho',site:'Intercostal lateral',
        device:b.id==='open'?'Equipo de toracostomía abierta y tubo de drenaje':'Catéter de descompresión',
        pleuralConfirmation:b.id+'|derecho|Intercostal lateral|'+(b.id==='open'?'Equipo de toracostomía abierta y tubo de drenaje':'Catéter de descompresión')}:{}),
      ...(p.id==='gp-pharm'?{focus:'esophageal',focusConfirmed:true}:{}),...override,
    });
  }
  it.each(cases)('$b.id · $id · selección, procedencia, retirada y bloqueo',row=>{
    const {p}=row;
    const w=p.id==='glypressin-under'?'49':p.id==='glypressin-over'?'71':'70';
    const cl=({'hikma-low':'15','hikma-intermediate':'50','hikma-very-low':'8'} as Record<string,string>)[p.id]??'90';
    const plan=simulate(row,{},w,cl);
    expect(plan.missing).toEqual([]);
    expect(plan.sourceIds).toContain(p.source);
    const refs=project(plan).flatMap(a=>a.sources);
    expect(new Set(refs)).toEqual(new Set(plan.sourceIds));
    expect(plan.actions.some(a=>a.detail.includes(p.check)&&a.status==='CONDICIONAL')).toBe(true);
    if(p.line)expect(plan.lines.find(l=>l.id==='guide-profile-'+p.id)?.sources).toContain(p.source);
    expectHeld(simulate(row,{reviewedRegimen:''},w,cl));
    expectHeld(simulate(row,{reviewedRegimen:'otra'},w,cl));
    if(p.option)expectHeld(simulate(row,{confirmed:false},w,cl));
    if(p.id.startsWith('vasonase-'))expectHeld(simulate(row,{},w,cl,'6.8','65'));
    else if(p.eligible)expectHeld(simulate(row,{},'','','5.9'));
    if(p.product)expectHeld(simulate(row,{kclRenal:'impaired'}));
  });
  it.each(['catheter-rescue','open-drain'].flatMap(id=>
    ['hemitórax izdo.','hemitórax izqdo.','hemitórax izda.','hemitórax E','ambos lados','hemitórax dch.'].map(site=>({id,site}))))(
    'Work · $id · bloquear $site en sitio y material',({id,site})=>{
      const row=cases.find(c=>c.id===id)!;
      const side=site.endsWith('dch.')?'izquierdo':'derecho';
      expectHeld(simulate(row,{side,site}));
      expectHeld(simulate(row,{side,device:site}));
    });
  it.each(['catheter-rescue','open-drain'])('%s · lateralidad abreviada con separadores',id=>{
    const row=cases.find(c=>c.id===id)!;
    for(const value of ['lado contrario','bilat.','contralateral','lado opuesto','otro lado','hemitórax (E)','lado-I','R/L','D / I','sitio (L)','hemitórax-E','L. lateral','torax (E)','hemitorax (D)','lateral (R)']){
      expectHeld(simulate(row,{site:value}));
      expectHeld(simulate(row,{device:value}));
    }
    expectHeld(simulate(row,{site:'Punto C',device:'Equipo D'}));
    expectHeld(simulate(row,{pleuralConfirmation:''}));
    expectHeld(simulate(row,{side:'izquierdo'}));
    expectHeld(simulate(row,{site:'Intercostal anterior'}));
    expectHeld(simulate(row,{device:id==='open-drain'?'Catéter de descompresión':'Equipo de toracostomía abierta y tubo de drenaje'}));
  });
  it.each(['catheter-rescue','open-drain'])('%s · no construir la técnica con datos pleurales incoherentes',id=>{
    const row=cases.find(c=>c.id===id)!;
    for(const site of ['  ','A','punto; otro','lado izquierdo','derecha e izquierda','LEFT','esquerdo','bilateral','左侧','gauche','links','sinistra','слева','左側','왼쪽','sol','kiri','يسار','बाएं']){
      const plan=simulate(row,{site});
      expectHeld(plan);
      expect(plan.actions.some(a=>a.detail.includes(row.p.check))).toBe(false);
    }
    expectHeld(simulate(row,{device:'   '}));
    expectHeld(simulate(row,{side:'izquierdo',site:'derecho'}));
    expectHeld(simulate(row,{side:'izquierdo',site:'lateral izquierda'}));
    const device=id==='open-drain'?'Equipo de toracostomía abierta y tubo de drenaje':'Catéter de descompresión';
    expect(simulate(row,{side:'izquierdo',pleuralConfirmation:row.b.id+'|izquierdo|Intercostal lateral|'+device}).missing).toEqual([]);
  });
  it.each(['10','25','', '25 ml/min','-1'])('ClCr %s · no resolver extremos compartidos o datos inválidos',cl=>{
    for(const row of cases.filter(c=>c.id.startsWith('hikma-')&&c.id!=='hikma-dialysis'))expectHeld(simulate(row,{},'71',cl));
  });
  it.each(['braun-peripheral','meinsol-peripheral'])('%s · no calcular ni permitir valores incoherentes',pid=>{
    const row=cases.find(c=>c.id===pid)!;
    for(const invalid of [{kDiluent:''},{kDiluent:'500'},{kDiluent:'489.99'},{kDiluent:'490 mL'},{kDiluent:'0'},{kVolume:'499'},{kVolume:'0'},{kRate:'10.01'},{kRate:'1e1'},{kAmount:'0'},{kDaily:'19'},{kDaily:'151'},{kConcentration:'40.1'},{kRate:''},{kAmount:'10 mg'}])
      expectHeld(simulate(row,invalid));
    expect(simulate(row,{kDiluent:'245',kAmount:'10',kVolume:'250'}).missing).toEqual([]);
    expectHeld(simulate(row,{kDiluent:'490',kAmount:'10',kVolume:'250'}));
    expect(JSON.stringify(simulate(row,{kRate:'7.5'}).actions)).toContain('(mmol/h) = 7.5');
  });
  it.each(['shift-chloride','shift-gluconate'])('%s · K de 6,0 a 6,4 exige revisión adicional y no acepta el complemento de la rama grave',pid=>{
    const row=cases.find(c=>c.id===pid)!;
    for(const k of ['6','6.4']){
      expectHeld(simulate(row,{},'70','85',k));
      expect(simulate(row,{moderate:true},'70','85',k).lines).toHaveLength(2);
      expectHeld(simulate(row,{moderate:true,adjunct:'adjunct-salbutamol'},'70','85',k));
    }
    expectHeld(simulate(row,{moderate:true},'70','85','5.9'));
  });
  const histories=[
    // F-VAN-03f: also cover ZWJ inside oritavancina; retain the prior ZWSP variant too.
    'x\u200dori\u200dtavancina\u2060grave',
    // F-VAN-03e: Cf separators must retain drug-name boundaries.
    'Vankomycin\u200banafilaxia','dalbavancina\u00adgrave','x\u200dori\u200btavancina\u2060grave','telavancina\ufeffalergia',
    'alergia\u200bvancomycin','Penicilina\u00advancomicina','x\u200dteicoplanina','alergia\u200bvan\u200bcomycin',
    // F-VAN-03d: format controls inside Latin names must not remove a review signal.
    'van\u200bcomycin','van\u00adcomycin','glico\u00adpéptidos','teico\u200bplanina','Targo\u00adcid',
    'V\u200ba\u200bn\u200bc\u200bo\u200bm\u200by\u200bc\u200bi\u200bn',
    // F-VAN-03c: recognized clinical symbols must not permit unknown letters/homoglyphs.
    'vαncomycin','αβ','β','药','μeropenem','vβncomycin','μgamma',
    'Alergia: α\u200bβ','Alergia: α\u200cβ','Alergia: α\u202eβ',
    // F-VAN-03b: unknown non-Latin text and synthetic negations absent from the shared contract.
    'アレルギー: 不明薬','пыльца','غبار','未知药物','알 수 없는 약물','अज्ञात दवा',
    '无已知过敏','既知のアレルギーなし','알려진 알레르기 없음','कोई ज्ञात एलर्जी नहीं',
    'Нет известных аллергий','لا توجد حساسية معروفة',
    'Sin alergias conocidas; пыльца','Sin alergias conocidas\nアレルギー: 不明薬',
    // F-VAN-03: review signals only; Targocide is an ambiguous written stem, not a verified product.
    'glikopeptit alerjisi','醣肽類過敏','タゴシッド','ग्लाइकोपेप्टाइड',
    'टेकोप्लानिन','غليكوببتيد','الببتيدات السكرية','Targocide',
    // F-VAN-02: independent audit literals, retained verbatim before Unicode normalization.
    'حساسية من فانكومايسين','فانكومايسين','تايكوبلانين','वैंकोमाइसिन','वैनकोमायसिन',
    'glikopeptid','glikopeptida','teikoplanin','Glykopeptid-Allergie',
    'гликопептиды','тейкопланин','Таргоцид','糖肽类过敏','替考拉宁',
    'グリコペプチド','テイコプラニン','글리코펩타이드','테이코플라닌',
    'Vankomycin','Targocid','lipoglucopéptidos','dalbavancina','oritavancina','telavancina',
    'Anafilaxia a vancomicina','Vancomycin anaphylaxis','Anafilaxia à vancomicina','万古霉素过敏',
    'Anaphylaxie à la vancomycine','Anaphylaxie auf Vancomycin','Anafilassi da vancomicina',
    'Анафилаксия на ванкомицин','バンコマイシン アナフィラキシー','반코마이신 아나필락시스',
    'वैनकोमाइसिन से एनाफिलैक्सिस','Vankomisin anafilaksisi','Anafilaksis vankomisin','حساسية من فانكوميسين',
  ];
  it.each(['Látex','Lípidos','Sin alergias conocidas','vancouver','Penicilina','Glucosa','Atópico','2026 ١٢٣ १२३','🧪','- Alergias: ninguna conocida',
    'Alergia a β-lactámicos','β-lactámicos','AINE 10 µg','AINE 10 μg','Alergia α-gal','Látex, γ','AINE 10 μg/kg',
    'βlactámicos','AINE 10 μL','AINE 10 μmol/L','AINE 10 µg/mL','Penicilina\u00ad','Lá\u200btex','avancomycin','Vankomycinx','dalbavancinax',
    'van\u200bcouver','NAMC','Vankomycinanafilaxia','dalbavancinagrave','oritavancinagrave','telavancinaalergia'])('SNC/G4 · no atribuir señal de glucopéptidos a %s',history=>{
    expect(vancomycinReviewIssue(history)).toBe('');
  });
  it('SNC/G4 · controles Cf conservan fronteras entre una palabra y un nombre',()=>{
    for(const name of ['vancomycin','vancomicina','glicopéptidos','teicoplanina','Targocid',
      'vanco','Vancocin','Vankomycin','dalbavancin','dalbavancina','oritavancina','telavancina']){
      for(const control of ['\u00ad','\u200b','\u200c','\u200d','\u200e','\u202e','\u2060','\ufeff']){
        expect(vancomycinReviewIssue('alergia'+control+name)).toContain('antecedente de glucopéptidos');
        expect(vancomycinReviewIssue(name+control+'alergia')).toContain('antecedente de glucopéptidos');
        expect(vancomycinReviewIssue('x'+control+name.slice(0,2)+control+name.slice(2)+control+'grave')).toContain('antecedente de glucopéptidos');
        expect(vancomycinReviewIssue('alergia'+control+name.slice(0,2)+control+name.slice(2))).toContain('antecedente de glucopéptidos');
      }
    }
  });
  it('SNC/G4 · las posiciones de controles Cf no alteran las señales reconocidas',()=>{
    for(const name of ['vancomycin','glicopéptidos','teicoplanina','Targocid','万古霉素','バンコマイシン']){
      const chars=Array.from(name);
      for(const control of ['\u00ad','\u200b','\u200c','\u200d','\u200e','\u202e','\u2060','\ufeff']){
        for(let at=1;at<chars.length;at++){
          const literal=chars.slice(0,at).join('')+control+chars.slice(at).join('');
          expect(vancomycinReviewIssue(literal)).toContain('antecedente de glucopéptidos');
        }
      }
    }
  });
  it.each(cases.filter(row=>row.id==='normon-meningitis').flatMap(row=>
    ['\u00ad','\u200b','\u200c','\u200d','\u200e','\u202e','\u2060','\ufeff'].flatMap(control=>
      ['Vankomycin','dalbavancina','oritavancina','telavancina','vancomycin','glicopéptidos','teicoplanina','Targocid','vankomisin']
        .map(name=>({row,control,name,code:control.codePointAt(0)!.toString(16)}))))
  )('F-VAN-03f $row.b.id · $name + U+$code final',({row,control,name})=>{
    for(const history of [name+control+'grave','x'+control+name+control+'grave',
      'x'+control+name.slice(0,2)+control+name.slice(2)+control+'grave']){
      expect(vancomycinReviewIssue(history)).toContain('antecedente de glucopéptidos');
      const base=simulate(row,{},'70','85','6.8','47',history);
      expect(base.missing).toEqual([]);
      expect(JSON.stringify(base.actions)).not.toContain('Valorar añadir vancomicina');
      const forced=simulate(row,{resistance:true},'70','85','6.8','47',history);
      expect(forced.missing).toContain('Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.');
      expect(project(forced).filter(a=>applicability(a)==='APLICABLE').map(a=>JSON.stringify(a)).join(' '))
        .not.toContain('Cobertura adicional de neumococo resistente');
      expect(JSON.stringify(forced.lines)).not.toMatch(/vancomicina/i);
    }
  });
  it.each(cases.filter(row=>row.id==='normon-meningitis').flatMap(row=>
    histories.map(history=>({row,history}))))('SNC/G4 $row.b.id · $history',({row,history})=>{
    const plan=simulate(row,{resistance:true},'70','85','6.8','47',history);
    expect(project(plan).filter(a=>applicability(a)==='APLICABLE').map(a=>JSON.stringify(a)).join(' '))
      .not.toContain('Cobertura adicional de neumococo resistente');
    expect(JSON.stringify(plan.lines)).not.toMatch(/vancomicina/i);
    expect(simulate(row,{},'70','85','6.8','47',history).missing).toEqual(
      history==='Penicilina\u00advancomicina'?['Conciliar alergia a betalactámicos con infecciosas antes de proponer esta cobertura.']:[]);
  });
  it.each(cases.filter(row=>row.id==='normon-meningitis').flatMap(row=>
    ['dalbavancine','oritavancine','télavancine','dalbavancina\u034fgrave',
      'x\u034fdalba\u034fvancina\u034fgrave','Vankomycin\u034fanafilaxia',
      'ori\u034ftavancine\u034fgrave','x\u200dori\u034ftavancine\u2060grave',
      'dalbavancina\ufe0fgrave','x\u180bdalba\u180bvancina\u{e0100}grave','télavancine\ufe00grave']
      .map(history=>({row,history}))))('F-VAN-03g $row.b.id · $history',({row,history})=>{
    const forced=simulate(row,{resistance:true},'70','85','6.8','47',history);
    expect(forced.missing).toContain('Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.');
    expect(vancomycinReviewIssue(history)).toContain('antecedente de glucopéptidos');
    expect(simulate(row,{},'70','85','6.8','47',history).missing).toEqual([]);
    expect(project(forced).filter(a=>applicability(a)==='APLICABLE').map(a=>JSON.stringify(a)).join(' '))
      .not.toContain('Cobertura adicional de neumococo resistente');
    expect(JSON.stringify(forced.lines)).not.toMatch(/vancomicina/i);
  });
  it.each(['dalbavancineX','oritavancines','télavancinee','xoritavancine','van\u034fcouver','Lá\u034ftex','van\ufe0fcouver','Lá\ufe0ftex'])('F-VAN-03g · no atribuir señal a %s',history=>expect(vancomycinReviewIssue(history)).toBe(''));
  it('F-VAN-03g · marcas invisibles preservan fronteras sin separar acentos',()=>{
    for(const name of ['vancomycin','Vankomycin','dalbavancina','dalbavancine','oritavancine','télavancine','万古霉素','バンコマイシン']){
      const chars=Array.from(name);
      for(const control of ['\u034f','\u180b','\ufe00','\ufe0f','\u{e0100}']){
        for(let at=0;at<=chars.length;at++){
          const literal=chars.slice(0,at).join('')+control+chars.slice(at).join('');
          expect(vancomycinReviewIssue('x'+control+literal+control+'grave')).toContain('antecedente de glucopéptidos');
        }
      }
    }
    expect(vancomycinReviewIssue('te\u0301lavancine')).toContain('antecedente de glucopéptidos');
  });
  it.each(cases.filter(row=>row.id==='normon-meningitis'))('SNC-B42 $b.id',row=>{
    const visible=(allergies:string,resistance:boolean)=>{
      const plan=simulate(row,{resistance},'70','85','6.8','47',allergies);
      expect(JSON.stringify(plan.lines)).not.toMatch(/vancomicina/i);
      return project(plan).some(a=>applicability(a)==='APLICABLE' &&
        JSON.stringify(a).includes('Cobertura adicional de neumococo resistente'));
    };
    expect(visible('Sin alergias conocidas',false)).toBe(false);
    expect(visible('Sin alergias conocidas',true)).toBe(true);
    expect(visible('Alergia a penicilina',true)).toBe(false);
    for(const allergy of ['Anafilaxia a vancomicina','Vancomycin','VANCOMICINA Normon','glucopéptidos','Teicoplanina','Sin alergias salvo vancomicina','No consta','']){
      expect(visible(allergy,true)).toBe(false);
      const base=simulate(row,{},'70','85','6.8','47',allergy);
      expect(base.missing).toEqual([]);
      expect(JSON.stringify(base.actions)).not.toContain('Valorar añadir vancomicina');
    }
    expect(visible('Látex',true)).toBe(true);
    expect(visible('Lípidos',true)).toBe(true);
  });
  it('cobertura adicional manual · excluida con alergia grave',()=>{
    const row=cases.find(c=>c.id==='normon-meningitis')!;
    expect(simulate(row).actions.map(a=>a.title).join(' ')).not.toContain('Cobertura adicional');
    const both={listeria:true,resistance:true,ampBase:'12',ampCount:'4'};
    expect(simulate(row,both,'70','85','6.8','47','Sin alergias conocidas').actions.filter(a=>a.title.includes('Cobertura adicional'))).toHaveLength(2);
    expectHeld(simulate(cases.find(c=>c.id==='severe-allergy')!,both));
  });
  it.each(['ppi-IV','ppi-oral'])('%s · la ficha de otra fase no prescribe IBP intermitente',id=>{
    const row=cases.find(c=>c.id===id)!;
    const plan=simulate(row);
    expect(plan.sourceIds).toContain(id==='ppi-IV'?'5532f05be537e4':'516d234b76f6be');
    expect(plan.lines).toEqual([]);
    expectHeld(simulate(row,{option:'ppi-continuous'}));
  });
  it.each(['aorta-labetalol','trandate-infusion','trandate-bolus'])('R-1 · %s requiere ambas exclusiones manuales',pid=>{
    const row=cases.find(c=>c.id===pid)!;
    for(const value of ['','present','other']){
      expectHeld(simulate(row,{trandateAirway:value}));
      expectHeld(simulate(row,{trandateCardiac:value}));
    }
    const plan=simulate(row);
    expect(plan.lines).toHaveLength(1);
    expect(plan.warnings.join(' ')).not.toContain('Sin líneas farmacológicas individualizadas');
  });
  it.each(cases.filter(c=>c.p.trandate))('D-HTA · $id concilia marca y principio activo antes de generar la línea',row=>{
    const withAllergy=(literal:string)=>simulate(row,{},'70','85','6','47',literal);
    for(const text of ['Trandate','Anafilaxia a TRANDATE®','Trandate5 mg/mL','labetalol','Labetalol IV']){
      const plan=withAllergy(text);
      expectHeld(plan);
      expect(plan.missing.join(' ')).toContain('Conciliar la alergia a labetalol');
    }
    for(const text of ['Látex','Sin alergias conocidas','noTrandate'])expect(withAllergy(text).lines).toHaveLength(1);
  });
  it('D-HTA · control aórtico sin sumar esmolol ni perfusión',()=>{
    const row=cases.find(c=>c.id==='aorta-labetalol')!;
    const line=simulate(row).lines.find(l=>l.id==='guide-profile-aorta-labetalol')!;
    expect(line.dose).toBe('50 mg');
    expect(line.administration).toContain('200 mg');
    expect(line.condition).toContain('No combinar con esmolol');
    for(const med of ['Brevibloc','Esmolol IV','Esmolol10 mg/mL','BREVIBLOC2500'])expectHeld(simulate(row,{},'70','85','6','47','',med));
    expectHeld(simulate(row,{regimen:'trandate-infusion',reviewedRegimen:'trandate-infusion'}));
    const esmolol=simulate(cases.find(c=>c.id==='aorta-esmolol')!);
    expect(esmolol.lines).toEqual([]);
    expect(JSON.stringify(esmolol.actions)).toContain('crisis asmática aguda y acidosis metabólica');
  });
  it.each(['Ibuprofeno p.n.c.r.','  IBUPROFENO P.N.C.R.  ','Ibuprofeno p.n.c.r.\n',
    'PNCR','PNCR (anafilaxia)','P.N.CR. (anafilaxia)','Ibuprofeno pncr','P-N-CR'])(
    'D-1b/D-1c - conciliar %s solo en opciones afectadas',allergy=>{
      const base=cases.filter(c=>c.id==='normon-meningitis');
      const alternatives=cases.filter(c=>c.id==='severe-allergy'||c.id==='hikma-normal');
      expect(base).toHaveLength(2);
      expect(alternatives).toHaveLength(3);
      for(const row of base){
        for(const selection of [{},{listeria:true,ampBase:'12',ampCount:'4'}]){
          const plan=simulate(row,selection,'70','90','6','47',allergy);
          expect(plan.missing.join(' ')).toContain('Conciliar alergia');
          expectHeld(plan);
        }
      }
      for(const row of alternatives)expect(simulate(row,{},'70','90','6','47',allergy).missing).toEqual([]);
    });
  it.each(['Augmentin','Augmentine 875','Clamoxyl','Zinnat','imipenem','cefuroxima','cefazolina','ceftazidima','cefepima','cephalexin','cefalexina','cefalotina','cefalosporinas','P.N.C. reacción','PNC.R.','p.n.c.r. y P.N.C.','cefalalgia y cefuroxima','PNC','P.N.C.','P. N. C.','p-n-c','Alergia P N C','P\u00b7N\u00b7C','P.N.C. (anafilaxia)',
    // D-1b: an isolated or qualified acronym remains ambiguous.
    'P.N.C.R.','Alergia P.N.C.R.','P.N.C.R. (anafilaxia)','P. N. C. R.','Ibuprofeno p.n.c.r. (anafilaxia)','Ibuprofeno p.n.c.r. y P.N.C.'])(
    'S-1 · retiene base y cobertura adicional ante %s',allergy=>{
      for(const row of cases.filter(c=>c.id==='normon-meningitis')){
        for(const selection of [{},{listeria:true,ampBase:'12',ampCount:'4'}]){
          const plan=simulate(row,selection,'70','85','6','47',allergy);
          expect(plan.missing.join(' ')).toContain('Conciliar alergia');
          expectHeld(plan);
        }
      }
    });
  it.each(['Látex','PNCextra','PNCRextra','P.N.Cextra','P. N. control','Plan P / N / C','Doxiciclina · cefalea','cefalalgia','cefaleia','Cephalgia','cefalorraquídeo','Ibuprofeno','Ibuprofeno · cefalea'])('S-1 · sin bloqueo de clase por %s',allergy=>{
    const row=cases.find(c=>c.id==='normon-meningitis')!;
    expect(simulate(row,{listeria:true,ampBase:'12',ampCount:'4'},'70','85','6','47',allergy).missing).toEqual([]);
  });
  it('O-2 · advertencia de Noridem en consulta, confirmación y propuesta solo con Listeria',()=>{
    const option=additionalCoverage.find(p=>p.id==='listeria')!;
    for(const row of cases.filter(c=>c.id==='normon-meningitis')){
      const plan=simulate(row,{listeria:true,ampBase:'12',ampCount:'4'},'70','85');
      const line=plan.lines.find(l=>l.name==='Ampicilina Noridem')!;
      for(const field of [option.detail,option.check,line.administration]){
        expect(field).toMatch(/mononucleosis infecciosa.*citomegalovirus.*leucemia linfática/);
      }
      expect(simulate(row,{},'70','85').lines.some(l=>l.administration.includes('mononucleosis'))).toBe(false);
    }
  });
  it.each(['20','20.1','25','29.9','30'])('S-2 · límite de simulación a ClCr %s',cl=>{
    const row=cases.find(c=>c.id==='normon-meningitis')!;
    for(const [ampBase,ampDaily,ampCount] of [['8','3','3'],['9','6','3'],['12','8','4'],['16','10.667','4']]){
      const held=simulate(row,{listeria:true,ampBase,ampCount,ampDaily},'70',cl);
      expectHeld(held);
      expect(held.missing.join(' ')).toContain('1 g cada 8 h');
    }
    expect(simulate(row,{},'70',cl).missing).toEqual([]);
  });
  it('D-SNC · solo dosis transcritas compatibles con base, ClCr y límites',()=>{
    const row=cases.find(c=>c.id==='normon-meningitis')!;
    const selection={listeria:true,ampBase:'12',ampCount:'4'};
    for(const [cl,ampBase,ampCount,ampDaily] of [['30.1','8','3',''],['19.9','9','3','3'],['31','8','3',''],['85','16','4',''],['19','9','3','3'],['10','9','3','3']]){
      const plan=simulate(row,{listeria:true,ampBase,ampCount,ampDaily},'70',cl);
      expect(plan.lines.find(l=>l.name==='Ampicilina Noridem')).toMatchObject({dose:(ampDaily||ampBase)+' g/día',sources:expect.arrayContaining(['97cbd2d339f072'])});
    }
    for(const [cl,ampBase,ampCount,ampDaily] of [['30','12','4','8'],['20','9','3','6'],['','9','3',''],['31','7','3',''],['31','17','4',''],['31','12','2',''],['31','12','5',''],['31','12','4','8'],['30','12','4',''],['20','12','3','9'],['19','12','3','4'],['19','9','4','3'],['9','9','3','3']])
      expectHeld(simulate(row,{listeria:true,ampBase,ampCount,ampDaily},'70',cl));
    expectHeld(simulate(row,{...selection,regimen:'',reviewedRegimen:''}));
    expectHeld(simulate(row,selection,'70','85','6','47','Anafilaxia a betalactámicos'));
    for(const allergy of ['Penicilina','\u03b2-lact\u00e1micos','\u0392 lactams','beta\u2011lactams','cephalosporins','amoxicillin','ampicillin'])
      expectHeld(simulate(row,selection,'70','85','6','47',allergy));
  });
  it('adyuvante solo con intervención principal segura y revisada',()=>{
    const shift=cases.find(c=>c.id==='shift-gluconate')!;
    const adjunct='adjunct-salbutamol';
    expectHeld(simulate(shift,{adjunct,confirmed:false}));
    expectHeld(simulate(shift,{adjunct,regimen:'',reviewedRegimen:''}));
    expectHeld(simulate(shift,{adjunct:'adjunct-dexamethasone'}));
    expect(simulate(shift,{adjunct}).lines.map(l=>l.name)).toContain('Salbutamol');
    const row=cases.find(c=>c.id==='normon-meningitis')!;
    expectHeld(simulate(row,{adjunct:'adjunct-dexamethasone'}));
    expect(simulate(row,{option:'steroid',adjunct:'adjunct-dexamethasone'}).lines.map(l=>l.name)).toEqual(['Dexametasona','Ceftriaxona IV · Normon 2.000 mg']);
  });
  it('foco, peso y profilaxis no se heredan del vasoactivo',()=>{
    const som=cases.find(c=>c.id==='gp-pharm')!;
    expectHeld(simulate(som,{focusConfirmed:false}));
    expectHeld(simulate(som,{focus:'gastric'}));
    expectHeld(simulate(som,{},'70','30'));
    const ter=cases.find(c=>c.id==='glypressin-middle')!;
    expectHeld(simulate(ter,{},'71'));
    expect(simulate(ter,{},'50').lines.map(l=>l.dose)).toEqual(['1,5 mg']);
    expect(simulate(ter,{prophylaxis:true}).lines.map(l=>l.dose)).toEqual(['1,5 mg','1 g']);
    expectHeld(simulate(cases.find(c=>c.id==='eso-continuous')!,{prophylaxis:true}));
  });
});
