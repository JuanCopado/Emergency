import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '../i18n';
import i18n from '../i18n';
import Fast from '../pages/Fast';
import { FAST_MAX_LENGTH, resolveFast } from './fastResolver';
import { pasteLossLines } from './pasteLossLines';

function Box({ max }: { max?: number }) {
  const [value, setValue] = useState('');
  return <input aria-label="box" value={value} maxLength={max} onChange={e => setValue(e.target.value)} onPaste={e => pasteLossLines(e, setValue)} />;
}
const paste = (box: HTMLElement, text: string) => fireEvent.paste(box, { clipboardData: { getData: () => text } });

describe('text pasted into a one-line box', () => {
  it('keeps the end of the line after a loss of weight, where the cursor is', async () => {
    render(<Box />);
    const box = screen.getByLabelText<HTMLInputElement>('box');
    await userEvent.type(box, 'Varón. Fiebre');
    box.setSelectionRange(7, 7);
    paste(box, 'Pérdida de peso\r\n72 kg\r\n');
    expect(box.value).toBe('Varón. Pérdida de peso, 72 kg Fiebre');
    expect(box.selectionStart).toBe(30);
  });
  it('leaves any other paste to the browser', () => {
    render(<Box />);
    const box = screen.getByLabelText('box');
    for (const text of ['Fiebre\n72 kg', 'Pérdida de peso 5 kg', 'Pérdida de peso\r\nAstenia']) expect(paste(box, text), text).toBe(true);
    expect(paste(box, 'Pérdida de peso\n72 kg')).toBe(false);
  });
  it('does not go over the length of the box', () => {
    render(<Box max={20} />);
    const box = screen.getByLabelText<HTMLInputElement>('box');
    paste(box, 'Pérdida de peso\n72 kg');
    expect(box.value).toBe('Pérdida de peso, 72 ');
  });
  it('asks to review the figure in FAST', async () => {
    await i18n.changeLanguage('es');
    render(<MemoryRouter initialEntries={['/fast']}><Fast /></MemoryRouter>);
    const box = screen.getByTestId<HTMLInputElement>('fast-input');
    expect(box.maxLength).toBe(FAST_MAX_LENGTH);
    paste(box, 'noradrenalina, pérdida de peso\n72 kg');
    expect(box.value).toBe('noradrenalina, pérdida de peso, 72 kg');
    expect(resolveFast(box.value)).toMatchObject({ weightKg: null, ambiguities: ['weight'] });
  });
});
