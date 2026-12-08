/**
 * Status of a written test text (REG-TEST-01..09, Gemini P1 regression matrix 06/12/2026).
 *
 * Literal TypeScript port of `_report_status` in clinical/scripts/clinical_note_exporter.py (HC-EXPORT-STATUS-NEG), so that
 * the free-text history and the PDF/DOCX exporter read the same wording the same way. Performance and result are read only
 * from affirmative wording; when the text cannot be attributed the status stays undetermined instead of inferring a
 * performed study or a result. A status never feeds a calculation: it is documentation for the physician's review.
 */
export type StudyStatus =
  | 'pending' | 'not_performed_pending' | 'not_performed' | 'done_report_pending' | 'done_followup_pending'
  | 'performed_followup_pending' | 'performed_reported' | 'performed_no_result' | 'no_longer_pending' | 'unresolved'
  /** Two mentions of the same study disagree (pending vs performed/result): both are kept, none is chosen. */
  | 'conflicted';

const W = String.raw`[\p{L}\p{N}_]`;
const B = `(?<!${W})`;
const E = `(?!${W})`;
const PENDING_TEXT = new RegExp(`${B}(pendientes?|pendentes?|pending|a la espera|em espera|awaiting|solicitad[oa]s?|requested)${E}`, 'iu');
const NOT_PENDING = new RegExp(`${B}(?:ya no|no|não|nao|já não|ja nao|no longer|not)\\s+(?:está\\s+|esta\\s+|está\\s+ya\\s+|é\\s+|e\\s+|is\\s+)?(?:pendientes?|pendentes?|pending)${E}`, 'giu');
const FOLLOWUP_PENDING = new RegExp(`${B}(?:control|controlo|seguimiento|seguimento|repetici[oó]n|repeti[cç][aã]o|repetir|repeat|reevaluaci[oó]n|follow-?up|revisi[oó]n)\\s+(?:posterior\\s+)?(?:pendientes?|pendentes?|pending)|(?:pendientes?|pendentes?|pending)\\s+(?:de\\s+|a\\s+)?(?:control|controlo|seguimiento|seguimento|repetici[oó]n|repeti[cç][aã]o|repetir|repeat|reevaluaci[oó]n|follow-?up|revisi[oó]n)`, 'iu');
const REPORT_WORD = '(?:informe|informar|relat[oó]rio|resultado|result|report|lectura|leitura)';
const REPORT_PENDING = new RegExp(`(?:pendientes?|pendentes?|pending)\\s+(?:de\\s+|do\\s+|the\\s+)?${REPORT_WORD}|${B}${REPORT_WORD}\\s+(?:a[uú]n\\s+|ainda\\s+|still\\s+)?(?:pendientes?|pendentes?|pending)${E}`, 'iu');
const NEGATED_DONE = new RegExp(`${B}(?:no|não|nao|not|sin|sem|por|never|nunca)\\s+(?:(?:yet|a[uú]n|ainda|se|foi|fue|ha|han|has|have|had|been|was|were|sido|is|é)\\s+){0,3}(?:realiz${W}*|efectu${W}*|efetu${W}*|hech[oa]s?|feit[oa]s?|performed|done|informad[oa]s?|reported)${E}`, 'giu');
const PERFORMED = new RegExp(`${B}(?:realizad[oa]s?|realizou-se|efectuad[oa]s?|efetuad[oa]s?|hech[oa]s?|feit[oa]s?|performed|done)${E}`, 'iu');
const RESULT_EVIDENCE = new RegExp(`${B}(?:informad[oa]s?|sin hallazgos|sem achados|no findings|hallazgos?\\s*:|achados?\\s*:|resultado\\s*:|result\\s*:|muestra|mostra|se observa|observa-se|shows)${E}|\\d+(?:[.,]\\d+)?(?:\\s*/\\s*\\d+(?:[.,]\\d+)?)?\\s*(?:mmol/l|mg/dl|g/dl|meq/l|ng/l|ng/ml|µg/l|ug/l|u/l|ui/l|%|mmhg)${E}`, 'iu');

export function studyStatus(text: string): StudyStatus | null {
  if (!text) return null;
  const negated = new RegExp(NEGATED_DONE.source, 'iu').test(text);
  const affirmative = text.replace(NEGATED_DONE, ' ');
  const result = RESULT_EVIDENCE.test(affirmative);
  const performed = result || PERFORMED.test(affirmative);
  if (new RegExp(NOT_PENDING.source, 'iu').test(text) && !PENDING_TEXT.test(text.replace(NOT_PENDING, ' '))) {
    if (negated) return performed ? 'unresolved' : 'not_performed';
    if (performed) return result ? 'performed_reported' : 'performed_no_result';
    return 'no_longer_pending';
  }
  if (!PENDING_TEXT.test(text)) return negated && !performed ? 'not_performed' : null;
  if (!performed) return negated ? 'not_performed_pending' : 'pending';
  if (negated) return 'unresolved';
  if (FOLLOWUP_PENDING.test(affirmative)) return result ? 'done_followup_pending' : 'performed_followup_pending';
  if (REPORT_PENDING.test(affirmative)) return 'done_report_pending';
  return 'unresolved';
}

/** Statuses meaning that the study has not been performed (yet) or is not documented as performed. */
export const NOT_DONE: ReadonlySet<StudyStatus> = new Set(['pending', 'not_performed_pending', 'not_performed']);
/** Statuses carrying a supplied result text. */
export const WITH_RESULT: ReadonlySet<StudyStatus> = new Set(['performed_reported', 'done_followup_pending']);

/** Labels identical to `_REPORT_STATUS_TEXT` in the exporter, plus the history-only conflict state. */
export const STUDY_STATUS_TEXT: Record<'es' | 'pt' | 'en', Record<StudyStatus, string>> = {
  es: {
    pending: 'Estado: pendiente; no consta realización ni resultado',
    done_followup_pending: 'Estado: realizada, con informe o resultado aportado; control, seguimiento o repetición posterior pendiente',
    not_performed_pending: 'Estado: no realizada; pendiente de realización; no consta resultado',
    performed_reported: 'Estado: realizada, con informe o resultado aportado; no figura como pendiente',
    performed_no_result: 'Estado: realizada; resultado no aportado en este texto; no figura como pendiente',
    not_performed: 'Estado: no realizada; no consta resultado',
    done_report_pending: 'Estado: realizada; informe o resultado pendiente',
    no_longer_pending: 'Estado: no determinado; ya no figura como pendiente y no consta realización ni resultado',
    performed_followup_pending: 'Estado: realizada; resultado no aportado en este texto; control o repetición posterior pendiente',
    unresolved: 'Estado: no determinado; el texto mezcla elementos realizados, no realizados o pendientes que no se pueden atribuir; revisar el original. No se infiere realización ni resultado',
    conflicted: 'Estado: contradictorio entre menciones de la misma prueba (pendiente frente a realizada o con resultado); se conservan todas; confirmar cuál está vigente',
  },
  pt: {
    pending: 'Estado: pendente; não consta realização nem resultado',
    done_followup_pending: 'Estado: realizado, com relatório ou resultado fornecido; controlo, seguimento ou repetição posterior pendente',
    not_performed_pending: 'Estado: não realizado; pendente de realização; não consta resultado',
    performed_reported: 'Estado: realizado, com relatório ou resultado fornecido; não consta como pendente',
    performed_no_result: 'Estado: realizado; resultado não fornecido neste texto; não consta como pendente',
    not_performed: 'Estado: não realizado; não consta resultado',
    done_report_pending: 'Estado: realizado; relatório ou resultado pendente',
    no_longer_pending: 'Estado: não determinado; já não consta como pendente e não consta realização nem resultado',
    performed_followup_pending: 'Estado: realizado; resultado não fornecido neste texto; controlo ou repetição posterior pendente',
    unresolved: 'Estado: não determinado; o texto mistura elementos realizados, não realizados ou pendentes que não é possível atribuir; rever o original. Não se infere realização nem resultado',
    conflicted: 'Estado: contraditório entre menções do mesmo exame (pendente face a realizado ou com resultado); conservam-se todas; confirmar qual está vigente',
  },
  en: {
    pending: 'Status: pending; no performed study or result recorded',
    done_followup_pending: 'Status: performed, report or result supplied; later check, follow-up or repeat pending',
    not_performed_pending: 'Status: not performed; pending; no result recorded',
    performed_reported: 'Status: performed, report or result supplied; not listed as pending',
    performed_no_result: 'Status: performed; no result supplied in this text; not listed as pending',
    not_performed: 'Status: not performed; no result recorded',
    done_report_pending: 'Status: performed; report or result pending',
    no_longer_pending: 'Status: undetermined; no longer listed as pending and no performed study or result is recorded',
    performed_followup_pending: 'Status: performed; no result supplied in this text; later follow-up or repeat pending',
    unresolved: 'Status: undetermined; the text mixes performed, not performed or pending items that cannot be attributed; check the original. No performed study or result is inferred',
    conflicted: 'Status: contradictory between mentions of the same study (pending versus performed or with a result); all are kept; confirm which one is current',
  },
};

/**
 * A clause that only states the status of the preceding test ("pendiente de realización", "informe pendiente",
 * "control pendiente", "ya no pendiente"). Folded text (lower case, no accents). It never carries a study of its own.
 */
export const STATUS_ONLY_CLAUSE = new RegExp([
  String.raw`^(?:(?:aun|ainda|still|todavia)\s+)?(?:pendientes?|pendentes?|pending)(?:\s+(?:de|do|da|of)\s+(?:realizacion|realizacao|informe|informar|relatorio|resultado|result|lectura|leitura|repeticion|repeticao|control|controlo|seguimiento|seguimento|reevaluacion|reavaliacao|valoracion))?`,
  String.raw`^(?:informe|relatorio|report|resultado|result|lectura|leitura|control|controlo|seguimiento|seguimento|repeticion|repeticao|follow-?up|repeat|reevaluacion|reavaliacao)(?:\s+posterior)?(?:\s+(?:aun|ainda|still))?\s+(?:pendientes?|pendentes?|pending)`,
  String.raw`^(?:ya no|no longer|ja nao|nao|no|not)\s+(?:esta\s+|is\s+)?(?:pendientes?|pendentes?|pending)`,
  String.raw`^(?:no|nao|not)\s+(?:(?:yet|aun|ainda)\s+)?(?:realizad[oa]|efectuad[oa]|efetuad[oa]|performed|done)`,
].map(part => `(?:${part})`).join('|') + String.raw`\s*[.;]?$`);
