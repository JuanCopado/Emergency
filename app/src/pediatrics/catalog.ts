import { checkedCalculation } from './calculationGuard';
import { clinicalNumber, numericTransport, type NumericEntry } from '../lib/clinicalNumber';
import i18n from '../i18n';
import { localRevisionHeaders } from '../lib/individualTransport';
import { parseFiniteDecimal } from '../lib/format';
import type { PediatricReport } from './PediatricExport';
import generated from '../data/generatedPediatricOutpatient.json';

export type Value = string | number | boolean | null | Value[] | { [key: string]: Value };
export type Fields = { [key: string]: Value };
export type Gate = { field: string; message?: string; equals?: boolean; drug?: string; categories?: string[]; minimum?: number; maximum?: number };
export type Regimen = Fields & {
  id: string; drug_id: string; drug: string; diagnosis: string; route: string; weight_basis: string;
  required_patient_flags?: Gate[]; excluded_patient_flags?: Gate[];
  minimum_patient_values?: Gate[]; maximum_patient_values?: Gate[];
};
type Catalog = {
  reference_decisions: { id: string; commit: string; source_revision: string; count: number; changed_after_review: string[] }[];
  source_revision: string; status: string; regimens: Regimen[];
  drugs: { id: string; name: string; components: string[] }[];
  condition_rules: Gate[];
  inventory: { regimens: number; drug_groups: number; diagnoses: number };
};
export const pediatricCatalog = generated as unknown as Catalog;
export const findRegimen = (id: string) => pediatricCatalog.regimens.find((r) => r.id === id);
export const regimensForDrug = (id: string) => pediatricCatalog.regimens.filter((r) => r.drug_id === id);

export type Safety = { prescription_status: string; alerts: { code?: string; severity: string; message: string; action: string }[] };
export type Calculation = { blocked: boolean; export_report?: PediatricReport; result?: Fields; safety: Safety };

export async function calculatePediatric(body: Fields, signal?: AbortSignal): Promise<Calculation> {
  const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/, '');
  const response = await fetch(`${base}/api/pediatric-outpatient/calculate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...localRevisionHeaders() }, cache: 'no-store',
    body: JSON.stringify({ ...body, source_revision: pediatricCatalog.source_revision }), signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo calcular la pauta');
  const original = typeof body.regimen_id === 'string' ? findRegimen(body.regimen_id) : undefined;
  const profile = body.patient && typeof body.patient === 'object' && !Array.isArray(body.patient)
    ? body.patient.mrsa_profile : undefined;
  return checkedCalculation(result, original && displayedRegimen(original, typeof profile === 'string' ? profile : undefined));
}

export function displayedRegimen(regimen: Regimen, profile?: string): Regimen {
  const { alternative_profile: alternative, ...base } = regimen;
  if (profile === 'rch-2026' && alternative && typeof alternative === 'object' && !Array.isArray(alternative)) {
    return { ...base, ...alternative };
  }
  return base;
}

export function calculationBody(
  regimen: Regimen, patient: Fields, values: Record<string, string>,
  labels: { dose: string; duration: string; volume: string; concentration: string; confirmProduct: string },
  entries: Record<string,NumericEntry> = {},
): Fields {
  const body: Fields = { regimen_id: regimen.id, patient };
  if (regimen.id === 'tmp-smx-mrsa-skin') {
    body.patient = { ...patient, mrsa_profile: values.mrsa_profile ?? 'queensland' };
  }
  for (const [field, label] of [
    ['selected_dose_per_kg', labels.dose], ['selected_duration_days', labels.duration], ['selected_volume_ml', labels.volume],
  ] as const) {
    if (values[field]?.trim()) body[field] = numericPayload(entries[field]??values[field],label,false,field==='selected_dose_per_kg'?'mg/kg':field==='selected_duration_days'?'days':'mL');
  }
  if (values.concentration?.trim()) {
    if (values.product_verified !== 'yes') throw new Error(labels.confirmProduct);
    body.product = {
      concentration_mg_per_ml: numericPayload(entries.concentration??values.concentration, labels.concentration,false,'mg/mL'),
      external_concentration_verified: values.external_verified === 'yes',
    };
  }
  return body;
}

export function numericInput(text: NumericEntry, label: string, allowZero = false, unit?:string): number {
  const n = typeof text==='object'?(unit===undefined?null:clinicalNumber(text,{unit})):parseFiniteDecimal(text);
  if (n === null || (allowZero ? n < 0 : n <= 0)) {
    throw new Error(i18n.t(allowZero ? '{{label}}: introduce un número finito mayor o igual que cero.' : '{{label}}: introduce un número finito mayor que cero.', {ns:'clinicalUi',keySeparator:false,nsSeparator:false,label}));
  }
  return n;
}

/** Keep the representation at the HTTP boundary; the server repeats validation. */
export function numericPayload(value:NumericEntry,label:string,allowZero:boolean,unit:string,weight=false):Fields {
  numericInput(value,label,allowZero,unit);
  const entry=numericTransport(value,{unit,minimum:weight?'1':'0',exclusiveMinimum:!weight&&!allowZero,...(weight?{maximum:'180'}:{})});
  if(!entry)throw new Error(label);
  return entry as unknown as Fields;
}
