/**
 * F4 (decisión del propietario 10/12/2026): completar edad y sexo VACÍOS de la nota solo desde demografía explícita,
 * única y no contradictoria del texto del episodio, con la cita literal y su procedencia visibles.
 * Nunca sobrescribe, nunca infiere (la demografía del motor solo reconoce palabras de sexo y edades escritas) y no
 * completa nada si hay valores discordantes, si el fragmento está escrito con duda o si procede de antecedentes familiares.
 */
import { isWrittenAgeUnclear, phraseAround } from '../factReconciliation';
import { findDemographics, type IntegratedNote, type IntegrationState } from './engine';

/** A clause and every text that follows one of its colons: «Motivo: tos.\nEdad: 15 años» is read as «Edad: 15 años»
 *  (label kept with its value) and as «15 años», so a labelled value inside another section is still seen. */
function clauseReadings(clause: string): string[] {
  const readings = [clause];
  for (let at = clause.indexOf(':'); at !== -1; at = clause.indexOf(':', at + 1)) readings.push(clause.slice(at + 1).trim());
  return readings;
}

// Read qualifiers and alternatives as vetoes only. They never supply a value to fill.
export function demographicDoubts(clause: string): Set<'age' | 'sex'> {
  const blocked = new Set<'age' | 'sex'>();
  const lead = findDemographics(clause);
  const uncertain = /^(?:(?:no|não|nao|sin|sem)\s+(?:confirmad[oa]|confirmar|confirmação)|unconfirmed|uncertain|dudos[oa]|duvidos[oa])\b/iu;
  for (const match of clause.matchAll(/\b(edad|idade|age|sexo|sex)\b\s*[:(]?\s*/giu)) {
    if (uncertain.test(clause.slice(match.index! + match[0].length))) blocked.add(/^(?:sexo|sex)$/iu.test(match[1]!) ? 'sex' : 'age');
  }
  if (!lead) return blocked;
  const tail = clause.slice(lead.leadEnd);
  if (uncertain.test(tail.replace(/^[\s(,]*/u,''))) {
    if (lead.age) blocked.add('age');
    if (lead.sex) blocked.add('sex');
  }
  for (const part of tail.split(/\b(?:o|u|ou|or|y|e|and)\b|\//iu).slice(1)) {
    const next = part.trim();
    const other = findDemographics(next);
    const age = other?.age ?? (lead.age ? findDemographics('edad '+next.replace(/^(?:de|com)\s+/iu,''))?.age : null);
    if (age && lead.age && age.value !== lead.age.value) blocked.add('age');
    if (other?.sex && lead.sex && other.sex.value !== lead.sex.value) blocked.add('sex');
  }
  return blocked;
}

/** Every explicit age/sex written at the start of any sentence or clause of the current documents, or right after a
 *  colon: only to detect a discordant value that the item-level demographics (start of a fragment) would not see.
 *  Never used to fill. Qualifiers and alternatives are collected as vetoes (Codex C46/C47). */
function writtenValues(state: IntegrationState, note: IntegratedNote): { ages: Set<number>; sexes: Set<string>; doubtful: Set<'age' | 'sex'> } {
  const ages = new Set<number>(); const sexes = new Set<string>();
  const doubtful = new Set<'age' | 'sex'>();
  for (const doc of [...state.docs, ...note.items.filter(item => item.edited).map(item => ({scope:item.scope,text:item.text}))]) {
    if (doc.scope !== 'current') continue;
    // Check the complete sentence as well: a trailing qualifier can follow a comma.
    for (const sentence of doc.text.split(/[.;\n]/u)) demographicDoubts(sentence.trim()).forEach(field => doubtful.add(field));
    for (const clause of doc.text.split(/(?<=[.;\n])\s*|,\s*/u)) {
      for (const reading of clauseReadings(clause)) {
        demographicDoubts(reading).forEach(field => doubtful.add(field));
        const found = findDemographics(reading);
        if (found?.age) ages.add(found.age.value);
        if (found?.sex) sexes.add(found.sex.value);
      }
    }
  }
  return { ages, sexes, doubtful };
}

export type DemographicProvenance<V> = { value: V; quote: string; source: string };
export type DemographicFill = {
  age: DemographicProvenance<number> | null;
  sex: DemographicProvenance<'male' | 'female'> | null;
  /** The original phrase of the age offered, for the clinician to read before accepting it; it is not stored. */
  agePhrase?: string;
  /** Fields with two or more different explicit values: left empty, shown as a conflict. */
  conflicts: ('age' | 'sex')[];
};
export type CurrentDemographics = { age: string; ageUnit: 'years' | 'months'; sex: string };

type Candidate<V> = { value: V; quote: string; source: string };

export function demographicFill(note: IntegratedNote, state: IntegrationState, current: CurrentDemographics): DemographicFill {
  const ages: Candidate<number>[] = [];
  const sexes: Candidate<'male' | 'female'>[] = [];
  let unclearAge = false, agePhrase = '';
  for (const item of note.items) {
    if (!item.demographics || item.edited || item.scope !== 'current' || item.superseded || item.resolved || item.uncertain || item.negated) continue;
    const doc = state.docs.find(candidate => candidate.id === item.docId);
    const source = doc?.name ?? item.docId;
    const quoteOf = (start: number, end: number) => (doc?.text.slice(start, end) ?? '').trim();
    const { age, sex } = item.demographics;
    if (age && doc && isWrittenAgeUnclear(doc.text, age.start, age.end)) unclearAge = true;
    if (age && doc) agePhrase ||= phraseAround(doc.text, age.start);
    if (age) ages.push({ value: age.value, quote: quoteOf(age.start, age.end) || age.raw, source });
    if (sex) sexes.push({ value: sex.value, quote: quoteOf(sex.start, sex.end) || sex.raw, source });
  }
  const conflicts: DemographicFill['conflicts'] = [];
  const written = writtenValues(state, note);
  if (unclearAge) written.doubtful.add('age');
  const unique = <V>(field: 'age' | 'sex', list: Candidate<V>[]): Candidate<V> | null => {
    const values = new Set<unknown>([...list.map(entry => entry.value), ...(field === 'age' ? written.ages : written.sexes)]);
    if (written.doubtful.has(field) || values.size > 1) { conflicts.push(field); return null; }
    return list[0] ?? null;
  };
  const age = unique('age', ages);
  const sex = unique('sex', sexes);
  const offered = !current.age.trim() && age && Number.isFinite(age.value) && age.value >= 0 && age.value <= 130 ? age : null;
  return {
    age: offered,
    ...(offered && agePhrase ? { agePhrase } : {}),
    sex: (current.sex === 'unknown' || !current.sex) && sex ? sex : null,
    conflicts,
  };
}

export type StoredDemographicProvenance = { age: DemographicProvenance<number> | null; sex: DemographicProvenance<'male' | 'female'> | null };

/** Payload part: a provenance entry travels only while the note still holds exactly the completed value; once the
 *  clinician edits age or sex by hand, the quote no longer describes it and is dropped. */
export function demographicsProvenanceFor(stored: StoredDemographicProvenance | null, ageYears: number | null, sex: string):
  { demographics_provenance?: StoredDemographicProvenance } {
  const age = stored?.age && ageYears !== null && ageYears === stored.age.value ? stored.age : null;
  const sexEntry = stored?.sex && sex === stored.sex.value ? stored.sex : null;
  return age || sexEntry ? { demographics_provenance: { age, sex: sexEntry } } : {};
}
