/**
 * Closed vocabularies for the local clinical-note integration engine.
 * Everything here is a lookup for *recognising what the clinician or a report already wrote*; nothing is a
 * clinical rule, a reference interval for interpretation or a recommendation. Ranges are plausibility limits
 * used only to ask the clinician to re-read a number, never to change it.
 */
export type Section =
  | 'chief' | 'pmh' | 'pmh_family' | 'pmh_surgical' | 'habits' | 'baseline' | 'allergies' | 'meds'
  | 'hpi' | 'vitals' | 'exam' | 'labs' | 'blood_gas' | 'ecg' | 'radiology' | 'ultrasound' | 'other_tests'
  | 'diagnoses' | 'treatments_given' | 'evolution' | 'assessment' | 'plan' | 'unassigned';

export const SECTIONS: readonly Section[] = [
  'chief', 'pmh', 'pmh_family', 'pmh_surgical', 'habits', 'baseline', 'allergies', 'meds',
  'hpi', 'vitals', 'exam', 'labs', 'blood_gas', 'ecg', 'radiology', 'ultrasound', 'other_tests',
  'diagnoses', 'treatments_given', 'evolution', 'assessment', 'plan', 'unassigned',
];

/** Historical background versus the current episode (the rest). */
export const HISTORY_SECTIONS: readonly Section[] = ['pmh', 'pmh_family', 'pmh_surgical', 'habits', 'baseline', 'allergies', 'meds'];
export const isHistorySection = (section: Section): boolean => HISTORY_SECTIONS.includes(section);

/** Sections reported as "not documented" when empty. Absence is never read as a normal finding. */
export const CORE_SECTIONS: readonly Section[] = ['chief', 'pmh', 'allergies', 'meds', 'hpi', 'vitals', 'exam', 'labs', 'diagnoses', 'plan'];

/** One item per line (lists) versus one item per paragraph (narrative). */
export const LIST_SECTIONS: readonly Section[] = [
  'pmh', 'pmh_family', 'pmh_surgical', 'habits', 'baseline', 'allergies', 'meds', 'vitals', 'labs', 'blood_gas',
  'ecg', 'radiology', 'ultrasound', 'other_tests', 'diagnoses', 'treatments_given', 'plan', 'unassigned',
];

/** Folded diagnosis headings that state the diagnosis is provisional / a working diagnosis (C43/W1). */
// C44: «diagnóstico de trabajo» (es) y «diagnóstico de trabalho» (pt) son el término habitual de «working diagnosis»; sin ellos
// el diagnóstico caía en Exploración y sin marca provisional (mismo defecto que C43/F1–W1).
export const PROVISIONAL_DIAGNOSIS_HEADINGS = ['diagnostico provisional', 'diagnostico provisorio', 'diagnostico de trabajo', 'diagnostico de trabalho',
  'provisional diagnosis', 'working diagnosis'];

export const HEADING_ALIASES: Record<Exclude<Section, 'unassigned'>, string[]> = {
  chief: ['motivo de consulta', 'motivo', 'mc', 'motivo de ingreso', 'motivo da consulta', 'queja principal', 'queixa principal',
    'chief complaint', 'reason for visit', 'reason for consultation', 'cc'],
  pmh: ['antecedente', 'antecedentes', 'antecedentes personales', 'antecedentes medicos', 'antecedentes medico quirurgicos', 'antecedentes personales y familiares',
    'ap', 'antecedentes pessoais', 'historia medica', 'past medical history', 'pmh', 'medical history'],
  pmh_family: ['antecedentes familiares', 'af', 'family history', 'fh', 'historia familiar'],
  pmh_surgical: ['antecedentes quirurgicos', 'aq', 'intervenciones quirurgicas', 'cirugias previas', 'antecedentes cirurgicos',
    'surgical history', 'psh'],
  habits: ['habitos', 'habitos toxicos', 'habitos y estilo de vida', 'habitos toxicos y estilo de vida', 'social history', 'habitos de vida'],
  baseline: ['situacion funcional', 'situacion basal', 'situacion funcional basal', 'estado funcional basal', 'basal', 'functional status',
    'baseline status', 'situacao funcional'],
  allergies: ['alergias', 'alergia', 'alergias medicamentosas', 'alergias conocidas', 'alergias medicamentosas conocidas', 'allergies', 'ram',
    'reacciones adversas', 'reacciones adversas medicamentosas'],
  meds: ['medicacion activa', 'medicacao activa', 'medicacao ativa', 'tratamiento al alta', 'tratamento ao alta', 'terapeutica ao alta', 'terapeutica de alta', 'lista de medicacao', 'lista de medicacion', 'tratamiento habitual', 'tto habitual', 'medicacion habitual', 'medicacion habitual domiciliaria', 'medicacion', 'medicacion domiciliaria', 'tratamiento domiciliario', 'tratamiento actual',
    'home medications', 'medications', 'medicacao habitual', 'terapeutica habitual', 'medicacao'],
  hpi: ['observacao medica', 'observacion medica', 'enfermedad actual', 'historia de la enfermedad actual', 'historia actual', 'anamnesis', 'hea', 'hda', 'hpi', 'history of present illness',
    'ea', 'historia da doenca atual', 'doenca atual', 'doenca actual', 'episodio actual', 'presenting complaint'],
  vitals: ['constantes', 'constantes vitales', 'signos vitales', 'vitals', 'vital signs', 'sinais vitais', 'cv'],
  exam: ['exploracion', 'exploracion fisica', 'examen fisico', 'ef', 'exame objetivo', 'exame objectivo', 'exame fisico',
    'physical examination', 'physical exam', 'examination', 'exam', 'on examination'],
  labs: ['analitica', 'analitica urgente', 'laboratorio', 'bioquimica', 'hemograma', 'coagulacion', 'labs', 'laboratory', 'analises',
    'resultados analiticos', 'exames laboratoriais'],
  blood_gas: ['gasometria', 'gasometria arterial', 'gasometria venosa', 'gasometria capilar', 'gsa', 'abg', 'vbg', 'blood gas', 'gasimetria'],
  ecg: ['ecg', 'electrocardiograma', 'ekg', 'eletrocardiograma'],
  radiology: ['achados', 'achado incidental', 'hallazgos', 'findings', 'radiologia', 'rx', 'radiografia', 'rx torax', 'radiografia de torax', 'tc', 'tac', 'tomografia', 'resonancia', 'rm', 'imagen',
    'imagenes', 'imaging', 'radiografia do torax'],
  ultrasound: ['ecografia', 'eco', 'pocus', 'ecografia clinica', 'ecografia a pie de cama', 'ecoscopia', 'ultrasound', 'ecografia abdominal'],
  other_tests: ['pruebas complementarias', 'exploraciones complementarias', 'pruebas', 'investigations', 'results', 'resultados', 'mcdt',
    'exames complementares', 'meios complementares', 'microbiologia', 'hemocultivos', 'otras pruebas'],
  diagnoses: ['dx', 'diagnostico', 'diagnosticos', 'diagnostico principal', 'diagnosticos documentados', 'juicio clinico', 'impresion diagnostica',
    'orientacion diagnostica', 'diagnosis', 'diagnostico de ingreso', 'diagnostico al alta', 'problemas', 'lista de problemas', 'impressao diagnostica',
    // C43: diagnóstico de trabajo escrito como encabezado (es/pt/en). W1: la provisionalidad se conserva (engine.ts).
    ...PROVISIONAL_DIAGNOSIS_HEADINGS],
  treatments_given: ['tratamiento administrado', 'tratamientos administrados', 'tratamiento en urgencias', 'tratamiento recibido', 'medicacion administrada', 'tratamiento realizado',
    'tratamiento urgencias', 'treatment given', 'medication administered', 'administrado', 'tratamento administrado'],
  evolution: ['evolucion', 'evolucion clinica', 'reevaluacion', 'reevaluaciones', 'curso clinico', 'course', 'clinical course', 'hospital course',
    'progress', 'evolucao'],
  assessment: ['valoracion', 'valoracion medica', 'valoracion clinica', 'impresion', 'comentario', 'comentarios', 'discusion', 'assessment',
    'impression', 'avaliacao', 'resumen'],
  plan: ['plan', 'plan terapeutico', 'plan de tratamiento', 'tratamiento', 'conducta', 'destino', 'plan y destino', 'disposicion', 'disposition', 'al alta',
    'plano', 'plano terapeutico', 'recomendaciones', 'treatment plan', 'treatment', 'tratamento'],
};

export type UnitRange = Record<string, [number, number]>;
export type Analyte = {
  key: string;
  label: string;
  names: string[];
  gas?: boolean;
  /** Canonical unit -> plausibility range. Null means the analyte is reported without a unit. */
  units: UnitRange | null;
  unitless?: [number, number];
  display: Record<string, string>;
};

const LEUCO_UNITS: UnitRange = { '10^3/µl': [0.1, 500], '10^9/l': [0.1, 500], '/µl': [100, 500000] };
const LEUCO_DISPLAY = { '10^3/µl': '10^3/µL', '10^9/l': '10^9/L', '/µl': '/µL' };

export const ANALYTES: readonly Analyte[] = [
  { key: 'hb', label: 'Hb', names: ['hb', 'hemoglobina', 'haemoglobin'], units: { 'g/dl': [3, 25], 'g/l': [30, 250] }, display: { 'g/dl': 'g/dL', 'g/l': 'g/L' } },
  { key: 'hto', label: 'Hto', names: ['hto', 'hematocrito', 'hct'], units: { '%': [10, 70] }, display: { '%': '%' } },
  { key: 'leuc', label: 'Leucocitos', names: ['leucocitos', 'leuc', 'wbc'], units: LEUCO_UNITS, display: LEUCO_DISPLAY },
  { key: 'plaq', label: 'Plaquetas', names: ['plaquetas', 'plaq', 'plt'],
    units: { '10^3/µl': [1, 2000], '10^9/l': [1, 2000], '/µl': [1000, 2000000] }, display: LEUCO_DISPLAY },
  { key: 'na', label: 'Na', names: ['na', 'sodio'], units: { 'mmol/l': [90, 190], 'meq/l': [90, 190] }, display: { 'mmol/l': 'mmol/L', 'meq/l': 'mEq/L' } },
  { key: 'k', label: 'K', names: ['k', 'potasio', 'potassio'], units: { 'mmol/l': [1.5, 9], 'meq/l': [1.5, 9] }, display: { 'mmol/l': 'mmol/L', 'meq/l': 'mEq/L' } },
  { key: 'cl', label: 'Cl', names: ['cl', 'cloro'], units: { 'mmol/l': [60, 140], 'meq/l': [60, 140] }, display: { 'mmol/l': 'mmol/L', 'meq/l': 'mEq/L' } },
  { key: 'creat', label: 'Creatinina', names: ['creatinina', 'creat', 'cr'], units: { 'mg/dl': [0.1, 25], 'µmol/l': [10, 2000] }, display: { 'mg/dl': 'mg/dL', 'µmol/l': 'µmol/L' } },
  // HC-CLS-03: creatinine clearance as written (mL/min). An indexed eGFR (mL/min/1,73 m²) is not this analyte and is
  // never converted into it; nothing is calculated from it here.
  { key: 'clcr', label: 'ClCr (aclaramiento de creatinina)', names: ['clcr', 'cl cr', 'crcl', 'aclaramiento de creatinina', 'depuracion de creatinina', 'clearance de creatinina', 'depuracao de creatinina', 'creatinine clearance'],
    units: { 'ml/min': [1, 250] }, display: { 'ml/min': 'mL/min' } },
  { key: 'urea', label: 'Urea', names: ['urea', 'ureia'], units: { 'mg/dl': [3, 400], 'mmol/l': [1, 70] }, display: { 'mg/dl': 'mg/dL', 'mmol/l': 'mmol/L' } },
  { key: 'glu', label: 'Glucosa', names: ['glucosa', 'glucemia', 'glucemia capilar', 'glu', 'glicose', 'glicemia', 'glicemia capilar'], units: { 'mg/dl': [10, 1500], 'mmol/l': [1, 80] },
    display: { 'mg/dl': 'mg/dL', 'mmol/l': 'mmol/L' } },
  { key: 'pcr', label: 'PCR', names: ['pcr', 'proteina c reactiva'], units: { 'mg/l': [0, 600], 'mg/dl': [0, 60] }, display: { 'mg/l': 'mg/L', 'mg/dl': 'mg/dL' } },
  { key: 'pct', label: 'Procalcitonina', names: ['procalcitonina', 'pct'], units: { 'ng/ml': [0, 1000] }, display: { 'ng/ml': 'ng/mL' } },
  { key: 'tn', label: 'Troponina', names: ['troponina', 'troponin', 'troponina t', 'troponina i', 'tnt', 'tni', 'tnt-hs', 'tni-hs'],
    units: { 'ng/l': [0, 100000], 'ng/ml': [0, 100] }, display: { 'ng/l': 'ng/L', 'ng/ml': 'ng/mL' } },
  { key: 'ddim', label: 'Dímero D', names: ['dimero d', 'dimero-d', 'd-dimero', 'dd'],
    units: { 'ng/ml': [0, 100000], 'µg/l': [0, 100000], 'mg/l': [0, 100] }, display: { 'ng/ml': 'ng/mL', 'µg/l': 'µg/L', 'mg/l': 'mg/L' } },
  { key: 'ntprobnp', label: 'NT-proBNP', names: ['nt-probnp', 'ntprobnp', 'nt probnp', 'nt-pro-bnp'], units: { 'pg/ml': [5, 100000], 'ng/l': [5, 100000] }, display: { 'pg/ml': 'pg/mL', 'ng/l': 'ng/L' } },
  { key: 'lact', label: 'Lactato', names: ['lactato', 'lactate'], units: { 'mmol/l': [0.1, 30], 'mg/dl': [1, 270] }, display: { 'mmol/l': 'mmol/L', 'mg/dl': 'mg/dL' } },
  { key: 'bili', label: 'Bilirrubina', names: ['bilirrubina', 'bilirrubina total', 'bt'], units: { 'mg/dl': [0, 60], 'µmol/l': [0, 1000] },
    display: { 'mg/dl': 'mg/dL', 'µmol/l': 'µmol/L' } },
  { key: 'ast', label: 'AST', names: ['ast', 'got'], units: { 'u/l': [1, 20000] }, display: { 'u/l': 'U/L' } },
  { key: 'alt', label: 'ALT', names: ['alt', 'gpt'], units: { 'u/l': [1, 20000] }, display: { 'u/l': 'U/L' } },
  { key: 'inr', label: 'INR', names: ['inr'], units: null, unitless: [0.5, 15], display: {} },
  { key: 'ph', label: 'pH', names: ['ph'], gas: true, units: null, unitless: [6.5, 8], display: {} },
  { key: 'pco2', label: 'pCO2', names: ['pco2'], gas: true, units: { 'mmhg': [5, 200], 'kpa': [0.7, 26] }, display: { 'mmhg': 'mmHg', 'kpa': 'kPa' } },
  { key: 'po2', label: 'pO2', names: ['po2'], gas: true, units: { 'mmhg': [10, 700], 'kpa': [1.3, 93] }, display: { 'mmhg': 'mmHg', 'kpa': 'kPa' } },
  { key: 'hco3', label: 'HCO3', names: ['hco3', 'bicarbonato', 'hco3-'], gas: true, units: { 'mmol/l': [2, 60], 'meq/l': [2, 60] },
    display: { 'mmol/l': 'mmol/L', 'meq/l': 'mEq/L' } },
  { key: 'fio2', label: 'FiO2', names: ['fio2'], gas: true, units: null, unitless: [0.2, 100], display: {} },
  { key: 'be', label: 'EB', names: ['eb', 'be', 'exceso de bases'], gas: true, units: { 'mmol/l': [-30, 30], 'meq/l': [-30, 30] },
    display: { 'mmol/l': 'mmol/L', 'meq/l': 'mEq/L' } },
];

export const KNOWN_UNITS: ReadonlySet<string> = new Set(ANALYTES.flatMap(analyte => Object.keys(analyte.units ?? {})).concat(['mmhg', '%']));

/** Plausibility limits for vital signs (to ask for a re-read, not to interpret). */
export const VITAL_RANGES: Record<string, [number, number]> = {
  hr: [20, 250], rr: [4, 70], spo2: [50, 100], sbp: [40, 300], dbp: [20, 200], temp: [30, 43], gcs: [3, 15], pr: [60, 400], qrs: [40, 300], qtc: [250, 700],
};

export const MED_DOSE_UNITS = ['mg', 'g', 'mcg', 'µg', 'ug', 'ui', 'u', 'ml', 'meq', 'mmol', '%'];

/** Exact synonym groups only. No pharmacological class inference is made. */
export const DRUG_SYNONYMS: Record<string, string> = {
  aas: 'acido acetilsalicilico', aspirina: 'acido acetilsalicilico', aspirin: 'acido acetilsalicilico', acetilsalicilico: 'acido acetilsalicilico',
  acetaminofen: 'paracetamol', sintrom: 'acenocumarol', warfarina: 'varfarina', coumadin: 'varfarina', marevan: 'varfarina', 'hidroclorotiazida/enalapril': 'enalapril/hidroclorotiazida',
};
