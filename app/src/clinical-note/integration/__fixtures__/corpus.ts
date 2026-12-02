/**
 * SYNTHETIC clinical documents with hand-written gold annotations. No real patient, no real report.
 * Names, identifiers, dates and values are invented for testing the extraction engine only.
 */
import { makeDoc, type SourceDoc } from '../engine';
import type { Section } from '../terms';

export type GoldItem = { doc: string; quote: string; section: Section };
export type GoldFact = { doc: string; name: string; value: string; unit: string | null };
export type Case = {
  /** Episode patient declared by the clinician (identity anchor). */
  referenceDocId?: string;
  id: string; description: string; docs: SourceDoc[];
  items: GoldItem[]; facts: GoldFact[];
  /** Flag codes that must be raised, and codes that must NOT be raised for this case. */
  expectFlags: string[]; forbidFlags: string[];
  /** Written after the engine was tuned on the other cases; first-run results are reported separately. */
  heldOut?: boolean;
};

const A_PASTE = `Fecha: 12/11/2026
Varón de 72 años traído por disnea progresiva de 3 días
tos con expectoración verdosa y fiebre de 38,5
niega dolor torácico
Antecedentes: HTA, DM2, EPOC, fibrilación auricular
AF: padre fallecido por infarto de miocardio
Antecedentes quirúrgicos: colecistectomía 2015
Hábitos: exfumador desde 2019, no consume alcohol
Situación basal: independiente para las actividades básicas, Barthel 100
Alergias: penicilina (exantema)
Tratamiento habitual: enalapril 10 mg c/24h, metformina 850 mg c/12h, tiotropio 18 mcg c/24h inh, apixabán 5 mg c/12h
TA 105/60 FC 112 FR 28 SatO2 88% Tª 38,5
Exploración: taquipnea, crepitantes en base derecha, sin edemas
Hb 12,1 g/dL, leucocitos 15,8 10^3/µL, PCR 210 mg/L, Na 134 mmol/L
Gasometría arterial: pH 7,31 pCO2 52 mmHg pO2 55 mmHg HCO3 26 mmol/L
ECG: fibrilación auricular a 110 lpm, sin cambios agudos del ST
Rx tórax: infiltrado en lóbulo inferior derecho
Se administró paracetamol 1 g IV
Diagnóstico: neumonía adquirida en la comunidad
Plan: ingreso en medicina interna`;

const LAB_PRIOR = `Informe de laboratorio
Fecha: 05/11/2026
Analítica:
Hb 13,0 g/dL
Creatinina 1,1 mg/dL
Na 139 mmol/L
K 4,2 mmol/L`;
const LAB_CURRENT = `Informe de laboratorio
Fecha: 12/11/2026
Analítica:
Hb 12,1 g/dL
Creatinina 1,9 mg/dL
Na 134 mmol/L
K 5,6 mmol/L`;
const ECG_DOC = `Informe ECG
Fecha: 12/11/2026
ECG: ritmo sinusal, FC 88 lpm, QRS estrecho, sin alteraciones agudas de la repolarización`;
const RX_DOC = `Radiología
Fecha: 12/11/2026
Rx tórax PA y lateral: infiltrado alveolar en lóbulo inferior derecho. Sin derrame pleural.`;
const POCUS_DOC = `Fecha: 12/11/2026
POCUS: vena cava inferior no colapsable, líneas B bilaterales. Sin derrame pericárdico.`;

const MEDS_CURRENT = `Fecha: 12/11/2026
Tratamiento habitual: metformina 850 mg c/12h, enalapril 10 mg c/24h, omeprazol 20 mg c/24h
Se administró ondansetrón 4 mg IV
Plan: iniciar amoxicilina 500 mg c/8h`;
const MEDS_PRIOR = `Informe previo
Fecha: 03/03/2025
Tratamiento habitual: metformina 1000 mg c/12h, enalapril suspendido por tos, omeprazol 20 mg c/24h`;

const ALLERGY_ONE = `Fecha: 12/11/2026
Alergias: amoxicilina (urticaria)
Plan: iniciar amoxicilina 500 mg c/8h`;
const ALLERGY_TWO = `Informe previo
Fecha: 20/05/2025
Alergias: sin alergias medicamentosas conocidas`;

const OTHER_A = `Fecha: 12/11/2026
Nombre: PACIENTE SINTETICO UNO
NHC: 123456
Varón de 72 años con disnea
Exploración: crepitantes bibasales`;
const OTHER_B = `Informe previo
Fecha: 01/10/2026
Nombre: PACIENTE SINTETICO DOS
NHC: 987654
Mujer de 34 años con cefalea
Exploración: sin focalidad`;

const UNITS = `Fecha: 12/11/2026
Analítica: Hb 9,8 g/dL, Na 128, K 4,1 mmol/dL, creatinina 1,9 mg/dL, glucosa 10.200 mg/dL, leucocitos 1,234`;
const CONTRA = `Fecha: 12/11/2026
Motivo de consulta: fiebre y tos
Enfermedad actual: refiere fiebre de 38 grados desde ayer y tos seca
Exploración: niega fiebre
Plan: observación`;


const PT = `Data: 12/11/2026
Motivo da consulta: dispneia
HDA: doente do sexo masculino com dispneia de esforço há 3 dias
Antecedentes pessoais: HTA, DM2
Alergias: sem alergias medicamentosas conhecidas
Medicação habitual: metformina 850 mg 12/12h
Sinais vitais: TA 130/80 FC 90 SpO2 94%
Exame objetivo: murmúrio vesicular diminuído na base direita
Análises: Hb 11,2 g/dL, leucócitos 12,4 10^3/µL
ECG: ritmo sinusal
Diagnóstico: pneumonia
Plano: internamento`;
const EN = `Date: 12/11/2026
Chief complaint: chest pain
HPI: man with 2 hours of pressure-like chest pain
Past medical history: hypertension, hyperlipidemia
Allergies: NKDA
Medications: aspirin 81 mg daily, atorvastatin 40 mg daily
Vitals: BP 150/90 HR 96 RR 18 SpO2 97%
Exam: no distress, lungs clear
Labs: troponin 0.04 ng/mL, Hb 14.1 g/dL
ECG: sinus rhythm, no ST changes
Assessment: chest pain, ACS to be excluded
Plan: serial troponins`;
const DICTATION = `paciente varon de sesenta años con dolor toracico opresivo desde hace dos horas antecedentes hipertension arterial y diabetes alergias ninguna conocida tratamiento habitual enalapril diez miligramos tension arterial ciento cincuenta sobre noventa`;

const M_ABBR = `Fecha: 14/11/2026
MC: dolor abdominal
EA: mujer de 45 años, dolor en fosa ilíaca derecha de 24 h, náuseas, sin vómitos
AP: asma
Alergias: AINE (angioedema), ibuprofeno
Tto habitual: salbutamol inh si precisa
Constantes: TA 118/72, FC 98, Tª 37,9, SatO2 98%
EF: abdomen doloroso en FID, Blumberg positivo, defensa localizada
Analítica urgente: leucocitos 14,2 10^3/µL, PCR 85 mg/L, creatinina 0,8 mg/dL
Eco: apéndice no compresible de 9 mm
Dx: apendicitis aguda
Plan: cirugía urgente, ayuno
Se administró metamizol 2 g IV y ondansetrón 4 mg IV`;
const N_LIST = `HISTORIA CLÍNICA (resumen)
Fecha: 02/11/2026
Antecedentes personales:
- Hipertensión arterial
- Diabetes mellitus tipo 2
- Insuficiencia renal crónica estadio 3
Tratamiento domiciliario:
- Furosemida 40 mg c/24h
- Bisoprolol 2,5 mg c/24h
- Insulina glargina 20 UI c/24h SC
- Acenocumarol según pauta
Alergias: no conocidas
Situación funcional: dependiente para vestirse, camina con andador
Enfermedad actual: lleva tres días con astenia y edemas en miembros inferiores, ha suspendido furosemida por mareo
Exploración: edemas con fóvea hasta rodillas, crepitantes bibasales
Constantes: TA 98/55, FC 58, FR 22
Analítica: creatinina 2,8 mg/dL, K 5,9 mmol/L, Na 131 mmol/L, Hb 10,4 g/dL`;
const O_COLUMNS = `Fecha: 12/11/2026
Analítica:
Hemoglobina 12,1 g/dL (13,0 - 17,0)
Leucocitos 15,8 x10^3/µL (4,0 - 11,0)
Plaquetas 310 x10^3/µL
Creatinina 1,9 mg/dL (0,7 - 1,2)
Troponina T hs 45 ng/L
Dímero D 1200 ng/mL`;

const doc = (id: string, name: string, text: string, scope: 'current' | 'prior' = 'current') => makeDoc({ id, name, kind: 'text', text, scope });

export const CASES: Case[] = [
  {
    id: 'A-disordered-paste', description: 'Texto pegado desordenado con y sin encabezados, polimedicación y alergia',
    docs: [makeDoc({ id: 'paste', name: 'texto pegado', kind: 'paste', text: A_PASTE })],
    items: [
      { doc: 'paste', quote: 'tos con expectoración verdosa y fiebre de 38,5', section: 'unassigned' },
      { doc: 'paste', quote: 'niega dolor torácico', section: 'unassigned' },
      { doc: 'paste', quote: 'HTA, DM2, EPOC, fibrilación auricular', section: 'pmh' },
      { doc: 'paste', quote: 'padre fallecido por infarto de miocardio', section: 'pmh_family' },
      { doc: 'paste', quote: 'colecistectomía 2015', section: 'pmh_surgical' },
      { doc: 'paste', quote: 'exfumador desde 2019, no consume alcohol', section: 'habits' },
      { doc: 'paste', quote: 'independiente para las actividades básicas, Barthel 100', section: 'baseline' },
      { doc: 'paste', quote: 'penicilina (exantema)', section: 'allergies' },
      { doc: 'paste', quote: 'enalapril 10 mg c/24h', section: 'meds' },
      { doc: 'paste', quote: 'metformina 850 mg c/12h', section: 'meds' },
      { doc: 'paste', quote: 'tiotropio 18 mcg c/24h inh', section: 'meds' },
      { doc: 'paste', quote: 'apixabán 5 mg c/12h', section: 'meds' },
      { doc: 'paste', quote: 'TA 105/60 FC 112 FR 28 SatO2 88% Tª 38,5', section: 'vitals' },
      { doc: 'paste', quote: 'taquipnea, crepitantes en base derecha, sin edemas', section: 'exam' },
      { doc: 'paste', quote: 'Hb 12,1 g/dL, leucocitos 15,8 10^3/µL, PCR 210 mg/L, Na 134 mmol/L', section: 'labs' },
      { doc: 'paste', quote: 'pH 7,31 pCO2 52 mmHg pO2 55 mmHg HCO3 26 mmol/L', section: 'blood_gas' },
      { doc: 'paste', quote: 'fibrilación auricular a 110 lpm, sin cambios agudos del ST', section: 'ecg' },
      { doc: 'paste', quote: 'infiltrado en lóbulo inferior derecho', section: 'radiology' },
      { doc: 'paste', quote: 'Se administró paracetamol 1 g IV', section: 'treatments_given' },
      { doc: 'paste', quote: 'neumonía adquirida en la comunidad', section: 'diagnoses' },
      { doc: 'paste', quote: 'ingreso en medicina interna', section: 'plan' },
    ],
    facts: [
      { doc: 'paste', name: 'TA', value: '105/60', unit: null }, { doc: 'paste', name: 'FC', value: '112', unit: null },
      { doc: 'paste', name: 'FR', value: '28', unit: null }, { doc: 'paste', name: 'SpO2', value: '88', unit: '%' },
      { doc: 'paste', name: 'T', value: '38,5', unit: null },
      { doc: 'paste', name: 'Hb', value: '12,1', unit: 'g/dl' }, { doc: 'paste', name: 'Leucocitos', value: '15,8', unit: '10^3/µl' },
      { doc: 'paste', name: 'PCR', value: '210', unit: 'mg/l' }, { doc: 'paste', name: 'Na', value: '134', unit: 'mmol/l' },
      { doc: 'paste', name: 'pH', value: '7,31', unit: null }, { doc: 'paste', name: 'pCO2', value: '52', unit: 'mmhg' },
      { doc: 'paste', name: 'pO2', value: '55', unit: 'mmhg' }, { doc: 'paste', name: 'HCO3', value: '26', unit: 'mmol/l' },
    ],
    expectFlags: ['section_inferred'], forbidFlags: ['unit_missing', 'unit_unexpected', 'value_implausible', 'patient_mismatch', 'allergy_contradiction', 'lab_value_conflict'],
  },
  {
    id: 'C-multi-document', description: 'Analíticas sucesivas, ECG, radiología y ecografía en documentos separados',
    docs: [doc('lab1', 'laboratorio previo', LAB_PRIOR, 'prior'), doc('lab2', 'laboratorio actual', LAB_CURRENT), doc('ecg', 'ECG', ECG_DOC),
      doc('rx', 'radiología', RX_DOC), doc('pocus', 'POCUS', POCUS_DOC)],
    items: [
      { doc: 'lab1', quote: 'Hb 13,0 g/dL', section: 'labs' }, { doc: 'lab1', quote: 'Creatinina 1,1 mg/dL', section: 'labs' },
      { doc: 'lab2', quote: 'Hb 12,1 g/dL', section: 'labs' }, { doc: 'lab2', quote: 'Creatinina 1,9 mg/dL', section: 'labs' },
      { doc: 'lab2', quote: 'K 5,6 mmol/L', section: 'labs' },
      { doc: 'ecg', quote: 'ritmo sinusal, FC 88 lpm, QRS estrecho, sin alteraciones agudas de la repolarización', section: 'ecg' },
      { doc: 'rx', quote: 'infiltrado alveolar en lóbulo inferior derecho. Sin derrame pleural.', section: 'radiology' },
      { doc: 'pocus', quote: 'vena cava inferior no colapsable, líneas B bilaterales. Sin derrame pericárdico.', section: 'ultrasound' },
    ],
    facts: [
      { doc: 'lab1', name: 'Hb', value: '13,0', unit: 'g/dl' }, { doc: 'lab1', name: 'Creatinina', value: '1,1', unit: 'mg/dl' },
      { doc: 'lab1', name: 'Na', value: '139', unit: 'mmol/l' }, { doc: 'lab1', name: 'K', value: '4,2', unit: 'mmol/l' },
      { doc: 'lab2', name: 'Hb', value: '12,1', unit: 'g/dl' }, { doc: 'lab2', name: 'Creatinina', value: '1,9', unit: 'mg/dl' },
      { doc: 'lab2', name: 'Na', value: '134', unit: 'mmol/l' }, { doc: 'lab2', name: 'K', value: '5,6', unit: 'mmol/l' },
    ],
    expectFlags: ['prior_document'], forbidFlags: ['lab_value_conflict', 'patient_mismatch'],
  },
  {
    id: 'D-polypharmacy', description: 'Medicación habitual, suspendida, prescrita y administrada entre documentos',
    docs: [doc('now', 'episodio actual', MEDS_CURRENT), doc('old', 'informe previo 2025', MEDS_PRIOR, 'prior')],
    items: [
      { doc: 'now', quote: 'metformina 850 mg c/12h', section: 'meds' }, { doc: 'now', quote: 'omeprazol 20 mg c/24h', section: 'meds' },
      { doc: 'now', quote: 'Se administró ondansetrón 4 mg IV', section: 'treatments_given' }, { doc: 'now', quote: 'iniciar amoxicilina 500 mg c/8h', section: 'plan' },
      { doc: 'old', quote: 'metformina 1000 mg c/12h', section: 'meds' }, { doc: 'old', quote: 'enalapril suspendido por tos', section: 'meds' },
    ],
    facts: [],
    expectFlags: ['med_habitual_and_suspended'], forbidFlags: ['allergy_vs_med', 'patient_mismatch'],
  },
  {
    id: 'E-allergy-contradiction', description: 'Alergia contradictoria entre documentos y alergeno prescrito',
    docs: [doc('a1', 'episodio actual', ALLERGY_ONE), doc('a2', 'informe previo', ALLERGY_TWO, 'prior')],
    items: [
      { doc: 'a1', quote: 'amoxicilina (urticaria)', section: 'allergies' }, { doc: 'a1', quote: 'iniciar amoxicilina 500 mg c/8h', section: 'plan' },
      { doc: 'a2', quote: 'sin alergias medicamentosas conocidas', section: 'allergies' },
    ],
    facts: [],
    expectFlags: ['allergy_contradiction', 'allergy_vs_med'], forbidFlags: ['patient_mismatch'],
  },
  {
    id: 'F-other-patient', description: 'Documento que parece de otro paciente (sexo, edad e identificadores distintos)',
    docs: [doc('p1', 'documento A', OTHER_A), doc('p2', 'documento B', OTHER_B, 'prior')],
    items: [
      { doc: 'p1', quote: 'crepitantes bibasales', section: 'exam' },
    ],
    facts: [],
    // The second document is quarantined (kept OUT of the note) until the clinician confirms or removes it.
    expectFlags: ['patient_mismatch', 'identity_quarantined', 'identifier_excluded'], forbidFlags: [], referenceDocId: 'p1',
  },
  {
    id: 'G-units-and-numbers', description: 'Unidades ausentes o inesperadas y números ambiguos: se señalan, nunca se corrigen',
    docs: [doc('u', 'analítica', UNITS)],
    items: [{ doc: 'u', quote: 'Hb 9,8 g/dL, Na 128, K 4,1 mmol/dL, creatinina 1,9 mg/dL, glucosa 10.200 mg/dL, leucocitos 1,234', section: 'labs' }],
    facts: [
      { doc: 'u', name: 'Hb', value: '9,8', unit: 'g/dl' }, { doc: 'u', name: 'Na', value: '128', unit: null },
      { doc: 'u', name: 'Creatinina', value: '1,9', unit: 'mg/dl' }, { doc: 'u', name: 'Leucocitos', value: '1,234', unit: null },
    ],
    expectFlags: ['unit_missing', 'number_ambiguous'], forbidFlags: [],
  },
  {
    id: 'H-negation-contradiction', description: 'Negación y afirmación del mismo hallazgo en el mismo episodio',
    docs: [doc('n', 'episodio actual', CONTRA)],
    items: [
      { doc: 'n', quote: 'fiebre y tos', section: 'chief' }, { doc: 'n', quote: 'refiere fiebre de 38 grados desde ayer y tos seca', section: 'hpi' },
      { doc: 'n', quote: 'niega fiebre', section: 'exam' },
    ],
    facts: [],
    expectFlags: ['negation_contradiction'], forbidFlags: [],
  },
  {
    id: 'I-portuguese', description: 'Documento clínico en portugués con encabezados locales',
    docs: [doc('pt', 'documento pt', PT)],
    items: [
      { doc: 'pt', quote: 'dispneia', section: 'chief' }, { doc: 'pt', quote: 'doente do sexo masculino com dispneia de esforço há 3 dias', section: 'hpi' },
      { doc: 'pt', quote: 'HTA, DM2', section: 'pmh' }, { doc: 'pt', quote: 'sem alergias medicamentosas conhecidas', section: 'allergies' },
      { doc: 'pt', quote: 'metformina 850 mg 12/12h', section: 'meds' }, { doc: 'pt', quote: 'TA 130/80 FC 90 SpO2 94%', section: 'vitals' },
      { doc: 'pt', quote: 'murmúrio vesicular diminuído na base direita', section: 'exam' },
      { doc: 'pt', quote: 'Hb 11,2 g/dL, leucócitos 12,4 10^3/µL', section: 'labs' }, { doc: 'pt', quote: 'ritmo sinusal', section: 'ecg' },
      { doc: 'pt', quote: 'pneumonia', section: 'diagnoses' }, { doc: 'pt', quote: 'internamento', section: 'plan' },
    ],
    facts: [
      { doc: 'pt', name: 'TA', value: '130/80', unit: null }, { doc: 'pt', name: 'FC', value: '90', unit: null },
      { doc: 'pt', name: 'Hb', value: '11,2', unit: 'g/dl' }, { doc: 'pt', name: 'Leucocitos', value: '12,4', unit: '10^3/µl' },
    ],
    expectFlags: [], forbidFlags: ['unit_missing', 'patient_mismatch', 'allergy_contradiction'],
  },
  {
    id: 'J-english', description: 'Documento clínico en inglés (decimales con punto, medicación diaria)',
    docs: [doc('en', 'document en', EN)],
    items: [
      { doc: 'en', quote: 'chest pain', section: 'chief' }, { doc: 'en', quote: 'man with 2 hours of pressure-like chest pain', section: 'hpi' },
      { doc: 'en', quote: 'hypertension, hyperlipidemia', section: 'pmh' }, { doc: 'en', quote: 'NKDA', section: 'allergies' },
      { doc: 'en', quote: 'aspirin 81 mg daily', section: 'meds' }, { doc: 'en', quote: 'atorvastatin 40 mg daily', section: 'meds' },
      { doc: 'en', quote: 'BP 150/90 HR 96 RR 18 SpO2 97%', section: 'vitals' }, { doc: 'en', quote: 'no distress, lungs clear', section: 'exam' },
      { doc: 'en', quote: 'troponin 0.04 ng/mL, Hb 14.1 g/dL', section: 'labs' }, { doc: 'en', quote: 'sinus rhythm, no ST changes', section: 'ecg' },
      { doc: 'en', quote: 'chest pain, ACS to be excluded', section: 'assessment' }, { doc: 'en', quote: 'serial troponins', section: 'plan' },
    ],
    facts: [
      { doc: 'en', name: 'TA', value: '150/90', unit: null }, { doc: 'en', name: 'Troponina', value: '0.04', unit: 'ng/ml' },
      { doc: 'en', name: 'Hb', value: '14.1', unit: 'g/dl' },
    ],
    expectFlags: [], forbidFlags: ['unit_missing', 'value_implausible'],
  },
  {
    id: 'K-unpunctuated-dictation', description: 'Dictado sin puntuación ni encabezados: no se estructura ni se inventa (límite conocido)',
    docs: [makeDoc({ id: 'dict', name: 'dictado', kind: 'dictation', text: DICTATION })],
    items: [{ doc: 'dict', quote: 'dolor toracico opresivo desde hace dos horas', section: 'unassigned' }],
    facts: [],
    expectFlags: [], forbidFlags: ['patient_mismatch', 'allergy_contradiction'],
  },
  {
    id: 'L-scanned-without-text', description: 'Documento escaneado sin capa de texto: se declara no leído, no se inventa contenido',
    docs: [makeDoc({ id: 'scan', name: 'informe escaneado', kind: 'pdf', text: '', scanned: true, pages: 2 })],
    items: [], facts: [],
    expectFlags: ['scanned_no_text'], forbidFlags: ['patient_mismatch'],
  },
  {
    id: 'M-abbreviations', description: 'Nota de urgencias con abreviaturas y encabezados no estándar (EA, Tto habitual, Dx)', heldOut: true,
    docs: [doc('m', 'nota urgencias', M_ABBR)],
    items: [
      { doc: 'm', quote: 'dolor abdominal', section: 'chief' }, { doc: 'm', quote: 'mujer de 45 años, dolor en fosa ilíaca derecha de 24 h, náuseas, sin vómitos', section: 'hpi' },
      { doc: 'm', quote: 'asma', section: 'pmh' }, { doc: 'm', quote: 'ibuprofeno', section: 'allergies' },
      { doc: 'm', quote: 'salbutamol inh si precisa', section: 'meds' }, { doc: 'm', quote: 'TA 118/72, FC 98, Tª 37,9, SatO2 98%', section: 'vitals' },
      { doc: 'm', quote: 'abdomen doloroso en FID, Blumberg positivo, defensa localizada', section: 'exam' },
      { doc: 'm', quote: 'leucocitos 14,2 10^3/µL, PCR 85 mg/L, creatinina 0,8 mg/dL', section: 'labs' },
      { doc: 'm', quote: 'apéndice no compresible de 9 mm', section: 'ultrasound' }, { doc: 'm', quote: 'apendicitis aguda', section: 'diagnoses' },
      { doc: 'm', quote: 'cirugía urgente, ayuno', section: 'plan' },
      { doc: 'm', quote: 'metamizol 2 g IV', section: 'treatments_given' }, { doc: 'm', quote: 'ondansetrón 4 mg IV', section: 'treatments_given' },
    ],
    facts: [
      { doc: 'm', name: 'TA', value: '118/72', unit: null }, { doc: 'm', name: 'FC', value: '98', unit: null }, { doc: 'm', name: 'T', value: '37,9', unit: null },
      { doc: 'm', name: 'Leucocitos', value: '14,2', unit: '10^3/µl' }, { doc: 'm', name: 'PCR', value: '85', unit: 'mg/l' }, { doc: 'm', name: 'Creatinina', value: '0,8', unit: 'mg/dl' },
    ],
    expectFlags: [], forbidFlags: ['patient_mismatch', 'unit_missing'],
  },
  {
    id: 'N-bulleted-history', description: 'Historia previa con listas, medicación sin dosis y suspensión narrada', heldOut: true,
    docs: [doc('n', 'historia', N_LIST, 'prior')],
    items: [
      { doc: 'n', quote: 'Hipertensión arterial', section: 'pmh' }, { doc: 'n', quote: 'Insuficiencia renal crónica estadio 3', section: 'pmh' },
      { doc: 'n', quote: 'Furosemida 40 mg c/24h', section: 'meds' }, { doc: 'n', quote: 'Bisoprolol 2,5 mg c/24h', section: 'meds' },
      { doc: 'n', quote: 'Insulina glargina 20 UI c/24h SC', section: 'meds' }, { doc: 'n', quote: 'Acenocumarol según pauta', section: 'meds' },
      { doc: 'n', quote: 'no conocidas', section: 'allergies' },
      { doc: 'n', quote: 'dependiente para vestirse, camina con andador', section: 'baseline' },
      { doc: 'n', quote: 'lleva tres días con astenia y edemas en miembros inferiores, ha suspendido furosemida por mareo', section: 'hpi' },
      { doc: 'n', quote: 'edemas con fóvea hasta rodillas, crepitantes bibasales', section: 'exam' }, { doc: 'n', quote: 'TA 98/55, FC 58, FR 22', section: 'vitals' },
      { doc: 'n', quote: 'creatinina 2,8 mg/dL, K 5,9 mmol/L, Na 131 mmol/L, Hb 10,4 g/dL', section: 'labs' },
    ],
    facts: [
      { doc: 'n', name: 'TA', value: '98/55', unit: null }, { doc: 'n', name: 'Creatinina', value: '2,8', unit: 'mg/dl' }, { doc: 'n', name: 'K', value: '5,9', unit: 'mmol/l' },
      { doc: 'n', name: 'Na', value: '131', unit: 'mmol/l' }, { doc: 'n', name: 'Hb', value: '10,4', unit: 'g/dl' },
    ],
    expectFlags: ['prior_document'], forbidFlags: ['allergy_contradiction', 'allergy_vs_med', 'patient_mismatch'],
  },
  {
    id: 'O-reference-ranges', description: 'Informe de laboratorio con intervalos de referencia y nombres largos', heldOut: true,
    docs: [doc('o', 'laboratorio', O_COLUMNS)],
    items: [
      { doc: 'o', quote: 'Hemoglobina 12,1 g/dL (13,0 - 17,0)', section: 'labs' }, { doc: 'o', quote: 'Leucocitos 15,8 x10^3/µL (4,0 - 11,0)', section: 'labs' },
      { doc: 'o', quote: 'Troponina T hs 45 ng/L', section: 'labs' }, { doc: 'o', quote: 'Dímero D 1200 ng/mL', section: 'labs' },
    ],
    facts: [
      { doc: 'o', name: 'Hb', value: '12,1', unit: 'g/dl' }, { doc: 'o', name: 'Leucocitos', value: '15,8', unit: '10^3/µl' },
      { doc: 'o', name: 'Plaquetas', value: '310', unit: '10^3/µl' }, { doc: 'o', name: 'Creatinina', value: '1,9', unit: 'mg/dl' },
      { doc: 'o', name: 'Troponina', value: '45', unit: 'ng/l' }, { doc: 'o', name: 'Dímero D', value: '1200', unit: 'ng/ml' },
    ],
    expectFlags: [], forbidFlags: ['unit_missing', 'unit_unexpected'],
  },
];
