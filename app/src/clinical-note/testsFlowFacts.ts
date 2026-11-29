import type { FlowFacts, ReviewedTestResult } from './types';

type Parameters = NonNullable<FlowFacts['parameters']>;

/** Parameter key for a reviewed calculation, e.g. cockcroft-gault -> tests_cockcroft_gault (service pattern [a-z][a-z0-9_]*). */
export function testsParameterKey(calculator: string): string {
  return `tests_${calculator.replace(/[^a-z0-9]+/g, '_')}`;
}

/**
 * The reviewed TESTS result travels to the treatment flow as a confirmed, sourced parameter instead of being typed again.
 * Only a result that is current for the note as it is now counts; a stale one is never sent.
 */
export function testsFlowParameters(result: ReviewedTestResult | null, current: boolean): Parameters | undefined {
  if (!result || !current || !Number.isFinite(result.value)) return undefined;
  return { [testsParameterKey(result.calculator)]: {
    state: 'confirmed', value: result.value, unit: result.unit,
    source: `TESTS ${result.calculator} (calculator revision ${result.calculator_revision}; reviewed ${result.reviewed_at})`.slice(0, 500),
  } };
}
