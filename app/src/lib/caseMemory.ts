import i18n from '../i18n';
import type {ClinicalDecimal} from './clinicalNumber';
/**
 * Case data that moves between screens (FAST to note, calculator, drug search) lives only in this module's memory.
 * Nothing the physician wrote or dictated, and nothing derived from it (age, weight, allergens), is ever put in the
 * address bar, where it would reach the browser history. The URL carries at most the tab. The data is read without
 * consuming (so a repeated render finds it), cleared by the receiving screen once applied, and lost on reload.
 */
export type CaseHandoff =
  | { target: 'note'; query: string; numericEntries?:Record<string,ClinicalDecimal>; age?: { value: number; unit: 'years' | 'months' }; weightKg?: number; allergens: string[] }
  | { target: 'calculator'; drug?: string; numericEntries?:Record<string,ClinicalDecimal>; weightKg?: number }
  | { target: 'drugs'; query: string };

let current: CaseHandoff | null = null;
let handoffLanguage=i18n.resolvedLanguage;
let fastText = '';

export function setCaseHandoff(handoff: CaseHandoff | undefined): void { current = handoff ?? null; handoffLanguage=i18n.resolvedLanguage; }
export function peekCaseHandoff<T extends CaseHandoff['target']>(target: T): Extract<CaseHandoff, { target: T }> | null {
  if(handoffLanguage!==i18n.resolvedLanguage){
    if(current?.target==='calculator')current={target:'calculator',drug:current.drug};
    else if(current?.target==='note')current={target:'note',query:current.query,allergens:current.allergens};
    handoffLanguage=i18n.resolvedLanguage;
  }
  return current && current.target === target ? (current as Extract<CaseHandoff, { target: T }>) : null;
}
export function clearCaseHandoff(): void { current = null; }

/** The FAST box content, kept in memory so going back to FAST restores it; never in the URL. */
export function rememberFastText(text: string): void { fastText = text; }
export function recallFastText(): string { return fastText; }

/**
 * A calculation the physician chose to carry from FAST: the engine result and the exact values it was calculated from
 * (written by the physician and visible on screen when they chose it). Memory only; editing the values drops it.
 */
export type CaseCalculation = {
  source: 'score' | 'formula'; id: string; name: string; value: number; unit: string | null;
  inputs: Record<string, string | number | boolean>; numeric_provenance?:Record<string,ClinicalDecimal>;revision: string;
};
const calculations = new Map<string, CaseCalculation>();
let calculationLanguage=i18n.resolvedLanguage;
const calculationKey = (source: string, id: string) => `${source}:${id}`;
export function rememberCalculation(calculation: CaseCalculation): void { if(calculationLanguage!==i18n.resolvedLanguage)calculations.clear();calculationLanguage=i18n.resolvedLanguage;calculations.set(calculationKey(calculation.source, calculation.id), calculation); }
export function forgetCalculation(source: CaseCalculation['source'], id: string): void { calculations.delete(calculationKey(source, id)); }
export function hasCalculation(source: CaseCalculation['source'], id: string): boolean { if(calculationLanguage!==i18n.resolvedLanguage)calculations.clear();return calculations.has(calculationKey(source, id)); }
export function recallCalculations(): CaseCalculation[] { if(calculationLanguage!==i18n.resolvedLanguage)calculations.clear();return [...calculations.values()]; }
export function clearCalculations(): void { calculations.clear(); }
