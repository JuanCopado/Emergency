/**
 * Identity cross-check between the documents of one episode. Identifiers are compared locally and are NEVER shown or
 * stored: only the reason of a mismatch ("identifier", "birth", "name", "sex", "age") leaves this module.
 * A document that cannot belong to the same patient is kept OUT of the integrated note until the clinician decides.
 */
import { fold } from '../textStructuring';

export type Identity = {
  sex: 'M' | 'F' | null; age: number | null; birth: string | null;
  numbers: string[]; aliases: string[]; names: string[];
};

const DATE = '(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{4})';
const NUMBER_RE = /\b(?:nhc|mrn|sns|nif|dni|nie|cip|nhs|processo|utente|historia clinica)\b(?:\s*n?\.?\s*[oº°]\.?)?\s*[:#-]?\s*([a-z]{0,3}\d{3,})/g;
const ALIAS_RE = /\bsint-[a-z0-9]+(?:-[a-z0-9]+)*/g;
const BIRTH_RE = new RegExp(`(?:\\bnac(?:\\.|imiento|ido)?|\\bnasc(?:\\.|imento|ido)?|fecha de nacimiento|data de nascimento|\\bdob\\b|\\bborn\\b)\\s*[:.]?\\s*${DATE}`, 'g');
const LABELLED_NAME_RE = /\b(?:paciente|nombre|nome|name|utente|doente)\s*[:：]\s*([^\n\-–(:]{3,60})/giu;
const UPPER = '[A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ\'’-]{1,}';
const UPPER_NAME_RE = new RegExp(`(?:^|[-–:]\\s*)(${UPPER}(?:,?\\s+${UPPER}){1,4})\\s*(?=[-–(,]?\\s*(?:\\(|utente|nhc|nac\\b|nasc\\b|n\\.))`, 'gu');

function isoDate(raw: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (iso) return raw;
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(raw);
  return m ? `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}` : null;
}
const nameTokens = (raw: string): string[] =>
  fold(raw).replace(/[^\p{L} ]/gu, ' ').split(/\s+/).filter(token => token.length >= 2 && !['de', 'da', 'do', 'del', 'dos', 'das', 'la', 'el'].includes(token)).sort();

export function identityOf(text: string): Identity {
  const folded = fold(text);
  const male = /\b(varon|hombre|masculino|male|homem)\b/.test(folded);
  const female = /\b(mujer|femenino|female|femenina|mulher)\b/.test(folded);
  const age = /\b(\d{1,3})\s*(?:anos|years?|y\/o)\b|\bedad\s*[:=]?\s*(\d{1,3})\b/.exec(folded);
  const numbers = [...new Set([...folded.matchAll(NUMBER_RE)].map(match => (match[1] ?? '').toUpperCase()))];
  const aliases = [...new Set([...folded.matchAll(ALIAS_RE)].map(match => match[0].toUpperCase()))];
  const birth = [...folded.matchAll(BIRTH_RE)].map(match => isoDate(match[1] ?? '')).find(Boolean) ?? null;
  const names = new Set<string>();
  for (const match of text.matchAll(LABELLED_NAME_RE)) {
    const candidate = (match[1] ?? '').trim();
    if (candidate && !/^sint-/i.test(candidate)) names.add(nameTokens(candidate).join(' '));
  }
  for (const match of text.matchAll(UPPER_NAME_RE)) {
    const candidate = match[1] ?? '';
    if (!/^(?:documento|datos|laboratorio|informe|nota|alta)\b/i.test(candidate) && nameTokens(candidate).length >= 2) names.add(nameTokens(candidate).join(' '));
  }
  return {
    sex: male === female ? null : male ? 'M' : 'F', age: age ? Number(age[1] ?? age[2]) : null, birth,
    numbers, aliases, names: [...names].filter(Boolean),
  };
}

export const hasIdentity = (identity: Identity): boolean =>
  identity.numbers.length > 0 || identity.aliases.length > 0 || identity.names.length > 0 || identity.birth !== null;

const overlap = (a: string[], b: string[]) => a.some(item => b.includes(item));
function nameSimilarity(a: string, b: string): number {
  const x = new Set(a.split(' ')); const y = new Set(b.split(' '));
  const common = [...x].filter(token => y.has(token)).length;
  return common / Math.max(x.size, y.size, 1);
}
const bestNameSimilarity = (a: string[], b: string[]) => Math.max(0, ...a.flatMap(x => b.map(y => nameSimilarity(x, y))));

export type Comparison = { incompatible: string[]; unverified: string[] };
export function compareIdentity(a: Identity, b: Identity, dateA: string | null, dateB: string | null): Comparison {
  const incompatible: string[] = []; const unverified: string[] = [];
  if (a.sex && b.sex && a.sex !== b.sex) incompatible.push('sex');
  if (a.numbers.length && b.numbers.length && !overlap(a.numbers, b.numbers)) incompatible.push('identifier');
  if (a.aliases.length && b.aliases.length && !overlap(a.aliases, b.aliases)) incompatible.push('identifier');
  if (a.birth && b.birth && a.birth !== b.birth) incompatible.push('birth');
  if (a.names.length && b.names.length && bestNameSimilarity(a.names, b.names) < 0.5) incompatible.push('name');
  if (a.age !== null && b.age !== null && !(a.birth && b.birth)) {
    const gap = dateA && dateB ? Math.round((Date.parse(dateB) - Date.parse(dateA)) / 3.15576e10) : 0;
    if (Math.abs(b.age - a.age - gap) > (dateA && dateB ? 1 : 2)) unverified.push('age');
  }
  // Same name but the identifiers that would tell two people apart are present on one side only.
  const sameName = a.names.length > 0 && b.names.length > 0 && bestNameSimilarity(a.names, b.names) >= 0.8;
  const comparable = (a.numbers.length && b.numbers.length) || (a.birth && b.birth) || (a.aliases.length && b.aliases.length);
  if (sameName && !comparable && (a.numbers.length || b.numbers.length || a.birth || b.birth)) unverified.push('homonym');
  return { incompatible: [...new Set(incompatible)], unverified: [...new Set(unverified)] };
}

export type DocIdentityInput = { id: string; text: string; docDate: string | null };
export type Quarantine = { docId: string; reasons: string[]; level: 'incompatible' | 'unverified' };

/**
 * The reference group is the largest set of mutually compatible documents (ties: the earliest added). Any document with
 * an identity that is incompatible with it - or that needs confirmation - is quarantined. Documents with no identity at
 * all are not judged (nothing to compare) and are reported separately.
 */
export function judgeIdentities(docs: DocIdentityInput[]): { quarantined: Quarantine[]; withoutIdentity: string[]; reference: string | null } {
  const entries = docs.filter(doc => doc.text.trim()).map(doc => ({ doc, identity: identityOf(doc.text) }));
  const identified = entries.filter(entry => hasIdentity(entry.identity));
  if (identified.length < 2) return { quarantined: [], withoutIdentity: entries.filter(entry => !hasIdentity(entry.identity)).map(entry => entry.doc.id), reference: identified[0]?.doc.id ?? null };
  let best: { reference: (typeof identified)[number]; members: typeof identified } | null = null;
  for (const candidate of identified) {
    const members = identified.filter(other => other === candidate || compareIdentity(candidate.identity, other.identity, candidate.doc.docDate, other.doc.docDate).incompatible.length === 0);
    if (!best || members.length > best.members.length) best = { reference: candidate, members };
  }
  const reference = best!.reference;
  const quarantined: Quarantine[] = [];
  for (const entry of identified) {
    if (entry === reference) continue;
    const comparison = compareIdentity(reference.identity, entry.identity, reference.doc.docDate, entry.doc.docDate);
    if (comparison.incompatible.length) quarantined.push({ docId: entry.doc.id, reasons: comparison.incompatible, level: 'incompatible' });
    else if (comparison.unverified.length) quarantined.push({ docId: entry.doc.id, reasons: comparison.unverified, level: 'unverified' });
  }
  return { quarantined, withoutIdentity: entries.filter(entry => !hasIdentity(entry.identity)).map(entry => entry.doc.id), reference: reference.doc.id };
}
