import sources from './adultPlanSources.json';

export type AdultValue = string | number | boolean | null | AdultValue[] | { [key: string]: AdultValue };
export type AdultObject = { [key: string]: AdultValue };
export type AdultSource = {
  key: string; title: string; profileId: string; profileVersion: string;
  source: { path: string; sha256: string; revision: string };
  runtimeAllowed: false; admissionStatus: string; clinicalStatus: string;
  requiredInputs: string[]; treatment: AdultObject; contraindications: AdultValue;
  followUp: AdultObject; sources: AdultObject[]; externalGates: string[];
  canonicalReference: { moduleId: string; path: string; sha256: string; body: string; preamble: string } | null;
};
export const adultSources = sources as unknown as AdultSource[];
export type AdultSelection = {
  condition: string; branch: string; option: string; framework: string; sourceVersion: string;
  caseText: string; focus: string; individualization: string; version: number;
};
export const emptyAdultSelection: AdultSelection = {
  condition: '', branch: '', option: '', framework: '', sourceVersion: '',
  caseText: '', focus: '', individualization: '', version: 0,
};
export const adultSourceFor = (key: string) => adultSources.find(source => source.key === key);
export const objectValue = (value: AdultValue | undefined): AdultObject | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
export const objectArray = (value: AdultValue | undefined): AdultObject[] => Array.isArray(value)
  ? value.map(objectValue).filter((item): item is AdultObject => !!item) : [];
export const sourceStrata = (source: AdultSource) => objectArray(source.treatment.regimen_strata_mutually_exclusive);
export const sourceOptions = (stratum?: AdultObject) => stratum ? objectArray(stratum.options) : [];
export const branchName = (stratum: AdultObject) => String(stratum.stratum_id);
export const medicationId = (item: AdultObject) => String(item.med_id ?? item.drug ?? '');

export const branchLabels: Record<string, string> = {
  'pe-dvt-low-risk-or-stable-oral-doac': 'TEP/TVP estable · opción oral elegible',
  'pe-dvt-parenteral-initial-stable-or-intermediate': 'Tratamiento parenteral inicial · estable/intermedio',
  'pe-high-risk-shock-reperfusion': 'TEP de alto riesgo · valoración de reperfusión',
  'cap-outpatient-healthy': 'NAC ambulatoria sin comorbilidades relevantes',
  'cap-outpatient-comorbid': 'NAC ambulatoria con comorbilidades',
  'cap-inpatient-nonsevere': 'NAC ingresada no grave',
  'cap-inpatient-severe-icu': 'NAC grave / críticos',
  'sepsis-empiric-antimicrobials-first-hour': 'Paquete antimicrobiano por foco · sin añadir bloque de shock',
  'septic-shock-vasopressors-and-steroids': 'Shock séptico · antimicrobianos y soporte hemodinámico',
  'ais-iv-thrombolysis-eligible': 'Elegible para trombólisis IV',
  'ais-no-ivt-antiplatelet-and-support': 'Sin trombólisis IV · soporte y estrategia antitrombótica pertinente',
  'eap-congestion': 'Congestión · propuesta diurética de la fuente',
  'eap-hypertensive': 'Fenotipo hipertensivo · diurético y vasodilatador condicionados',
  'eap-shock': 'Shock / hipoperfusión · soporte condicionado, sin nitratos rutinarios',
};

export function updateAdultSelection(current: AdultSelection, patch: Partial<AdultSelection>): AdultSelection {
  return { ...current, ...patch, version: current.version + 1 };
}
export function adultReviewSnapshot(source: AdultSource, state: AdultSelection) {
  return JSON.stringify({ scope: 'DOCUMENTARY_REVIEW_ONLY', source: source.source,
    runtimeAllowed: false, state });
}
export function bradycardiaText(source: AdultSource, framework: string): AdultObject[] {
  if (framework === 'erc') {
    const body = source.canonicalReference?.body ?? '';
    const paragraphs = body.split('\n').filter(line => line.includes('**Bradycardia with adverse signs:**') || line.includes('**Pacing:**'));
    return paragraphs.length === 2 ? [{ drug: 'Bradicardia · ERC/RCUK 2025', regimen: paragraphs.join('\n\n'),
      source_note: 'Texto canónico original. No se convierte a mL ni se infiere una preparación.' }] : [];
  }
  if (framework === 'aha') {
    const branch = sourceStrata(source).find(item => item.stratum_id === 'arrhythmia-symptomatic-bradycardia');
    const meds = objectArray(branch?.medications);
    const atropine = meds.find(item => item.drug === 'atropine_iv_first_line');
    if (typeof atropine?.regimen !== 'string' || !atropine.regimen.includes(' (AHA')) return [];
    const main = atropine.regimen.split(' (AHA')[0];
    const warning = atropine.regimen.split('**AVISO:**')[1];
    return [{ ...atropine, regimen: main + (warning ? '\n\n**AVISO:**' + warning : ''),
      source_note: 'Fragmento AHA de la ficha candidata; la variante ERC no se agrega a esta pauta.' },
      ...meds.filter(item => item.drug !== 'atropine_iv_first_line')];
  }
  return [];
}

export function adultProposal(source: AdultSource, state: AdultSelection) {
  const missing: string[] = [];
  if (state.condition !== source.key || source.runtimeAllowed !== false || !/^[0-9a-f]{64}$/.test(source.source.sha256))
    missing.push('La selección o identidad de la fuente no corresponde al borrador esperado.');
  if (!state.caseText.trim()) missing.push('Añade el caso de evaluación; sus datos no se completan automáticamente.');
  let initial = source.treatment.initial_measures;
  let medications: AdultObject[] = [];
  let eligibility: AdultValue = null;
  const strata = sourceStrata(source);
  const stratum = strata.find(item => item.stratum_id === state.branch);
  if (source.key === 'bradicardia') {
    if (!['erc', 'aha'].includes(state.framework)) missing.push('Selecciona el marco ERC/RCUK o AHA para bradicardia.');
    medications = bradycardiaText(source, state.framework);
    if (state.framework && !medications.length) missing.push('No se pudo vincular la rama de bradicardia a su fuente.');
    initial = source.canonicalReference?.body.split('\n').find(line => line.startsWith('- Confirm pulse')) ?? [];
  } else if (source.key === 'edema-agudo-pulmon') {
    if (!['profile2021', 'esc2026'].includes(state.sourceVersion)) missing.push('Elige la versión de referencia de EAP.');
    if (state.sourceVersion === 'esc2026') missing.push('La ficha dosificada conserva ESC 2021: falta el cotejo versionado de la pauta con ESC 2026. No se mezclan las dos versiones.');
    if (!['eap-congestion', 'eap-hypertensive', 'eap-shock'].includes(state.branch)) missing.push('Selecciona el fenotipo de EAP aplicable al caso.');
    if (state.sourceVersion === 'profile2021') {
      const ids = state.branch === 'eap-congestion' ? ['eap-furosemide-iv'] : state.branch === 'eap-hypertensive'
        ? ['eap-furosemide-iv', 'eap-nitroglycerin-iv'] : state.branch === 'eap-shock'
          ? ['eap-furosemide-iv', 'eap-inotrope-vasopressor-shock-only'] : [];
      medications = objectArray(source.treatment.medications).filter(item => ids.includes(medicationId(item)));
    }
  } else {
    if (!stratum) missing.push('Selecciona una rama clínica concreta; las alternativas no se combinan automáticamente.');
    if (stratum) {
      eligibility = stratum.eligibility ?? null;
      const options = sourceOptions(stratum);
      const strokeAlternatives = source.key === 'ictus-isquemico' && state.branch === 'ais-iv-thrombolysis-eligible'
        ? objectArray(stratum.medications) : [];
      const alternatives = options.length ? options : strokeAlternatives;
      if (alternatives.length) {
        const chosen = alternatives.find(item => medicationId(item) === state.option);
        if (!chosen) missing.push('Elige una alternativa de tratamiento; no se incluyen todas a la vez.');
        else medications = [chosen];
      } else medications = objectArray(stratum.medications);
      if (source.key === 'sepsis-shock' && state.branch === 'septic-shock-vasopressors-and-steroids') {
        const antibiotics = strata.find(item => item.stratum_id === 'sepsis-empiric-antimicrobials-first-hour');
        medications = [...objectArray(antibiotics?.medications), ...medications];
      }
    }
  }
  if (source.key === 'sepsis-shock') {
    if (!state.focus.trim()) missing.push('Especifica el foco o su incertidumbre clínica para seleccionar antimicrobianos.');
    if (!state.individualization.trim()) missing.push('La ficha no contiene una dosis universal para todos los focos: concreta antibiótico, dosis, vía y frecuencia del caso.');
  }
  const embeddedAlternatives = source.key === 'neumonia-grave' ||
    (source.key === 'ictus-isquemico' && state.branch === 'ais-no-ivt-antiplatelet-and-support');
  if (embeddedAlternatives && medications.length && !state.individualization.trim())
    missing.push('Esta opción contiene alternativas internas: documenta la combinación elegida para este caso.');
  return { initial, medications, eligibility, missing };
}
