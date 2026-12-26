import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import copy from '../i18n/numericInput.json';
import { unreadNumberText } from '../clinical-note/narrativeNumberError';
import { resolveFast } from '../lib/fastResolver';
import Fast from '../pages/Fast';

function show(text: string) {
  render(<MemoryRouter><Fast /></MemoryRouter>);
  fireEvent.change(screen.getByTestId('fast-input'), { target: { value: text } });
  fireEvent.submit(screen.getByTestId('fast-input').closest('form')!);
}

describe('FAST says how to write a dose whose figure is not read', () => {
  afterEach(cleanup);

  it.each([
    'Bloqueo AV completo; iniciar isoprenalina 2,5 mcg/min.', 'Bloqueo AV completo; iniciar isoprenalina 2.500 mcg/min.',
    'BAV completo; iniciar isoprenalina 2,5 mcg/min.', 'noradrenalina 0,1 mcg/kg/min',
    'Iniciar noradrenalina ,5 mcg/kg/min en paciente de 60 kg.', 'noradrenalina .5 mcg/kg/min', 'dopamina a ,25 mcg/kg/min',
    'noradrenalina 2, 5 mcg/min', 'noradrenalina 2 , 5 mcg/min', 'noradrenalina 2. 5 mcg/min', "heparina 1'000 UI/h", 'noradrenalina 2·5 mcg/min', 'noradrenalina 1 000 mcg/min',
  ])('asks for it with a decimal point, and still reads no dose: %s', async text => {
    await i18n.changeLanguage('es');
    const read = resolveFast(text);
    expect(read).toMatchObject({ dose: null, doseUnread: true, doseRewrite: false, ambiguities: ['dose'] });
    show(text);
    expect(screen.getByTestId('fast-dose-unread')).toHaveTextContent('con punto decimal');
    expect(screen.queryByTestId('fast-dose-confirm')).toBeNull();
  });

  it.each([
    'Bloqueo AV completo; iniciar isoprenalina 2.5 mcg/min.', 'Bloqueo AV completo; iniciar isoprenalina 2 a 10 mcg/min.', 'Bloqueo AV completo; iniciar isoprenalina 2, 5 mcg/min.', 'Bloqueo AV completo; iniciar isoprenalina.',
    'Bloqueo AV completo; sin isoprenalina 2,5 mcg/min.', 'noradrenalina 5 o 10 mcg/min', 'noradrenalina 5 a 10 mcg/min', 'noradrenalina 5 mcg/min', 'Paciente grave. Noradrenalina 5 mcg/min', 'TA 120/80, FC 90. 5 mcg/min de noradrenalina', 'noradrenalina 5 mcg/min; dopamina 10 mcg/min', 'paciente de 72 kg, 80 años',
  ])('says nothing of it where the figure is read, is not the problem or is not there: %s', async text => {
    await i18n.changeLanguage('es');
    expect(resolveFast(text).doseUnread).toBe(false);
    show(text);
    expect(screen.queryByTestId('fast-dose-unread')).toBeNull();
  });

  it('says it once when the weight is not read either', async () => {
    await i18n.changeLanguage('es');
    show('Talla y peso 170,72 kg; noradrenalina 0,1 mcg/kg/min');
    expect(screen.getAllByText(unreadNumberText('es'))).toHaveLength(1);
  });

  it.each(Object.keys(copy))('uses the existing text of the language of the screen: %s', async language => {
    await i18n.changeLanguage(language);
    show('Bloqueo AV completo; iniciar isoprenalina 2,5 mcg/min.');
    expect(screen.getByTestId('fast-dose-unread')).toHaveTextContent(unreadNumberText(language));
    await i18n.changeLanguage('es');
  });
});
