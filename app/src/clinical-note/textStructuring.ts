/**
 * Deterministic, local, lossless structuring of a clinician's own free text.
 *
 * The only operation is to split text at headings the clinician already wrote
 * ("Antecedentes:", "Exploración", "Plan:" ...) in es/pt/en. Nothing is added,
 * translated, inferred or rewritten: every character of the original stays in
 * exactly one section's `raw`, so the original can always be reconstructed.
 * No clinical interpretation, no network, no model.
 */
export type NoteField = 'chief' | 'hpi' | 'pmh' | 'meds' | 'allergies' | 'exam' | 'problems' | 'plan';
export type SectionField = NoteField | 'tests' | 'evolution' | 'unassigned';
export type FinalNoteField = Exclude<SectionField, 'unassigned'>;
export type FinalNoteValues = Record<FinalNoteField, string>;

export const NOTE_FIELDS: readonly NoteField[] = ['chief', 'hpi', 'pmh', 'meds', 'allergies', 'exam', 'problems', 'plan'];
export const SECTION_FIELDS: readonly SectionField[] = [...NOTE_FIELDS, 'tests', 'evolution', 'unassigned'];

export type WorkspaceSection = {
  id: string;
  field: SectionField;
  /** Heading exactly as the clinician wrote it (null when there was none). */
  heading: string | null;
  /** Exact original substring. Concatenating every `raw` reproduces the original. */
  raw: string;
  /** Body as detected; never changes after structuring. */
  proposed: string;
  /** Body the clinician may edit before building the final document. */
  body: string;
  include: boolean;
  applied: boolean;
  /** Destination proposed by suggestFields (rules, not the clinician); cleared as soon as the clinician decides. */
  inferred?: boolean;
  /** Evolution suggested from a matching event in the current pasted source. */
  sourceObservation?: true;
};

const ALIASES: Record<Exclude<SectionField, 'unassigned'>, string[]> = {
  chief: ['motivo de consulta', 'motivo', 'mc', 'motivo da consulta', 'reason for visit', 'reason for consultation',
    'chief complaint', 'cc', 'queixa principal', 'queja principal', 'motivo de ingreso'],
  hpi: ['enfermedad actual', 'historia de la enfermedad actual', 'historia actual', 'anamnesis', 'hea', 'hpi',
    'history of present illness', 'historia da doenca atual', 'historia da doenca actual', 'doenca atual',
    'doenca actual', 'presenting complaint'],
  pmh: ['antecedentes', 'antecedentes personales', 'antecedentes medicos', 'antecedentes personales y familiares',
    'ap', 'past medical history', 'pmh', 'medical history', 'antecedentes pessoais', 'historia medica'],
  meds: ['tratamiento habitual', 'medicacion habitual', 'medicacion', 'medicacion domiciliaria', 'home medications',
    'medications', 'medicacao habitual', 'terapeutica habitual', 'medicacao'],
  allergies: ['alergias', 'alergias medicamentosas', 'allergies', 'alergias conocidas', 'alergias medicamentosas conocidas'],
  exam: ['exploracion', 'exploracion fisica', 'examen fisico', 'ef', 'exame objetivo', 'exame objectivo',
    'physical examination', 'physical exam', 'examination', 'exam', 'on examination', 'exame fisico'],
  tests: ['pruebas complementarias', 'pruebas', 'analitica', 'analitica y pruebas', 'resultados',
    'exploraciones complementarias', 'investigations', 'results', 'labs', 'laboratory', 'meios complementares',
    'exames complementares', 'mcdt', 'analises'],
  problems: ['juicio clinico', 'diagnostico', 'diagnosticos', 'impresion diagnostica', 'orientacion diagnostica',
    'problemas', 'lista de problemas', 'assessment', 'impression', 'diagnosis', 'problem list', 'avaliacao',
    'impressao diagnostica'],
  plan: ['plan', 'plan terapeutico', 'tratamiento', 'plan de tratamiento', 'treatment', 'treatment plan',
    'tratamento', 'plano', 'plano terapeutico', 'conducta', '计划'],
  evolution: ['evolucion', 'evolucion clinica', 'course', 'clinical course', 'hospital course', 'evolucao', 'progress', '病程'],
};

/** Case- and accent-insensitive comparison key. Used for matching only. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const LOOKUP = new Map<string, SectionField>(
  (Object.entries(ALIASES) as [SectionField, string[]][]).flatMap(([field, names]) => names.map(name => [fold(name), field] as const)),
);

/** Linear suffix scan; preserves all ECMAScript whitespace, not just ASCII/NBSP. */
function trimHeadingEnd(text: string, punctuation: string): string {
  let end = text.length;
  while (end > 0) {
    const character = text.charAt(end - 1);
    if (!punctuation.includes(character) && !/\s/u.test(character)) break;
    end -= 1;
  }
  return text.slice(0, end);
}

type Heading = { field: SectionField; label: string; rest: string };

function detectHeading(line: string): Heading | null {
  const noEol = line.replace(/\r?\n$/, '');
  const stripped = noEol.replace(/^[\s#*_>\-•·\d.)(]*/u, '');
  const colon = stripped.search(/[:：]/);
  if (colon > 0 && colon <= 60) {
    const field = LOOKUP.get(fold(trimHeadingEnd(stripped.slice(0, colon), '*_')));
    if (field) return { field, label: stripped.slice(0, colon + 1), rest: stripped.slice(colon + 1).replace(/^[*_\s]+/u, '') };
  }
  const whole = fold(trimHeadingEnd(stripped, '*_:：.-–—'));
  const field = whole ? LOOKUP.get(whole) : undefined;
  return field ? { field, label: stripped.trim(), rest: '' } : null;
}

/** Splits the clinician's text at the headings they wrote. Returns [] for blank input. */
export function structureText(original: string): WorkspaceSection[] {
  if (!original.trim()) return [];
  type Acc = { field: SectionField; heading: string | null; raw: string; parts: string[] };
  const done: Acc[] = [];
  let current: Acc | null = null;
  let carried = '';
  const flush = () => {
    if (!current) return;
    if (current.field === 'unassigned' && !current.raw.trim()) carried += current.raw;
    else { current.raw = carried + current.raw; carried = ''; done.push(current); }
    current = null;
  };
  for (const line of original.split(/(?<=\n)/)) {
    const heading = detectHeading(line);
    if (heading) {
      flush();
      const eol = /\r?\n$/.exec(line)?.[0] ?? '';
      current = { field: heading.field, heading: heading.label, raw: line, parts: [heading.rest + eol] };
    } else if (current) {
      current.raw += line;
      current.parts.push(line);
    } else {
      current = { field: 'unassigned', heading: null, raw: line, parts: [line] };
    }
  }
  flush();
  return done.map((section, index) => {
    const body = section.parts.join('').trim();
    return {
      id: `s${index}`, field: section.field, heading: section.heading, raw: section.raw,
      proposed: body, body, include: body.length > 0, applied: false,
    };
  });
}

export function isNoteField(field: SectionField): field is NoteField {
  return (NOTE_FIELDS as readonly string[]).includes(field);
}

/** Final document from the sections the clinician kept. Labels come from the interface language. */
export function assembleDocument(sections: WorkspaceSection[], labels: Record<SectionField, string>): string {
  return sections
    .filter(section => section.include && section.body.trim())
    .map(section => (section.field === 'unassigned' ? section.body.trim() : `${labels[section.field]}\n${section.body.trim()}`))
    .join('\n\n');
}

/** Adds text to a note field without ever overwriting or duplicating what is already there. */
export function appendToField(current: string, addition: string): { value: string; changed: boolean } {
  const text = addition.trim();
  if (!text) return { value: current, changed: false };
  // Only complete consecutive lines establish that this exact block is present.
  // A substring can reverse context ("asma" inside "sin asma") or change a number.
  const existing = current.split(/\r?\n/);
  const incoming = text.split(/\r?\n/);
  const alreadyPresent = existing.some((_, start) =>
    incoming.every((line, offset) => existing[start + offset] === line),
  );
  if (alreadyPresent) return { value: current, changed: false };
  return { value: current.trim() ? `${current.trimEnd()}\n${text}` : text, changed: true };
}

export type ApplicationPlan = {
  next: Record<NoteField, string>;
  appliedIds: string[];
  alreadyPresentIds: string[];
  noTargetIds: string[];
};

/** Pure preview of "apply to the note": which sections reach which field. Never overwrites. */
export function planApplication(sections: WorkspaceSection[], current: Record<NoteField, string>): ApplicationPlan {
  const plan: ApplicationPlan = { next: { ...current }, appliedIds: [], alreadyPresentIds: [], noTargetIds: [] };
  for (const section of sections) {
    if (!section.include || !section.body.trim()) continue;
    if (!isNoteField(section.field)) { plan.noTargetIds.push(section.id); continue; }
    const result = appendToField(plan.next[section.field], section.body);
    plan.next[section.field] = result.value;
    (result.changed ? plan.appliedIds : plan.alreadyPresentIds).push(section.id);
  }
  return plan;
}

export type FinalReplacePlan<K extends FinalNoteField = NoteField> = {
  next: Record<K, string>;
  changed: K[];
  /** Sections for which this caller supplies no destination. */
  ignored: number;
  ignoredFields: SectionField[];
  /** Explicitly empty headings whose existing note content is preserved. */
  emptyFields: K[];
  /** Plan and course require an explicit destination while a structured plan is active. */
  blockedFields: K[];
};

export type FinalReplaceUndo<K extends FinalNoteField = NoteField> = Partial<Record<K, { before: string; applied: string }>>;

export type WorkspaceUndo = { action: 'proposal' | 'final'; fields: FinalReplaceUndo<FinalNoteField> };

export function snapshotWorkspaceFields(before: Partial<FinalNoteValues>, applied: Partial<FinalNoteValues>, changed: readonly FinalNoteField[]): WorkspaceUndo['fields'] {
  return Object.fromEntries(changed.map(field => [field, { before: before[field] ?? '', applied: applied[field] ?? '' }]));
}

/** Undo only our own replacement. Later edits, including an intentional deletion, take precedence. */
export function planFinalUndo<K extends FinalNoteField>(snapshot: FinalReplaceUndo<K>, current: Record<K, string>) {
  const next = { ...current };
  const restored: K[] = [];
  const preserved: K[] = [];
  for (const field of Object.keys(current) as K[]) {
    const previous = snapshot[field];
    if (!previous) continue;
    if (current[field] !== previous.applied) { preserved.push(field); continue; }
    if (current[field] === previous.before) continue;
    next[field] = previous.before;
    restored.push(field);
  }
  return { next, restored, preserved };
}

/**
 * Plan for «use the final text in the note»: the reviewed final document is the source of truth for every note field
 * it contains. Fields the document does not mention are left untouched; nothing is erased.
 */
export function planFinalReplace<K extends FinalNoteField>(
  finalText: string,
  current: Record<K, string>,
  labels?: Partial<Record<SectionField, string>>,
  options: { planLocked?: boolean } = {},
): FinalReplacePlan<K> {
  const grouped = new Map<K, string[]>();
  const ignoredFields = new Set<SectionField>();
  const emptyHeadings = new Set<K>();
  const blockedFields: K[] = [];
  const hasDestination = (field: SectionField): field is K => field !== 'unassigned' && Object.hasOwn(current, field);
  let ignored = 0;
  for (const section of structureFinalText(finalText, labels)) {
    const body = section.body.trim();
    if (!body) {
      if (section.heading && hasDestination(section.field) && (current[section.field].trim() || (section.field === 'plan' && options.planLocked))) emptyHeadings.add(section.field);
      continue;
    }
    if (!hasDestination(section.field)) { ignored += 1; ignoredFields.add(section.field); continue; }
    grouped.set(section.field, [...(grouped.get(section.field) ?? []), body]);
  }
  const next = { ...current };
  const changed: K[] = [];
  for (const [field, parts] of grouped) {
    const value = parts.join('\n');
    if ((field === 'plan' || field === 'evolution') && options.planLocked && value !== current[field]) { blockedFields.push(field); continue; }
    if (value !== current[field]) { next[field] = value; changed.push(field); }
  }
  return { next, changed, ignored, ignoredFields: [...ignoredFields], emptyFields: [...emptyHeadings].filter(field => !grouped.has(field)), blockedFields };
}

export function structureFinalText(text: string, labels?: Partial<Record<SectionField, string>>): WorkspaceSection[] {
  return structureText(labels ? canonicalizeHeadings(text, labels) : text);
}

const CANONICAL_HEADING: Partial<Record<SectionField, string>> = {
  chief: 'Motivo de consulta', hpi: 'Enfermedad actual', pmh: 'Antecedentes', meds: 'Medicación habitual',
  allergies: 'Alergias', exam: 'Exploración', problems: 'Problemas', plan: 'Plan',
  tests: 'Pruebas complementarias', evolution: 'Evolución',
};

/** The document the interface assembled uses the interface-language labels: map those heading lines to headings the parser knows. */
function canonicalizeHeadings(text: string, labels: Partial<Record<SectionField, string>>): string {
  const byLabel = new Map<string, string>();
  for (const [field, label] of Object.entries(labels) as [SectionField, string | undefined][]) {
    const canonical = CANONICAL_HEADING[field];
    if (label && canonical) byLabel.set(fold(label), canonical);
  }
  return text.split(/(?<=\n)/).map(line => {
    const bare = line.replace(/\r?\n$/, '');
    const canonical = byLabel.get(fold(bare));
    return canonical ? `${canonical}:${line.slice(bare.length)}` : line;
  }).join('');
}
