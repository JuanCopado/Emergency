import {NUMERIC_TOKEN_PATTERN,parseMatchedDecimal} from '../../lib/format';
import {separateMeasurementsInPlace} from '../../lib/closedMeasurements';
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

/** «72 , 5 años», «72'5 años» or «72 coma 5 años»: the 5 is not an age. A plain list («box 4, 80 años») still states one. */
export function isSplitAge(folded: string, match: RegExpMatchArray, group = 1): boolean {
  const at = (match.index ?? 0) + match[0].lastIndexOf(match[group] ?? '');
  return /(?:\d(?:\s+[.,]\s*|\s*['\u2019\u2018`\u00b7\u066b\u066c/]\s*)|\ufffd\s*)$/u.test(separateMeasurementsInPlace(folded).slice(0, at));
}

export function identityOf(text: string): Identity {
  const folded = fold(text);
  const male = /\b(varon|hombre|masculino|male|homem)\b/.test(folded);
  const female = /\b(mujer|femenino|female|femenina|mulher)\b/.test(folded);
  const age = new RegExp(String.raw`\b(${NUMERIC_TOKEN_PATTERN})\s*(?:anos|years?|y/o)\b|\bedad\s*[:=]?\s*(${NUMERIC_TOKEN_PATTERN})(?![\d.,])`).exec(folded);
  const ageGroup=age?.[1]===undefined?2:1;
  const ageValue=age&&!isSplitAge(folded,age,ageGroup)?parseMatchedDecimal(folded,age,ageGroup):null;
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
    sex: male === female ? null : male ? 'M' : 'F', age: ageValue!==null&&Number.isInteger(ageValue)?ageValue:null, birth,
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
  // Same name and nothing but the name to tell people apart: differing ages mean it cannot be shown to be one person.
  const strongA = a.numbers.length > 0 || a.aliases.length > 0 || a.birth !== null; const strongB = b.numbers.length > 0 || b.aliases.length > 0 || b.birth !== null;
  if (sameName && !strongA && !strongB && a.age !== null && b.age !== null && a.age !== b.age) unverified.push('homonym');
  return { incompatible: [...new Set(incompatible)], unverified: [...new Set(unverified)] };
}

export type DocIdentityInput = { id: string; text: string; docDate: string | null; /** Text read by OCR: its identifiers are never trusted without confirmation. */ ocr?: boolean };
export type Quarantine = { docId: string; reasons: string[]; level: 'incompatible' | 'unverified' };
export type IdentityVerdict = {
  quarantined: Quarantine[]; withoutIdentity: string[]; identifiedCount: number;
  /** The document the clinician declared as the episode patient, when it is valid. Never chosen by the engine. */
  reference: string | null;
  /** Conflicting identities and no episode patient declared: nothing is promoted by majority or by import order. */
  needsReference: boolean;
};

/**
 * Identity is anchored on the document the CLINICIAN declared as the episode patient (`anchorId`). The engine never picks a
 * reference by majority or by import order:
 *  - with an anchor, every identified document that is incompatible with it, or that needs confirmation, is quarantined;
 *  - without an anchor, every document that takes part in an incompatible or unverified pair is quarantined (all sides)
 *    and `needsReference` is raised until the clinician chooses the episode patient or confirms documents one by one;
 *  - an OCR document is always quarantined for confirmation (its identifiers may be misread);
 *  - documents with no identifier at all are not judged (nothing to compare) and are reported apart.
 */
export function judgeIdentities(docs: DocIdentityInput[], anchorId: string | null = null): IdentityVerdict {
  const entries = docs.filter(doc => doc.text.trim()).map(doc => ({ doc, identity: identityOf(doc.text) }));
  const identified = entries.filter(entry => hasIdentity(entry.identity));
  const withoutIdentity = entries.filter(entry => !hasIdentity(entry.identity)).map(entry => entry.doc.id);
  const quarantined = new Map<string, Quarantine>();
  const add = (docId: string, reasons: string[], level: Quarantine['level']) => {
    const known = quarantined.get(docId);
    quarantined.set(docId, { docId, reasons: [...new Set([...(known?.reasons ?? []), ...reasons])], level: known?.level === 'incompatible' || level === 'incompatible' ? 'incompatible' : 'unverified' });
  };
  const anchor = anchorId ? identified.find(entry => entry.doc.id === anchorId) ?? null : null;
  let needsReference = false;
  if (anchor) {
    for (const entry of identified) {
      if (entry === anchor) continue;
      const comparison = compareIdentity(anchor.identity, entry.identity, anchor.doc.docDate, entry.doc.docDate);
      if (comparison.incompatible.length) add(entry.doc.id, comparison.incompatible, 'incompatible');
      else if (comparison.unverified.length) add(entry.doc.id, comparison.unverified, 'unverified');
    }
  } else {
    for (let i = 0; i < identified.length; i += 1) for (let j = i + 1; j < identified.length; j += 1) {
      const a = identified[i]!; const b = identified[j]!;
      const comparison = compareIdentity(a.identity, b.identity, a.doc.docDate, b.doc.docDate);
      const reasons = [...comparison.incompatible, ...comparison.unverified];
      if (!reasons.length) continue;
      const level = comparison.incompatible.length ? 'incompatible' : 'unverified';
      add(a.doc.id, reasons, level); add(b.doc.id, reasons, level);
      needsReference = true;
    }
  }
  for (const entry of entries) if (entry.doc.ocr) add(entry.doc.id, ['ocr'], 'unverified');
  return { quarantined: [...quarantined.values()], withoutIdentity, identifiedCount: identified.length, reference: anchor?.doc.id ?? null, needsReference };
}
