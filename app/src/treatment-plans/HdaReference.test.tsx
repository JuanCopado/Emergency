import {guideLabels} from './guideLabels';
import labels from './guideLabels.json';
import {guideKeys} from '../clinical-guides/guidePlanKeys';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import i18n,{LANGUAGES,textDirection} from '../i18n';
import copy from '../../../clinical/qa/evidence-extension-notice.json';
import paths from './guideReferencePaths';
import GuidePlans from './GuidePlans';
import {guideDeadline,guideExpired,guideExtensionNotice} from './guideValidity';
import {guideChoices} from './guideInterventions';
import {hdaReference} from './hdaReferenceData';

const key='upper-gi-bleeding';
// Fixed clock and no recorded extension: the result must not depend on the day the tests run.
const evidence=vi.hoisted(()=>({extensions:{} as Record<string,unknown>}));
vi.mock('../../../clinical/references/evidence-review-extensions.json?raw',()=>({get default(){return JSON.stringify(evidence);}}));
beforeEach(()=>{evidence.extensions={};vi.useFakeTimers({now:guideDeadline(key,0)-3600000,toFake:['Date']});});
afterEach(()=>{cleanup();vi.useRealTimers();});
const episode={blocking:true,conflicts:[],needsReview:[]};
const view=()=>render(<MemoryRouter><GuidePlans requested={key} episode={episode}/></MemoryRouter>);
const change=async(lang:string)=>act(async()=>{await i18n.changeLanguage(lang);});

it.each(LANGUAGES)('HDA · $code · consulta, aislamiento y cambio de idioma',async({code})=>{
  await change(code==='pt'?'en':'pt');
  const {container}=view();
  expect(container.querySelectorAll('[data-hda-choice]')).toHaveLength(8);
  await change(code);
  expect(i18n.resolvedLanguage).toBe(code);
  const sheet=container.querySelector('[data-quick-reference]')!;
  expect(sheet).toHaveAttribute('lang',code);
  expect(sheet).not.toHaveTextContent('Hay datos pendientes o contradictorios');
  expect(sheet.querySelector('[data-plan-document="PLAN_INDIVIDUAL"]')).toBeNull();
  const original=screen.getByTestId('reference-plan-document');
  if(code==='es')expect(sheet).toContainElement(original);
  else{
    expect(sheet).not.toContainElement(original);
    const disclosure=original.closest('details')!;
    expect(disclosure.open).toBe(false);
    fireEvent.click(disclosure.querySelector('summary')!);
    expect(disclosure.open).toBe(true);
  }
  if(code==='pt'||code==='en'){
    const doc=hdaReference(code)!;
    expect(doc.translation).toBe('machine_draft_unreviewed');
    expect(doc.runtime_allowed).toBe(false);
    expect(doc.population).toBe('nonpregnant_adults');
    expect(guideExpired(key,Date.parse(doc.expiresAt)-1)).toBe(false);
    expect(guideExpired(key,Date.parse(doc.expiresAt))).toBe(true);
    expect(sheet).toHaveTextContent(doc.notice);
    expect(sheet.querySelectorAll('[data-hda-choice]')).toHaveLength(8);
    for(const group of doc.groups){
      expect(group.choices.map(c=>c!.id)).toEqual(guideChoices(group.branch).map(c=>c.id));
      for(const c of group.choices){
        const el=sheet.querySelector('[data-hda-choice="'+c!.id+'"]');
        for(const text of [c!.label,c!.check,c!.detail])expect(el).toHaveTextContent(text);
        expect(c!.detail).not.toMatch(/\d+\s*(mg|ml|mcg)/i);
        expect(/sódio|sodium/.test(c!.detail)).toBe(c!.id==='terlipressin');
      }
    }
    expect(sheet.querySelector('[data-hda-choice="gastric"]')).toHaveTextContent(code==='pt'?'Não aplicar':'Do not default');
    expect(sheet.querySelector('[data-hda-export]')).toBeEnabled();
  }else{
    expect(hdaReference(code)).toBeNull();
    expect(sheet.querySelector('[data-hda-reference], [data-hda-export]')).toBeNull();
  }
  await change('es');
  expect(container.querySelector('[data-hda-export]')).toBeNull();
  expect(screen.getByTestId('reference-plan-document')).toBeVisible();
});

it.each(['en','pt'])('HDA · %s · referencia caducada sin descarga',async lang=>{
  await change(lang);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2099-01-01'));
  const {container}=view();
  expect(container.querySelector('[data-hda-reference] [role="alert"]')).toBeVisible();
  expect(container.querySelector('[data-hda-export], [data-hda-choice]')).toBeNull();
});

it.each(['en','pt'])('HDA · %s · con prórroga se consulta, avisa en pantalla y en la descarga',async lang=>{
  const due=guideDeadline(key,0),iso=(days:number)=>new Date(due+days*86400000).toISOString().slice(0,10);
  evidence.extensions={[key]:{granted_by:'owner',granted_on:iso(-8),until:iso(19),owner_response_literal:'x',
    evidence_reviewed:false,record:'r',limitations:'l'}};
  await change(lang);
  vi.setSystemTime(due);
  const {container}=view(),text=guideExtensionNotice(key,lang)!.text;
  expect(container.querySelectorAll('[data-hda-choice]')).toHaveLength(8);
  expect(container.querySelector('[data-quick-reference] [data-evidence-extension]')).toHaveTextContent(text);
  expect(hdaReference(lang)).toMatchObject({evidence_reviewed:false,evidenceNotice:text,expiresAt:iso(20)+'T00:00:00.000Z'});
  vi.setSystemTime(due-1);
  expect(hdaReference(lang)).not.toHaveProperty('evidenceNotice');
});

it.each(LANGUAGES)('Prórroga · $code · la hoja de consulta e impresión avisa y deja de avisar al terminar',async({code})=>{
  const due=guideDeadline(key,0),iso=(days:number)=>new Date(due+days*86400000).toISOString().slice(0,10);
  evidence.extensions={[key]:{granted_by:'owner',granted_on:iso(-8),until:iso(19),owner_response_literal:'x',
    evidence_reviewed:false,record:'r',limitations:'l'}};
  await change(code);
  vi.setSystemTime(due-1);
  const {container}=view();
  expect(container.querySelector('[data-evidence-extension]')).toBeNull();
  const at=(time:number)=>act(()=>{vi.setSystemTime(time);document.dispatchEvent(new Event('visibilitychange'));});
  at(due);
  // The notice is inside the printed sheet, in the active language and direction.
  const printed=container.querySelector('[data-quick-reference="'+key+'"] [data-reference-body] > [data-evidence-extension]');
  expect(printed).toHaveAttribute('lang',code);
  expect(printed).toHaveAttribute('dir',textDirection(code));
  expect(printed).toHaveTextContent(copy.notices[code as keyof typeof copy.notices].text
    .replace('{checked}',paths[key].checked).replace('{until}',iso(19)));
  at(due+20*86400000);
  expect(container.querySelector('[data-evidence-extension]')).toBeNull();
  expect(guideExpired(key)).toBe(true);
});

it.each(LANGUAGES)('Guías · $code · navegación, aviso e impresión sin aplicar tratamiento',async({code})=>{
  expect(Object.hasOwn(labels,code)).toBe(true);
  const copy=guideLabels(code);
  await change(code);
  const apply=vi.fn();
  const {container}=render(<MemoryRouter><GuidePlans episode={episode} onApply={apply}/></MemoryRouter>);
  const region=container.querySelector('[aria-labelledby="guide-plan-heading"]')!;
  expect(region).toHaveAttribute('dir',code==='ar'?'rtl':'ltr');
  expect(region).toHaveTextContent(copy.reference);
  for(const id of guideKeys){
    const button=screen.getByText(copy.titles[id]!,{selector:'button'});
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed','true');
    expect(screen.getByText(copy.blocked)).toBeVisible();
    expect(screen.getByText(copy.prepare)).toBeEnabled();
    const sheet=container.querySelector('[data-quick-reference="'+id+'"]')!;
    expect(sheet).toHaveTextContent(copy.printNotice);
    expect(sheet.querySelector('[data-reference-header] bdi')).toHaveTextContent(copy.titles[id]!);
    expect(sheet).not.toHaveTextContent(copy.blocked);
    if(id==='potassium-emergencies'){
      for(const product of ['60354','61371']){
        expect(sheet.querySelector('a[href*="cima.aemps.es/cima/dochtml/ft/'+product+'"]')).not.toBeNull();
      }
    }
    const original=screen.getByTestId('reference-plan-document');
    expect(original).toHaveAttribute('lang','es');
    expect(original).toHaveAttribute('dir','ltr');
    expect(original.querySelector('[data-print-reference]')).toHaveTextContent(copy.printAction);
    if(code!=='es'){
      const summary=screen.getByText(copy.original,{selector:'summary'});
      expect(summary.closest('details')!.open).toBe(false);
      fireEvent.click(summary);
      expect(original).toBeVisible();
    }
    expect(apply).not.toHaveBeenCalled();
    expect(container.querySelector('[data-plan-document="PLAN_INDIVIDUAL"]')).toBeNull();
  }
},30000);
