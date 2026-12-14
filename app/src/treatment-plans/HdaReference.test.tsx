import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
import i18n,{LANGUAGES} from '../i18n';
import GuidePlans from './GuidePlans';
import {guideExpired} from './guideValidity';
import {guideChoices} from './guideInterventions';
import {hdaReference} from './hdaReferenceData';

afterEach(()=>{cleanup();vi.useRealTimers();});
const key='upper-gi-bleeding';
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
