import { foldAccents } from '../lib/weightChange';

// Whether a written weight belongs to the patient now. It accepts what it can recognise and leaves the rest for the
// clinician: a list of exceptions ("mother", "bag", "last year"...) can never be complete, so an unknown word is a "no".
const fold = (text: string) => foldAccents(text)
  .replace(/\b([tp])\.\s?a\./gu, '$1a');
const words = (text: string) => new Set(text.trim().split(/\s+/));
const LABEL = words('peso pesa pesando weight weighs weighing bodyweight bw wt poids gewicht');
const PATIENT = words('paciente doente utente patient varon hombre mujer homem mulher male female man woman masculino femenino feminino adulto adulta adult nino nina crianca menino menina bebe lactante lactente neonato rn infant newborn child boy girl baby embarazada gestante gravida pregnant senor senora anos ano meses mes dias years year yr yrs yo months month old edad idade age');
const VITAL = words('ta pa bp tas tad tam map pam mmhg fc hr lpm bpm fr rr rpm spo2 spo sato2 sato sat fio2 temperatura temperature temp t afebril apiretico afebrile glucemia glicemia glucosa glicose glucose bmtest dextro mg dl mgdl mmol l meq g gcs glasgow ecg eva evn vas nrs urea bun apgar nihss hb hemoglobina hemoglobin creatinina creatinine cr na k potasio potassium sodio sodium pcr crp lactato lactate inr talla altura estatura height imc bmi cm m m2 c min ml constantes vitales vitais vitals signos sinais signs tension arterial presion pressao pressure blood blutdruck arterielle pressione arteriosa gasto cardiaco urinario sistolico hematocrito fibrinogeno bajo alto');
/** Common background and admission data written beside the measurements («HTA, DM2, 72 kg»). */
const BACKGROUND = words('hta dm dm1 dm2 epoc dpoc copd nyha diabetes diabetico diabetica diabetic hipertenso hipertensa hipertension hipertensao hypertension tipo grado grau type grade ingreso admissao admission habitacion quarto room box triaje triagem triage urgencias urgencia emergencia fecha data date hora las as');
const GLUE = words('de del da do el la o a os as the un una um uma an con com with y e and es is tiene tem has su seu sua his her en em in at to por of kg kgs kilos quilos corporal body real actual atual current currently actualmente atualmente ahora agora now hoy hoje today medido medida measured');
/** A person or thing that is not the patient, or a weight that is not the current measured one. */
const FOREIGN = /(?<![a-z])(?:madre|padre|mae|pai|mother|father|mom|mum|dad|parents?|herman[oa]s?|irma[o]?s?|brothers?|sisters?|abuel[oa]s?|avos?|grand(?:mother|father)|espos[oa]|marido|wife|husband|spouse|pareja|partner|companheir[oa]|ti[oa]s?|prim[oa]s?|cuidador(?:es|as?)?|caregiver|acompan(?:ante|hante)s?|donantes?|doador(?:es|as?)?|donors?|familiar(?:es)?|relatives?|conyuge|bolsas?|bags?|sacos?|bombas?|pumps?|maquinas?|machines?|camillas?|macas?|stretcher|cama|bed|sillas?|cadeiras?|(?:wheel)?chair|equip[a-z]*|devices?|dispositivos?|aparatos?|aparelhos?|botellas?|garrafas?|bottles?|cilindros?|cylinders?|bombonas?|mochilas?|backpack|maletas?|cargas?|load|objetos?|objects?|feto|fetus)(?![a-z])/u;
const NOT_NOW = /(?<![a-z])(?:previ[oa]s?|previous|prior|anterior(?:es)?|estimad[oa]s?|estimated|habitual(?:es)?|usual|basal|baseline|ideal|ajustad[oa]|adjusted|objetivo|target|sec[oa]|dry|ayer|ontem|yesterday|antes|before|pesaba|pesava|weighed|(?:last|past)\s+(?:year|month|week)|pass?ad[oa]s?|ago|(?:hace|ha)\s+[a-z0-9]+\s+(?:dias?|semanas?|mes|meses|anos?))(?![a-z])/u;
const CLAUSE = /[;()]|,(?!\d)|\s[-\u2013\u2014]\s/u;

const tokens = (clause: string) => clause.match(/[a-zªº°]+\d?|\d+(?:[.,]\d+)*|[^\s\w]/gu) ?? [];
function known(clause: string): boolean {
  return tokens(clause).every(token => LABEL.has(token) || PATIENT.has(token) || VITAL.has(token) || BACKGROUND.has(token) || GLUE.has(token)
    || /^\d+(?:\.\d+)?$/u.test(token) || /^[:=./%]$/u.test(token));
}
/** «120/80» alone is a blood pressure. */
const PRESSURE = /^\s*\d{2,3}\/\d{2,3}\s*$/u;
const names = (clause: string, ...sets: Set<string>[]) => tokens(clause).some(token => sets.some(set => set.has(token)));

/** `text.slice(start, end)` is a weight with its unit. True only when the written context says nothing that could make it
 * someone else's, something else's or a former weight. */
export function isPatientWeight(text: string, start: number, end: number): boolean {
  const before = fold(text.slice(Math.max(0, start - 400), start)), after = fold(text.slice(end, end + 120));
  const sentences = before.split(/\n|[.!?](?=\s)/u), sentence = sentences.pop() ?? '';
  const clauses = sentence.split(CLAUSE), own = (clauses.pop() ?? '').replace(clauses.length ? /^$/u : /^\s*[-*\u2022]\s+/u, '');
  const tail = after.split(/\n|[.!?](?=\s|$)/u)[0]!.split(CLAUSE);
  // «Paciente de 72 kg que ha perdido el conocimiento»: after a named patient only a foreign or former mark matters.
  const named = names(own, LABEL, PATIENT), rest = tail[0] ?? '';
  if (!known(own) || (named ? FOREIGN.test(rest) || NOT_NOW.test(rest) : !known(rest))) return false;
  const near = [...tail].slice(1, 2).join(' ').trim().split(/\s+/).slice(0, 4).join(' ');
  if (FOREIGN.test(near) || NOT_NOW.test(near)) return false;
  const previous = clauses.filter(clause => clause.trim());
  // «Madre, peso 64 kg»: a label does not say whose weight it is when the clause before names someone else.
  if (named) return !FOREIGN.test(previous.at(-1) ?? '') && !NOT_NOW.test(previous.at(-1) ?? '');
  // An unlabelled figure needs a patient, a label or a vital sign right before it, or nothing at all.
  const context = previous.length ? sentence : sentences.filter(line => line.trim()).at(-1) ?? '';
  if (!context.trim()) return true;
  const all = context.split(CLAUSE).filter(clause => clause.trim()), last = all.at(-1) ?? '';
  return all.every(known) && (names(last, LABEL, PATIENT, VITAL, BACKGROUND) || PRESSURE.test(last)) && !NOT_NOW.test(context);
}
