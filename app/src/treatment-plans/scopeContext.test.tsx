import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import ReferencePlanDocument from './PlanDocumentView';
import {planDescriptor,planDocumentText,projectIndividual,referenceDocument} from './planDocument';
import {referenceScopeNote,scopeContextLabel} from './scopeContext';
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
});
