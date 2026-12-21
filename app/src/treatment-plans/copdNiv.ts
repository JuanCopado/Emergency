import {clinicalNumber,numericText,type ClinicalDecimal} from '../lib/clinicalNumber';
import {parseDecimal} from '../lib/format';
/**
 * MED-EPOC-O2-VNI-GUARD-20261205 v2.2 C21 · evaluación de VNI en exacerbación de EPOC.
 * Umbrales de cada guía con su signo y unidad, sin conversión ni sustitución de «>» por «≥»:
 *  - ERS/ATS 2017 (Q1b): pH ≤7,35 y PaCO₂ >45 mmHg, con condiciones clínicas, respuesta y frecuencia respiratoria.
 *  - BTS/ICS 2016 (Rec. 25): pH <7,35 y pCO₂ >6,5 kPa, persistentes tras tratamiento médico óptimo.
 * Ninguna cifra aislada (pH <7,25, GCS <8) produce intubación automática. CLINICALLY_PENDING · runtime_allowed=false.
 */
export type NivState =
  | 'ESTADO_1_RECOMENDACION_VNI'
  | 'ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO'
  | 'ESTADO_3_CONTRAINDICACION_VNI_VIA_AEREA'
  | 'SIN_CRITERIO_GASOMETRICO_VNI'
  | 'PENDIENTE_DE_DATOS';

export type NivInput = {
  numericEntries?:Record<string,ClinicalDecimal>;
  guideline: string; // 'ers-ats' | 'bts-ics'
  ph: string;
  co2: string;
  co2Unit: string; // 'mmhg' | 'kpa'
  optimalTreatment: string; // 'yes' | 'no' (persistencia tras tratamiento médico óptimo y O₂ controlado)
  respRate: string;
  gcs: string;
  vomiting: string; // 'no' | 'yes' (vómitos incoercibles o aspiración)
  airway: string; // 'preserved' | 'uncertain' | 'lost'
  haemodynamic: string; // 'stable' | 'unstable' | 'refractory'
  arrest: string; // 'no' | 'yes' (parada o periparada respiratoria)
  nivFailure: string; // 'no' | 'yes' (deterioro o pH <7,15 persistente tras optimizar VNI)
  expertTeam: string; // 'yes' | 'no' (equipo experto y capacidad de IOT inmediata)
};

export type NivAssessment = {state: NivState; criteriaMet: boolean | null; reasons: string[]};

const decimal = (raw: string, min: number, max: number, selected?:ClinicalDecimal,unit='') => {
  if(selected&&numericText(selected)===raw)return clinicalNumber(selected,{unit,minimum:String(min),maximum:String(max)});
  const text = raw;
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const value = parseDecimal(text);
  return value !== null && value >= min && value <= max ? value : null;
};

export function copdNivAssessment(i: NivInput): NivAssessment {
  const contraindications: string[] = [];
  if (i.arrest === 'yes') contraindications.push('Parada o periparada respiratoria.');
  if (i.airway === 'lost') contraindications.push('Incapacidad real de proteger la vía aérea.');
  if (i.vomiting === 'yes') contraindications.push('Vómitos incoercibles o aspiración: riesgo concreto de aspiración.');
  if (i.haemodynamic === 'refractory') contraindications.push('Inestabilidad hemodinámica grave refractaria.');
  if (i.nivFailure === 'yes') contraindications.push('Fracaso o deterioro durante el ensayo de VNI optimizada (incluido pH <7,15 persistente).');
  if (contraindications.length) return {state: 'ESTADO_3_CONTRAINDICACION_VNI_VIA_AEREA', criteriaMet: null, reasons: contraindications};

  const pending: string[] = [];
  if (!['ers-ats', 'bts-ics'].includes(i.guideline)) pending.push('Elegir la guía de referencia (ERS/ATS 2017 o BTS/ICS 2016); sus umbrales no se mezclan.');
  const ph = decimal(i.ph, 6.5, 7.8,i.numericEntries?.ph,'');
  if (ph === null) pending.push('Falta pH arterial válido (6,50–7,80).');
  const expectedUnit = i.guideline === 'ers-ats' ? 'mmhg' : i.guideline === 'bts-ics' ? 'kpa' : '';
  if (expectedUnit && i.co2Unit !== expectedUnit) {
    pending.push(i.guideline === 'ers-ats'
      ? 'ERS/ATS expresa el umbral en mmHg (PaCO₂ >45 mmHg): introducir la PaCO₂ en mmHg; no se convierte para no desplazar el umbral.'
      : 'BTS/ICS expresa el umbral en kPa (pCO₂ >6,5 kPa): introducir la pCO₂ en kPa; no se convierte para no desplazar el umbral.');
  }
  const co2 = i.co2Unit === 'mmhg' ? decimal(i.co2, 10, 200,i.numericEntries?.co2,'mmHg') : i.co2Unit === 'kpa' ? decimal(i.co2, 1, 27,i.numericEntries?.co2,'kPa') : null;
  if (co2 === null) pending.push('Falta CO₂ arterial válido con unidad explícita.');
  const gcs = decimal(i.gcs, 3, 15,i.numericEntries?.gcs,'');
  if (gcs === null || !Number.isInteger(gcs)) pending.push('Falta GCS entero (3–15).');
  if (decimal(i.respRate, 1, 80,i.numericEntries?.respRate,'breaths/min') === null) pending.push('Falta frecuencia respiratoria válida.');
  if (!['no', 'yes'].includes(i.vomiting)) pending.push('Aclarar vómitos o aspiración.');
  if (!['preserved', 'uncertain', 'lost'].includes(i.airway)) pending.push('Aclarar la protección de la vía aérea.');
  if (!['stable', 'unstable', 'refractory'].includes(i.haemodynamic)) pending.push('Aclarar la situación hemodinámica.');
  if (!['no', 'yes'].includes(i.arrest)) pending.push('Aclarar parada o periparada respiratoria.');
  if (!['no', 'yes'].includes(i.nivFailure)) pending.push('Aclarar si existe un ensayo de VNI fallido.');
  if (pending.length || ph === null || co2 === null || gcs === null) return {state: 'PENDIENTE_DE_DATOS', criteriaMet: null, reasons: pending};

  let criteriaMet: boolean;
  if (i.guideline === 'ers-ats') criteriaMet = ph <= 7.35 && co2 > 45;
  else {
    criteriaMet = ph < 7.35 && co2 > 6.5;
    if (criteriaMet && i.optimalTreatment !== 'yes') {
      return {state: 'PENDIENTE_DE_DATOS', criteriaMet, reasons: ['BTS/ICS exige que la acidosis hipercápnica persista tras tratamiento médico óptimo y O₂ controlado (SpO₂ 88–92 %): confirmarlo antes de recomendar VNI.']};
    }
  }

  const highRisk: string[] = [];
  if (ph < 7.25) highRisk.push('pH <7,25: alto riesgo de fracaso de VNI. No ordena intubación automática; ensayo vigilado de VNI frente a IOT en UCRI/UCI con capacidad de intubación inmediata.');
  if (gcs < 8) highRisk.push('GCS <8: no es por sí solo contraindicación absoluta ni orden de intubación. Valorar de inmediato protección real de la vía aérea, secreciones, vómitos, evolución y estabilidad.');
  if (i.airway === 'uncertain') highRisk.push('Protección de la vía aérea dudosa: valoración médica antes de cualquier VNI.');
  if (i.haemodynamic === 'unstable') highRisk.push('Inestabilidad hemodinámica no refractaria: valoración médica y entorno monitorizado.');
  if (highRisk.length) {
    if (i.expertTeam !== 'yes') highRisk.push('Sin equipo experto ni capacidad de IOT inmediata confirmados: solicitarlos o trasladar; no iniciar un ensayo de VNI fuera de ese entorno.');
    return {state: 'ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO', criteriaMet, reasons: highRisk};
  }
  if (criteriaMet) {
    return {state: 'ESTADO_1_RECOMENDACION_VNI', criteriaMet, reasons: [i.guideline === 'ers-ats'
      ? 'ERS/ATS 2017: pH ≤7,35 y PaCO₂ >45 mmHg; valorar condiciones clínicas, respuesta al tratamiento y frecuencia respiratoria.'
      : 'BTS/ICS 2016: pH <7,35 y pCO₂ >6,5 kPa persistentes tras tratamiento médico óptimo.']};
  }
  return {state: 'SIN_CRITERIO_GASOMETRICO_VNI', criteriaMet, reasons: ['La gasometría no cumple el umbral de la guía elegida: no se recomienda VNI de forma automática. Mantener vigilancia, repetir gasometría y valorar clínicamente si hay disnea grave.']};
}
