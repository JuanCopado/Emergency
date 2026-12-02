/**
 * Reports and exports of the integrated note. Pure and local: each line is a clinician-visible item exactly as
 * extracted or corrected; nothing is generated. Empty sections are listed as "not documented", never as normal.
 */
import { appendToField, type NoteField } from '../textStructuring';
import { isHistorySection, type Section } from './terms';
import type { IntegratedNote, IntegrationState, Item } from './engine';

export type ReportKind = 'emergency' | 'evolution' | 'discharge' | 'transfer';
export const REPORT_KINDS: readonly ReportKind[] = ['emergency', 'evolution', 'discharge', 'transfer'];

export type ReportLabels = {
  title: Record<ReportKind, string>;
  sections: Record<Section, string>;
  groups: { history: string; episode: string; prior: string; unassigned: string };
  notDocumented: string;
  /** Used instead of `notDocumented` when text exists that could not be classified (absence is then NOT claimed). */
  notClassified?: string;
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

export type BuiltReport = { text: string; missing: Section[]; itemKeys: string[] };

export function buildReport(kind: ReportKind, note: IntegratedNote, labels: ReportLabels, state?: IntegrationState): BuiltReport {
  const order = ORDER[kind];
  const itemKeys: string[] = [];
  const block = (items: Item[], section: Section) => {
    const own = items.filter(item => item.section === section && item.text.trim());
    if (!own.length) return '';
    itemKeys.push(...own.map(item => item.key));
    return `${labels.sections[section]}\n${own.map(bullet).join('\n')}`;
  };
  const history = note.items.filter(item => isHistorySection(item.section));
  const episode = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'current');
  const prior = note.items.filter(item => !isHistorySection(item.section) && item.scope === 'prior');
  const parts: string[] = [labels.title[kind]];

  const historyBlocks = order.filter(isHistorySection).map(section => block(history, section)).filter(Boolean);
  if (historyBlocks.length) parts.push(`${labels.groups.history}\n\n${historyBlocks.join('\n\n')}`);
  const episodeBlocks = order.filter(section => !isHistorySection(section)).map(section => block(episode, section)).filter(Boolean);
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

  const present = new Set(note.items.filter(item => item.text.trim()).map(item => item.section));
  const missing = EXPECTED[kind].filter(section => !present.has(section));
  const unclassified = note.items.filter(item => item.section === 'unassigned' && item.text.trim()).length;
  const heading = unclassified > 0 && labels.notClassified ? labels.notClassified.replace('{{count}}', String(unclassified)) : labels.notDocumented;
  if (missing.length) parts.push(`${heading}: ${missing.map(section => labels.sections[section]).join(', ')}`);
  return { text: parts.join('\n\n'), missing, itemKeys };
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
      facts: item.facts.map(fact => ({ name: fact.name, value: fact.value, unit: fact.unit })),
      medication: item.med, allergy: item.allergy,
      sources: item.sources.map(source => ({ document: source.docId, start: source.start, end: source.end })),
    })),
    flags: note.flags.map(flag => ({ code: flag.code, severity: flag.severity, items: flag.itemKeys, documents: flag.docIds, acknowledged: flag.acknowledged })),
    medication_reconciliation: note.meds,
    laboratory_series: note.series,
    not_documented: note.missing,
    corrections_without_source: note.orphans,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

const FIELD_OF: Partial<Record<Section, NoteField>> = {
  chief: 'chief', hpi: 'hpi', pmh: 'pmh', pmh_family: 'pmh', pmh_surgical: 'pmh', habits: 'pmh', baseline: 'pmh',
  allergies: 'allergies', meds: 'meds', vitals: 'exam', exam: 'exam', diagnoses: 'problems', assessment: 'problems', plan: 'plan',
};

/** Which items reach which structured note field. Never overwrites, never duplicates, current episode and history only. */
export function planFieldApplication(note: IntegratedNote, current: Record<NoteField, string>, sectionLabels: Record<Section, string>) {
  const next = { ...current };
  const applied: string[] = []; const alreadyPresent: string[] = []; const noTarget: string[] = [];
  const prefixed: Section[] = ['pmh_family', 'pmh_surgical', 'habits', 'baseline', 'vitals', 'assessment'];
  for (const item of note.items) {
    if (!item.text.trim()) continue;
    const field = FIELD_OF[item.section];
    const usable = isHistorySection(item.section) || item.scope === 'current';
    if (!field || !usable) { noTarget.push(item.key); continue; }
    if (item.section === 'meds' && item.med && item.med.status !== 'habitual' && item.med.status !== 'unclear' && item.med.status !== 'suspended') { noTarget.push(item.key); continue; }
    const line = prefixed.includes(item.section) ? `${sectionLabels[item.section]}: ${item.text.trim()}` : item.text.trim();
    const result = appendToField(next[field], line);
    next[field] = result.value;
    (result.changed ? applied : alreadyPresent).push(item.key);
  }
  return { next, applied, alreadyPresent, noTarget };
}
