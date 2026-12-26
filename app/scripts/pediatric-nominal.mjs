import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

// Test-only bridge. The interpreter and probe are fixed, independent of patient inputs.
export function currentPediatricResponses() {
  const probe = resolve('../clinical/qa/pediatric_nominal_responses.py');
  return JSON.parse(execFileSync('python', ['-B', probe], {
    encoding: 'utf8', maxBuffer: 2_000_000,
  }));
}
