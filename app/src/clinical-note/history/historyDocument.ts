/**
 * Professional text rendering of the structured clinical history (HC-LIBRE). Pure: it only arranges entries that
 * `buildClinicalHistory` already traced to the source. Labels are interface text; they never change a clinical value.
 */
import type { ClinicalHistory, Conflict, Entry, HcSectionId, LabPanel, LabRow, Study, StudyModality } from './clinicalHistory';
import { HC_SECTIONS, LAB_PANELS } from './clinicalHistory';
import { STUDY_STATUS_TEXT, WITH_RESULT } from './studyStatus';

export type HcLanguage = 'es' | 'pt' | 'en';
type Labels = {
  title: string; draft: string; pending: string; version: (version: string, batches: number) => string;
  sections: Record<HcSectionId, string>; notDocumented: string; notClassified: string;
  age: string; years: string; sex: string; sexValue: Record<'M' | 'F', string>; asWritten: string;
  sub: Record<'pmh' | 'pmh_surgical' | 'pmh_family' | 'habits' | 'baseline' | 'allergies' | 'meds' | 'vitals' | 'exam' | 'treatments_given' | 'evolution' | 'diagnoses' | 'assessment', string>;
  allergiesNotDocumented: string; allergiesUnknown: string; allergiesDenied: string; allergiesNoneKnown: string; medMentioned: string; sameAsChief: string; sameAsHpi: string;
  superseded: string; correctionPending: string; correctionConfirmed: string; reconConflicted: string; reconField: Record<string, string>; past: string; pastMeds: string; uncertain: string; ruledOut: string; inferred: string; edited: string;
  panels: Record<LabPanel, string>; trend: string; trendDir: Record<'up' | 'down' | 'stable', string>; unordered: string; reference: string; high: string; low: string; replaced: string; replacedByCorrection: string; correctionValue: string; notCurrent: string; impliedUnit: string;
  modality: Record<StudyModality, string>; reportOrigin: string; pendingStudy: string; noImageAnalysis: string;
  conflicts: string; clarify: string; conflict: (conflict: Conflict) => string; question: (conflict: Conflict) => string | null;
  unclassified: string; proposalsExcluded: string; source: (batch: number) => string;
};

const SECTIONS_ES: Record<HcSectionId, string> = {
  identification: 'Datos identificativos y demográficos', chief: 'Motivo de consulta', background: 'Antecedentes personales, quirúrgicos, familiares y hábitos',
  allergies_meds: 'Alergias y medicación habitual', hpi: 'Enfermedad actual', exam: 'Exploración física y constantes', tests: 'Pruebas complementarias',
  evolution: 'Evolución y tratamientos realizados', assessment: 'Valoración clínica y problemas activos', plan: 'Plan, interconsultas y destino documentado',
};
const SECTIONS_PT: Record<HcSectionId, string> = {
  identification: 'Dados de identificação e demográficos', chief: 'Motivo de consulta', background: 'Antecedentes pessoais, cirúrgicos, familiares e hábitos',
  allergies_meds: 'Alergias e medicação habitual', hpi: 'História da doença atual', exam: 'Exame objetivo e sinais vitais', tests: 'Exames complementares',
  evolution: 'Evolução e tratamentos efetuados', assessment: 'Avaliação clínica e problemas ativos', plan: 'Plano, interconsultas e destino documentado',
};
const SECTIONS_EN: Record<HcSectionId, string> = {
  identification: 'Identification and demographics', chief: 'Presenting complaint', background: 'Past medical, surgical and family history; habits',
  allergies_meds: 'Allergies and usual medication', hpi: 'History of present illness', exam: 'Physical examination and vital signs', tests: 'Investigations',
  evolution: 'Course and treatments given', assessment: 'Clinical assessment and active problems', plan: 'Plan, consultations and documented disposition',
};

const PARAM: Record<string, Record<HcLanguage, string>> = {
  weight: { es: 'peso', pt: 'peso', en: 'weight' }, hr: { es: 'FC', pt: 'FC', en: 'HR' }, bp: { es: 'TA', pt: 'PA', en: 'BP' }, temp: { es: 'temperatura', pt: 'temperatura', en: 'temperature' },
  age: { es: 'edad', pt: 'idade', en: 'age' }, sex: { es: 'sexo', pt: 'sexo', en: 'sex' },
};
const param = (key: string, lang: HcLanguage) => PARAM[key]?.[lang] ?? key;

const LABELS: Record<HcLanguage, Labels> = {
  es: {
    title: 'HISTORIA CLÍNICA', draft: 'Borrador estructurado automáticamente a partir de texto libre · requiere revisión médica',
    pending: 'CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · sin validación clínica de uso',
    version: (version, batches) => `Versión ${version} · ${batches} aportación(es) de texto · procesamiento local, sin modelos externos`,
    sections: SECTIONS_ES, notDocumented: 'No consta.', notClassified: 'No consta en el texto clasificado (hay texto sin clasificar: revisar).',
    age: 'Edad', years: 'años', sex: 'Sexo', sexValue: { M: 'varón', F: 'mujer' }, asWritten: 'según el texto',
    sub: { pmh: 'Antecedentes personales', pmh_surgical: 'Antecedentes quirúrgicos', pmh_family: 'Antecedentes familiares', habits: 'Hábitos', baseline: 'Situación basal',
      allergies: 'Alergias', meds: 'Medicación habitual', vitals: 'Constantes', exam: 'Exploración', treatments_given: 'Tratamientos realizados', evolution: 'Evolución',
      diagnoses: 'Diagnósticos', assessment: 'Valoración' },
    allergiesNotDocumented: 'Alergias: no consta (no se ha documentado; no equivale a «sin alergias»).', allergiesUnknown: 'desconocido / pendiente de confirmar',
    allergiesDenied: 'Alergias negadas expresamente (negación específica; no equivale a «sin alergias»)', allergiesNoneKnown: 'Ausencia de alergias conocidas, según el texto (declaración general escrita; requiere confirmación)', medMentioned: 'Medicación actual citada en antecedentes (fragmento literal)', sameAsChief: 'misma frase que el motivo de consulta', sameAsHpi: 'misma frase que la enfermedad actual',
    superseded: 'sustituido por una corrección posterior; no se usa en cálculos', correctionPending: 'corrección pendiente de confirmación médica; ningún cálculo dependiente hasta confirmarla',
    correctionConfirmed: 'valor vigente confirmado por el médico', reconConflicted: 'valor discordante sin conciliar; ningún cálculo dependiente',
    reconField: { weight: 'peso', age: 'edad', bp: 'presión arterial', glucose: 'glucemia', crcl: 'aclaramiento de creatinina', creatinine: 'creatinina', onsetMinutes: 'hora de inicio', allergy: 'alergias', anticoagulation: 'anticoagulación' },
    past: 'antecedente, no actual', pastMeds: 'Medicación previa o suspendida (no actual)', uncertain: 'no confirmado', ruledOut: 'descartado', inferred: 'sección inferida', edited: 'corregido por el médico',
    panels: { cbc: 'Hemograma', chemistry: 'Bioquímica / metabolismo', renal: 'Función renal', electrolytes: 'Electrolitos', liver: 'Perfil hepático', coagulation: 'Coagulación',
      blood_gas: 'Gasometría / equilibrio ácido-base', cardiac: 'Marcadores cardíacos', inflammation: 'Marcadores inflamatorios', other: 'Otros' },
    trend: 'Tendencia calculada de los valores documentados', trendDir: { up: 'ascenso', down: 'descenso', stable: 'sin cambio' },
    unordered: 'varios valores sin orden temporal verificable', reference: 'ref. aportada', high: 'por encima del intervalo aportado', low: 'por debajo del intervalo aportado',
    replaced: 'sustituido por informe corregido', replacedByCorrection: 'sustituido por una corrección posterior', correctionValue: 'valor corregido', notCurrent: 'no vigente tras la conciliación del médico; no se usa en cálculos', impliedUnit: '* unidad no escrita; se muestra la habitual del parámetro',
    modality: { ecg: 'ECG', xray: 'Radiografía', ct: 'TC', ultrasound: 'Ecografía / POCUS', mri: 'RM', imaging: 'Otra imagen', other: 'Otras pruebas' },
    reportOrigin: 'texto aportado del resultado; no es un informe oficial', pendingStudy: 'pendiente: no consta realización ni resultado', noImageAnalysis: 'No se ha analizado ninguna imagen: se reproduce el texto de los informes aportados.',
    conflicts: 'DATOS DISCORDANTES (se conservan todas las versiones)', clarify: 'ACLARACIONES QUE APORTAN VALOR CLÍNICO',
    conflict: c => ({
      vital_value_conflict: `${param(c.params.parameter ?? '', 'es')} con valores distintos sin hora que los diferencie: ${c.params.values}`,
      demographic_conflict: `${param(c.params.field ?? '', 'es')} discordante: ${c.params.values}`,
      laterality_conflict: `lateralidad discordante (${c.params.part}): izquierda y derecha en entradas distintas`,
      allergy_unknown: 'alergias desconocidas o pendientes de confirmar',
      med_habitual_and_suspended: `${c.params.drug}: consta como medicación habitual y como suspendido`,
      med_status_conflict: `${c.params.drug}: estado de la medicación discordante entre entradas`,
      med_dose_discrepancy: `${c.params.drug}: dosis distintas en entradas diferentes`,
      number_ambiguous: `${c.params.name}: la cifra «${c.params.value}» admite dos lecturas (separador de miles o decimal); se conserva tal como está escrita`,
      unit_missing: `${c.params.name}: la cifra «${c.params.value}» no lleva unidad propia; se conserva tal como está escrita`,
      lab_value_conflict: `${c.params.name}: valores distintos con la misma fecha y hora`,
      lab_value_undated_conflict: `${c.params.name}: valores distintos sin fecha u hora que los ordene`,
      fact_reconciliation: c.params.status === 'conflicted'
        ? `${LABELS.es.reconField[c.params.field ?? ''] ?? c.params.field}: valores discordantes sin conciliar (${c.params.options}); cálculo dependiente bloqueado`
        : `${LABELS.es.reconField[c.params.field ?? ''] ?? c.params.field}: corrección escrita${c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation' ? ` a ${c.params.candidate}` : ''}${c.params.superseded ? ` (sustituye a ${c.params.superseded})` : ''}; pendiente de confirmación médica, cálculo dependiente bloqueado`,
    // Untranslated codes keep their data, never as «key: value»: «name:» or «patient:» would trip the local identifier screen.
    } as Record<string, string>)[c.code] ?? `${c.code}${Object.keys(c.params).length ? ` (${Object.entries(c.params).map(([k, v]) => `${k} = ${v}`).join('; ')})` : ''}`,
    question: c => ({
      vital_value_conflict: c.params.parameter === 'weight' ? `¿Cuál es el peso actual (${c.params.values})?` : null,
      demographic_conflict: `¿Cuál es el dato correcto de ${param(c.params.field ?? '', 'es')} (${c.params.values})?`,
      laterality_conflict: `¿Qué lado es el afectado (${c.params.part})?`,
      allergy_unknown: '¿Se han podido confirmar las alergias?',
      med_dose_discrepancy: '¿Qué dosis de la medicación discordante es la vigente?',
      med_habitual_and_suspended: `¿Toma actualmente ${c.params.drug ?? 'el fármaco'}? Consta como habitual y como suspendido.`,
      allergy_vs_med: 'Hay una alergia documentada y un fármaco relacionado en la medicación: ¿se confirma?',
      lab_value_conflict: '¿Qué valor analítico discordante es el correcto?',
      number_ambiguous: `¿Qué cifra exacta tiene ${c.params.name} («${c.params.value}»)?`,
      fact_reconciliation: c.params.status === 'conflicted' ? `¿Cuál es el valor vigente de ${LABELS.es.reconField[c.params.field ?? ''] ?? c.params.field} (${c.params.options})?`
        : `¿Confirma la corrección de ${LABELS.es.reconField[c.params.field ?? ''] ?? c.params.field}${c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation' ? ` (${c.params.candidate})` : ''}?`,
    } as Record<string, string | null>)[c.code] ?? null,
    unclassified: 'TEXTO NO CLASIFICADO (conservado íntegro; asígnelo o descártelo)',
    proposalsExcluded: 'Esta historia contiene solo información documentada. Las propuestas de módulos de ayuda o planes se presentan aparte y no forman parte de ella.',
    source: batch => `aportación ${batch}`,
  },
  pt: {} as Labels, en: {} as Labels,
};
LABELS.pt = {
  ...LABELS.es, title: 'HISTÓRIA CLÍNICA', draft: 'Rascunho estruturado automaticamente a partir de texto livre · requer revisão médica',
  pending: 'CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · sem validação clínica de uso',
  version: (version, batches) => `Versão ${version} · ${batches} entrada(s) de texto · processamento local, sem modelos externos`,
  sections: SECTIONS_PT, notDocumented: 'Não consta.', notClassified: 'Não consta no texto classificado (há texto por classificar: rever).',
  age: 'Idade', years: 'anos', sex: 'Sexo', sexValue: { M: 'masculino', F: 'feminino' }, asWritten: 'segundo o texto',
  sub: { pmh: 'Antecedentes pessoais', pmh_surgical: 'Antecedentes cirúrgicos', pmh_family: 'Antecedentes familiares', habits: 'Hábitos', baseline: 'Situação basal',
    allergies: 'Alergias', meds: 'Medicação habitual', vitals: 'Sinais vitais', exam: 'Exame objetivo', treatments_given: 'Tratamentos efetuados', evolution: 'Evolução',
    diagnoses: 'Diagnósticos', assessment: 'Avaliação' },
  allergiesNotDocumented: 'Alergias: não consta (não documentado; não equivale a «sem alergias»).', allergiesUnknown: 'desconhecido / por confirmar',
  allergiesDenied: 'Alergias negadas expressamente (negação específica; não equivale a «sem alergias»)', allergiesNoneKnown: 'Ausência de alergias conhecidas, segundo o texto (declaração geral escrita; requer confirmação)', medMentioned: 'Medicação atual citada nos antecedentes (fragmento literal)', sameAsChief: 'mesma frase do motivo de consulta', sameAsHpi: 'mesma frase da doença atual',
  superseded: 'substituído por uma correção posterior; não é usado em cálculos', correctionPending: 'correção pendente de confirmação médica; nenhum cálculo dependente até a confirmar',
  correctionConfirmed: 'valor vigente confirmado pelo médico', reconConflicted: 'valor discordante não conciliado; nenhum cálculo dependente',
  reconField: { weight: 'peso', age: 'idade', bp: 'pressão arterial', glucose: 'glicemia', crcl: 'depuração de creatinina', creatinine: 'creatinina', onsetMinutes: 'hora de início', allergy: 'alergias', anticoagulation: 'anticoagulação' },
  past: 'antecedente, não atual', pastMeds: 'Medicação prévia ou suspensa (não atual)', uncertain: 'não confirmado', ruledOut: 'excluído', inferred: 'secção inferida', edited: 'corrigido pelo médico',
  panels: { cbc: 'Hemograma', chemistry: 'Bioquímica / metabolismo', renal: 'Função renal', electrolytes: 'Eletrólitos', liver: 'Perfil hepático', coagulation: 'Coagulação',
    blood_gas: 'Gasimetria / equilíbrio ácido-base', cardiac: 'Marcadores cardíacos', inflammation: 'Marcadores inflamatórios', other: 'Outros' },
  trend: 'Tendência calculada dos valores documentados', trendDir: { up: 'subida', down: 'descida', stable: 'sem alteração' },
  unordered: 'vários valores sem ordem temporal verificável', reference: 'ref. fornecida', high: 'acima do intervalo fornecido', low: 'abaixo do intervalo fornecido',
  replaced: 'substituído por relatório corrigido', replacedByCorrection: 'substituído por uma correção posterior', correctionValue: 'valor corrigido', notCurrent: 'não vigente após a conciliação do médico; não é usado em cálculos', impliedUnit: '* unidade não escrita; mostra-se a habitual do parâmetro',
  modality: { ecg: 'ECG', xray: 'Radiografia', ct: 'TC', ultrasound: 'Ecografia / POCUS', mri: 'RM', imaging: 'Outra imagem', other: 'Outros exames' },
  reportOrigin: 'texto fornecido do resultado; não é um relatório oficial', pendingStudy: 'pendente: não consta realização nem resultado', noImageAnalysis: 'Nenhuma imagem foi analisada: reproduz-se o texto dos relatórios fornecidos.',
  conflicts: 'DADOS DISCORDANTES (conservam-se todas as versões)', clarify: 'ESCLARECIMENTOS COM VALOR CLÍNICO',
  unclassified: 'TEXTO POR CLASSIFICAR (conservado na íntegra; atribua-o ou descarte-o)',
  proposalsExcluded: 'Esta história contém apenas informação documentada. As propostas de módulos de apoio ou planos apresentam-se à parte e não fazem parte dela.',
  conflict: c => {
    const field = LABELS.pt.reconField[c.params.field ?? ''] ?? c.params.field;
    const named = c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation';
    return ({
      vital_value_conflict: `${param(c.params.parameter ?? '', 'pt')} com valores diferentes sem hora que os distinga: ${c.params.values}`,
      demographic_conflict: `${param(c.params.field ?? '', 'pt')} discordante: ${c.params.values}`,
      laterality_conflict: `lateralidade discordante (${c.params.part}): esquerda e direita em entradas diferentes`,
      allergy_unknown: 'alergias desconhecidas ou por confirmar',
      med_habitual_and_suspended: `${c.params.drug}: consta como medicação habitual e como suspenso`,
      med_status_conflict: `${c.params.drug}: estado da medicação discordante entre entradas`,
      med_dose_discrepancy: `${c.params.drug}: doses diferentes em entradas distintas`,
      number_ambiguous: `${c.params.name}: o número «${c.params.value}» admite duas leituras (separador de milhares ou decimal); conserva-se tal como está escrito`,
      unit_missing: `${c.params.name}: o número «${c.params.value}» não tem unidade própria; conserva-se tal como está escrito`,
      lab_value_conflict: `${c.params.name}: valores diferentes com a mesma data e hora`,
      lab_value_undated_conflict: `${c.params.name}: valores diferentes sem data ou hora que os ordene`,
      fact_reconciliation: c.params.status === 'conflicted'
        ? `${field}: valores discordantes por conciliar (${c.params.options}); cálculo dependente bloqueado`
        : `${field}: correção escrita${named ? ` para ${c.params.candidate}` : ''}${c.params.superseded ? ` (substitui ${c.params.superseded})` : ''}; pendente de confirmação médica, cálculo dependente bloqueado`,
    } as Record<string, string>)[c.code] ?? LABELS.es.conflict(c);
  },
  question: c => {
    const field = LABELS.pt.reconField[c.params.field ?? ''] ?? c.params.field;
    const named = c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation';
    return ({
      vital_value_conflict: c.params.parameter === 'weight' ? `Qual é o peso atual (${c.params.values})?` : null,
      demographic_conflict: `Qual é o dado correto de ${param(c.params.field ?? '', 'pt')} (${c.params.values})?`,
      laterality_conflict: `Qual é o lado afetado (${c.params.part})?`,
      allergy_unknown: 'Foi possível confirmar as alergias?',
      med_dose_discrepancy: 'Qual das doses discordantes está em vigor?',
      med_habitual_and_suspended: `Toma atualmente ${c.params.drug ?? 'o fármaco'}? Consta como habitual e como suspenso.`,
      allergy_vs_med: 'Há uma alergia documentada e um fármaco relacionado na medicação: confirma-se?',
      lab_value_conflict: 'Qual é o valor analítico correto?',
      number_ambiguous: `Qual é o número exato de ${c.params.name} («${c.params.value}»)?`,
      fact_reconciliation: c.params.status === 'conflicted' ? `Qual é o valor vigente de ${field} (${c.params.options})?` : `Confirma a correção de ${field}${named ? ` (${c.params.candidate})` : ''}?`,
    } as Record<string, string | null>)[c.code] ?? null;
  },
  source: batch => `entrada ${batch}`,
};
LABELS.en = {
  ...LABELS.es, title: 'CLINICAL HISTORY', draft: 'Automatically structured draft from free text · requires clinician review',
  pending: 'CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · not clinically validated for use',
  version: (version, batches) => `Version ${version} · ${batches} text batch(es) · local processing, no external models`,
  sections: SECTIONS_EN, notDocumented: 'Not documented.', notClassified: 'Not documented in classified text (unclassified text exists: review).',
  age: 'Age', years: 'years', sex: 'Sex', sexValue: { M: 'male', F: 'female' }, asWritten: 'as written',
  sub: { pmh: 'Past medical history', pmh_surgical: 'Surgical history', pmh_family: 'Family history', habits: 'Habits', baseline: 'Baseline status',
    allergies: 'Allergies', meds: 'Usual medication', vitals: 'Vital signs', exam: 'Examination', treatments_given: 'Treatments given', evolution: 'Course',
    diagnoses: 'Diagnoses', assessment: 'Assessment' },
  allergiesNotDocumented: 'Allergies: not documented (this is not "no known allergies").', allergiesUnknown: 'unknown / to be confirmed',
  allergiesDenied: 'Allergies explicitly denied (specific denial; this is not "no known allergies")', allergiesNoneKnown: 'No known allergies, as written (general written statement; requires confirmation)', medMentioned: 'Current medication mentioned in the history (literal fragment)', sameAsChief: 'same sentence as the presenting complaint', sameAsHpi: 'same sentence as the present illness',
  superseded: 'replaced by a later correction; not used for calculations', correctionPending: 'correction pending clinician confirmation; no dependent calculation until confirmed',
  correctionConfirmed: 'current value confirmed by the clinician', reconConflicted: 'discordant value not reconciled; no dependent calculation',
  reconField: { weight: 'weight', age: 'age', bp: 'blood pressure', glucose: 'glucose', crcl: 'creatinine clearance', creatinine: 'creatinine', onsetMinutes: 'onset time', allergy: 'allergies', anticoagulation: 'anticoagulation' },
  past: 'past, not current', pastMeds: 'Previous or stopped medication (not current)', uncertain: 'not confirmed', ruledOut: 'ruled out', inferred: 'section inferred', edited: 'corrected by clinician',
  panels: { cbc: 'Full blood count', chemistry: 'Chemistry / metabolism', renal: 'Renal function', electrolytes: 'Electrolytes', liver: 'Liver panel', coagulation: 'Coagulation',
    blood_gas: 'Blood gas / acid-base', cardiac: 'Cardiac markers', inflammation: 'Inflammatory markers', other: 'Other' },
  trend: 'Trend computed from documented values', trendDir: { up: 'rising', down: 'falling', stable: 'unchanged' },
  unordered: 'several values without verifiable time order', reference: 'ref. supplied', high: 'above supplied interval', low: 'below supplied interval',
  replaced: 'replaced by corrected report', replacedByCorrection: 'replaced by a later correction', correctionValue: 'corrected value', notCurrent: 'not current after the clinician\'s reconciliation; not used for calculations', impliedUnit: '* unit not written; the usual unit of the parameter is shown',
  modality: { ecg: 'ECG', xray: 'X-ray', ct: 'CT', ultrasound: 'Ultrasound / POCUS', mri: 'MRI', imaging: 'Other imaging', other: 'Other tests' },
  reportOrigin: 'supplied result text; not an official report', pendingStudy: 'pending: not documented as performed, no result', noImageAnalysis: 'No image was analysed: the text of the supplied reports is reproduced.',
  conflicts: 'DISCORDANT DATA (all versions kept)', clarify: 'CLARIFICATIONS OF CLINICAL VALUE',
  unclassified: 'UNCLASSIFIED TEXT (kept in full; assign or discard it)',
  proposalsExcluded: 'This history contains documented information only. Proposals from support modules or plans are shown separately and are not part of it.',
  conflict: c => {
    const field = LABELS.en.reconField[c.params.field ?? ''] ?? c.params.field;
    const named = c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation';
    return ({
      vital_value_conflict: `${param(c.params.parameter ?? '', 'en')} with different values and no time to tell them apart: ${c.params.values}`,
      demographic_conflict: `discordant ${param(c.params.field ?? '', 'en')}: ${c.params.values}`,
      laterality_conflict: `discordant laterality (${c.params.part}): left and right in different batches`,
      allergy_unknown: 'allergies unknown or awaiting confirmation',
      med_habitual_and_suspended: `${c.params.drug}: recorded both as usual medication and as stopped`,
      med_status_conflict: `${c.params.drug}: medication status differs between batches`,
      med_dose_discrepancy: `${c.params.drug}: different doses in different batches`,
      number_ambiguous: `${c.params.name}: the figure «${c.params.value}» has two readings (thousands or decimal separator); kept as written`,
      unit_missing: `${c.params.name}: the figure «${c.params.value}» carries no unit of its own; kept as written`,
      lab_value_conflict: `${c.params.name}: different values with the same date and time`,
      lab_value_undated_conflict: `${c.params.name}: different values with no date or time to order them`,
      fact_reconciliation: c.params.status === 'conflicted'
        ? `${field}: unreconciled discordant values (${c.params.options}); dependent calculation blocked`
        : `${field}: written correction${named ? ` to ${c.params.candidate}` : ''}${c.params.superseded ? ` (replaces ${c.params.superseded})` : ''}; awaiting clinician confirmation, dependent calculation blocked`,
    } as Record<string, string>)[c.code] ?? LABELS.es.conflict(c);
  },
  question: c => {
    const field = LABELS.en.reconField[c.params.field ?? ''] ?? c.params.field;
    const named = c.params.candidate && c.params.field !== 'allergy' && c.params.field !== 'anticoagulation';
    return ({
      vital_value_conflict: c.params.parameter === 'weight' ? `What is the current weight (${c.params.values})?` : null,
      demographic_conflict: `What is the correct ${param(c.params.field ?? '', 'en')} (${c.params.values})?`,
      laterality_conflict: `Which side is affected (${c.params.part})?`,
      allergy_unknown: 'Have the allergies been confirmed?',
      med_dose_discrepancy: 'Which of the discordant doses is current?',
      med_habitual_and_suspended: `Is ${c.params.drug ?? 'the drug'} currently taken? It is recorded as usual and as stopped.`,
      allergy_vs_med: 'There is a documented allergy and a related drug in the medication: is it confirmed?',
      lab_value_conflict: 'Which discordant laboratory value is correct?',
      number_ambiguous: `What is the exact figure of ${c.params.name} («${c.params.value}»)?`,
      fact_reconciliation: c.params.status === 'conflicted' ? `What is the current value of ${field} (${c.params.options})?` : `Do you confirm the correction of ${field}${named ? ` (${c.params.candidate})` : ''}?`,
    } as Record<string, string | null>)[c.code] ?? null;
  },
  source: batch => `batch ${batch}`,
};
export const hcLabels = (lang: HcLanguage) => LABELS[lang];

/** Work 08/12: each reconciliation mark names the field (and the value as written) it refers to, so in «Peso 80 kg. ClCr vigente: 45 mL/min.»
 * the superseded weight never reads as a superseded creatinine clearance. Shared by the document and the history panel. */
export function reconMarks(entry: Entry, l: Labels): string[] {
  const role = { superseded: l.superseded, correction_pending: l.correctionPending, correction_confirmed: l.correctionConfirmed, conflicted: l.reconConflicted };
  return (entry.reconciliation?.marks ?? []).map(mark => `${l.reconField[mark.field] ?? mark.field}${mark.written ? ` ${mark.written}` : ''}${mark.interpreted?` → ${mark.interpreted}`:''}: ${role[mark.role]}`);
}
const flat = (text: string) => text.trim().replace(/\s*\n+\s*/g, ' ');
function qualifiers(entry: Entry, l: Labels, ownSubheading = false): string {
  const marks = [
    entry.unknown ? l.allergiesUnknown : null,
    entry.certainty === 'ruled_out' ? l.ruledOut : entry.certainty === 'suspected' && !entry.unknown ? l.uncertain : null,
    entry.temporality === 'past' && !ownSubheading ? l.past : null, entry.edited ? l.edited : null,
  ].filter(Boolean);
  const when = [entry.date, entry.time].filter(Boolean).join(' ');
  // One parenthesis per reconciled field, so neither the reader nor the export check can attach a mark to another field of the line.
  return `${when ? ` [${when}]` : ''}${marks.length ? ` (${marks.join('; ')})` : ''}${reconMarks(entry, l).map(mark => ` (${mark})`).join('')}`;
}
const line = (entry: Entry, l: Labels, withSource: boolean, ownSubheading = false) =>
  `- ${flat(entry.text)}${qualifiers(entry, l, ownSubheading)}${withSource ? ` ⟨${entry.provenance.map(source => l.source(source.batch)).join(', ')}⟩` : ''}`;

function labLine(row: LabRow, l: Labels): string {
  const values = row.values.map(value => {
    const when = [value.relative, value.date, value.time].filter(Boolean).join(' ');
    const ref = value.reference ? ` (${l.reference} ${value.reference}${value.outOfRange ? `; ${value.outOfRange === 'high' ? l.high : l.low}` : ''})` : '';
    return `${value.originalValue!==undefined?`${value.originalValue}${value.unit?` ${value.unit}`:''} → `:''}${value.value}${value.unit ? ` ${value.unit}` : ''}${when ? ` [${when}]` : ''}${ref}${value.notCurrent ? ` (${l.notCurrent})` : value.replaced ? ` (${value.replacedByCorrection ? l.replacedByCorrection : l.replaced})` : ''}${value.confirmed ? ` (${l.correctionConfirmed})` : value.correction ? ` (${l.correctionValue})` : ''}`;
  });
  const trend = row.trend ? `; ${l.trend}: ${row.trend.text} (${l.trendDir[row.trend.direction]})` : row.unordered ? `; ${l.unordered}` : '';
  return `  ${row.name}: ${values.join(' · ')}${trend}`;
}

/** `sections`: read-only projection of some sections (UX-PR220-01). Same renderer as the document, so every view shows the
 * same text; conflicts and unclassified text are always included and the document header is left to the host view. */
export type RenderOptions = { language: HcLanguage; withSources?: boolean; sections?: readonly HcSectionId[] };

/** The structured clinical history as a professional, editable plain-text document. */
export function renderHistory(history: ClinicalHistory, options: RenderOptions): string {
  const l = LABELS[options.language];
  const src = options.withSources !== false;
  const only = options.sections ? new Set(options.sections) : null;
  const out: string[] = only ? [] : [l.title, l.draft, l.pending, l.version(history.version, history.batches.length), ''];
  const empty = (id: HcSectionId) => (history.sectionStatus[id] === 'not_classified' ? l.notClassified : l.notDocumented);
  // In background sections and under the past-medication subheading the heading already says the data is past.
  const sub = (title: string, entries: Entry[], pastHeading = false) => (entries.length ? [`${title}:`, ...entries.map(entry => line(entry, l, src, pastHeading))] : []);
  HC_SECTIONS.forEach((id, index) => {
    if (only && !only.has(id)) return;
    out.push(`${index + 1}. ${l.sections[id].toUpperCase()}`);
    const body: string[] = [];
    if (id === 'identification') {
      const fmt = (list: { value: string; provenance: { batch: number; quote: string } }[], render: (value: string) => string) =>
        [...new Set(list.map(entry => entry.value))].map(value => `${render(value)} (${l.asWritten}${src ? `, ${l.source(list.find(entry => entry.value === value)!.provenance.batch)}` : ''})`).join(' / ');
      if (history.demographics.age.length) body.push(`${l.age}: ${fmt(history.demographics.age, value => `${value} ${l.years}`)}`);
      if (history.demographics.sex.length) body.push(`${l.sex}: ${fmt(history.demographics.sex, value => l.sexValue[value as 'M' | 'F'] ?? value)}`);
    } else if (id === 'background') {
      for (const section of ['pmh', 'pmh_surgical', 'pmh_family', 'habits', 'baseline'] as const) body.push(...sub(l.sub[section], history.sections.background.filter(entry => entry.section === section), true));
    } else if (id === 'allergies_meds') {
      // HC-PT-01: a documented allergy and a specific written denial are never listed together.
      const allergies = history.sections.allergies_meds.filter(entry => entry.section === 'allergies');
      // C43/F5: a general written statement («no conocidas») is shown as such; it is neither a specific denial nor «no consta».
      const general = allergies.filter(entry => entry.allergyPolarity === 'denied' && entry.allergyGeneral);
      const denied = allergies.filter(entry => entry.allergyPolarity === 'denied' && !entry.allergyGeneral);
      const positive = allergies.filter(entry => entry.allergyPolarity !== 'denied');
      body.push(...(positive.length ? sub(l.sub.allergies, positive) : denied.length || general.length ? [] : [l.allergiesNotDocumented]),
        ...sub(l.allergiesNoneKnown, general), ...sub(l.allergiesDenied, denied));
      if (!positive.length && !general.length && denied.length) body.push(l.allergiesNotDocumented);
      const meds = history.sections.allergies_meds.filter(entry => entry.section === 'meds');
      body.push(...sub(l.sub.meds, meds.filter(entry => entry.medStatus !== 'past')));
      if (history.medMentions.length) body.push(`${l.medMentioned}:`, ...history.medMentions.map(mention => `- ${flat(mention.text)}${src ? ` ⟨${l.source(mention.provenance.batch)}⟩` : ''}`));
      body.push(...sub(l.pastMeds, meds.filter(entry => entry.medStatus === 'past'), true));
    } else if (id === 'exam') {
      body.push(...sub(l.sub.vitals, history.vitals), ...sub(l.sub.exam, history.sections.exam));
    } else if (id === 'tests') {
      for (const panel of LAB_PANELS) {
        const rows = history.labs.filter(row => row.panel === panel);
        if (rows.length) body.push(`${l.panels[panel]}:`, ...rows.map(row => labLine(row, l)));
      }
      if (history.labs.some(row => row.values.some(value => value.unit?.endsWith('*')))) body.push(l.impliedUnit);
      const labItems = history.note.items.filter(item => item.section === 'labs' || item.section === 'blood_gas');
      if (src && labItems.length) body.push(`  (${labItems.map(item => `«${flat(item.text)}»`).join(' ')})`);
      const studies = history.studies;
      // REG-TEST-01..09: the written status of each test (same reading as the PDF/DOCX exporter); a supplied result keeps
      // its «not an official report» origin, a test without a result never reads as performed or reported.
      const statusText = STUDY_STATUS_TEXT[options.language];
      // A plainly pending study keeps the established wording; the finer exporter states (REG-TEST) use the exporter's labels.
      const studyOrigin = (study: Study) => (study.status === null ? l.reportOrigin : study.status === 'pending' ? l.pendingStudy
        : WITH_RESULT.has(study.status) ? `${l.reportOrigin}; ${statusText[study.status]}` : statusText[study.status]);
      for (const modality of ['ecg', 'xray', 'ct', 'ultrasound', 'mri', 'imaging', 'other'] as StudyModality[]) {
        const own = studies.filter(study => study.modality === modality);
        if (own.length) body.push(`${l.modality[modality]}:`, ...own.map((study: Study) => `- ${study.label ? `${study.label}: ` : ''}${flat(study.text)}${[study.date, study.time].some(Boolean) ? ` [${[study.date, study.time].filter(Boolean).join(' ')}]` : ''} (${studyOrigin(study)}${src ? `, ${l.source(study.provenance.batch)}` : ''})`));
      }
      if (studies.some(study => study.modality !== 'other' && study.modality !== 'ecg' && !study.pending)) body.push(l.noImageAnalysis);
    } else if (id === 'evolution') {
      body.push(...sub(l.sub.treatments_given, history.sections.evolution.filter(entry => entry.section === 'treatments_given')), ...sub(l.sub.evolution, history.sections.evolution.filter(entry => entry.section === 'evolution')));
    } else if (id === 'assessment') {
      body.push(...sub(l.sub.diagnoses, history.sections.assessment.filter(entry => entry.section === 'diagnoses')), ...sub(l.sub.assessment, history.sections.assessment.filter(entry => entry.section === 'assessment')));
    } else if (id === 'chief' && !history.sections.chief.length) {
      body.push(...(history.chiefFromHpi ?? []).map(entry => `${line(entry, l, src)} (${l.sameAsHpi})`));
    } else if (id === 'hpi' && !history.sections.hpi.length) {
      // HC-CLS-04: a reason for consultation that already documents its course is not «not documented» here; it is
      // referenced literally (same fragment, same source), never duplicated as a new fact.
      body.push(...(history.hpiFromChief ?? []).map(entry => `${line(entry, l, src)} (${l.sameAsChief})`));
    } else {
      body.push(...history.sections[id].map(entry => line(entry, l, src)));
    }
    out.push(...(body.length ? body : [empty(id)]), '');
  });
  if (history.conflicts.length) {
    out.push(l.conflicts, ...history.conflicts.map(conflict => `- ${l.conflict(conflict)}`), '');
    const questions = history.conflicts.filter(conflict => conflict.material).map(conflict => l.question(conflict)).filter((q): q is string => Boolean(q));
    if (questions.length) out.push(l.clarify, ...[...new Set(questions)].map(question => `- ${question}`), '');
  }
  if (history.unclassified.length) out.push(l.unclassified, ...history.unclassified.map(entry => line(entry, l, src)), '');
  if (!only) out.push(l.proposalsExcluded);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
