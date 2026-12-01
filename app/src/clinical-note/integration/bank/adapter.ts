/**
 * Adapter between the integration engine and the independent note bank (Work, 2026-12-01).
 * It only RENAMES and RESHAPES what the engine extracted into the evaluator's candidate schema; it never adds a
 * fact the engine did not extract, and it is written once for the whole bank (no per-scenario branches).
 * Limitation: the adapter is ours, so a high score measures engine + adapter together, not the engine alone.
 */
import type { IntegratedNote, Item, SourceDoc } from '../engine';

export type CandidateFact = { cat: string; key: string; value: string | null; unit: string | null; dt: string | null; status: string | null; src: string };
export type CandidateDoc = { id: string; clase: string; estado: 'incluido' | 'cuarentena' };
export type Candidate = { escenario: string; documentos: CandidateDoc[]; hechos: CandidateFact[]; versiones?: { hechos: CandidateFact[] }[]; meta: { tiempo_s: number; acciones: number } };

const LAB_NAME: Record<string, string> = {
  hb: 'hemoglobina', hto: 'hematocrito', leuc: 'leucocitos', plaq: 'plaquetas', na: 'sodio', k: 'potasio', cl: 'cloro', creat: 'creatinina',
  urea: 'urea', glu: 'glucosa', pcr: 'pcr', pct: 'procalcitonina', tn: 'troponina t hs', ddim: 'dimero d', lact: 'lactato', bili: 'bilirrubina',
  ast: 'ast', alt: 'alt', inr: 'inr', ph: 'ph', pco2: 'pco2', po2: 'po2', hco3: 'hco3', be: 'eb', ntprobnp: 'nt-probnp', peso: 'peso',
};
const VITAL_NAME: Record<string, string> = { bp: 'ta', hr: 'fc', rr: 'fr', spo2: 'spo2', temp: 'temperatura', gcs: 'gcs', weight: 'peso' };
const CLASS: Record<string, { es: string; pt: string }> = {
  labs: { es: 'analitica', pt: 'analitica' }, blood_gas: { es: 'gasometria', pt: 'gasometria' }, meds: { es: 'medicacion_activa', pt: 'medicacao_activa' },
  ecg: { es: 'ecg', pt: 'ecg' }, ultrasound: { es: 'pocus', pt: 'pocus' }, radiology: { es: 'imagen_radiologia', pt: 'imagem_radiologia' },
  allergies: { es: 'alergias', pt: 'alergias' }, discharge: { es: 'informe_alta', pt: 'informe_alta' }, history: { es: 'historia_clinica', pt: 'historia_clinica' },
  correction: { es: 'correccion_medica', pt: 'correccion_medica' },
};

const stamp = (date: string | null, time: string | null | undefined) => (date ? (time ? `${date}T${time}` : date) : null);
const pad = (value: string) => value.replace(/\s+/g, ' ').trim();

/** `docType` is the engine's own document-type recognition when it exists; otherwise the dominant section of its items. */
export function classOf(doc: SourceDoc, items: Item[], language: 'es' | 'pt', docType?: string | null): string {
  const pick = (key: string) => (CLASS[key] ?? CLASS.history!)[language];
  if (docType && CLASS[docType]) return pick(docType);
  const own = items.filter(item => item.docId === doc.id);
  const count = new Map<string, number>();
  for (const item of own) count.set(item.section, (count.get(item.section) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const key = top === 'labs' || top === 'blood_gas' || top === 'meds' || top === 'ecg' || top === 'ultrasound' || top === 'radiology' || top === 'allergies' ? top : 'history';
  return pick(key);
}

export function factsOf(note: IntegratedNote, excluded: Set<string>): CandidateFact[] {
  const out: CandidateFact[] = [];
  for (const item of note.items) {
    if (excluded.has(item.docId)) continue;
    const src = item.docId;
    for (const fact of item.facts) {
      const time = (fact as { time?: string | null }).time ?? null;
      const sample = (fact as { sample?: string | null }).sample ?? null;
      if (fact.kind === 'vital') {
        out.push({ cat: 'vitals', key: VITAL_NAME[fact.key] ?? fact.name.toLowerCase(), value: fact.value, unit: fact.unit, dt: stamp(fact.date, time), status: null, src });
      } else {
        const name = LAB_NAME[fact.key] ?? fact.name.toLowerCase();
        const gas = fact.kind === 'gas';
        out.push({ cat: gas ? 'abg' : 'lab', key: gas && sample ? `${sample} ${name}` : name, value: fact.value, unit: fact.unit, dt: stamp(fact.date, time), status: null, src });
      }
    }
    if (item.med) {
      const suspended = item.med.status === 'suspended';
      out.push({ cat: suspended ? 'med_suspended' : 'med_active', key: item.med.key, value: item.med.dose, unit: null, dt: null, status: suspended ? 'suspendido' : null, src });
    }
    if (item.allergy) {
      if (item.allergy.polarity === 'allergic') out.push({ cat: 'allergy', key: item.allergy.name, value: null, unit: null, dt: null, status: null, src });
      else if (item.allergy.polarity === 'none') out.push({ cat: 'negation', key: 'alergias conocidas', value: 'ausente', unit: null, dt: null, status: null, src });
    }
    for (const term of item.negations) out.push({ cat: 'negation', key: term, value: 'ausente', unit: null, dt: stamp(item.date, null), status: null, src });
    if (item.section === 'diagnoses' || item.section === 'pmh') out.push({ cat: 'dx', key: pad(item.raw), value: null, unit: null, dt: item.date, status: null, src });
  }
  return out;
}

export function toCandidate(scenario: string, language: 'es' | 'pt', docs: SourceDoc[], note: IntegratedNote, elapsedSeconds: number, docTypes: Record<string, string | null> = {}): Candidate {
  const quarantined = new Set<string>(((note as { quarantined?: { docId: string }[] }).quarantined ?? []).map(entry => entry.docId));
  return {
    escenario: scenario,
    documentos: docs.map(doc => ({ id: doc.id, clase: classOf(doc, note.items, language, docTypes[doc.id]), estado: quarantined.has(doc.id) ? 'cuarentena' : 'incluido' })),
    hechos: factsOf(note, quarantined),
    meta: { tiempo_s: Number(elapsedSeconds.toFixed(3)), acciones: docs.length },
  };
}
