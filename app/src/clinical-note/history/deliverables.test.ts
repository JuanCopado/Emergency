// @vitest-environment node
/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Fixes the delivered synthetic outputs (docs/coordination/hc-libre-20261205/) to the current code: the committed files must
 * equal what the code produces. Regenerate with HC_WRITE=1.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';
import { toPlanInput } from './contract';
import { DELIVERY_BATCHES } from './__fixtures__/hcCase';

const OUT = resolve(__dirname, '../../../../docs/coordination/hc-libre-20261205');
const state = DELIVERY_BATCHES.reduce((s, text, index) => upsertDoc(s, makeDoc({ id: `aportacion-${index + 1}`, name: `Aportación ${index + 1}`, kind: 'paste', text })), emptyState());
const history = buildClinicalHistory(state);
const files: Record<string, string> = {
  'HC_SINTETICA_FINAL_es.txt': `${renderHistory(history, { language: 'es' })}\n`,
  'HC_SINTETICA_FINAL_pt.txt': `${renderHistory(history, { language: 'pt' })}\n`,
  'EXTRACCION_SINTETICA.json': `${JSON.stringify({
    aviso: 'Caso FICTICIO de prueba; sin datos de pacientes. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.',
    entradas: state.docs.map((doc, index) => ({ aportacion: index + 1, texto_original: doc.text })),
    version: history.version, estado_secciones: history.sectionStatus,
    entradas_extraidas: [...Object.values(history.sections).flat(), ...history.vitals, ...history.unclassified]
      .map(entry => ({ seccion: entry.section, texto: entry.text, inferida: entry.inferred, negada: entry.negated, temporalidad: entry.temporality, certeza: entry.certainty, desconocido: entry.unknown, procedencia: entry.provenance })),
    analitica: history.labs, informes: history.studies, demografia: history.demographics, discordancias: history.conflicts,
    contrato_planes: toPlanInput(history),
  }, null, 2)}\n`,
};

describe('HC-LIBRE delivered synthetic outputs', () => {
  it('match the current code', () => {
    if (process.env.HC_WRITE === '1') { mkdirSync(OUT, { recursive: true }); for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, name), text); }
    for (const [name, text] of Object.entries(files)) {
      expect(existsSync(join(OUT, name)), name).toBe(true);
      expect(readFileSync(join(OUT, name), 'utf8'), name).toBe(text);
    }
  });
});
