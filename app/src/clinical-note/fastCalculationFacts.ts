import {numericText} from '../lib/clinicalNumber';
import type { CaseCalculation } from '../lib/caseMemory';
import type { FlowFacts } from './types';

type Parameters = NonNullable<FlowFacts['parameters']>;

/** Parameter key of a carried FAST calculation (service pattern [a-z][a-z0-9_]*), apart from the TESTS keys. */
export const fastParameterKey = (id: string) => `fast_${id.replace(/[^a-z0-9]+/g, '_')}`;

/**
 * Calculations the physician carried from FAST reach the treatment flow as sourced parameters, not retyped. The source
 * says they come from values written in FAST and shown on screen, never from a laboratory report or a reviewed TESTS result.
 */
export function fastFlowParameters(calculations: CaseCalculation[]): Parameters | undefined {
  const usable = calculations.filter(item => Number.isFinite(item.value));
  if (!usable.length) return undefined;
  return Object.fromEntries(usable.map(item => [fastParameterKey(item.id), {
    state: 'confirmed' as const, value: item.value, unit: item.unit ?? 'points',
    source: `FAST ${item.id} (values written by the physician and shown on screen; catalogue revision ${item.revision})`.slice(0, 500),
  }]));
}

/** One discharge-draft line per carried calculation. */
export const fastCalculationLine = (item: CaseCalculation) => `FAST ${item.name}: ${item.value} ${item.unit ?? 'points'}${item.numeric_provenance?' · '+Object.entries(item.numeric_provenance).map(([key,value])=>key+': '+numericText(value)+' '+value.unit+' (original '+(value.origin.kind==='decimal_control'?'decimal control':value.origin.raw)+')').join('; '):''}`;
