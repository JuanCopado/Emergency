import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe,expect,it} from 'vitest';
import {emptyFourContext,fourSources,verifiedFourPlan,type FourContext} from '../treatment-plans/verifiedFourPlan';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {ClinicalNoteDraftProvider} from '../clinical-note/draft';
import {planDescriptor,planDocumentText,projectIndividual,referenceDocument} from '../treatment-plans/planDocument';
import {strokeBpDrugs,strokeContraindications,strokeReferenceSnapshot} from '../treatment-plans/strokeReference';

const stroke=(patch:Partial<FourContext>={})=>verifiedFourPlan('ictus-isquemico',{...emptyFourContext,caseText:'CASO SINTÉTICO',weight:'70',sbp:'150',dbp:'80',spo2:'96',
  allergy:'none',scope:'standard',respiratoryRisk:'no',contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',riskReviewed:true,
  imaging:'no-bleed',onsetMinutes:'120',glucose:'100',glucoseUnit:'mgdl',nihss:'6',disabling:'yes',...patch});
const descriptor=planDescriptor('four','ictus-isquemico','Ictus isquémico agudo');
const text=()=>planDocumentText(referenceDocument(descriptor));

describe('ictus isquémico · ICT-01 a ICT-12',()=>{
  it('muestra la guía sin datos del caso y sin dosis de fibrinolítico',()=>{
    const out=text();
    for(const part of ['ASPECTS 3–10 (COR 1)','no calcula dosis','<185/110','≤180/105','perjudicial durante 72 h','cada 15 min','Crioprecipitado 10 U','Icatibanto 30 mg SC',
      'Hemorragia intracraneal actual, previa','COR 3, daño','≥35 mL','ABCD2','Carga 100–300 mg','Nicardipino','Labetalol','Clevidipino'])expect(out,part).toContain(part);
    expect(out).not.toMatch(/urapidil/i);
    expect(referenceDocument(descriptor).treatments.map(t=>t.id)).not.toEqual(expect.arrayContaining(['stroke-alteplase']));
    expect(referenceDocument(descriptor).treatments.some(t=>t.id.startsWith('stroke-'))).toBe(false);
  });
  it('la guía no altera las ramas del motor ni la procedencia',()=>{
    const doc=referenceDocument(descriptor);
    expect(doc.decisions.find(d=>d.title.startsWith('Código ictus'))?.branches).toEqual(['Todas las ramas']);
    expect(doc.provenance.find(p=>p.label==='Ramas del algoritmo recorridas')?.value).toBe('9');
    expect(doc.decisions.find(d=>d.title.startsWith('Edema cerebral'))?.branches).toEqual(['Guía de consulta']);
    const brady=planDocumentText(referenceDocument(planDescriptor('four','bradicardia','Bradicardia')));
    expect(brady).toContain('Guía de consulta');
    expect(brady).not.toMatch(/ASPECTS|tenecteplasa|alteplasa|trombectomía|NIHSS/i);
  });
  it('todas las fuentes citadas existen',()=>{
    for(const id of [...strokeReferenceSnapshot.sourceIds,...strokeReferenceSnapshot.lines.flatMap(l=>l.sources)])expect((fourSources as Record<string,{url:string}>)[id]?.url,id).toMatch(/^https:\/\//);
    expect(strokeContraindications).toHaveLength(4);
  });
  it.each([
    ['post-ivt','none','179','104',0],['post-ivt','none','180','80',1],['post-ivt','none','150','105',1],
    ['bp-evt','planned','185','110',0],['bp-evt','planned','186','80',1],['bp-evt','planned','150','111',1],
    ['bp-evt','during','180','105',0],['bp-evt','during','181','80',1],['bp-evt','success-anterior','150','106',1],['bp-evt','other','181','80',1],
  ])('límite de PA por fase: %s %s con %s/%s',(branch,evtStatus,sbp,dbp,count)=>{
    const p=stroke({branch,evtStatus,sbp,dbp,contraBP:'no',priorIVTHours:'12',evtHours:'2'});
    expect(p.missing).toEqual([]);expect(p.lines.filter(l=>strokeBpDrugs.some(id=>id===l.id))).toHaveLength(count);
    expect(p.actions.find(a=>a.id==='stroke-bp')?.status).toBe(count?'CONDICIONAL':'NO INDICADO');
  });
  it.each([['nicardipine','15 mg/h','estenosis aórtica'],['labetalol','300 mg','asma'],['clevidipine','32 mg/h','contraindicaciones completas']])('un solo antihipertensivo elegido: %s',(bpDrug,max,contra)=>{
    const p=stroke({branch:'bp',option:'alteplase',lyticClear:true,sbp:'200',dbp:'115',bpDrug,contraBP:'no'});
    expect(p.missing).toEqual([]);expect(p.lines.map(l=>l.id)).toEqual([bpDrug]);expect(p.lines[0]?.timing).toContain(max);
    const held=stroke({branch:'bp-evt',evtStatus:'during',sbp:'200',bpDrug});
    expect(held.lines).toEqual([]);expect(held.missing.join(' ')).toContain(contra);
  });
  it('conserva las diferencias de labetalol y clevidipino con la ficha y la guía ACC/AHA',()=>{
    const [,labetalol,clevidipine]=strokeReferenceSnapshot.lines;
    expect(labetalol?.administration).toMatch(/50 mg en 1 min.*200 mg.*no combinar/);
    expect(clevidipine?.administration).toMatch(/21 mg\/h y 72 h.*32 mg\/h.*1000 mL en 24 h.*perioperatorio/);
  });
  it('bloquea si falta el fármaco, la fase, la revisión o hay hemorragia',()=>{
    const high={sbp:'200',dbp:'100'};
    expect(stroke({branch:'bp-evt',evtStatus:'during',...high,bpDrug:'',contraBP:'no'}).missing.join(' ')).toContain('Elegir UN antihipertensivo');
    expect(stroke({branch:'bp-evt',evtStatus:'none',...high,contraBP:'no'}).missing.join(' ')).toContain('prevista, en curso o terminada');
    expect(stroke({branch:'bp-evt',evtStatus:'during',...high,imaging:'bleed',contraBP:'no'}).missing.join(' ')).toContain('HIC');
    const bleed=stroke({branch:'post-ivt',priorIVTHours:'2',controlImaging:'bleed',...high,contraBP:'no'});
    expect(bleed.lines).toEqual([]);expect(bleed.actions.find(a=>a.id==='stroke-sich')?.status).toBe('INDICADO');
  });
  it('sin glucemia ni hora de inicio no bloquea la PA tras la reperfusión, pero sí antes de IVT',()=>{
    const unknown={glucose:'',onsetMinutes:'',sbp:'200',dbp:'100',contraBP:'no'};
    const targets=(p:ReturnType<typeof stroke>)=>p.blocks.flatMap(b=>b.targets);
    expect(targets(stroke({branch:'bp-evt',evtStatus:'during',...unknown}))).not.toContain('nicardipine');
    expect(targets(stroke({branch:'bp',option:'alteplase',lyticClear:true,...unknown}))).toContain('nicardipine');
  });
  it('no propone PAS <140 mmHg tras trombectomía eficaz',()=>{
    const p=stroke({branch:'bp-evt',evtStatus:'success-anterior',evtHours:'48',sbp:'190',contraBP:'no',bpTarget:'intensive-lt140',bpIndication:'none'});
    expect(p.actions.find(a=>a.id==='stroke-bp-intensive')?.status).toBe('CONTRAINDICADO');
    expect(p.lines[0]?.condition).toContain('sin buscar sistólica <140 mmHg');
  });
  it('mantiene los bloqueos de fibrinólisis',()=>{
    for(const patch of [{nihss:'26'},{onsetMinutes:'271'},{glucose:'401'},{sbp:'185'},{lyticClear:false}])
      expect(stroke({branch:'ivt',option:'alteplase',lyticClear:true,...patch}).lines.some(l=>l.id.startsWith('stroke-')),JSON.stringify(patch)).toBe(false);
    expect(stroke({branch:'ivt',option:'alteplase',lyticClear:true}).actions.map(a=>a.id)).toEqual(expect.arrayContaining(['stroke-evt','stroke-sich','stroke-angioedema']));
  });
  const dapt=(nihss:string,onsetMinutes:string,patch:Partial<FourContext>={})=>stroke({branch:'dapt',daptProfile:'atherosclerotic',priorIVTHours:'none',swallow:'safe',cardioembolic:'no',disabling:'no',nihss,onsetMinutes,...patch});
  it.each([['4','60',true],['5','1440',true],['0','1441',true],['5','4320',true],['3','1440',false],['6','60',false],['5','4321',false]])('DAPT con aterosclerosis: NIHSS %s a %s min',(nihss,minutes,ok)=>{
    const p=dapt(nihss,minutes);expect(p.missing.length===0).toBe(ok);
    expect(p.lines.map(l=>l.dose)).toEqual(['Carga 100–300 mg; después 100 mg/día','Carga 300 mg; después 75 mg/día']);
  });
  it.each([{riskReviewed:false},{cardioembolic:'yes'},{priorIVTHours:'received'},{swallow:'unsafe'},{disabling:'yes'}])('DAPT con aterosclerosis exige todos los requisitos: %j',patch=>{
    expect(dapt('4','60',patch).missing.length).toBeGreaterThan(0);
  });
  it('oxígeno solo con hipoxia',()=>{
    expect(stroke({branch:'post-ivt',priorIVTHours:'2'}).lines.some(l=>l.id==='oxygen')).toBe(false);
    expect(stroke({branch:'post-ivt',priorIVTHours:'2',spo2:'90'}).lines.find(l=>l.id==='oxygen')?.condition).toContain('Solo con hipoxia');
  });
  it('la guía de consulta no entra en el plan individual',()=>{
    expect(planDocumentText(projectIndividual(descriptor,stroke({branch:'antiplatelet',priorIVTHours:'none',swallow:'safe',cardioembolic:'no'})))).not.toContain('craniectomía descompresiva');
  });
});

describe('ictus isquémico · formulario',()=>{
  const open=()=>{
    render(<MemoryRouter><ClinicalNoteDraftProvider><AdultTreatmentPlans/></ClinicalNoteDraftProvider></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'ictus-isquemico'}});
  };
  const choose=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  it('muestra las contraindicaciones junto a la confirmación de elegibilidad',()=>{
    open();choose('Estrategia de ictus','ivt');
    expect(screen.getByTestId('stroke-contraindications')).toHaveTextContent('Trastorno hemorrágico significativo actual o en los últimos 6 meses');
    expect(screen.getByTestId('stroke-contraindications')).toHaveTextContent('Este plan mantiene el bloqueo');
  });
  it('al cambiar de antihipertensivo hay que revisar de nuevo sus contraindicaciones',()=>{
    open();choose('Estrategia de ictus','bp-evt');choose('Contraindicaciones de nicardipino/producto','no');
    expect(screen.getByLabelText('Contraindicaciones de nicardipino/producto')).toHaveValue('no');
    choose('UN antihipertensivo IV','labetalol');
    expect(screen.getByLabelText('Contraindicaciones de labetalol/producto')).toHaveValue('');
    expect(screen.getByTestId('stroke-bp-contraindications')).toHaveTextContent('asma');
  });
  it('al cambiar la variante de DAPT hay que revisar de nuevo el riesgo',()=>{
    open();choose('Estrategia de ictus','dapt');fireEvent.click(screen.getByLabelText(/^Minor no discapacitante/));
    choose('Variante de DAPT','atherosclerotic');
    expect(screen.getByLabelText(/^No discapacitante ni cardioembólico/)).not.toBeChecked();
  });
});
