// @ts-nocheck
// @vitest-environment node
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { evaluateCase } from './evaluate';
import { CASES as CORPUS } from './__fixtures__/corpus';
it('dbg', () => {
  const out = CORPUS.map(c => { const r = evaluateCase(c); return { id: c.id, omissions: r.omissions, mis: r.misclassified, nis: r.notInSource, wrong: r.factsWrong, flagsMissing: r.flagsMissing, flagsForbidden: r.flagsForbidden }; });
  writeFileSync('/tmp/claude-0/-home-user-Emergency/a315f800-a31d-5266-b0dc-89e4196dc32b/scratchpad/dbg.json', JSON.stringify(out, null, 1));
});
