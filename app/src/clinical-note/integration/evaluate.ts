/** Evaluation of the extraction engine against hand-written gold annotations (synthetic documents only). */
import { emptyState, integrate, sourceContext, upsertDoc, type IntegratedNote } from './engine';
import { fold } from '../textStructuring';
import type { Case } from './__fixtures__/corpus';

export type CaseResult = {
  id: string; note: IntegratedNote;
  gold: number; found: number; correctSection: number; omissions: string[]; misclassified: string[];
  items: number; notInSource: number;
  factsGold: number; factsExact: number; factsWrong: string[]; factsNotInText: number; factsTotal: number;
  traceable: number; traceTotal: number;
  flagsMissing: string[]; flagsForbidden: string[];
};

export function evaluateCase(testCase: Case): CaseResult {
  const state = { ...testCase.docs.reduce(upsertDoc, emptyState()), referenceDocId: testCase.referenceDocId ?? null };
  const note = integrate(state);
  const byId = new Map(state.docs.map(doc => [doc.id, doc]));
  const result: CaseResult = {
    id: testCase.id, note, gold: testCase.items.length, found: 0, correctSection: 0, omissions: [], misclassified: [],
    items: note.items.length, notInSource: 0, factsGold: testCase.facts.length, factsExact: 0, factsWrong: [], factsNotInText: 0, factsTotal: 0,
    traceable: 0, traceTotal: 0, flagsMissing: [], flagsForbidden: [],
  };
  for (const gold of testCase.items) {
    const candidates = note.items.filter(item => item.sources.some(source => source.docId === gold.doc) && item.raw.includes(gold.quote));
    if (!candidates.length) { result.omissions.push(`${gold.doc}: ${gold.quote}`); continue; }
    result.found += 1;
    if (candidates.some(item => item.section === gold.section)) result.correctSection += 1;
    else result.misclassified.push(`${gold.doc}: ${gold.quote} -> ${candidates.map(item => item.section).join('/')} (esperado ${gold.section})`);
  }
  for (const item of note.items) {
    const doc = byId.get(item.docId);
    if (doc && !doc.text.includes(item.raw)) result.notInSource += 1;
    for (const fact of item.facts) {
      result.factsTotal += 1;
      const raw = fold(item.raw).replace(/\s+/g, '');
      const unitOk = fact.unit === null || raw.includes(fact.unit.replace(/\s+/g, ''));
      if (!fold(item.raw).includes(fact.value) || !unitOk) result.factsNotInText += 1;
    }
    for (const source of item.sources) {
      result.traceTotal += 1;
      if (sourceContext(state, source)?.quote === item.raw) result.traceable += 1;
    }
  }
  for (const gold of testCase.facts) {
    const exact = note.items.some(item => item.sources.some(source => source.docId === gold.doc)
      && item.facts.some(fact => fact.name === gold.name && fact.value === gold.value && fact.unit === gold.unit));
    if (exact) result.factsExact += 1; else result.factsWrong.push(`${gold.doc}: ${gold.name} ${gold.value} ${gold.unit ?? ''}`);
  }
  const codes = new Set(note.flags.map(flag => flag.code));
  result.flagsMissing = testCase.expectFlags.filter(code => !codes.has(code as never));
  result.flagsForbidden = testCase.forbidFlags.filter(code => codes.has(code as never));
  return result;
}
