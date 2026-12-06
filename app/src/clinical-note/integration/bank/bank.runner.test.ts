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
import { ocrDocument, sidecarBackend } from '../../ocr/backend';
import { confirm, confirmedText, initialReviews } from '../../ocr/review';

const BANK = process.env.NOTES_BANK_DIR;
const OUT = process.env.NOTES_BANK_OUT;
// NOTES_BANK_ANCHOR=none runs WITHOUT the simulated clinician choice of the episode patient (measures the blocking behaviour).
const NO_ANCHOR = process.env.NOTES_BANK_ANCHOR === 'none';
// NOTES_BANK_NARRATIVE=1 runs the HC-LIBRE free-text mode (headingless sentences placed by lexical cues, marked as inferred).
const NARRATIVE = process.env.NOTES_BANK_NARRATIVE === '1';
/** Path of ocr/sidecar/ocr_engines.py: scanned PDFs are then read by the local two-engine OCR.
 *  NOTES_BANK_OCR_IDENTITY=none (default) is the AUTOMATIC run: the OCR document keeps its identity unconfirmed and stays in quarantine.
 *  NOTES_BANK_OCR_IDENTITY=physician simulates the physician confirming identity on the image and every proposed field one by one:
 *  an UPPER BOUND that simulates the clinician, never an unattended result. */
const OCR_SIDECAR = process.env.NOTES_BANK_OCR_SIDECAR;
const OCR_PHYSICIAN = process.env.NOTES_BANK_OCR_IDENTITY === 'physician';

describe.skipIf(!BANK || !OUT)('bank runner', () => {
  it('writes candidates', async () => {
    mkdirSync(OUT as string, { recursive: true });
    const dirs = readdirSync(BANK as string).filter(name => /^S\d+_/.test(name)).sort();
    expect(dirs.length).toBeGreaterThan(0);
    for (const dir of dirs) {
      const expected = JSON.parse(readFileSync(join(BANK as string, dir, 'nota_esperada.json'), 'utf8')) as { escenario: string; idioma: string; documentos: { id: string; file: string; escaneado: boolean; pertenece_al_paciente?: boolean }[]; ancla_clinica?: string | null };
      const language = expected.idioma === 'pt' ? 'pt' : 'es';
      const docs = [] as ReturnType<typeof engine.makeDoc>[];
      const ocrIds: string[] = [];
      for (const entry of expected.documentos) {
        const path = join(BANK as string, dir, entry.file);
        if (entry.escaneado && OCR_SIDECAR && existsSync(path)) {
          const reading = await ocrDocument(sidecarBackend(OCR_SIDECAR), path, entry.id, language);
          const identity = { confirmed: true, reviewer: 'evaluation', reviewedAt: 'evaluation', confirmedImageSha256: null as string | null };
          // The text is built as if confirmed so the engine can see what the OCR proposes; whether it is RELEASED is decided below.
          const text = reading.pages.map(page => confirmedText(page, initialReviews(page).map(review => (review.state === 'pending' ? confirm(review, 'evaluation', 'evaluation') : review)), { ...identity, confirmedImageSha256: page.imageSha256 })).filter(Boolean).join('\n');
          docs.push({ ...engine.makeDoc({ id: entry.id, name: entry.id, kind: 'pdf', text, scanned: !text }), ocr: true });
          ocrIds.push(entry.id);
          continue;
        }
        const text = entry.escaneado || !existsSync(path) || path.endsWith('.pdf') ? '' : readFileSync(path, 'utf8');
        docs.push(engine.makeDoc({ id: entry.id, name: entry.id, kind: 'text', text, scanned: entry.escaneado }));
      }
      const types = {} as Record<string, string | null>;
      const started = performance.now();
      // Simulated clinician input: the episode patient is the declared anchor, else the first document that belongs to the patient
      // when the scenario contains documents of someone else. Declared in the report; it is NOT chosen by the engine.
      const anchor = NO_ANCHOR ? null : expected.ancla_clinica ?? (expected.documentos.some(entry => entry.pertenece_al_paciente === false) ? expected.documentos.find(entry => entry.pertenece_al_paciente)?.id ?? null : null);
      // Simulated physician choice of the episode patient when the scenario declares none: the first document that is not OCR (never the engine).
      const referenceDocId = anchor ?? (ocrIds.length && !NO_ANCHOR ? docs.find(doc => !ocrIds.includes(doc.id))?.id ?? null : null);
      let state = { ...engine.emptyState(), referenceDocId, confirmedDocIds: OCR_PHYSICIAN ? ocrIds : [] };
      const versions: { hechos: ReturnType<typeof factsOf> }[] = [];
      for (const doc of docs) {
        state = engine.upsertDoc(state, doc);
        const step = engine.integrate(state, { narrative: NARRATIVE });
        const quarantined = new Set<string>(((step as { quarantined?: { docId: string }[] }).quarantined ?? []).map(entry => entry.docId));
        versions.push({ hechos: factsOf(step, quarantined, language) });
      }
      const note = engine.integrate(state, { narrative: NARRATIVE });
      for (const doc of docs) types[doc.id] = (note as { docTypes?: Record<string, string | null> }).docTypes?.[doc.id] ?? null;
      const candidate = toCandidate(expected.escenario, language, docs, note, (performance.now() - started) / 1000, types);
      candidate.versiones = versions;
      writeFileSync(join(OUT as string, `${expected.escenario}.json`), JSON.stringify(candidate, null, 1));
      writeFileSync(join(OUT as string, `${expected.escenario}_crudo.json`), JSON.stringify({ items: note.items.map(item => ({ section: item.section, raw: item.raw, facts: item.facts, med: item.med, allergy: item.allergy, negations: item.negations })), flags: note.flags.map(flag => ({ code: flag.code, severity: flag.severity, params: flag.params, docIds: flag.docIds })), missing: note.missing, blocking: note.blocking, quarantined: (note as { quarantined?: unknown }).quarantined ?? null }, null, 1));
    }
  });
});
