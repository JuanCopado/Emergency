// F4 (decisión del propietario 10/12/2026): edad/sexo vacíos se completan desde demografía explícita única, con cita
// visible; nunca se sobrescriben ni se completan ante valores discordantes. Datos ficticios.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import { renderAt } from './render';

afterEach(cleanup);
const ageInput = () => document.querySelector<HTMLInputElement>('input[aria-label="Edad"]')!;
const sexSelect = () => document.querySelector<HTMLSelectElement>('select[aria-label="Sexo"]')!;
async function open(text: string) {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: text } });
  await screen.findByTestId('integration-note', {}, { timeout: 2500 });
}

it('campos vacíos: la propuesta muestra cita y procedencia y, al aplicar, completa edad y sexo', async () => {
  await open('Varón de 52 años. Motivo de consulta: fiebre y tos.');
  expect(screen.getByTestId('integration-demographics')).toHaveTextContent('Edad 52 años · cita «52 años»');
  expect(screen.getByTestId('integration-demographics')).toHaveTextContent('Sexo varón · cita «Varón»');
  fireEvent.click(screen.getByTestId('integration-apply'));
  expect(ageInput().value).toBe('52');
  expect(sexSelect().value).toBe('male');
  expect(screen.getByTestId('integration-apply-status')).toHaveTextContent('Edad/sexo completados desde el texto');
});

it('edad ya escrita a mano: no se sobrescribe; solo se propone el sexo vacío', async () => {
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  fireEvent.change(ageInput(), { target: { value: '60' } });
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Varón de 52 años. Motivo de consulta: fiebre.' } });
  await screen.findByTestId('integration-demographics', {}, { timeout: 2500 });
  expect(screen.getByTestId('integration-demographics')).not.toHaveTextContent('Edad 52');
  fireEvent.click(screen.getByTestId('integration-apply'));
  expect(ageInput().value).toBe('60');
  expect(sexSelect().value).toBe('male');
});

it('edades discordantes: no se completa la edad y el conflicto es visible', async () => {
  await open('Varón de 52 años. Motivo de consulta: disnea.\nPaciente de 60 años, varón, exfumador.');
  expect(screen.getByTestId('integration-demographics-conflict')).toHaveTextContent('No se completa edad');
  expect(screen.getByTestId('integration-demographics-conflict').className).toMatch(/(^|\s)text-warn(\s|$)/);
  fireEvent.click(screen.getByTestId('integration-apply'));
  expect(ageInput().value).toBe('');
});

it('sin demografía explícita: no hay propuesta ni relleno', async () => {
  await open('Motivo de consulta: hiperplasia prostática. Tratamiento habitual: tamsulosina.');
  expect(screen.queryByTestId('integration-demographics')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('integration-apply'));
  expect(ageInput().value).toBe('');
  expect(sexSelect().value).toBe('unknown');
});

it('C47 · edad contradictoria tras «Motivo:»: no se completa y el conflicto es visible', async () => {
  await open('Varón de 52 años. Motivo: tos.\nEdad: 15 años.');
  expect(screen.getByTestId('integration-demographics-conflict')).toHaveTextContent('No se completa edad');
  fireEvent.click(screen.getByTestId('integration-apply'));
  expect(ageInput().value).toBe('');
});
