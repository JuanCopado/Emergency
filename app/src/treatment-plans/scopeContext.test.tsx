import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import ReferencePlanDocument from './PlanDocumentView';
import {planDescriptor,planDocumentText,projectIndividual,referenceDocument} from './planDocument';
import {referenceScopeNote,scopeContextLabel,utiBranchDefinition} from './scopeContext';
import {frequentCatalog} from './frequentCatalog';
import {emptyFrequentContext,verifiedFrequentPlan} from './verifiedFrequentPlan';

const UTI='cistitis-no-complicada';
const FEMALE_SCOPE='Mujer adulta no gestante, sin fiebre/dolor lumbar, sonda, anomalía urológica o infección sistémica.';
const snapshot=(sex:string)=>{const p=verifiedFrequentPlan(UTI,{...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'52',sex,jurisdiction:'ES'});
 return {lines:p.lines,actions:p.actions,blocks:p.blocks,missing:p.missing,initial:p.definition.initial,monitoring:[],destination:p.definition.followUp,warnings:p.warnings,sourceIds:p.sources};};

describe('C38 · etiqueta contextual de alcance',()=>{
 it('redacción independiente de la posición, pendiente de revisión y con aviso de idioma',()=>{
  for(const l of [scopeContextLabel(UTI,'man'),referenceScopeNote(UTI)]){
   expect(l?.reviewStatus).toBe('PENDIENTE_REVISION_MEDICA');expect(l?.translationStatus).toBe('SOLO_ES_TRADUCCION_PT_EN_PENDIENTE');
   expect(l?.text).not.toMatch(/anterior|arriba|debajo/u);expect(l?.text).toContain('traducción PT/EN pendiente');}
  for(const sex of ['','woman','other'])expect(scopeContextLabel(UTI,sex)).toBeNull();
  expect(scopeContextLabel('asma-adulto','man')).toBeNull();expect(referenceScopeNote('asma-adulto')).toBeNull();
 });

 it('pantalla: varón → mujer → sin aclarar, sin arrastre y sin cambiar el alcance',()=>{
  render(<AdultTreatmentPlans/>);
  fireEvent.change(screen.getByLabelText('Patología del adulto',{exact:false}),{target:{value:UTI}});
  const sex=()=>screen.getByLabelText('Perfil de infección urinaria',{exact:true});
  const note=()=>screen.queryByTestId('uti-male-scope-context');
  expect(note()).toBeNull();
  fireEvent.change(sex(),{target:{value:'man'}});
  expect(note()).toHaveAttribute('data-review-status','PENDIENTE_REVISION_MEDICA');
  expect(note()).toHaveAttribute('lang','es');
  expect(screen.getByTestId('complete-frequent-plan')).toHaveTextContent(FEMALE_SCOPE);
  fireEvent.change(sex(),{target:{value:'woman'}});expect(note()).toBeNull();
  fireEvent.change(sex(),{target:{value:''}});expect(note()).toBeNull();
  fireEvent.change(sex(),{target:{value:'man'}});expect(note()).not.toBeNull();
 });

 it('documento de referencia: alcance femenino conservado y aclarado, sin datos de caso',()=>{
  const doc=referenceDocument(planDescriptor('frequent',UTI));
  expect(doc.scope).toBe(FEMALE_SCOPE);expect(doc.scopeNotes).toEqual([referenceScopeNote(UTI)!.text]);
  expect(planDocumentText(doc)).toContain('Alcance de referencia: perfil de mujer');
  render(<ReferencePlanDocument family="frequent" planKey={UTI}/>);
  expect(document.body).toHaveTextContent("Alcance de referencia: perfil de mujer");
 });

 it('documento individual y texto exportable: caso sintético varón etiquetado; mujer y sin aclarar sin etiqueta; pautas idénticas',()=>{
  const d=planDescriptor('frequent',UTI);
  const man=projectIndividual(d,snapshot('man'),[],'man');
  const text=planDocumentText(man);
  expect(man.scope).toBe(FEMALE_SCOPE);expect(text).toContain('Rama del caso: ITU en varón');expect(text).toContain(FEMALE_SCOPE);
  expect(text).toContain('pendiente de revisión médica');
  for(const sex of ['woman','']){const doc=projectIndividual(d,snapshot(sex),[],sex);expect(doc.scopeNotes).toEqual([]);expect(planDocumentText(doc)).not.toContain('ITU en varón. El alcance');}
  const unlabelled=projectIndividual(d,snapshot('man'),[],'');
  expect(man.treatments).toEqual(unlabelled.treatments);expect(man.pending).toEqual(unlabelled.pending);expect(man.decisions).toEqual(unlabelled.decisions);
 });

 it('otros planes frecuentes sin etiquetas añadidas',()=>{
  expect(referenceDocument(planDescriptor('frequent','asma-adulto')).scopeNotes).toEqual([]);
 });

 it('C41/C42 · textos de rama aceptados (P1–P3): seguridad, diferencial y seguimiento según la rama, sin cambiar pautas ni guardas',()=>{
  const cat=frequentCatalog.find(d=>d.key===UTI)!;
  const plan=(sex:string)=>verifiedFrequentPlan(UTI,{...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'52',sex,jurisdiction:'ES'});
  const man=plan('man').definition,other=plan('other').definition;
  expect(man.safety).not.toMatch(/mujer|gestante|nitrofuranto/iu);expect(man.safety).toContain('varón');
  for(const d of [man,other])expect(d.safety).not.toContain('pendiente de revisión');
  expect(man.initial[0]).not.toMatch(/vaginitis/iu);expect(man.initial[0]).toContain('prostatitis');expect(man.initial[0]).toContain('uretritis/ITS');
  expect(man.initial[1]).toBe('Hidratación habitual; no forzar líquidos.');
  expect(man.followUp[0]).toBe(cat.followUp[0]);expect(man.followUp[1]).toBe('No usar esta pauta oral de TMP-SMX en fiebre, prostatitis, pielonefritis o ITU sistémica.');
  expect(JSON.stringify([man.initial,man.followUp])).not.toMatch(/nitrofuranto|fosfomic|nunca ambos|vaginitis/iu);
  expect(other.followUp).toEqual(cat.followUp);
  expect(other.safety).not.toMatch(/He confirmado mujer/u);expect(other.initial).toEqual(cat.initial);
  for(const sex of ['woman',''])expect(plan(sex).definition).toBe(cat);
  for(const d of [man,other]){expect(d.scope).toBe(cat.scope);expect(d.sources).toEqual(cat.sources);}
  expect(cat.initial[1]).toContain('nunca ambos');expect(cat.followUp[1]).toContain('nitrofurantoína/fosfomicina');
  expect(utiBranchDefinition('asma-adulto','man',cat)).toBe(cat);
  // Pautas, bloqueos y pendientes no dependen del texto de la rama: se comparan con la definición del catálogo intacta.
  const full=(sex:string)=>({...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'52',sex,jurisdiction:'ES',maleProfile:'localized',urineCulture:'susceptible',tmpSafety:'yes',tmpProduct:'septrin-forte-58501',crcl:'60',option:'fosfomycin',scope:'standard',redFlags:'no',allergy:'none',support:'none',reviewed:true,products:true,criteria:true});
  for(const sex of ['man','woman','other']){const p=verifiedFrequentPlan(UTI,full(sex));expect(p.lines.length+p.actions.length).toBeGreaterThan(0);
   expect(JSON.stringify(p.lines)).not.toMatch(/vaginitis/iu);}
  expect(verifiedFrequentPlan(UTI,full('man')).lines.map(l=>l.id)).toEqual(['tmp-smx']);
  expect(verifiedFrequentPlan(UTI,full('woman')).lines.map(l=>l.id)).toEqual(['fosfomycin']);
 });

 it('C41 · pantalla: la casilla cambia con la rama y la confirmación previa no se arrastra',()=>{
  render(<AdultTreatmentPlans/>);
  fireEvent.change(screen.getByLabelText('Patología del adulto',{exact:false}),{target:{value:UTI}});
  const sex=(v:string)=>fireEvent.change(screen.getByLabelText('Perfil de infección urinaria',{exact:true}),{target:{value:v}});
  const box=(text:RegExp)=>screen.getByText(text).closest('label')!.querySelector('input') as HTMLInputElement;
  sex('woman');const female=box(/^He confirmado mujer no gestante/u);fireEvent.click(female);expect(female.checked).toBe(true);
  sex('man');expect(screen.queryByText(/^He confirmado mujer no gestante/u)).toBeNull();
  const male=box(/^He confirmado varón/u);expect(male.checked).toBe(false);
  // El documento de referencia (perfil de mujer, sin caso) conserva el catálogo; la sección del caso usa el diferencial de varón.
  expect(screen.getAllByText(/^Diferenciar cistitis de pielonefritis, vaginitis/u)).toHaveLength(1);expect(screen.getAllByText(/^Diferenciar la ITU baja localizada de prostatitis/u)).toHaveLength(1);
  fireEvent.click(male);expect(male.checked).toBe(true);
  sex('man');expect(box(/^He confirmado varón/u).checked).toBe(true);
  sex('other');expect(box(/^He confirmado que el perfil urinario queda fuera/u).checked).toBe(false);
  sex('woman');expect(box(/^He confirmado mujer no gestante/u).checked).toBe(false);
  expect(screen.getAllByText(/^Diferenciar cistitis de pielonefritis, vaginitis/u)).toHaveLength(2);expect(screen.queryByText(/^Diferenciar la ITU baja localizada/u)).toBeNull();
 });
});

describe('C44 · confirmación de seguridad de la rama varón según el perfil clínico',()=>{
 const LOCALIZED=/^He confirmado varón adulto con ITU baja localizada, afebril/u;
 const EXCLUDED=/^He confirmado varón con ITU no localizada/u;
 const PENDING=/^He confirmado varón con ITU de perfil clínico por aclarar/u;
 const plan=(maleProfile:string)=>verifiedFrequentPlan(UTI,{...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'52',sex:'man',jurisdiction:'ES',maleProfile});
 it('perfil no localizado: la confirmación no afirma ITU localizada ni afebril; localizado conserva el texto aceptado',()=>{
  const excluded=plan('excluded').definition.safety,localized=plan('localized').definition.safety;
  expect(excluded).toMatch(EXCLUDED);expect(excluded).not.toMatch(/localizada, afebril|sin sospecha de prostatitis/u);
  expect(excluded).toContain('fiebre, prostatitis no excluida, pielonefritis o ITU sistémica');expect(excluded).toContain('TMP-SMX');
  expect(excluded).not.toMatch(/mujer|gestante|nitrofuranto|fosfomic/iu);
  expect(localized).toMatch(LOCALIZED);
  // C44b: «Por aclarar» tampoco afirma ITU localizada.
  const pending=plan('').definition.safety;expect(pending).toMatch(PENDING);expect(pending).not.toMatch(/localizada, afebril|sin sospecha de prostatitis/u);
  expect(pending).toContain('TMP-SMX');expect(pending).not.toMatch(/mujer|gestante|nitrofuranto|fosfomic/iu);
  expect(utiBranchDefinition(UTI,'man',frequentCatalog.find(d=>d.key===UTI)!).safety).toBe(pending);
 });
 it('pautas, pendientes y bloqueos idénticos con independencia del texto de confirmación',()=>{
  const full={...emptyFrequentContext,caseText:'CASO SINTÉTICO',age:'52',sex:'man',jurisdiction:'ES',maleProfile:'excluded',urineCulture:'susceptible',tmpSafety:'yes',tmpProduct:'septrin-forte-58501',crcl:'60',scope:'standard',redFlags:'no',allergy:'none',support:'none',reviewed:true,products:true,criteria:true};
  const p=verifiedFrequentPlan(UTI,full);
  expect(p.lines.map(l=>l.id)).toEqual([]);expect(p.actions.map(a=>a.id)).toContain('uti-male-excluded');
  expect(verifiedFrequentPlan(UTI,{...full,maleProfile:'localized'}).lines.map(l=>l.id)).toEqual(['tmp-smx']);
 });
 it('pantalla: la casilla cambia con el perfil de varón y la marca previa no se arrastra',()=>{
  render(<AdultTreatmentPlans/>);
  fireEvent.change(screen.getByLabelText('Patología del adulto',{exact:false}),{target:{value:UTI}});
  fireEvent.change(screen.getByLabelText('Perfil de infección urinaria',{exact:true}),{target:{value:'man'}});
  const profile=(v:string)=>fireEvent.change(screen.getByLabelText('ITU en varón: perfil clínico',{exact:true}),{target:{value:v}});
  const box=(text:RegExp)=>screen.getByText(text).closest('label')!.querySelector('input') as HTMLInputElement;
  expect(screen.queryByText(LOCALIZED)).toBeNull();fireEvent.click(box(PENDING));
  profile('localized');expect(box(LOCALIZED).checked).toBe(false);fireEvent.click(box(LOCALIZED));expect(box(LOCALIZED).checked).toBe(true);
  profile('excluded');expect(screen.queryByText(LOCALIZED)).toBeNull();expect(box(EXCLUDED).checked).toBe(false);
  fireEvent.click(box(EXCLUDED));expect(box(EXCLUDED).checked).toBe(true);
  profile('localized');expect(box(LOCALIZED).checked).toBe(false);
  fireEvent.click(box(LOCALIZED));profile('');expect(screen.queryByText(LOCALIZED)).toBeNull();expect(box(PENDING).checked).toBe(false);
 });
});
