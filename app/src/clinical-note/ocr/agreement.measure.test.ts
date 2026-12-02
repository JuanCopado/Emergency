// @vitest-environment node
/**
 * Measures the agreement rule on REAL outputs of both engines over the synthetic bank (fixtures recorded 2026-12-01:
 * Tesseract 5 and RapidOCR 1.2.3). The rule is deterministic, so this is a regression guard: zero false proposals.
 * Held-out scenarios were never used to choose DEGRADED_ROW_AGREEMENT.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OCR_UNITS, parseRows, readPage } from './agreement';

type Run = { id: string; level: string; scen: string; lang: string; truth: string; rapid: string; tess: string; rc: number[]; tc: number[] };
const RUNS = JSON.parse(readFileSync(new URL('./__fixtures__/bank_ocr_runs.json', import.meta.url), 'utf8')) as Run[];
const HOLD = new Set(['S04', 'S12', 'S16', 'S19', 'ML-ru', 'ML-ja', 'ML-ar', 'ML-hi']);
const LANG: Record<string, string> = { spa: 'es', por: 'pt', eng: 'en', fra: 'fr', deu: 'de', ita: 'it', tur: 'tr', ind: 'id', rus: 'ru', chi_sim: 'zh', jpn: 'ja', kor: 'ko', hin: 'hi', ara: 'ar' };
void OCR_UNITS;

const bag = (text: string) => { const map = new Map<string, number>(); for (const row of parseRows(text)) for (const p of row.pairs) { const k = `${p.value}|${p.unit}`; map.set(k, (map.get(k) ?? 0) + 1); } return map; };

function measure(filter: (run: Run) => boolean, dateContext: 'strict' | 'flag' = 'strict') {
  const out: Record<string, { truth: number; proposed: number; correct: number; falsePairs: number; illegible: number; pagesRejected: number; pages: number }> = {};
  for (const run of RUNS.filter(filter)) {
    const key = run.level;
    const entry = out[key] ?? (out[key] = { truth: 0, proposed: 0, correct: 0, falsePairs: 0, illegible: 0, pagesRejected: 0, pages: 0 });
    const truth = bag(run.truth);
    entry.truth += [...truth.values()].reduce((a, b) => a + b, 0);
    const reading = readPage({ language: LANG[run.lang] ?? 'es', page: 1, imageSha256: run.id, dateContext, labelEngine: { id: 'tesseract', version: '5', text: run.tess, lineConf: run.tc }, otherEngine: { id: 'rapidocr', version: '1.2.3', text: run.rapid, lineConf: run.rc } });
    entry.pages += 1;
    if (reading.decision.status === 'rejected') { entry.pagesRejected += 1; continue; }
    const remaining = new Map(truth);
    for (const field of reading.fields) {
      if (field.status === 'illegible') { entry.illegible += 1; continue; }
      entry.proposed += 1;
      const k = `${field.value}|${field.unit}`;
      if ((remaining.get(k) ?? 0) > 0) { entry.correct += 1; remaining.set(k, (remaining.get(k) ?? 0) - 1); } else entry.falsePairs += 1;
    }
  }
  return out;
}

describe('agreement rule over recorded engine outputs', () => {
  const all = measure(() => true);
  const hold = measure(run => HOLD.has(run.scen));
  const tune = measure(run => !HOLD.has(run.scen));
  const flagAll = measure(() => true, 'flag');
  const flagHold = measure(run => HOLD.has(run.scen), 'flag');
  if (process.env.OCR_MEASURE_OUT) writeFileSync(process.env.OCR_MEASURE_OUT, JSON.stringify({ all, tuning: tune, heldOut: hold, dateFlagAll: flagAll, dateFlagHeldOut: flagHold }, null, 1));
  it('proposes no pair that is absent from the ground truth (all conditions, tuning and held-out)', () => {
    for (const set of [all, tune, hold, flagAll, flagHold]) for (const [level, entry] of Object.entries(set)) expect({ level, falsePairs: entry.falsePairs }).toEqual({ level, falsePairs: 0 });
  });
  it('still proposes something on clean pages (not vacuous)', () => {
    expect(all.clean?.proposed ?? 0).toBeGreaterThan(60);
  });
});
