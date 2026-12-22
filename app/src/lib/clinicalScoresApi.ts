import { clinicalNumber, decimalBoundary, type ClinicalDecimal, type NumericEntry } from './clinicalNumber';
import { parseFiniteDecimal } from './format';
import { localRevisionHeaders } from './individualTransport';

export type ScoreField = { key: string; label: string; type: 'number' | 'choice'; unit?: string | null; minimum?: number | null; maximum?: number | null; integer?: boolean; optional?: boolean; nonzero?: boolean; options?: { value: string | number | boolean; label: string }[] };
export type ScoreEntry = { id: string; name: string; use: string; measures: string; execution_note?: string; source_url: string; fields: ScoreField[] };
export type ScoreCatalog = { revision: string; scores: ScoreEntry[] };
export type ScoreCalculation = { numeric_provenance?:Record<string,ClinicalDecimal>; score_id: string; revision: string; result: Record<string, unknown>; clinical_status: string };

const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/, '');

export type AnswerSource = 'score' | 'formula';
const prefix = (source: AnswerSource) => (source === 'formula' ? 'formulas/' : '');

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${base}/api/clinical-scores/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...localRevisionHeaders() }, body: JSON.stringify(body), signal, cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data as T;
}

export const fetchScoreCatalog = (source: AnswerSource = 'score', signal?: AbortSignal) => post<ScoreCatalog>(`${prefix(source)}catalog`, {}, signal);
export const calculateScore = (scoreId: string, revision: string, values: Record<string, string | number | boolean | ClinicalDecimal>, signal?: AbortSignal, source: AnswerSource = 'score') =>
  post<ScoreCalculation>(`${prefix(source)}calculate`, { score_id: scoreId, revision, values }, signal);

/** The same validation the full score screen applies; an invalid field is never sent to the engine. */
export function scoreInputs(fields: ScoreField[], values: Record<string, string>, numericEntry?: (field:string,raw:string,unit:string)=>NumericEntry): { inputs: Record<string, string | number | boolean>; missing: string[]; invalid: string[] } {
  const inputs: Record<string, string | number | boolean> = {};
  const missing: string[] = [];
  const invalid: string[] = [];
  for (const field of fields) {
    const entry = values[field.key] ?? '';
    if (!entry) { if (!field.optional) missing.push(field.key); continue; }
    if (field.type === 'choice') {
      const option = field.options?.find(o => JSON.stringify(o.value) === entry);
      if (!option) { invalid.push(field.key); continue; }
      inputs[field.key] = option.value;
      continue;
    }
    const raw = entry;
    const n = numericEntry?clinicalNumber(numericEntry(field.key,raw,field.unit??''),{unit:field.unit??'',integer:field.integer,...(field.minimum!=null?{minimum:decimalBoundary(field.minimum)}:{}),...(field.maximum!=null?{maximum:decimalBoundary(field.maximum)}:{})}):parseFiniteDecimal(raw, field.integer);
    if (n === null || (field.integer && !Number.isInteger(n)) || (field.minimum != null && n < field.minimum) || (field.maximum != null && n > field.maximum) || (field.nonzero && n === 0)) { invalid.push(field.key); continue; }
    inputs[field.key] = n;
  }
  return { inputs, missing, invalid };
}
