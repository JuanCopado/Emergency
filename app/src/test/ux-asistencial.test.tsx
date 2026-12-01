import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import Calculator from '../pages/Calculator';
import ClinicalNote from '../pages/ClinicalNote';
import Fast from '../pages/Fast';
import Home from '../pages/Home';
import Settings from '../pages/Settings';
import { renderAt } from './render';

const Where = () => <p aria-label="Destination">{window.location.pathname}</p>;
const stub = (path: string) => ({ path, element: <p data-testid={`page${path}`}>{path}</p> });
const homeRoutes = [
  { path: '/', element: <Home /> }, stub('/calculator'), stub('/clinical-note'), stub('/drugs'), stub('/procedures'), stub('/pediatrics'),
  stub('/scores'), stub('/guides'), stub('/clinical'), stub('/settings'), stub('/about'), { path: '/drugs/:id', element: <p data-testid="drug-page">drug</p> },
];

beforeEach(() => localStorage.clear());

describe('P1 · pending validation is visible on every screen', () => {
  it.each(['es', 'en', 'pt', 'zh'])('shows the status in the sticky header of every main screen in %s', async lang => {
    for (const [path, element] of [['/', <Home key="h" />], ['/calculator', <Calculator key="c" />], ['/clinical-note', <ClinicalNote key="n" />], ['/settings', <Settings key="s" />]] as const) {
      const view = await renderAt(path, [{ path, element }], lang);
      const strip = screen.getByTestId('validation-strip');
      expect(strip.closest('header'), path).not.toBeNull();
      expect(strip).toHaveTextContent(i18n.t('draft.short'));
      expect(strip).toHaveAttribute('role', 'note');
      view.unmount();
    }
  });
  it('has the status in all 14 interface languages, never falling back to English except in English', async () => {
    for (const code of ['es', 'en', 'pt', 'zh', 'fr', 'de', 'it', 'ru', 'ja', 'ko', 'hi', 'tr', 'id', 'ar']) {
      const short = i18n.getFixedT(code)('draft.short');
      const more = i18n.getFixedT(code)('draft.more');
      expect(short, code).toBeTruthy();
      if (code !== 'en') { expect(short, code).not.toBe(i18n.getFixedT('en')('draft.short')); expect(more, code).not.toBe(i18n.getFixedT('en')('draft.more')); }
    }
  });
});

describe('P1 · no example number in the weight fields', () => {
  it('the infusion calculator weight has no placeholder', async () => {
    await renderAt('/calculator', [{ path: '/calculator', element: <Calculator /> }], 'es');
    expect(screen.getByTestId('calc-weight')).not.toHaveAttribute('placeholder');
  });
  it.each(['es', 'en', 'pt', 'zh'])('the quick query example carries no figure in %s', async lang => {
    await renderAt('/fast', [{ path: '/fast', element: <Fast /> }], lang);
    const placeholders = [...document.querySelectorAll('input[placeholder], textarea[placeholder]')].map(el => el.getAttribute('placeholder') ?? '');
    expect(placeholders.filter(text => /\d/.test(text) && !/^\d{1,2}:\d{2}$/.test(text))).toEqual([]);
  });
});

describe('P1 · Clinical note header on a phone', () => {
  it('has a single compact title, the status chips and the tabs before any long text', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { level: 1 })).toHaveTextContent('Nota clínica');
    const status = within(main).getByTestId('note-status');
    expect(status.querySelectorAll('.chip')).toHaveLength(3);
    const details = within(main).getByTestId('note-details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByTestId('note-encounter')).toHaveTextContent(/[0-9a-f-]{8,}/);
    expect(within(main).getByTestId('note-tab-history')).toBeVisible();
    expect(main.textContent).toMatch(/comprobación automática es limitada/i);
  });
});

describe('Home by care task', () => {
  it('lists the tasks in order of use with one link each and keeps the global search first', async () => {
    await renderAt('/', homeRoutes, 'es');
    const nav = screen.getByRole('navigation', { name: 'Accesos clínicos' });
    const hrefs = within(nav).getAllByRole('link').map(link => link.getAttribute('href'));
    expect(hrefs.slice(0, 7)).toEqual(['/calculator', '/clinical-note', '/drugs', '/procedures', '/pediatrics', '/scores', '/guides']);
    expect(screen.getAllByTestId('home-global-search')).toHaveLength(1);
    const main = screen.getByRole('main');
    expect(main.querySelectorAll('a[href="/calculator"]')).toHaveLength(1);
    expect(main.querySelector('[data-testid=home-global-search]')!.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('no longer repeats the draft banner or the eight shortcut chips', async () => {
    await renderAt('/', homeRoutes, 'es');
    expect(screen.queryByTestId('draft-banner')).toBeNull();
    expect(screen.getAllByTestId('validation-strip')).toHaveLength(1);
  });
});

describe('global search', () => {
  it('opens from the header and from the first screen, finds tools and drugs, and navigates by keyboard', async () => {
    const user = userEvent.setup();
    await renderAt('/', homeRoutes, 'es');
    await user.click(screen.getByTestId('home-global-search'));
    const dialog = screen.getByRole('dialog', { name: 'Buscar herramientas y fármacos' });
    const input = within(dialog).getByRole('combobox');
    expect(input).toHaveFocus();
    await user.type(input, 'perfus');
    const options = within(dialog).getAllByRole('option');
    expect(options[0]).toHaveTextContent(/calculadora/i);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByTestId('page/calculator')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('reaches a drug sheet and shows an empty state without a made-up result', async () => {
    const user = userEvent.setup();
    await renderAt('/', homeRoutes, 'es');
    await user.click(screen.getByTestId('open-tool-search'));
    const input = within(screen.getByRole('dialog')).getByRole('combobox');
    await user.type(input, 'noradrenalina');
    const drug = within(screen.getByRole('dialog')).getAllByRole('option').find(option => option.getAttribute('data-kind') === 'drug');
    expect(drug).toBeTruthy();
    await user.clear(input);
    await user.type(input, 'zzzz-sin-resultado');
    expect(within(screen.getByRole('dialog')).queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByTestId('tool-search-empty')).toBeInTheDocument();
  });
  it('opens with "/" outside a field, closes with Escape and returns focus to the header button', async () => {
    const user = userEvent.setup();
    await renderAt('/', homeRoutes, 'en');
    await user.keyboard('/');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('open-tool-search')).toHaveFocus();
  });
  it('does not select or submit while an IME composition is active', async () => {
    await renderAt('/', homeRoutes, 'zh');
    fireEvent.click(screen.getByTestId('open-tool-search'));
    const input = within(screen.getByRole('dialog')).getByRole('combobox');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '输液' } });
    expect(fireEvent.keyDown(input, { key: 'Enter', isComposing: true })).toBe(false);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('"More" menu and navigation', () => {
  it('keeps four primary destinations plus "More", and "More" holds the rest without repeating them', async () => {
    const user = userEvent.setup();
    await renderAt('/', homeRoutes, 'es');
    const bottom = screen.getAllByRole('navigation', { name: 'Navegación principal' }).find(nav => nav.className.includes('fixed'))!;
    expect(within(bottom).getAllByRole('link')).toHaveLength(4);
    const button = within(bottom).getByRole('button', { name: 'Más' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const panel = within(bottom).getByTestId('more-menu-panel');
    const hrefs = within(panel).getAllByRole('link').map(link => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/procedures', '/pediatrics', '/scores', '/guides', '/clinical', '/settings', '/about']));
    expect(hrefs).not.toContain('/calculator');
    expect(hrefs).not.toContain('/drugs');
    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    await user.click(within(screen.getByTestId('more-menu-panel')).getByRole('link', { name: /Escalas/ }));
    expect(await screen.findByTestId('page/scores')).toBeInTheDocument();
    expect(screen.queryByTestId('more-menu-panel')).toBeNull();
  });
  it('marks the current page and keeps every header control named', async () => {
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'en');
    const header = screen.getByRole('banner');
    for (const control of within(header).getAllByRole('button')) expect(control, control.outerHTML).toHaveAccessibleName();
    expect(within(header).getAllByRole('link', { current: 'page' }).length).toBeGreaterThanOrEqual(1);
  });
});

describe('four independent languages and the country', () => {
  it('the note output language is its own choice: changing the interface language does not move it', async () => {
    const user = userEvent.setup();
    await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
    const select = screen.getByTestId('note-output-language') as HTMLSelectElement;
    expect(select.value).toBe('ui');
    await user.selectOptions(select, 'zh');
    expect(select.value).toBe('zh');
    await act(async () => { await i18n.changeLanguage('en'); });
    expect((screen.getByTestId('note-output-language') as HTMLSelectElement).value).toBe('zh');
    expect(screen.getByText(/independent of the interface language, the language of imported documents and the country of practice/i)).toBeInTheDocument();
  });
  it('the country of practice stays in Settings and is not tied to the interface language', async () => {
    await renderAt('/settings', [{ path: '/settings', element: <Settings /> }], 'ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('group', { name: i18n.t('referenceContext.title') })).toBeInTheDocument();
    expect(screen.getAllByTestId('validation-strip')).toHaveLength(1);
  });
});

void Where;
