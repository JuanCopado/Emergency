import { describe, expect, it } from 'vitest';
import { emptyState } from '../clinical-note/integration/engine';
import { episodePlanFacts } from './episodePlanFacts';
import { isPatientWeight } from './patientWeight';

const plan = (text: string) => episodePlanFacts({ episodeId: 's', sourceRevision: 1, workspaceText: text, integration: emptyState(), age: '', ageUnit: 'years', therapyWeight: '', allergies: '', meds: '' }).values.weight;

describe('the episode takes a written weight only when it is the patient’s current one', () => {
  it.each([
    ['TA 120/80, 72 kg', '72'], ['120/80, 72 kg', '72'], ['T.A. 120/80, 72 kg', '72'], ['Constantes: TA 120/80, 72 kg', '72'], ['SpO₂ 96, 72 kg', '72'],
    ['Varón de 56 años, TA 120/80, 72 kg', '72'], ['Varón de 56 años. 72 kg.', '72'], ['Lactante de 7 meses, 6 kg', '6'], ['HTA, DM2, 72 kg', '72'], ['FC 90\n- 72 kg', '72'],
    ['Peso 72 kg', '72'], ['Dolor torácico, peso 72 kg', '72'], ['Peso actual 72 kg, pesaba 80 kg', '72'], ['72 kg', '72'], ['Habitación 12\n72.5 kg', '72.5'], ['Ingreso 22/12/2026. 72.5 kg.', '72.5'], ['a las 10:30, 72 kg', '72'],
    ['Paciente de 72 kg que ha perdido el conocimiento', '72'], ['Paciente de 72 kg que ha perdido 5 kg', '72'], ['Varón 72 kg perdidas hemáticas', '72'],
    ['Madre: 64 kg. Peso actual: 71 kg', '71'], ['Bolsa de suero: 3 kg. Peso actual: 71 kg', '71'], ['Gasto cardíaco bajo, 72 kg', '72'], ['Fibrinógeno bajo 72 kg', '72'], ['Previous weight: 69 kg. Current weight: 71 kg', '71'],
  ])('reads %j', (text, weight) => expect(plan(text)).toBe(weight));

  it.each([
    'La madre pesa 65 kg', 'A mãe pesa 63 kg', 'His mother weighs 68 kg', 'Madre, 64 kg', 'Madre, peso 64 kg', 'Madre\n64 kg', 'Madre, TA 118/76, 64 kg', '72 kg (madre)',
    'Bolsa de diálisis de 2 kg', 'The pump weighs 4 kg', 'Oxígeno portátil: 8 kg', 'Oxígeno portátil, TA 118/76, 8 kg', 'Hija, TA 118/76, 16 kg',
    'Hace dos años pesaba 74 kg', 'Last year he weighed 86 kg', 'Peso previo, TA 118/76, 69 kg', 'Peso estimado, TA 118/76, 67 kg', 'Peso ideal, TA 118/76, 61 kg', 'Estimated weight: 67 kg', '72 kg, estimado',
    'Peso al nacer: 3 kg', 'Birth weight, BP 118/76, 3 kg', 'Last discharge weight: 75 kg', 'Peso descartado, TA 118/76, 43 kg', 'Pérdida de peso, TA 118/76, 6 kg',
    'No pesa: 82 kg', 'Não pesa: 82 kg', 'Does not weigh: 82 kg', 'No pesa, TA 118/76, 82 kg',
    'Hb 12,72, 50 kg', 'FC 90-72, 50 kg', 'Una palabra desconocida, 72 kg', 'El peso bajó 5 kg', 'TA 120/80, bajó 5 kg', 'Peso bajo 5 kg', 'La madre con gasto bajo, 64 kg', 'La madre con fibrinógeno bajo 64 kg', 'Fibrinógeno bajó 5 kg', 'Dolor abdominal bajo 72 kg', 'Dolor abdominal bajo 5 kg', 'Gasto bajo 5 kg en un mes',
  ])('asks for the weight after %j', text => expect(plan(text)).toBeUndefined());

  it('two current weights still conflict', () => expect(plan('Peso actual: 74 kg. Peso actual: 71 kg')).toBeUndefined());

  it('an unknown word is never taken as the patient', () => {
    for (const word of ['cama', 'zzz', 'perro', 'dog', 'maleta', 'prótesis'])
      for (const text of [`${word} 72 kg`, `${word}, 72 kg`, `${word}: 72 kg`, `${word}, TA 120/80, 72 kg`, `72 kg ${word}`]) {
        const at = text.indexOf('72 kg');
        expect(isPatientWeight(text, at, at + 5), text).toBe(false);
      }
  });
});
