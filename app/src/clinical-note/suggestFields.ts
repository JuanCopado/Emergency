/**
 * Optional, deterministic, local suggestions for text WITHOUT headings.
 *
 * Splits only the sections that have no heading and proposes a destination by
 * explicit lexical cues. Never rewrites text (concatenating every `raw` still
 * reproduces the original), never applies anything by itself (suggested
 * sections start excluded and flagged `inferred`) and leaves a fragment
 * unassigned when cues are absent or point to different apartados.
 * No model, no network, no clinical interpretation.
 */
import { fold, type SectionField, type WorkspaceSection } from './textStructuring';

type Cued = Exclude<SectionField, 'unassigned'>;

const CUES: Record<Cued, RegExp[]> = {
  allergies: [/\balerg(?:ia|ias|ico|ica|icos|icas)\b/, /\bnkda\b/, /\ballerg/, /\bsin alergias\b/],
  meds: [/\ben tratamiento con\b/, /\b(?:medicacion|tratamiento|terapeutica) habitual\b/, /\btoma habitual\b/, /\bhabitualmente (?:toma|recibe)\b/, /\bhome medications?\b/, /\bmedicacao habitual\b/],
  pmh: [/\bantecedentes?\b/, /\b(?:hta|dm2|dm1|epoc|asma|iam|ictus|dislipemia|cardiopatia isquemica)\b/, /\b(?:ex)?fumador/, /\bhipertens/, /\bdiabet/, /\bintervenid[oa]\b/, /\bpmh\b/],
  chief: [/\b(?:acude|consulta|viene|ingresa|derivad[oa]) por\b/, /\bmotivo de consulta\b/, /\bpresents? with\b/, /\bchief complaint\b/],
  hpi: [/\bdesde hace\b/, /\bhace \d+ (?:dias?|horas?|semanas?|meses)\b/, /\bsintomas\b/, /\brefiere\b/, /\bcomenzo\b/, /\bhistory of present illness\b/],
  exam: [/\b(?:ta|fc|fr|spo2|sato2|temp)\s*[:=]?\s*\d/, /\bauscultacion\b/, /\babdomen (?:blando|depresible)\b/, /\bglasgow\b/, /\bconsciente y orientad/, /\bbien perfundid/, /\bexploracion\b/],
  tests: [/\b(?:hb|hemoglobina|leucocitos|pcr|procalcitonina|creatinina|urea|troponina|dimero d|glucemia|lactato|inr)\s*[:=]?\s*\d/, /\banalitica\b/, /\bradiografia\b/, /\brx\b/, /\becg\b/, /\becografia\b/, /\btac\b/],
  problems: [/\bsospecha de\b/, /\bcompatible con\b/, /\bimpresion diagnostica\b/, /\bjuicio clinico\b/],
  plan: [/\bse (?:pauta|inicia|solicita|decide|indica|ajusta)\b/, /\bsolicito\b/, /\balta (?:a|con)\b/, /\bingreso en\b/, /\breevaluar\b/, /\breevaluacion\b/, /\bderivar\b/, /\bcontrol en\b/],
  evolution: [/^\s*(?:\d{1,2}[:h]\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)(?:\s|:|-)/],
};

/** Returns the single apartado the fragment points to, or null when absent or ambiguous. */
export function classifyFragment(fragment: string): Cued | null {
  const text = fold(fragment);
  if (!text) return null;
  const hits = (Object.entries(CUES) as [Cued, RegExp[]][])
    .map(([field, patterns]) => [field, patterns.filter(pattern => pattern.test(text)).length] as const)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const [best, second] = hits;
  if (!best) return null;
  if (second && best[1] === second[1]) return null;
  return best[0];
}

type Piece = { raw: string; field: SectionField };

/** Splits headless sections into fragments with suggested destinations; headed sections are untouched. */
export function suggestFields(sections: WorkspaceSection[]): WorkspaceSection[] {
  const out: Piece[][] = [];
  const result: WorkspaceSection[] = [];
  for (const section of sections) {
    if (section.field !== 'unassigned' || section.heading !== null) { result.push(section); out.push([]); continue; }
    const pieces: Piece[] = [];
    for (const raw of section.raw.split(/(?<=\n)|(?<=[.;]\s)/)) {
      const field: SectionField = classifyFragment(raw) ?? 'unassigned';
      const last = pieces[pieces.length - 1];
      if (last && last.field === field) last.raw += raw; else pieces.push({ raw, field });
    }
    // Whitespace-only fragments follow the previous piece so no stray empty sections appear.
    const merged: Piece[] = [];
    for (const piece of pieces) {
      const previous = merged[merged.length - 1];
      if (previous && !piece.raw.trim()) previous.raw += piece.raw; else merged.push(piece);
    }
    for (const piece of merged) {
      const body = piece.raw.trim();
      const inferred = piece.field !== 'unassigned';
      result.push({
        id: '', field: piece.field, heading: null, raw: piece.raw, proposed: body, body,
        include: !inferred && body.length > 0 ? section.include : false, applied: false, inferred,
      });
    }
  }
  return result.map((section, index) => ({ ...section, id: `s${index}` }));
}
