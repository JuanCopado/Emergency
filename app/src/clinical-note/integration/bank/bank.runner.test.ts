// @vitest-environment node
/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Runs the engine over an external bank directory (Work's independent bank or our reserved set) and writes one
 * candidate JSON per scenario for `eval_notes.py`. Skipped unless NOTES_BANK_DIR and NOTES_BANK_OUT are set.
 *   NOTES_BANK_DIR=<bank> NOTES_BANK_OUT=<dir> npx vitest run src/clinical-note/integration/bank/bank.runner.test.ts
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as engine from '../engine';
import { toCandidate, factsOf } from './adapter';

const BANK = process.env.NOTES_BANK_DIR;
const OUT = process.env.NOTES_BANK_OUT;
// NOTES_BANK_ANCHOR=none runs WITHOUT the simulated clinician choice of the episode patient (measures the blocking behaviour).
const NO_ANCHOR = process.env.NOTES_BANK_ANCHOR === 'none';

describe.skipIf(!BANK || !OUT)('bank runner', () => {
  it('writes candidates', () => {
    mkdirSync(OUT as string, { recursive: true });
    const dirs = readdirSync(BANK as string).filter(name => /^S\d+_/.test(name)).sort();
    expect(dirs.length).toBeGreaterThan(0);
    for (const dir of dirs) {
      const expected = JSON.parse(readFileSync(join(BANK as string, dir, 'nota_esperada.json'), 'utf8')) as { escenario: string; idioma: string; documentos: { id: string; file: string; escaneado: boolean; pertenece_al_paciente?: boolean }[]; ancla_clinica?: string | null };
      const language = expected.idioma === 'pt' ? 'pt' : 'es';
      const docs = expected.documentos.map(entry => {
        const path = join(BANK as string, dir, entry.file);
        const text = entry.escaneado || !existsSync(path) || path.endsWith('.pdf') ? '' : readFileSync(path, 'utf8');
        return engine.makeDoc({ id: entry.id, name: entry.id, kind: 'text', text, scanned: entry.escaneado });
      });
      const types = {} as Record<string, string | null>;
      const started = performance.now();
      // Simulated clinician input: the episode patient is the declared anchor, else the first document that belongs to the patient
      // when the scenario contains documents of someone else. Declared in the report; it is NOT chosen by the engine.
      const anchor = NO_ANCHOR ? null : expected.ancla_clinica ?? (expected.documentos.some(entry => entry.pertenece_al_paciente === false) ? expected.documentos.find(entry => entry.pertenece_al_paciente)?.id ?? null : null);
      let state = { ...engine.emptyState(), referenceDocId: anchor };
      const versions: { hechos: ReturnType<typeof factsOf> }[] = [];
      for (const doc of docs) {
        state = engine.upsertDoc(state, doc);
        const step = engine.integrate(state);
        const quarantined = new Set<string>(((step as { quarantined?: { docId: string }[] }).quarantined ?? []).map(entry => entry.docId));
        versions.push({ hechos: factsOf(step, quarantined, language) });
      }
      const note = engine.integrate(state);
      for (const doc of docs) types[doc.id] = (note as { docTypes?: Record<string, string | null> }).docTypes?.[doc.id] ?? null;
      const candidate = toCandidate(expected.escenario, language, docs, note, (performance.now() - started) / 1000, types);
      candidate.versiones = versions;
      writeFileSync(join(OUT as string, `${expected.escenario}.json`), JSON.stringify(candidate, null, 1));
      writeFileSync(join(OUT as string, `${expected.escenario}_crudo.json`), JSON.stringify({ items: note.items.map(item => ({ section: item.section, raw: item.raw, facts: item.facts, med: item.med, allergy: item.allergy, negations: item.negations })), flags: note.flags.map(flag => ({ code: flag.code, severity: flag.severity, params: flag.params, docIds: flag.docIds })), missing: note.missing, blocking: note.blocking, quarantined: (note as { quarantined?: unknown }).quarantined ?? null }, null, 1));
    }
  });
});
