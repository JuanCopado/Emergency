/**
 * Adapter between the integration engine and the independent note bank (Work, 2026-12-01).
 * It only RENAMES and RESHAPES what the engine extracted into the evaluator's candidate schema; it never adds a
 * fact the engine did not extract, and it is written once for the whole bank (no per-scenario branches).
 * Limitation: the adapter is ours, so a high score measures engine + adapter together, not the engine alone.
 */
import type { IntegratedNote, Item, SourceDoc } from '../engine';
import { ANALYTES } from '../terms';

const ANALYTES_DISPLAY: Record<string, Record<string, string>> = Object.fromEntries(ANALYTES.map(analyte => [analyte.key, analyte.display]));

export type CandidateFact = { cat: string; key: string; value: string | null; unit: string | null; dt: string | null; status: string | null; src: string };
export type CandidateDoc = { id: string; clase: string; estado: 'incluido' | 'cuarentena' };
export type Candidate = { escenario: string; documentos: CandidateDoc[]; hechos: CandidateFact[]; versiones?: { hechos: CandidateFact[] }[]; meta: { tiempo_s: number; acciones: number } };

const LAB_NAME: Record<string, string> = {
  hb: 'hemoglobina', hto: 'hematocrito', leuc: 'leucocitos', plaq: 'plaquetas', na: 'sodio', k: 'potasio', cl: 'cloro', creat: 'creatinina',
  urea: 'urea', glu: 'glucosa', pcr: 'pcr', pct: 'procalcitonina', tn: 'troponina t hs', ddim: 'dimero d', lact: 'lactato', bili: 'bilirrubina',
  ast: 'ast', alt: 'alt', inr: 'inr', ph: 'ph', pco2: 'pco2', po2: 'po2', hco3: 'hco3', be: 'eb', ntprobnp: 'nt-probnp', peso: 'peso',
};
const VITAL_NAME: Record<string, string> = { bp: 'ta', hr: 'fc', rr: 'fr', spo2: 'spo2', temp: 'temperatura', gcs: 'gcs', weight: 'peso', pr: 'pr', qrs: 'qrs', qtc: 'qtc' };
/** The evaluator compares units as ASCII, so the micro sign is written as «u» only here. */
const ascii = (unit: string | null): string | null => (unit ? unit.replace(/[µμ]/g, 'u') : unit);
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
  // the engine's own title-based recognition wins; otherwise the dominant section of the document's items
  const pick = (key: string) => (CLASS[key] ?? CLASS.history!)[language];
  if (docType && CLASS[docType]) return pick(docType);
  const own = items.filter(item => item.docId === doc.id);
  const count = new Map<string, number>();
  for (const item of own) count.set(item.section, (count.get(item.section) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const key = top === 'labs' || top === 'blood_gas' || top === 'meds' || top === 'ecg' || top === 'ultrasound' || top === 'radiology' || top === 'allergies' ? top : 'history';
  return pick(key);
}

const drugKeyOf = (name: string): string => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
const PROSE_CAT: Record<string, string> = { ecg: 'ecg', ultrasound: 'pocus', radiology: 'imaging' };

const PT_NAME: Record<string, string> = { glu: 'glicose', urea: 'ureia', k: 'potassio', creat: 'creatinina', hb: 'hemoglobina' };

export function factsOf(note: IntegratedNote, excluded: Set<string>, language: 'es' | 'pt' = 'es'): CandidateFact[] {
  const out: CandidateFact[] = [];
  const replaced = new Set(((note as { replaced?: { itemKey: string; factKey: string }[] }).replaced ?? []).map(entry => `${entry.itemKey}|${entry.factKey}`));
  const unitFlagged = new Map<string, Set<string>>();
  for (const flag of note.flags) if (flag.code === 'unit_changed') for (const key of flag.itemKeys) unitFlagged.set(key, new Set([...(unitFlagged.get(key) ?? []), flag.params.name ?? '']));
  const baseline = new Map<string, string>();
  for (const item of note.items) {
    if (excluded.has(item.docId)) continue;
    const src = item.docId;
    for (const fact of item.facts) {
      if (fact.kind === 'vital') {
        if (fact.key === 'st') {
          const lead = /\bv\d(?:-v\d)?\b/i.exec(item.raw)?.[0]?.toLowerCase() ?? '';
          out.push({ cat: 'ecg', key: `${fact.name.toLowerCase()} st ${lead}`.trim(), value: fact.value, unit: fact.unit, dt: stamp(fact.date, fact.time), status: /\b(nuevo|novo|new)\b/i.test(item.raw) ? 'nuevo' : null, src });
          continue;
        }
        const formula = fact.key === 'qtc' ? /bazett|fridericia|framingham/.exec(item.raw.toLowerCase())?.[0] : undefined;
        out.push({ cat: item.section === 'ecg' ? 'ecg' : 'vitals', key: `${VITAL_NAME[fact.key] ?? fact.name.toLowerCase()}${formula ? ` ${formula}` : ''}`, value: fact.value, unit: ascii(fact.unit ?? fact.unitImplied), dt: stamp(fact.date, fact.time), status: null, src });
      } else {
        const name = (language === 'pt' ? PT_NAME[fact.key] : undefined) ?? LAB_NAME[fact.key] ?? fact.name.toLowerCase();
        const gas = fact.kind === 'gas';
        const seriesId = `${fact.key}${gas && fact.sample ? `:${fact.sample}` : ''}`;
        const unitName = unitFlagged.get(item.key);
        let status: string | null = replaced.has(`${item.key}|${seriesId}`) ? 'substituido: invalidado por version corregida' : fact.value === 'ILEGIBLE' ? 'no legible - verificar original' : null;
        if (unitName && fact.unit && !status) {
          const seen = baseline.get(name);
          if (seen === undefined) baseline.set(name, fact.unit);
          else if (seen !== fact.unit) status = 'unidad distinta: no comparar directamente sin conversion explicita';
        }
        const display = ANALYTES_DISPLAY[fact.key]?.[fact.unit ?? ''] ?? fact.unit;
        out.push({ cat: gas ? 'abg' : 'lab', key: gas && fact.sample ? `${fact.sample === 'venous' ? 'venosa' : fact.sample === 'arterial' ? 'arterial' : 'capilar'} ${name}` : name, value: fact.value, unit: ascii(display), dt: stamp(fact.date, fact.time), status, src });
      }
    }
    if (item.allergy && item.superseded === null) {
      if (item.allergy.polarity === 'allergic') out.push({ cat: 'allergy', key: item.allergy.name, value: item.allergy.reaction, unit: null, dt: null, status: item.corrects ? `corregido por medico ${stamp(item.date, item.time) ?? ''}` : null, src });
      else if (item.allergy.polarity === 'tolerates') out.push({ cat: 'tolerance', key: item.allergy.name, value: 'tolerado', unit: null, dt: stamp(item.date, item.time), status: null, src });
      else if (item.allergy.polarity === 'none') out.push({ cat: 'negation', key: item.allergy.name ? `alergia a ${item.allergy.name}` : 'alergias conocidas', value: 'ausente', unit: null, dt: null, status: null, src });
    }
    for (const term of item.negations) out.push({ cat: 'negation', key: term, value: 'ausente', unit: null, dt: stamp(item.date, item.time), status: null, src });
    if ((item.section === 'hpi' || item.section === 'chief' || item.section === 'unassigned') && !item.facts.length && !item.allergy && !item.med && !/^\W*\*+\s*documento/i.test(item.raw)) for (const sentence of item.raw.split(/(?<=\.)\s+/)) if (sentence.trim() && !/^\W*(?:nega|niega|sem|sin|nao|no)\b/i.test(sentence)) out.push({ cat: 'symptom', key: pad(sentence).replace(/[.]+$/, ''), value: null, unit: null, dt: stamp(item.date, item.time), status: null, src });
    if (item.section === 'pmh_surgical') out.push({ cat: 'surgery', key: pad(item.raw), value: null, unit: null, dt: item.date, status: null, src });
    if (item.section === 'diagnoses' || item.section === 'pmh') out.push({ cat: 'dx', key: pad(item.raw), value: null, unit: null, dt: item.resolved?.date ?? item.date, status: item.resolved ? 'resuelta' : null, src });
    const prose = PROSE_CAT[item.section];
    if (prose) out.push({ cat: prose, key: pad(item.raw), value: null, unit: null, dt: stamp(item.date, item.time), status: null, src });
  }
  for (const row of note.meds) {
    const live = row.entries.filter(entry => !entry.superseded && !excluded.has(entry.docId));
    const render = (entry: { dose: string | null; freq: string | null }) => [entry.dose, entry.freq].filter(Boolean).join('/');
    if (row.conflict) {
      out.push({ cat: 'med_active', key: row.display.toLowerCase(), value: 'dosis discrepante entre fuentes', unit: null, dt: null, status: 'sin_resolver', src: live[0]?.docId ?? '' });
      for (const aspect of ['dosis', 'pauta']) out.push({ cat: 'conflict', key: `${row.display.toLowerCase()} ${aspect}`, value: live.map(entry => `${entry.docId}: ${render(entry)}`).join(' vs '), unit: null, dt: null, status: 'sin_resolver', src: live[0]?.docId ?? '' });
    } else if (row.current) {
      const suspended = row.current.status === 'suspended';
      const lastDose = [...live].reverse().find(entry => entry.dose)?.dose ?? null;
      const corrected = note.corrections.some(correction => correction.kind === 'med_dose' && drugKeyOf(correction.subject) === row.key);
      out.push({ cat: suspended ? 'med_suspended' : 'med_active', key: row.display.toLowerCase(), value: render(row.current) || (suspended ? [lastDose, live.find(entry => entry.freq)?.freq].filter(Boolean).join('/') : '') || null, unit: null, dt: suspended ? row.current.date : null, status: suspended ? 'suspendido' : corrected ? 'corregido' : null, src: row.current.docId });
    }
  }
  for (const flag of note.flags) {
    if (flag.code !== 'allergy_vs_med' && flag.code !== 'allergy_contradiction' && flag.code !== 'allergy_tolerated_in_class') continue;
    if (flag.docIds.some(id => excluded.has(id))) continue;
    out.push({ cat: 'conflict', key: flag.code === 'allergy_vs_med' ? `alergia ${flag.params.allergen ?? ''} vs ${flag.params.drug ?? ''}`.toLowerCase() : flag.code === 'allergy_tolerated_in_class' ? `alergia a ${flag.params.allergen ?? ''}`.toLowerCase() : 'alergia contradictoria', value: 'alergia registrada y conflicto sin resolver', unit: null, dt: null, status: 'sin_resolver', src: flag.docIds[0] ?? '' });
  }
  for (const correction of note.corrections) {
    if (excluded.has(correction.docId)) continue;
    out.push({ cat: 'correction', key: correction.kind === 'allergy' ? `alergia: ${correction.from} -> ${correction.to}` : `dosis ${correction.subject}: ${correction.from} -> ${correction.to}`, value: correction.kind === 'allergy' ? `${correction.from} tolerado` : null, unit: null, dt: correction.date, status: null, src: correction.docId });
    if (correction.kind === 'allergy') out.push({ cat: 'tolerance', key: correction.from, value: 'tolerado', unit: null, dt: correction.date, status: null, src: correction.docId });
  }
  return out;
}

export function toCandidate(scenario: string, language: 'es' | 'pt', docs: SourceDoc[], note: IntegratedNote, elapsedSeconds: number, docTypes: Record<string, string | null> = {}): Candidate {
  const quarantined = new Set<string>(((note as { quarantined?: { docId: string }[] }).quarantined ?? []).map(entry => entry.docId));
  return {
    escenario: scenario,
    documentos: docs.map(doc => ({ id: doc.id, clase: classOf(doc, note.items, language, docTypes[doc.id]), estado: quarantined.has(doc.id) ? 'cuarentena' : 'incluido' })),
    hechos: factsOf(note, quarantined, language),
    meta: { tiempo_s: Number(elapsedSeconds.toFixed(3)), acciones: docs.length },
  };
}
