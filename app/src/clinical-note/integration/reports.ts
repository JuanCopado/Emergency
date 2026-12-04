/**
 * Reports and exports of the integrated note. Pure and local: each line is a clinician-visible item exactly as
 * extracted or corrected; nothing is generated. Empty sections are listed as "not documented", never as normal.
 */
import { appendToField, type NoteField } from '../textStructuring';
import { noteTextReport, type FinalDocumentCollections } from '../finalDocument';
import type { ReportItem } from '../types';
import { isHistorySection, type Section } from './terms';
import type { IntegratedNote, IntegrationState, Item } from './engine';
import type { LiveConflict, LiveReview } from './liveReview';

export type ReportKind = 'emergency' | 'evolution' | 'discharge' | 'transfer';
export const REPORT_KINDS: readonly ReportKind[] = ['emergency', 'evolution', 'discharge', 'transfer'];

export type ReportLabels = {
  title: Record<ReportKind, string>;
  sections: Record<Section, string>;
  groups: { history: string; episode: string; prior: string; unassigned: string };
  notDocumented: string;
  /** Used instead of `notDocumented` when text exists that could not be classified (absence is then NOT claimed). */
  notClassified?: string;
  pending?: string;
  discrepancy?: string;
  addendum?: string;
  source?: string;
};

const TESTS: Section[] = ['labs', 'blood_gas', 'ecg', 'radiology', 'ultrasound', 'other_tests'];
const ORDER: Record<ReportKind, Section[]> = {
  emergency: ['chief', 'pmh', 'pmh_family', 'pmh_surgical', 'habits', 'baseline', 'allergies', 'meds', 'hpi', 'vitals', 'exam', ...TESTS,
    'diagnoses', 'treatments_given', 'evolution', 'assessment', 'plan'],
  evolution: ['evolution', 'vitals', 'exam', ...TESTS, 'treatments_given', 'assessment', 'plan'],
  discharge: ['chief', 'hpi', 'pmh', 'allergies', 'meds', 'exam', ...TESTS, 'diagnoses', 'treatments_given', 'evolution', 'assessment', 'plan'],
  transfer: ['chief', 'hpi', 'pmh', 'allergies', 'meds', 'vitals', 'exam', ...TESTS, 'diagnoses', 'treatments_given', 'evolution', 'plan'],
};
/** Sections whose absence is worth stating for each report. */
const EXPECTED: Record<ReportKind, Section[]> = {
  emergency: ['chief', 'allergies', 'meds', 'hpi', 'vitals', 'exam', 'diagnoses', 'plan'],
  evolution: ['evolution', 'vitals', 'plan'],
  discharge: ['chief', 'hpi', 'allergies', 'meds', 'diagnoses', 'plan'],
  transfer: ['chief', 'hpi', 'allergies', 'meds', 'vitals', 'diagnoses', 'plan'],
};

const bullet = (item: Item) => `- ${item.text.trim().replace(/\n+/g, ' ')}`;

function conflictText(conflict: LiveConflict, review: LiveReview,
  labels: Pick<ReportLabels, 'discrepancy' | 'addendum' | 'source' | 'pending'> & { prior?: string }): string {
  const pending = conflict.itemKeys.some(key => !review.items[key]?.reviewed);
  const head = [pending ? labels.pending ?? 'Pendiente de revisión' : null,
    labels.discrepancy ?? 'Discrepancia sin resolver', conflict.name, conflict.date, conflict.time].filter(Boolean).join(' · ');
  const lines = conflict.points.flatMap(point => {
    const value = [point.value, point.unit].filter(Boolean).join(' ');
    const context = [value, point.scope === 'prior' ? labels.prior ?? 'Informe previo' : '', conflict.kind === 'clinical' ? point.date : null,
      conflict.kind === 'clinical' ? point.time : null].filter(Boolean);
    if (!point.sources.length) return [`- ${[...context, point.literal].join(' · ')}`];
    return point.sources.map(source => `- ${[...context, `${labels.source ?? 'Fuente'} ${source.number}`].join(' · ')} — ${source.literal}`);
  });
  const addenda = conflict.itemKeys.flatMap(key => review.items[key]?.addenda ?? []);
  return [head, ...lines, ...addenda.map(entry => `${labels.addendum ?? 'Adenda'}: ${entry.text}`)].join('\n');
}

export type BuiltReport = { text: string; missing: Section[]; itemKeys: string[] };

export function buildReport(kind: ReportKind, note: IntegratedNote, labels: ReportLabels, state?: IntegrationState, options: { reviewedOnly?: boolean } = {}): BuiltReport {
  const order = ORDER[kind];
  const itemKeys: string[] = [];
  const review = note.liveReview;
  const conflicts = (review?.conflicts ?? []).filter(conflict => !options.reviewedOnly || conflict.itemKeys.every(key => review?.items[key]?.reviewed));
  const groupedKeys = new Set(review?.conflicts.flatMap(conflict => conflict.itemKeys));
  const reportItems = options.reviewedOnly ? note.items.filter(item => review?.items[item.key]?.reviewed) : note.items;
  const block = (items: Item[], section: Section) => {
    const own = items.filter(item => item.section === section && item.text.trim() && !groupedKeys.has(item.key));
    if (!own.length) return '';
    itemKeys.push(...own.map(item => item.key));
    return `${labels.sections[section]}\n${own.map(item =>
      review && !review.items[item.key]?.reviewed ? `- [${labels.pending ?? 'Pendiente de revisión'}] ${item.text.trim().replace(/\n+/g, ' ')}` : bullet(item),
    ).join('\n')}`;
  };
  const history = reportItems.filter(item => isHistorySection(item.section));
  const episode = reportItems.filter(item => !isHistorySection(item.section) && item.scope === 'current');
  const prior = reportItems.filter(item => !isHistorySection(item.section) && item.scope === 'prior');
  const parts: string[] = [labels.title[kind]];

  const historyBlocks = order.filter(isHistorySection).map(section => block(history, section)).filter(Boolean);
  if (review) for (const conflict of conflicts.filter(conflict => conflict.kind === 'clinical' && order.includes(conflict.section))) {
    itemKeys.push(...conflict.itemKeys);
    historyBlocks.push(`${labels.sections[conflict.section]}\n${conflictText(conflict, review, { ...labels, prior: labels.groups.prior })}`);
  }
  if (historyBlocks.length) parts.push(`${labels.groups.history}\n\n${historyBlocks.join('\n\n')}`);
  const episodeBlocks = order.filter(section => !isHistorySection(section)).flatMap(section => {
    const ordinary = block(episode, section);
    const conflicting = review ? conflicts.filter(conflict => conflict.kind === 'result' && conflict.section === section).map(conflict => {
      itemKeys.push(...conflict.itemKeys);
      return conflictText(conflict, review, labels);
    }) : [];
    return [ordinary, ...conflicting].filter(Boolean);
  });
  const loose = block(episode, 'unassigned');
  if (loose && kind !== 'evolution') episodeBlocks.push(`${labels.groups.unassigned}\n${loose.split('\n').slice(1).join('\n')}`);
  if (episodeBlocks.length) parts.push(`${labels.groups.episode}\n\n${episodeBlocks.join('\n\n')}`);

  // Earlier reports stay apart from the current episode, one block per source document.
  const docIds = [...new Set(prior.map(item => item.docId))];
  const priorBlocks = docIds.map(docId => {
    const doc = state?.docs.find(candidate => candidate.id === docId);
    const own = prior.filter(item => item.docId === docId);
    const sections = order.filter(section => !isHistorySection(section)).map(section => block(own, section)).filter(Boolean);
    return sections.length ? `${doc?.name ?? docId}${doc?.docDate ? ` · ${doc.docDate}` : ''}\n${sections.join('\n')}` : '';
  }).filter(Boolean);
  if (priorBlocks.length) parts.push(`${labels.groups.prior}\n\n${priorBlocks.join('\n\n')}`);

  const present = new Set([...reportItems.filter(item => item.text.trim()).map(item => item.section), ...conflicts.map(conflict => conflict.section)]);
  const missing = EXPECTED[kind].filter(section => !present.has(section));
  const unclassified = note.items.filter(item => item.section === 'unassigned' && item.text.trim()).length;
  const heading = unclassified > 0 && labels.notClassified ? labels.notClassified.replace('{{count}}', String(unclassified)) : labels.notDocumented;
  if (missing.length) parts.push(`${heading}: ${missing.map(section => labels.sections[section]).join(', ')}`);
  return { text: parts.join('\n\n'), missing, itemKeys: [...new Set(itemKeys)] };
}

/** Traceable JSON of the integrated note. Source text is omitted by default (it may contain identifiers). */
export function buildJson(state: IntegrationState, note: IntegratedNote, options: { includeSourceText?: boolean } = {}): string {
  const body = {
    schema: 'emergency.integrated-note.v1',
    clinical_status: 'CLINICALLY_PENDING',
    generated_locally: true,
    disclaimer: 'Extractive draft for clinician review; not a validated clinical document.',
    reference_date: note.referenceDate,
    documents: state.docs.map(doc => ({
      id: doc.id, name: doc.name, kind: doc.kind, scope: doc.scope, date: doc.docDate, scanned_without_text: doc.scanned, pages: doc.pages,
      characters: doc.text.length, ...(options.includeSourceText ? { text: doc.text } : {}),
    })),
    items: note.items.map(item => ({
      key: item.key, section: item.section, scope: item.scope, text: item.text, original: item.raw, edited: item.edited, manual: item.manual,
      section_inferred: item.guessed, negated: item.negated, date: item.date,
      facts: item.facts.map(fact => ({ name: fact.name, value: fact.value, unit: fact.unit, ...(note.liveReview ? { time: fact.time, date: fact.date } : {}) })),
      medication: item.med, allergy: item.allergy,
      sources: item.sources.map(source => ({ document: source.docId, start: source.start, end: source.end })),
    })),
    flags: note.flags.map(flag => ({ code: flag.code, severity: flag.severity, items: flag.itemKeys, documents: flag.docIds, acknowledged: flag.acknowledged })),
    medication_reconciliation: note.meds,
    laboratory_series: note.series,
    not_documented: note.missing,
    corrections_without_source: note.orphans,
    ...(note.liveReview ? { live_review: {
      items: Object.fromEntries(Object.entries(note.liveReview.items).map(([key, item]) => [key, { reviewed: item.reviewed, locked: item.locked }])),
      conflicts: note.liveReview.conflicts,
      addenda: state.liveAddenda ?? [],
    } } : {}),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

const FIELD_OF: Partial<Record<Section, NoteField>> = {
  chief: 'chief', hpi: 'hpi', pmh: 'pmh', pmh_family: 'pmh', pmh_surgical: 'pmh', habits: 'pmh', baseline: 'pmh',
  allergies: 'allergies', meds: 'meds', vitals: 'exam', exam: 'exam', diagnoses: 'problems', assessment: 'problems', plan: 'plan',
};

type Bucket = keyof FinalDocumentCollections['reports'];
const TEST_BUCKET: Partial<Record<Section, Bucket>> = {
  labs: 'laboratory', blood_gas: 'blood_gas', ecg: 'ecg', radiology: 'imaging', ultrasound: 'imaging', other_tests: 'other',
};
type CollectionRow =
  | { bucket: Bucket; item: ReportItem }
  | { bucket: 'timeline'; item: FinalDocumentCollections['timeline'][number] };
export type IntegrationCollectionSnapshot = Record<string, CollectionRow>;

const sourceOf = (row: CollectionRow) => row.bucket === 'timeline' ? row.item.source : row.item.source_reference;

// Compare only records created by the integration action. A response from the backend
// may reorder properties. Array order and every field added by another writer matter.
function sameRow(left: CollectionRow, right: CollectionRow) {
  const keys = [...new Set([...Object.keys(left.item), ...Object.keys(right.item)])].sort();
  return left.bucket === right.bucket && JSON.stringify(left.item, keys) === JSON.stringify(right.item, keys);
}

/** Refresh the last explicit transfer, leaving all other reports, events and subsequent independent edits alone. */
export function reconcileIntegratedCollections(
  current: FinalDocumentCollections, previous: IntegrationCollectionSnapshot, desired: IntegrationCollectionSnapshot,
) {
  const remaining = new Map(Object.entries(desired));
  const applied: string[] = [];
  const alreadyPresent: string[] = [];
  const protectedKeys: string[] = [];
  const snapshot: IntegrationCollectionSnapshot = {};
  const next: FinalDocumentCollections = { reports: { ...current.reports }, timeline: [] };
  const add = (row: CollectionRow) => {
    if (row.bucket === 'timeline') next.timeline.push(row.item);
    else next.reports[row.bucket].push(row.item);
  };
  const prefix = 'integration:';
  let changed = false;
  let removed = 0;
  let updated = 0;
  const affected = new Set<'tests' | 'evolution'>();
  const visit = (row: CollectionRow) => {
    const ref = sourceOf(row);
    if (!ref?.startsWith(prefix)) { add(row); return; }
    const key = ref.slice(prefix.length);
    const original = previous[key];
    const wanted = remaining.get(key);
    if (original && sameRow(original, row)) {
      if (!wanted) {
        affected.add(row.bucket === 'timeline' ? 'evolution' : 'tests');
        changed = true; removed++; return;
      }
      snapshot[key] = wanted;
      if (sameRow(wanted, row)) { alreadyPresent.push(key); add(row); }
      else {
        affected.add(row.bucket === 'timeline' ? 'evolution' : 'tests');
        affected.add(wanted.bucket === 'timeline' ? 'evolution' : 'tests');
        applied.push(key); changed = true; updated++; add(wanted);
      }
    } else {
      add(row);
      if (wanted) protectedKeys.push(key);
      if (original) snapshot[key] = original;
    }
    remaining.delete(key);
  };
  const buckets = Object.keys(next.reports) as Bucket[];
  for (const bucket of buckets) next.reports[bucket] = [];
  for (const bucket of buckets) for (const item of current.reports[bucket]) visit({ bucket, item });
  for (const item of current.timeline) visit({ bucket: 'timeline', item });
  for (const [key, row] of remaining) {
    if (previous[key]) { protectedKeys.push(key); snapshot[key] = previous[key]; continue; }
    applied.push(key); snapshot[key] = row; changed = true; add(row);
  }
  return { next: changed ? next : current, changed, removed, updated, affected, snapshot, applied, alreadyPresent, protectedKeys };
}

/** Which items reach which structured note field. Never overwrites, never duplicates, current episode and history only. */
export function planFieldApplication(note: IntegratedNote, current: Record<NoteField, string>, sectionLabels: Record<Section, string>,
  options: { reviewedOnly?: boolean; conflictLabel?: string; addendumLabel?: string; sourceLabel?: string } = {}) {
  const next = { ...current };
  const collections: IntegrationCollectionSnapshot = {};
  const replaced = new Set(note.replaced.map(entry => entry.itemKey));
  const applied: string[] = []; const alreadyPresent: string[] = []; const noTarget: string[] = [];
  const prefixed: Section[] = ['pmh_family', 'pmh_surgical', 'habits', 'baseline', 'vitals', 'assessment'];
  const review = note.liveReview;
  const reviewedOnly = options.reviewedOnly === true || review !== undefined;
  const groupedKeys = new Set(review?.conflicts.filter(conflict => conflict.kind === 'result').flatMap(conflict => conflict.itemKeys));
  if (review) for (const conflict of review.conflicts) {
    if (conflict.kind !== 'result') continue;
    if (!conflict.itemKeys.every(key => review.items[key]?.reviewed)) continue;
    const key = `live-conflict:${conflict.id}`;
    const text = conflictText(conflict, review, { discrepancy: options.conflictLabel, addendum: options.addendumLabel, source: options.sourceLabel });
    collections[key] = { bucket: conflict.section === 'blood_gas' ? 'blood_gas' : 'laboratory',
      item: noteTextReport(text, `integration:${key}`, 'external_record', false) };
  }
  for (const item of note.items) {
    if (!item.text.trim()) continue;
    if (reviewedOnly && !review?.items[item.key]?.reviewed) { noTarget.push(item.key); continue; }
    if (groupedKeys.has(item.key)) continue;
    const bucket = TEST_BUCKET[item.section];
    if (item.scope === 'current' && !item.superseded && !replaced.has(item.key) && (bucket || item.section === 'evolution')) {
      const source = `integration:${item.key}`;
      const body = item.text.trim();
      collections[item.key] = bucket
        ? { bucket, item: noteTextReport(body, source, item.manual ? 'clinician_entry' : 'external_record', false) }
        : { bucket: 'timeline', item: { event: body, source, time_label: '' } };
      continue;
    }
    const field = FIELD_OF[item.section];
    const usable = isHistorySection(item.section) || item.scope === 'current';
    if (!field || !usable) { noTarget.push(item.key); continue; }
    if (item.section === 'meds' && item.med && item.med.status !== 'habitual' && item.med.status !== 'unclear' && item.med.status !== 'suspended') { noTarget.push(item.key); continue; }
    const line = prefixed.includes(item.section) ? `${sectionLabels[item.section]}: ${item.text.trim()}` : item.text.trim();
    const result = appendToField(next[field], line);
    next[field] = result.value;
    (result.changed ? applied : alreadyPresent).push(item.key);
  }
  return { next, applied, alreadyPresent, noTarget, collections };
}
