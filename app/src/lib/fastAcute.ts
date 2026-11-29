import { localRevisionHeaders } from './individualTransport';

export type AcuteRegimenRef = { id: string; label: string; group: string; group_label: string; drug: string; route: string | null; dose_unit: string | null };
export type AcuteCatalogRef = { source_revision: string; regimens: AcuteRegimenRef[] };

const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/, '');

/** Read-only catalogue of the already accepted acute contracts. No typed text is sent. */
export async function fetchAcuteCatalog(): Promise<AcuteCatalogRef> {
  const response = await fetch(`${base}/api/acute-medications/catalog`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...localRevisionHeaders() }, cache: 'no-store', body: '{}' });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || `Error ${response.status}`);
  return value as AcuteCatalogRef;
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const NEGATION = /(?:^|[\s,;:(])(?:sin|no|not|without|sem|ni)\s+(?:\S+\s+){0,2}$/;

// Extra names for drugs of the catalogue and clinical situations that map to a whole contract group.
const DRUG_ALIASES: Record<string, string[]> = {
  adrenalina: ['epinefrina', 'epinephrine', 'adrenaline'],
  amiodarona: ['amiodarone'],
  insulina: ['insulin'],
  protamina: ['protamine'],
  idarucizumab: ['praxbind'],
  fenitoina: ['phenytoin'],
  fosfenitoina: ['fosphenytoin'],
  valproato: ['valproate', 'valproico'],
  levetiracetam: ['keppra'],
};
const GROUP_TERMS: Record<string, string[]> = {
  anaphylaxis: ['anafilaxia', 'anafilaxis', 'anaphylaxis', 'anafilatico'],
  insulin: ['cetoacidosis', 'ketoacidosis', 'dka', 'hhs', 'hiperosmolar'],
  sodium: ['hiponatremia', 'hyponatremia'],
  status: ['estatus epileptico', 'status epilepticus', 'estatus convulsivo', 'crisis convulsiva'],
  reversal: ['reversion de anticoag', 'revertir anticoag', 'anticoagulant reversal', 'reversao de anticoag'],
};

function present(text: string, term: string): boolean {
  let from = 0;
  for (;;) {
    const at = text.indexOf(term, from);
    if (at < 0) return false;
    const before = text.slice(Math.max(0, at - 30), at);
    const boundary = (at === 0 || !/[a-z0-9]/.test(text[at - 1] ?? '')) && !/[a-z0-9]/.test(text[at + term.length] ?? '');
    if (boundary && !NEGATION.test(before)) return true;
    from = at + term.length;
  }
}

/**
 * Finds accepted acute contracts named by the text. A match only lists the contract; every confirmation and input
 * stays in the acute-medications screen. A negated name ("sin adrenalina") never matches.
 */
export function matchAcuteRegimens(query: string, regimens: AcuteRegimenRef[]): AcuteRegimenRef[] {
  const text = fold(query);
  if (!text.trim()) return [];
  const hits = new Map<string, AcuteRegimenRef>();
  for (const regimen of regimens) {
    const first = fold(regimen.drug).split(/[\s/]+/)[0] ?? '';
    const names = first.length >= 5 ? [first, ...(DRUG_ALIASES[first] ?? [])] : [];
    const groupTerms = GROUP_TERMS[regimen.group] ?? [];
    if (names.some(name => present(text, name)) || groupTerms.some(term => present(text, term))) hits.set(regimen.id, regimen);
  }
  return [...hits.values()];
}
