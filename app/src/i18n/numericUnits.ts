import copy from './numericUnits.json';
import { resources } from './index';
import corticosteroidCopy from '../corticosteroids/copy.locales.json';

/** Presentation only. The server unit stays intact in the numeric contract and transport. */
export function numericUnitPresentation(unit: string, language: string | undefined): {label:string;notice:string}|undefined {
  const base=(language??'es').split('-')[0]!;
  const words=copy.languages[base as keyof typeof copy.languages];
  if(!words)return undefined;
  const [word,...symbols]=unit.split('/');
  if(!word||!['meses','años','horas','microgramos'].includes(word))return undefined;
  // Reuse independent unit translations, never extract a unit from a field label.
  const existing=word==='años'?resources[base]?.clinicalUi?.anos:
    word==='horas'?(corticosteroidCopy as Record<string,{hours?:string}>)[base]?.hours:undefined;
  const label=typeof existing==='string'?existing:words[word as 'meses'|'años'|'horas'|'microgramos'];
  return {label:[label,...symbols].join('/'),notice:words.notice};
}
