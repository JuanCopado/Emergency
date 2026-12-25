import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs, getDrug } from '../data';
import i18n, { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
const at = [{ path: '/calculator', element: <Calculator /> }];
const withList = drugs.filter((d) => d.contraindications.length > 0).map((d) => d.id);
const withoutList = drugs.filter((d) => d.contraindications.length === 0).map((d) => d.id);

describe('calculadora · contraindicaciones', () => {
  it('los fármacos con lista propia son levosimendán y dexmedetomidina', () => {
    expect([...withList].sort()).toEqual(['dexmedetomidine', 'levosimendan']);
  });

  it.each(withList)('%s: muestra todas, antes de las precauciones y de los datos', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    const block = screen.getByTestId('calc-contraindications');
    expect(block).toHaveTextContent('Contraindications');
    expect(block.querySelectorAll('li')).toHaveLength(getDrug(id)!.contraindications.length);
    for (const text of getDrug(id)!.contraindications) expect(block.textContent).toContain(text);
    for (const later of ['calc-cautions', 'calc-drug'])
      expect(block.compareDocumentPosition(screen.getByTestId(later)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(withoutList)('%s: sin lista propia, no muestra el bloque', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    expect(screen.queryByTestId('calc-contraindications')).not.toBeInTheDocument();
  });

  it('aparece y desaparece al cambiar de fármaco', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'es');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'levosimendan' } });
    expect(screen.getByTestId('calc-contraindications')).toHaveTextContent('Contraindicaciones');
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'norepinephrine' } });
    expect(screen.queryByTestId('calc-contraindications')).not.toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').flatMap((l) => withList.map((id) => [l.code, id, l.htmlLang, l.dir] as const)))('%s, %s: título y texto en su idioma, sin inglés no pedido', async (lang, id, htmlLang, dir) => {
    vi.stubEnv('DEV', false);
    await renderAt(`/calculator?drug=${id}`, at, lang);
    const block = screen.getByTestId('calc-contraindications');
    const list = getDrug(id)!.contraindications;
    await waitFor(() => expect(block.querySelectorAll(`[lang="${htmlLang}"][dir="${dir}"]`)).toHaveLength(list.length));
    expect(block.querySelectorAll('[lang="en"]')).toHaveLength(0);
    for (const text of list) expect(block.textContent).not.toContain(text);
    const title = block.querySelector('h3')!.textContent;
    expect(title).toBe(i18n.t('drug.contraindications'));
    expect(title).not.toBe('Contraindications');
  });
});
