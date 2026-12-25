import {parseDecimal,parseMatchedDecimal,NUMERIC_TOKEN_PATTERN} from '../../lib/format';
import {isSplitAge} from '../integration/identity';
import {numericText,type ClinicalDecimal} from '../../lib/clinicalNumber';
/**
 * HC-LIBRE-CENTRAL-P1-20261205 (issue #208): free clinical text -> structured clinical history.
 *
 * A layer over the existing local extractive engine (`integration/engine.ts`, PR176/PR180 lineage), never a second engine.
 * Contract (tested in clinicalHistory.test.ts):
 *  - Every documented entry is an exact fragment of one input batch (provenance: batch, offsets, quote). Nothing is
 *    summarised into new clinical statements, translated or completed.
 *  - Age and sex appear only when written explicitly; never inferred from pronouns, names, adjectives or appearance.
 *  - "No consta" (nothing written) != "Niega"/"Sin" (written negation) != "Desconocido/pendiente" (written uncertainty)
 *    != "Normal". An empty section is never reported as normal.
 *  - Laboratory values keep the figures and units as written. Abnormality is flagged only against a reference interval
 *    written in the source; trends are computed only between ordered values of the same analyte and unit and are
 *    labelled as computed.
 *  - Test reports (ECG, X-ray, CT, ultrasound, MRI) are reproduced from their text. No image is interpreted.
 *  - Discordant data are kept side by side with their provenance; a clarification is asked only when material.
 *  - Generated proposals (plans, recommendations) are never part of this document.
 *  - Local, deterministic, no network, no model, no storage.
 */
import { ALLERGY_UNKNOWN, LAB_CORRECTION, NOT_EXCLUDED, hashText, integrate, type Flag, type IntegratedNote, type IntegrationState, type Item } from '../integration/engine';
import { fold } from '../textStructuring';
import { ANALYTES, type Section } from '../integration/terms';
import { phraseOf, reconcile, textAfter, textBefore, type ReconField, type ReconObservation, type ReconReceipt, type Reconciliation } from '../factReconciliation';
import { NOT_DONE, studyStatus, type StudyStatus } from './studyStatus';
const PENDING_STATUSES: ReadonlySet<StudyStatus> = new Set<StudyStatus>(['pending', 'not_performed_pending']);

export const HC_SCHEMA = 'emergency.hc-libre.structured-history/0.1.0';
export const HC_STATUS = { clinical: 'CLINICALLY_PENDING', release: 'NO_GO_CLINICAL_RELEASE', runtime_allowed: false } as const;

export type HcSectionId = 'identification' | 'chief' | 'background' | 'allergies_meds' | 'hpi' | 'exam' | 'tests' | 'evolution' | 'assessment' | 'plan';
export const HC_SECTIONS: readonly HcSectionId[] = ['identification', 'chief', 'background', 'allergies_meds', 'hpi', 'exam', 'tests', 'evolution', 'assessment', 'plan'];

export type Provenance = { docId: string; batch: number; start: number; end: number; quote: string };
export type Temporality = 'current' | 'past' | 'uncertain';
export type Certainty = 'documented' | 'suspected' | 'ruled_out';
export type Entry = {
  key: string; section: Section; text: string; inferred: boolean; negated: boolean; edited: boolean;
  temporality: Temporality; certainty: Certainty; unknown: boolean; date: string | null; time: string | null;
  superseded: boolean; provenance: Provenance[];
  /** Medication entries: written status (a suspended or past drug is never shown as current medication). */
  medStatus?: 'current' | 'past';
  /** Allergy entries: written polarity. «Nega alergia à dipirona» is a specific denial, never «no allergies» nor an allergy. */
  allergyPolarity?: 'allergic' | 'denied' | 'tolerates' | 'unknown';
  /** C43/F5: a denied entry that names no allergen («no conocidas», «sin alergias conocidas») is a general written
   *  statement, not a specific denial of one substance. */
  allergyGeneral?: true;
  /** HC-PLAN-01: role of the entry in the reconciliation of a critical value (never deleted, never silently replaced). */
  reconciliation?: { role: HcReconRole; fields: ReconField[]; marks: ReconMark[] };
};
export type HcReconRole = 'superseded' | 'correction_pending' | 'correction_confirmed' | 'conflicted';
/** Work 08/12: the role of one field inside the entry. A fragment that states several values («Peso 80 kg. ClCr vigente: 45 mL/min.») is marked
 * per field, so the weight mark never reads as applying to the creatinine clearance. `written` is the value as written when the fragment states
 * a single value for the field. */
export type ReconMark = { field: ReconField; role: HcReconRole; written: string | null; interpreted?:string };
/** Current medication written inside another sentence («HTA, DM2 en tratamiento con metformina 850 mg/12h»): exact fragment. */
export type MedMention = { text: string; provenance: Provenance; itemKey: string };
/** HC-CLS-04: wording that states the course of the illness (duration, onset), es/pt. */
// HC-CLS-04 (history only): an arrival sentence kept in the present illness is referenced as the reason for consultation.
const HPI_ARRIVAL = /^(?:(?:el |la |o |a )?(?:paciente|doente|utente|varon|mujer|homem|mulher)\s+)?(?:acude|consulta|viene|vem|veio|recorre|llega|chega)\s+(?:(?:hoy|hoje)\s+)?(?:(?:a|al|ao)\s+(?:urgencias|su|servicio de urgencias|servico de urgencia)\s+)?por\b/u;
const CHIEF_COURSE = /\b(?:de evolucion|de evolucao|desde (?:hace|ha|ayer|anoche|hoy|esta|ontem|hoje)|hace \d|ha \d|(?:\d+|un|una|uma|dos|duas|tres|cuatro|quatro|cinco|seis|varios|varias|varios|unas?)\s+(?:horas?|dias?|semanas?|meses|minutos?))\b/u;
export type LabPanel = 'cbc' | 'chemistry' | 'renal' | 'electrolytes' | 'liver' | 'coagulation' | 'blood_gas' | 'cardiac' | 'inflammation' | 'other';
export const LAB_PANELS: readonly LabPanel[] = ['cbc', 'chemistry', 'renal', 'electrolytes', 'liver', 'coagulation', 'blood_gas', 'cardiac', 'inflammation', 'other'];
const PANEL_OF: Record<string, LabPanel> = {
  hb: 'cbc', hto: 'cbc', leuc: 'cbc', plaq: 'cbc', glu: 'chemistry', creat: 'renal', clcr: 'renal', urea: 'renal', na: 'electrolytes', k: 'electrolytes', cl: 'electrolytes',
  lact: 'chemistry', bili: 'liver', ast: 'liver', alt: 'liver', inr: 'coagulation', ddim: 'coagulation', ph: 'blood_gas', pco2: 'blood_gas', po2: 'blood_gas', hco3: 'blood_gas',
  be: 'blood_gas', fio2: 'blood_gas', tn: 'cardiac', ntprobnp: 'cardiac', pcr: 'inflammation', pct: 'inflammation',
};
export type LabValue = {
  value: string; unit: string | null; date: string | null; time: string | null; relative: string | null;
  reference: string | null; outOfRange: 'high' | 'low' | null; sample: string | null; replaced: boolean; provenance: Provenance;
  /** Written as an explicit correction («Corrección: …»); earlier values of the same parameter are kept, marked as replaced. */
  correction?: boolean; replacedByCorrection?: boolean;
  /** Set by the clinician's reconciliation of the same parameter: the confirmed value, or one that is no longer current. */
  confirmed?: boolean; notCurrent?: boolean;
  originalValue?:string;numericResolution?:ClinicalDecimal;
  /** Offset of the value inside its fragment (written order of serial values in one sentence). */
  position: number;
};
export type LabRow = { panel: LabPanel; key: string; name: string; values: LabValue[]; trend: { text: string; direction: 'up' | 'down' | 'stable' } | null; unordered: boolean };
export type StudyModality = 'ecg' | 'xray' | 'ct' | 'ultrasound' | 'mri' | 'imaging' | 'other';
export type Study = { modality: StudyModality; label: string | null; text: string; findings: string[]; date: string | null; time: string | null; provenance: Provenance;
  /** Requested or awaited, with no result written («TC pendiente»): never shown as a performed or reported test. */
  pending: boolean;
  /** Status read from the whole written statement (same reading as the PDF/DOCX exporter); null when it states none. */
  status: StudyStatus | null };
const PENDING_STUDY = /\b(?:por realizar|a realizar)\b/;
export type Demographic = { value: string; provenance: Provenance };
export type ConflictCode = Flag['code'] | 'vital_value_conflict' | 'demographic_conflict' | 'laterality_conflict' | 'allergy_unknown' | 'fact_reconciliation';
export type Conflict = { code: ConflictCode; severity: 'info' | 'warn' | 'alert'; params: Record<string, string>; itemKeys: string[]; docIds: string[]; material: boolean };
export type SectionStatus = 'documented' | 'not_documented' | 'not_classified';

export type ClinicalHistory = {
  schema: typeof HC_SCHEMA; release: typeof HC_STATUS;
  /** Deterministic version of the inputs (batches, corrections, manual entries). */
  version: string;
  batches: { docId: string; batch: number; name: string; hash: string; characters: number }[];
  demographics: { age: Demographic[]; sex: Demographic[] };
  sections: Record<Exclude<HcSectionId, 'identification' | 'tests'>, Entry[]>;
  labs: LabRow[]; studies: Study[]; vitals: Entry[];
  sectionStatus: Record<HcSectionId, SectionStatus>;
  /** HC-CLS-04: reason-for-consultation fragments that also document the course of the illness; shown under the present
   * illness as the same literal fragment (never a new fact) when nothing else was classified there. */
  hpiFromChief?: Entry[];
  chiefFromHpi?: Entry[];
  /** Hash of the content of each section: a change invalidates only the review of the sections that changed. */
  sectionHashes: Record<HcSectionId, string>;
  conflicts: Conflict[];
  unclassified: Entry[];
  /** Current medication mentioned inside background sentences (exact fragments, not duplicated as new statements). */
  medMentions: MedMention[];
  /** HC-PLAN-01: reconciliation of critical values. A value is usable for a calculation only when `calcAllowed`. */
  reconciliation: Reconciliation;
  blocking: boolean;
  note: IntegratedNote;
};

const SECTION_MAP: Record<Exclude<HcSectionId, 'identification' | 'tests'>, Section[]> = {
  chief: ['chief'],
  background: ['pmh', 'pmh_surgical', 'pmh_family', 'habits', 'baseline'],
  allergies_meds: ['allergies', 'meds'],
  hpi: ['hpi'],
  exam: ['exam'],
  evolution: ['treatments_given', 'evolution'],
  assessment: ['diagnoses', 'assessment'],
  plan: ['plan'],
};

/**
 * REG-CONC-06A: «En domicilio tomaba enalapril 10 mg/día» is the usual home medication up to this episode (current home
 * medication), not a past antecedent, unless the same text says it was stopped or dates it in the past.
 */
/** REG-CONC-02B: «eGFR 42 en informe previo vs ClCr estimado 28 mL/min» compares a previous and a current value: never labelled past as a whole. */
const MIXED_COMPARISON = /\b(?:vs\.?|versus|frente a|face a|compared with)\s/;
const HOME_MED = /^(?:en (?:su )?domicilio|em casa|no domicilio|at home)\s+(?:toma|tomaba|tomava|takes|took|was taking)\b/;
const HOME_MED_STOPPED = /\b(?:suspend\w*|retirad\w*|discontinu\w*|dejo de tomar|deixou de tomar|stopped|hace \d+|hace (?:un|una|dos|tres|unos|unas)\b|ha \d+|years? ago|months? ago)\b/;
const PAST = /\b(?:hace \d+|hace (?:un|una|dos|tres|unos|unas)\b|ha \d+|ha (?:um|uma|dois|tres)\b|previ[oa]s?|antigu[oa]|anterior(?:es|mente)?|en (?:19|20)\d{2}|em (?:19|20)\d{2}|tomo|tomou|tomaba|tomava|antecedente|years? ago|previously|suspend\w*|retirad\w*|discontinu\w*|dejo de tomar|deixou de tomar|stopped)\b/;
const UNCERTAIN = /\b(?:probable|posible|possivel|sospecha|suspeita|a descartar|descartar|dudos[oa]|no se puede descartar|pendiente de (?:confirmar|aclarar|verificar)|a confirmar|por confirmar|compatible con|hipotese|impresiona|sugestiv[oa] de|sugiere|cannot exclude|suspected|possible)\b/;
/** «Acude por … desde hace 3 horas»: onset of the current illness, never a past history. */
const CURRENT_ONSET = /\bdesde hace\b|\bha \d+\s*(?:h|horas?|min)|\bhace \d+\s*(?:h|horas?|min|minutos?)\b|\bsince\b|\bfor the (?:last|past)\b/;
const NOT_PAST_SECTIONS: Section[] = ['chief', 'hpi', 'treatments_given', 'evolution', 'diagnoses', 'assessment', 'plan'];
const RULED_OUT = /\b(?:se descarta|descartad[oa]s?|no se observa|nao se observa|sin evidencia de|sem evidencia de|excluid[oa]|excluded|ruled out|negativ[oa] para)\b/;

const batchOf = (state: IntegrationState) => new Map(state.docs.map((doc, index) => [doc.id, index + 1]));

function provenanceOf(item: Item, state: IntegrationState, batches: Map<string, number>): Provenance[] {
  return item.sources.map(source => {
    const doc = state.docs.find(candidate => candidate.id === source.docId);
    return { docId: source.docId, batch: batches.get(source.docId) ?? 0, start: source.start, end: source.end, quote: doc ? doc.text.slice(source.start, source.end) : '' };
  });
}

function entryOf(item: Item, state: IntegrationState, batches: Map<string, number>): Entry {
  const folded = fold(item.text);
  // «No se descarta / Não se descarta TEP» is an open suspicion: checked before «se descarta», which it contains.
  // C43/W1: a diagnosis written under a provisional / working-diagnosis heading is never shown as documented.
  const certainty: Certainty = item.provisional || NOT_EXCLUDED.test(folded) || UNCERTAIN.test(folded) ? 'suspected' : RULED_OUT.test(folded) ? 'ruled_out' : 'documented';
  const unknown = ALLERGY_UNKNOWN.test(folded);
  const past = PAST.test(folded) && !NOT_PAST_SECTIONS.includes(item.section) && !CURRENT_ONSET.test(folded) && !(HOME_MED.test(folded) && !HOME_MED_STOPPED.test(folded)) && !MIXED_COMPARISON.test(folded);
  // The draft contract carries one time category per literal. Neither a baseline nor a mixed
  // baseline/current observation can be treated as one current measurement.
  // Preserve the time qualifier without inferring what an unlabelled percentage measures.
  const baselinePercentage = /^basal\s*[:=]?\s*\d+(?:[.,]\d+)?\s*%/u.test(folded);
  const baselineWeight = item.section === 'vitals' && /\b(?:peso|weight)\s+basal\b/u.test(folded);
  const baselineSaturation = item.section === 'vitals' &&
    /\b(?:spo[2₂]|sato[2₂]|sat(?:uracion)?(?:\s*o[2₂])?)\s*[:=]?\s*(?:basal\b|\d{2,3}\s*%\s*basal\b)/u.test(folded);
  // A written saturation above 100 % is not a valid current measurement, whatever section keeps the literal.
  const impossibleSaturation = /(?:^|[^\p{L}])(?:spo[2₂]|sato[2₂]|sat(?:uracion)?(?:\s*o[2₂])?)(?!\p{L})/u.test(folded) &&
    [...folded.matchAll(/(\d+)\s*%/gu)].some(match => Number(match[1]) > 100);
  const temporality: Temporality = unknown || certainty === 'suspected' || baselinePercentage || baselineWeight || baselineSaturation || impossibleSaturation ? 'uncertain' : past ? 'past' : 'current';
  return {
    key: item.key, section: item.section, text: item.text, inferred: item.guessed, negated: item.negated, edited: item.edited,
    temporality, certainty, unknown, date: item.date, time: item.time, superseded: item.superseded !== null,
    provenance: provenanceOf(item, state, batches),
    ...(item.section === 'meds' ? { medStatus: item.med?.status === 'suspended' || temporality === 'past' ? 'past' as const : 'current' as const } : {}),
    ...(item.section === 'allergies' ? { allergyPolarity: unknown ? 'unknown' as const : item.negated || item.allergy?.polarity === 'none' ? 'denied' as const : item.allergy?.polarity === 'tolerates' ? 'tolerates' as const : 'allergic' as const } : {}),
    ...(item.section === 'allergies' && !unknown && item.allergy?.polarity === 'none' && !item.allergy.name.trim() ? { allergyGeneral: true as const } : {}),
  };
}

/* ---------- demographics: explicit statements only ---------- */
const SEX_WORDS: Record<string, 'M' | 'F'> = { varon: 'M', hombre: 'M', masculino: 'M', homem: 'M', male: 'M', m: 'M', mujer: 'F', femenino: 'F', feminino: 'F', mulher: 'F', female: 'F', f: 'F' };
const SEX_PATTERNS = [
  /(?:^|\b(?:paciente|doente|utente)\s+)(varon|hombre|mujer|homem|mulher)\b/,
  /\b(varon|hombre|mujer|homem|mulher|masculino|femenino|feminino|male|female)\b[^.;]{0,25}?\b\d{1,3}\s*(?:anos|a\.|years?)\b/,
  /\b(?:sexo|sex)\s*[:=]?\s*(masculino|femenino|feminino|varon|mujer|male|female|m|f)\b/,
  /\bdo sexo (masculino|feminino)\b/,
];
const AGE_PATTERNS = [
  new RegExp("\\b(?:varon|hombre|mujer|homem|mulher|paciente|doente|utente|masculino|femenino|feminino|male|female|nino|nina|crianca)\\b[^.;]{0,30}?\\b(?:de|con|com|,)?\\s*(__NUMERIC__)\\s*(?:anos|a\\.|years?)\\b(?!\\s*(?:de evolucion|de evolucao|atras|ago))".replace('__NUMERIC__',NUMERIC_TOKEN_PATTERN)),
  new RegExp("\\bedad\\s*[:=]?\\s*(__NUMERIC__)\\b".replace('__NUMERIC__',NUMERIC_TOKEN_PATTERN)),
  new RegExp("\\bidade\\s*[:=]?\\s*(__NUMERIC__)\\b".replace('__NUMERIC__',NUMERIC_TOKEN_PATTERN)),
  new RegExp("\\b(__NUMERIC__)\\s*(?:anos|years?) de (?:edad|idade)\\b".replace('__NUMERIC__',NUMERIC_TOKEN_PATTERN)),
  new RegExp("\\b(__NUMERIC__)-year-old\\b".replace('__NUMERIC__',NUMERIC_TOKEN_PATTERN)),
 ];

const DEMOGRAPHIC_ONLY = /^(?:(?:el |la |o |a )?(?:paciente|doente|utente)\s+)?(?:varon|hombre|mujer|homem|mulher|male|female|paciente|doente)?[\s,]*(?:de\s+|com\s+|con\s+)?\d{1,3}\s*(?:anos|a\.|years?)(?:\s+de\s+(?:edad|idade))?\.?$/;

function demographicsOf(items: Item[], state: IntegrationState, batches: Map<string, number>) {
  const age: Demographic[] = []; const sex: Demographic[] = [];
  for (const item of items) {
    if (!['chief', 'hpi', 'unassigned', 'baseline', 'pmh'].includes(item.section)) continue;
    const folded = fold(item.raw);
    const [provenance] = provenanceOf(item, state, batches);
    if (!provenance) continue;
    for (const re of SEX_PATTERNS) {
      const match = re.exec(folded);
      const value = match ? SEX_WORDS[match[1] ?? ''] : undefined;
      if (value) { sex.push({ value, provenance }); break; }
    }
    for (const re of AGE_PATTERNS) {
      const match = re.exec(folded);
      const value=match&&!isSplitAge(folded,match)?parseMatchedDecimal(folded,match):null;
      if (value!==null&&Number.isInteger(value)&&value<=120) { age.push({ value: String(value), provenance }); break; }
    }
  }
  return { age, sex };
}

/* ---------- laboratory ---------- */
const NUM = String.raw`(-?\d+(?:[.,]\d+)?)`;
const REF_RE = new RegExp(String.raw`^\s*\(\s*(?:vr|v\.r\.|ref\.?|referencia|n|normal|rango|intervalo|ir)?\s*[:=]?\s*${NUM}\s*[-–]\s*${NUM}\s*\)`, 'iu');
const toNumber = (value: string) => parseDecimal(value) ?? NaN;
/** Laboratory parameters that the fact reconciliation also tracks. */
const LAB_RECON: Partial<Record<string, ReconField>> = { clcr: 'crcl', creat: 'creatinine', glu: 'glucose' };
const analyteOf = (key: string) => ANALYTES.find(analyte => analyte.key === key);
const displayUnit = (key: string, unit: string | null) => (unit ? analyteOf(key)?.display[unit] ?? unit : null);

/** Position of a written value in the item text, after its analyte name; -1 when not found. */
function valueAt(raw: string, key: string, value: string, from = 0): number {
  const folded = fold(raw);
  const names = analyteOf(key)?.names ?? [];
  let anchor = -1;
  for (const name of names) { const at = folded.indexOf(fold(name), from); if (at >= 0 && (anchor < 0 || at < anchor)) anchor = at; }
  return raw.indexOf(value, anchor < 0 ? from : anchor);
}

function labsOf(note: IntegratedNote, state: IntegrationState, batches: Map<string, number>): LabRow[] {
  const rows = new Map<string, LabRow>();
  const replaced = new Set(note.replaced.map(entry => `${entry.itemKey}|${entry.factKey}`));
  const add = (key: string, name: string, value: LabValue) => {
    const panel = PANEL_OF[key] ?? 'other';
    const row = rows.get(key) ?? { panel, key, name, values: [], trend: null, unordered: false };
    row.values.push(value); rows.set(key, row);
  };
  for (const item of note.items) {
    if (item.section !== 'labs' && item.section !== 'blood_gas') continue;
    const [source] = provenanceOf(item, state, batches);
    if (!source) continue;
    for (const fact of item.facts) {
      if (fact.kind !== 'lab' && fact.kind !== 'gas') continue;
      const at = valueAt(item.raw, fact.key, fact.value);
      const unitText = fact.unit ? displayUnit(fact.key, fact.unit) : null;
      const after = at >= 0 ? item.raw.slice(at + fact.value.length).replace(/^\s*[^\s(,;]*/, '') : '';
      const ref = REF_RE.exec(after);
      const numeric = toNumber(fact.value);
      const outOfRange = ref && Number.isFinite(numeric) ? (numeric > toNumber(ref[2] ?? '') ? 'high' : numeric < toNumber(ref[1] ?? '') ? 'low' : null) : null;
      add(fact.key, fact.name, {
        value: fact.value, unit: unitText ?? (fact.unitImplied ? `${fact.unitImplied}*` : null), date: fact.date, time: fact.time, relative: fact.relative,
        reference: ref ? `${ref[1]}–${ref[2]}` : null, outOfRange, sample: fact.sample, replaced: replaced.has(`${item.key}|${fact.key}`), provenance: source, position: at,
        ...(LAB_CORRECTION.test(fold(item.raw)) ? { correction: true } : {}),
      });
      // "Troponina 85 ng/L, a las 3 h 240 ng/L": a serial value written right after, same unit, with its relative time.
      if (at >= 0 && fact.unit) {
        const tail = item.raw.slice(at + fact.value.length);
        const serial = new RegExp(String.raw`^\s*\S*\s*(?:\([^)]{0,40}\)\s*)?[,;]?\s*(?:y\s+|e\s+)?(?:a las|a la|as|tras|apos|após|after|at)\s+(\d+(?:[.,]\d+)?)\s*(h|horas?|min)\s+(?:de\s+)?${NUM}\s*(\S+)`, 'iu').exec(tail);
        if (serial && fold(serial[4] ?? '').replace(/[.,;]$/, '') === fold(unitText ?? fact.unit)) {
          add(fact.key, fact.name, {
            value: serial[3] ?? '', unit: unitText, date: fact.date, time: null, relative: `${serial[1]} ${serial[2]}`, reference: null, outOfRange: null,
            sample: fact.sample, replaced: false, provenance: source, position: at + fact.value.length + (serial.index ?? 0) + serial[0].indexOf(serial[3] ?? ''),
          });
        }
      }
    }
  }
  for (const row of rows.values()) {
    // A later explicit correction replaces earlier values of the same parameter (all stay visible).
    const corrections = row.values.filter(value => value.correction);
    const latest = corrections.reduce<LabValue | null>((best, value) => (!best || value.provenance.batch >= best.provenance.batch ? value : best), null);
    if (latest) for (const value of row.values) if (value !== latest && !value.correction && value.provenance.batch <= latest.provenance.batch) { value.replaced = true; value.replacedByCorrection = true; }
    const active = row.values.filter(value => !value.replaced);
    const units = new Set(active.map(value => value.unit));
    if (active.length < 2 || units.size !== 1) { row.unordered = active.length >= 2; continue; }
    const hours = (value: LabValue) => (value.relative ? (parseDecimal(value.relative.replace(/\s*h$/u,'')) ?? NaN) : NaN);
    const stamp = (value: LabValue) => (value.date ? `${value.date}T${value.time ?? '99:99'}` : '');
    let ordered: LabValue[] | null = null;
    if (active.every(value => value.date) && new Set(active.map(stamp)).size === active.length) ordered = [...active].sort((a, b) => stamp(a).localeCompare(stamp(b)));
    else if (active.every(value => Number.isFinite(hours(value))) && new Set(active.map(hours)).size === active.length) ordered = [...active].sort((a, b) => hours(a) - hours(b));
    // Serial values written in one sentence ("85 ng/L, a las 3 h 240 ng/L") keep their written order.
    const oneFragment = new Set(active.map(value => `${value.provenance.docId}:${value.provenance.start}`)).size === 1;
    if (!ordered && oneFragment && active.slice(1).every(value => value.relative)) ordered = [...active].sort((a, b) => a.position - b.position);
    if (!ordered) { row.unordered = true; continue; }
    const first = toNumber(ordered[0]!.value); const last = toNumber(ordered.at(-1)!.value);
    const direction = last > first ? 'up' : last < first ? 'down' : 'stable';
    row.trend = { text: `${ordered.map(value => value.value).join(' → ')}${ordered[0]!.unit ? ` ${ordered[0]!.unit}` : ''}`, direction };
  }
  return LAB_PANELS.flatMap(panel => [...rows.values()].filter(row => row.panel === panel));
}

/* ---------- reports of tests ---------- */
function leadOf(item: Item, state: IntegrationState): string {
  const doc = state.docs.find(candidate => candidate.id === item.docId);
  if (!doc) return '';
  const lineStart = doc.text.lastIndexOf('\n', item.start - 1) + 1;
  const before = doc.text.slice(lineStart, item.start);
  // Only a heading label written just before the report ("Rx tórax: …") is its lead, never earlier clauses of the same line.
  if (!/[:：]\s*$/.test(before)) return '';
  const lead = before.replace(/[:：\-–\s]+$/, '').trim();
  return lead.length <= 40 && !/[,.;]/.test(lead) ? lead : '';
}
function modalityOf(section: Section, text: string): StudyModality {
  const folded = fold(text);
  if (section === 'ecg' || /^(?:ecg|ekg|electrocardiograma)\b/.test(folded)) return 'ecg';
  if (section === 'ultrasound' || /\b(?:eco|ecografia|ecografia|pocus|ultrasound)\b/.test(folded)) return 'ultrasound';
  if (/\b(?:tc|tac|tomografia|angio-?tc|ct|ctpa|cta)\b/.test(folded)) return 'ct';
  if (/\b(?:rm|rmn|resonancia|ressonancia|mri)\b/.test(folded)) return 'mri';
  if (/\b(?:rx|radiografia|x-ray)\b/.test(folded)) return 'xray';
  return section === 'radiology' ? 'imaging' : 'other';
}
const FINDING_SPLIT = /(?<=[.;])\s+/;
function studiesOf(note: IntegratedNote, state: IntegrationState, batches: Map<string, number>): Study[] {
  const studies: Study[] = note.items.filter(item => ['ecg', 'radiology', 'ultrasound', 'other_tests'].includes(item.section)).flatMap(item => {
    const [provenance] = provenanceOf(item, state, batches);
    if (!provenance) return [];
    const lead = leadOf(item, state);
    const inline = /^([^:]{2,60}):\s*(.+)$/su.exec(item.text);
    const label = lead || (inline && modalityOf(item.section, inline[1] ?? '') !== 'other' ? (inline[1] ?? '').trim() : null);
    const body = !lead && inline && label ? (inline[2] ?? '').trim() : item.text.trim();
    return [{ modality: modalityOf(item.section, `${label ?? ''} ${item.text}`), label: label || null, text: body,
      findings: body.split(FINDING_SPLIT).map(part => part.trim()).filter(Boolean), date: item.date, time: item.time, provenance,
      ...statusFields(studyStatus(body) ?? (PENDING_STUDY.test(fold(body)) ? 'pending' : null)) }];
  });
  return markStatusConflicts(studies);
}
const statusFields = (status: StudyStatus | null) => ({ status, pending: status !== null && PENDING_STATUSES.has(status) });
/** Words that name the study itself ("angio-tc", "tc craneal"); status and finding words end the name. */
const NAME_STOP = /^(?:pendientes?|pendentes?|pending|realizad[oa]s?|efectuad[oa]s?|performed|done|no|nao|not|ya|ja|sin|sem|without|con|com|with|de|do|da|del|of|informe|report|relatorio|resultado|result|normal|negativ[oa]|positiv[oa]|y|e|and|[.:;,]+)$/;
function studyKey(study: Study): string {
  const words = fold(`${study.label ?? ''} ${study.text}`).replace(/[.:;,()]/g, ' ').split(/\s+/).filter(Boolean);
  const name: string[] = [];
  for (const word of words) { if (NAME_STOP.test(word) || name.length === 2) break; name.push(word); }
  return `${study.modality}|${name.join(' ')}`;
}
/**
 * REG-TEST-09: mentions of the same study that disagree («Angio-TC pendiente» and «Angio-TC sin TEP») are all kept with
 * their provenance and marked contradictory; none is chosen by order of entry and no result is assumed.
 */
function markStatusConflicts(studies: Study[]): Study[] {
  const groups = new Map<string, Study[]>();
  for (const study of studies) if (study.modality !== 'other') groups.set(studyKey(study), [...(groups.get(studyKey(study)) ?? []), study]);
  const conflicted = new Set<Study>();
  for (const [key, group] of groups) {
    if (group.length < 2 || key.endsWith('|')) continue;
    const notDone = group.some(study => study.status !== null && (NOT_DONE.has(study.status) || study.status === 'no_longer_pending'));
    const done = group.some(study => study.status === null || !(NOT_DONE.has(study.status) || study.status === 'no_longer_pending' || study.status === 'unresolved'));
    if (notDone && done) group.forEach(study => conflicted.add(study));
  }
  return studies.map(study => (conflicted.has(study) ? { ...study, status: 'conflicted' as const, pending: false } : study));
}

/* ---------- discordant data ---------- */
const SIDES: [RegExp, string][] = [[/\b(?:izquierd[oa]|esquerd[oa]|left)\b/, 'L'], [/\b(?:derech[oa]|direit[oa]|right)\b/, 'R']];
const BODY_PARTS = ['brazo', 'pierna', 'mano', 'pie', 'rodilla', 'tobillo', 'cadera', 'hombro', 'codo', 'muneca', 'hemitorax', 'pulmon', 'rinon', 'ojo', 'oido',
  'braco', 'perna', 'joelho', 'tornozelo', 'anca', 'ombro', 'cotovelo', 'pulso', 'hemitorax', 'pulmao', 'rim', 'olho', 'arm', 'leg', 'knee', 'hip', 'lung', 'kidney'];

function hcConflicts(note: IntegratedNote, demographics: ClinicalHistory['demographics'], entries: Entry[]): Conflict[] {
  const out: Conflict[] = [];
  const IGNORED = new Set<Flag['code']>(['section_inferred', 'duplicate_merged', 'prior_document', 'doc_date_unknown', 'identity_absent']);
  for (const flag of note.flags) {
    // A drug written both as current and as suspended is a material discrepancy for the history, even if the engine marks it as info.
    if (IGNORED.has(flag.code) || (flag.severity === 'info' && flag.code !== 'med_habitual_and_suspended')) continue;
    if (flag.code === 'med_status_conflict' && note.flags.some(other => other.code === 'med_habitual_and_suspended' && other.params.drug === flag.params.drug)) continue;
    out.push({ code: flag.code, severity: flag.severity, params: flag.params, itemKeys: flag.itemKeys, docIds: flag.docIds,
      material: ['allergy_contradiction', 'allergy_vs_med', 'med_dose_discrepancy', 'lab_value_conflict', 'negation_contradiction', 'patient_mismatch', 'identity_quarantined', 'unit_changed', 'correction_conflict', 'med_status_conflict', 'med_habitual_and_suspended', 'number_ambiguous'].includes(flag.code) });
  }
  // Vital values: the same parameter with different values and no time that tells them apart.
  const vitals = new Map<string, { value: string; time: string | null; date: string | null; key: string; docId: string }[]>();
  for (const item of note.items) for (const fact of item.facts) {
    if (fact.kind !== 'vital') continue;
    const list = vitals.get(fact.key) ?? [];
    list.push({ value: `${fact.value}${fact.unit ? ` ${fact.unit}` : ''}`, time: fact.time, date: fact.date, key: item.key, docId: item.docId });
    vitals.set(fact.key, list);
  }
  for (const [key, list] of vitals) {
    const untimed = list.filter(entry => !entry.time);
    const values = new Set(untimed.map(entry => entry.value));
    if (values.size > 1 && new Set(untimed.map(entry => entry.date ?? '')).size === 1) {
      out.push({ code: 'vital_value_conflict', severity: key === 'weight' ? 'alert' : 'warn', params: { parameter: key, values: [...new Set(untimed.map(entry => entry.value))].join(' / ') },
        itemKeys: untimed.map(entry => entry.key), docIds: [...new Set(untimed.map(entry => entry.docId))], material: key === 'weight' });
    }
  }
  for (const kind of ['age', 'sex'] as const) {
    const values = new Set(demographics[kind].map(entry => entry.value));
    if (values.size > 1) out.push({ code: 'demographic_conflict', severity: 'alert', params: { field: kind, values: [...values].join(' / ') }, itemKeys: [],
      docIds: [...new Set(demographics[kind].map(entry => entry.provenance.docId))], material: true });
  }
  // Laterality: the same body part written with both sides in different entries.
  for (const part of BODY_PARTS) {
    const sides = new Map<string, Entry[]>();
    for (const entry of entries) {
      const folded = fold(entry.text);
      if (!new RegExp(`\\b${part}\\b`).test(folded)) continue;
      if (/\b(?:ambos|ambas|bilateral|both)\b/.test(folded)) continue;
      for (const [re, side] of SIDES) if (re.test(folded)) sides.set(side, [...(sides.get(side) ?? []), entry]);
    }
    if (sides.size === 2) {
      const involved = [...sides.values()].flat();
      if (new Set(involved.map(entry => entry.key)).size > 1) out.push({ code: 'laterality_conflict', severity: 'alert', params: { part }, itemKeys: involved.map(entry => entry.key),
        docIds: [...new Set(involved.flatMap(entry => entry.provenance.map(source => source.docId)))], material: true });
    }
  }
  const allergyEntries = entries.filter(entry => entry.section === 'allergies');
  if (allergyEntries.length && allergyEntries.every(entry => entry.unknown)) {
    out.push({ code: 'allergy_unknown', severity: 'warn', params: {}, itemKeys: allergyEntries.map(entry => entry.key), docIds: [...new Set(allergyEntries.flatMap(entry => entry.provenance.map(source => source.docId)))], material: true });
  }
  return out;
}

/* ---------- current medication written inside background sentences ---------- */
const MED_MENTION = /\b(?:en tratamiento (?:habitual )?con|em tratamento com|tratad[oa] con|tratad[oa] com|toma(?:ndo)? habitualmente|on treatment with|treated with)\s+/;
function medMentionsOf(items: Item[], state: IntegrationState, batches: Map<string, number>): MedMention[] {
  return items.filter(item => ['pmh', 'baseline', 'unassigned'].includes(item.section) && !item.negated).flatMap(item => {
    const folded = fold(item.text);
    const match = MED_MENTION.exec(folded);
    if (!match || PAST.test(folded.slice(match.index))) return [];
    // fold() keeps the length of the text, so offsets map back to the written fragment.
    const start = match.index + match[0].length;
    const tail = item.text.slice(start).replace(/[.;]\s*$/, '');
    const end = start + (/[.;](?!\d)/.exec(tail)?.index ?? tail.length);
    const text = item.text.slice(start, end).trim();
    const [source] = provenanceOf(item, state, batches);
    if (!text || !source || !/\d/.test(text) && text.split(/\s+/).length > 4) return [];
    const offset = item.text === source.quote ? start : Math.max(0, source.quote.indexOf(text));
    return [{ text, itemKey: item.key, provenance: { ...source, start: source.start + offset, end: source.start + offset + text.length, quote: text } }];
  });
}

/* ---------- HC-PLAN-01: reconciliation of critical values ---------- */
function reconciliationOf(items: Item[], docs: IntegrationState['docs'], batches: Map<string, number>, receipts: ReconReceipt[],numericLanguage?:string): Reconciliation {
  return reconcile(items.map(item => ({ id: item.key, text: item.text, docId: item.docId, order: (batches.get(item.docId) ?? 0) * 1e7 + item.start, offset: item.start, before: textBefore(docs, item), after: textAfter(docs, item), phrase: phraseOf(docs, item) })), receipts,numericLanguage);
}

export function historyVersion(state: IntegrationState): string {
  return `hc-${hashText(JSON.stringify({ docs: state.docs.map(doc => [doc.id, hashText(doc.text), doc.scope, doc.docDate]), overrides: state.overrides, manual: state.manual }))}`;
}

/** Build the structured clinical history from all batches entered so far (any order, any number of batches). */
export function buildClinicalHistory(state: IntegrationState, receipts: ReconReceipt[] = [],numericLanguage?:string): ClinicalHistory {
  const note = integrate(state, { narrative: true });
  const batches = batchOf(state);
  const visible = note.items.filter(item => item.text.trim());
  const reconciliation = reconciliationOf(visible, state.docs, batches, receipts,numericLanguage);
  const roles = new Map<string, NonNullable<Entry['reconciliation']>>();
  for (const field of Object.values(reconciliation)) {
    if (field.status === 'absent' || field.status === 'single') continue;
    // Work C7 (PR224 issuecomment-7504964034): a fragment that writes several values of one field («Peso 78 vs 80 kg») gets one mark per
    // value, each with its written figure, so the confirmed value and the discarded one are both named; the first role of a value is kept.
    const mark = (observation: ReconObservation, role: HcReconRole, entryRole: HcReconRole = role) => {
      const key = observation.sourceId;
      const current = roles.get(key);
      const written = field.observations.find(other => other.sourceId === key && other.value === observation.value)?.written ?? observation.written ?? null;
      const known = current?.marks ?? [];
      const quantities=observation.numericResolution?observation.quantities:undefined;
      const interpreted=quantities?.length?`${quantities.map(numericText).join(field.field==='bp'?'/':' / ')} ${quantities[0]!.unit}`:undefined;
      const marks = known.some(entry => entry.field === field.field && entry.written === written) ? known : [...known, { field: field.field, role, written,...(interpreted?{interpreted}:{}) }];
      roles.set(key, { role: current?.role ?? entryRole, fields: [...new Set([...(current?.fields ?? []), field.field])], marks });
    };
    // Antigravity UX-02: once the clinician confirms a value, only the fragment that states it is the confirmed one; every other fragment, earlier
    // corrections included, is superseded. «Peso 78 kg» → «Corrección: peso 80 kg» → «Nuevo pesaje: 82 kg» confirmed as 82 never shows 80 as current.
    if (field.status === 'reconciled') {
      const confirms = (observation: ReconObservation) => observation.value === field.value && observation.role !== 'correction_old';
      const chosen = new Set(field.observations.filter(confirms).map(observation => observation.sourceId));
      const confirmedValue = (observation: ReconObservation) => field.observations.some(other => other.sourceId === observation.sourceId && other.value === observation.value && confirms(other));
      for (const observation of field.observations) {
        mark(observation, confirmedValue(observation) ? 'correction_confirmed' : 'superseded', chosen.has(observation.sourceId) ? 'correction_confirmed' : 'superseded');
      }
      continue;
    }
    for (const observation of field.observations) {
      const correction =observation.role === 'correction_new' || observation.role === 'correction_mention' || observation.role === 'correction_old';
      if (correction) mark(observation, field.status === 'conflicted' ? 'conflicted' : 'correction_pending');
      else if (field.superseded.includes(observation)) mark(observation, 'superseded');
      else if (field.status === 'conflicted') mark(observation, 'conflicted');
    }
  }
  const entries = visible.map(item => ({ ...entryOf(item, state, batches), ...(roles.has(item.key) ? { reconciliation: roles.get(item.key)! } : {}) }));
  // A written correction of a vital value («Correção: peso real medido 80 kg (não 78 kg)») is shown with the vital it corrects.
  const vitalCorrections = new Set(Object.values(reconciliation).filter(field => field.field === 'weight' || field.field === 'bp')
    .flatMap(field => field.observations.filter(observation => observation.role === 'correction_new' || observation.role === 'correction_old'
      || (field.status === 'reconciled' && observation.value === field.value)).map(observation => observation.sourceId)));
  const byKey = new Map(entries.map(entry => [entry.key, entry]));
  const chronological = (list: Entry[]) => [...list].sort((a, b) => {
    const ka = a.date ? `${a.date}T${a.time ?? '00:00'}` : ''; const kb = b.date ? `${b.date}T${b.time ?? '00:00'}` : '';
    return ka && kb && ka !== kb ? ka.localeCompare(kb) : 0;
  });
  const sections = Object.fromEntries(Object.entries(SECTION_MAP).map(([id, own]) => {
    const list = visible.filter(item => own.includes(item.section)).map(item => byKey.get(item.key)!);
    return [id, id === 'hpi' || id === 'evolution' ? chronological(list) : list];
  })) as ClinicalHistory['sections'];
  const vitals = visible.filter(item => item.section === 'vitals' || (item.section === 'unassigned' && vitalCorrections.has(item.key))).map(item => byKey.get(item.key)!);
  const labs = labsOf(note, state, batches);
  // A laboratory value confirmed in the reconciliation is the only current one in its row; the others stay visible as not current.
  for (const row of labs) {
    const field = LAB_RECON[row.key] ? reconciliation[LAB_RECON[row.key]!] : undefined;
    if (field?.status !== 'reconciled' || !field.value) continue;
    const [number, unit] = field.value.split(' ');
    const matches = (value: LabValue) => (value.numericResolution?numericText(value.numericResolution)===number:toNumber(value.value) === toNumber(number ?? '')) && (!unit || fold(value.unit ?? '').replace(/\s/g, '').replace('µ', 'u') === unit);
    // Work C7: «ClCr 28 vs 45 mL/min» confirmed as 45 reads only 28 as a laboratory value. Every value of the reconciled field written in a
    // laboratory fragment is shown in its row with its source, so the confirmed one and each discarded one carry their own mark.
    for (const observation of field.observations) {
      const quantity=observation.numericResolution?observation.quantities?.[0]:undefined;
      const originalNumber=observation.numericDetached?observation.written.replace(/\s*[^\d\s]*\s*\/?\s*[^\d\s]*$/u,''):observation.written.match(/\d+(?:[.,]\d+)?/)?.[0]??observation.originalValue;
      const existing=quantity?row.values.find(value=>value.provenance.docId===observation.docId&&value.provenance.start+value.position===observation.offset&&value.value===originalNumber):undefined;
      if(existing&&quantity){existing.originalValue=existing.value;existing.value=numericText(quantity);existing.numericResolution=quantity;continue;}
      if (observation.role === 'correction_mention' || row.values.some(value => toNumber(value.value) === toNumber(observation.value))) continue;
      const item = visible.find(entry => entry.key === observation.sourceId && (entry.section === 'labs' || entry.section === 'blood_gas'));
      const [provenance] = item ? provenanceOf(item, state, batches) : [];
      if (!provenance) continue;
      const number = originalNumber ?? observation.value;
      row.values.push({ value: quantity?numericText(quantity):number, unit: quantity?.unit??(observation.written.slice(observation.written.indexOf(number) + number.length).trim() || null), date: null, time: null,
        ...(quantity?{originalValue:number,numericResolution:quantity}:{}),
        relative: null, reference: null, outOfRange: null, sample: null, replaced: false, provenance, position: observation.offset });
    }
    if (!row.values.some(matches)) continue;
    for (const value of row.values) if (matches(value)) value.confirmed = true; else { value.notCurrent = true; value.replaced = true; }
    row.trend = null; row.unordered = false;
  }
  const studies = studiesOf(note, state, batches);
  const demographics = demographicsOf(visible, state, batches);
  // A clause that only states age and sex ("Mujer de 53 años") is fully shown under identification, not as unclassified text.
  const unclassified = visible.filter(item => item.section === 'unassigned' && !vitalCorrections.has(item.key) && !DEMOGRAPHIC_ONLY.test(fold(item.text).trim())).map(item => byKey.get(item.key)!);
  const medMentions = medMentionsOf(visible, state, batches);
  const hpiFromChief = sections.hpi.length ? [] : sections.chief.filter(entry => CHIEF_COURSE.test(fold(entry.text)));
  const chiefFromHpi = sections.chief.length ? [] : sections.hpi.filter(entry => HPI_ARRIVAL.test(fold(entry.text).trim()) && !/[¿?]/u.test(entry.text));
  const statusOf = (count: number): SectionStatus => (count ? 'documented' : unclassified.length ? 'not_classified' : 'not_documented');
  const status = {
    identification: statusOf(demographics.age.length + demographics.sex.length),
    chief: statusOf(sections.chief.length + chiefFromHpi.length), background: statusOf(sections.background.length), allergies_meds: statusOf(sections.allergies_meds.length),
    hpi: statusOf(sections.hpi.length + hpiFromChief.length), exam: statusOf(sections.exam.length + vitals.length), tests: statusOf(labs.length + studies.length + visible.filter(item => item.section === 'labs' || item.section === 'blood_gas').length),
    evolution: statusOf(sections.evolution.length), assessment: statusOf(sections.assessment.length), plan: statusOf(sections.plan.length),
  } satisfies Record<HcSectionId, SectionStatus>;
  const hash = (value: unknown) => hashText(JSON.stringify(value));
  const sectionHashes = {
    identification: hash(demographics), chief: hash(sections.chief), background: hash(sections.background), allergies_meds: hash(sections.allergies_meds),
    hpi: hash(sections.hpi), exam: hash([sections.exam, vitals, reconciliation.weight.status, reconciliation.bp.status]), tests: hash([labs, studies]), evolution: hash(sections.evolution), assessment: hash(sections.assessment), plan: hash(sections.plan),
  } satisfies Record<HcSectionId, string>;
  return {
    schema: HC_SCHEMA, release: HC_STATUS, version: historyVersion(state),
    batches: state.docs.map((doc, index) => ({ docId: doc.id, batch: index + 1, name: doc.name, hash: hashText(doc.text), characters: doc.text.length })),
    demographics, sections, labs, studies, vitals, sectionStatus: status, sectionHashes, hpiFromChief, chiefFromHpi,
    // A laboratory discrepancy settled by an explicit later correction is shown in the value row, not as an open conflict.
    conflicts: [...hcConflicts(note, demographics, entries).filter(conflict => !((conflict.code === 'lab_value_conflict' || conflict.code === 'lab_value_undated_conflict')
      && labs.some(row => row.name === conflict.params.name && row.values.some(value => value.correction || value.confirmed)))
      // The weight discrepancy is carried by the reconciliation below (with its review), not twice.
      && !(conflict.code === 'vital_value_conflict' && conflict.params.parameter === 'weight' && reconciliation.weight.status !== 'conflicted')
      && !(conflict.code==='number_ambiguous'&&labs.some(row=>row.name===conflict.params.name&&LAB_RECON[row.key]&&reconciliation[LAB_RECON[row.key]!].calcAllowed
        &&row.values.some(value=>value.numericResolution&&value.originalValue===conflict.params.value&&conflict.docIds.includes(value.provenance.docId))))),
    // Two weights without a correction are already the material vital conflict above (with its question): not listed twice.
    ...reconciliationConflicts(reconciliation).filter(conflict => !(conflict.params.field === 'weight' && conflict.params.status === 'conflicted'
      && hcConflicts(note, demographics, entries).some(other => other.code === 'vital_value_conflict' && other.params.parameter === 'weight')))], unclassified, medMentions, reconciliation, blocking: note.blocking, note,
  };
}

function reconciliationConflicts(state: Reconciliation): Conflict[] {
  return Object.values(state).filter(field => field.needsReview).map(field => ({ field, unit: field.observations.find(observation => observation.unit)?.unit ?? null })).map(({ field, unit }) => {
    const shown = (value: string) => { const written = field.written[value] ?? value; return unit && !/\p{L}/u.test(written) ? `${written} ${unit}` : written; };
    return {
    code: 'fact_reconciliation' as const, severity: 'alert' as const, material: true,
    params: { field: field.field, status: field.status, candidate: field.candidate ? shown(field.candidate) : '',
      options: field.options.map(shown).join(' / '),
      superseded: [...new Set(field.superseded.map(observation => observation.value))].filter(value => !field.options.includes(value)).map(shown).join(' / ') },
    itemKeys: [...new Set(field.observations.map(observation => observation.sourceId))], docIds: [...new Set(field.observations.map(observation => observation.docId))],
  }; });
}

/** Sections whose content changed between two versions: only their review is invalidated. */
export function changedSections(previous: ClinicalHistory['sectionHashes'] | null, next: ClinicalHistory['sectionHashes']): HcSectionId[] {
  return HC_SECTIONS.filter(id => !previous || previous[id] !== next[id]);
}
