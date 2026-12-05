import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import ClinicalGuides from '../pages/ClinicalGuides';
import { renderAt } from './render';
import { getCanonicalGuide } from '../clinical-guides/canonical';
import { LANGUAGES } from '../i18n';
import readerControls from '../clinical-guides/readerControls.json';

const sources = import.meta.glob('../../../clinical/modules/*.md', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

afterEach(() => vi.restoreAllMocks());

it.each([
  ['/clinical/airway-rsi', 'airway-rsi'],
  ['/guides/airway-rsi', 'airway-rsi'],
  ['/guides/vasoactive-inotrope-infusions', 'vasoactive-inotrope-infusions'],
  ['/guides/clinical-scores-calculators', 'clinical-scores-calculators'],
  ['/guides/sepsis-shock', 'sepsis-shock'],
  ['/guides/vf-pvt', 'adult-cardiac-arrest'],
  ['/guides/asystole-pea', 'adult-cardiac-arrest'],
  ['/guides/coma', 'altered-consciousness'],
])('keeps originals in the corpus and presents a sourced learning pathway at %s', async (path, moduleId) => {
  const guide = getCanonicalGuide(moduleId)!;
  const file = sources[`../../../${guide.sourcePath}`]!.replace(/\r\n?/g, '\n');
  const preamble = file.split(/^## /m)[0]?.trim() ?? '';
  const section = file.split(`\n## ${moduleId}\n`)[1]?.split(/\n## /)[0]?.trim();
  expect(section).toBeTruthy();
  expect(guide.body).toBe([preamble, section].filter(Boolean).join('\n\n'));
  const library = path.startsWith('/clinical/');
  const { container } = await renderAt(path, [{
    path: library ? '/clinical/:id' : '/guides/:id', element: library ? <ClinicalLibrary /> : <ClinicalGuides />,
  }], 'es');
  const sheet = container.querySelector('.clinical-module-sheet, .clinical-guide-sheet')!;
  const pathway = screen.getByTestId('guide-learning');
  expect(within(pathway).getByTestId('guide-learning-steps').querySelectorAll('li').length).toBeGreaterThan(1);
  expect(within(pathway).getByTestId('guide-learning-references').textContent?.trim()).toBeTruthy();
  expect(sheet.querySelector('.canonical-body')).toBeNull();
  expect(sheet.textContent).not.toContain(section);
  const before = sheet.textContent;
  let printed: string | null = null;
  const print = vi.spyOn(window, 'print').mockImplementation(() => { printed = sheet.textContent; });
  fireEvent.click(screen.getByRole('button', { name: /PDF.*imprimir|Imprimir.*PDF/i }));
  expect(print).toHaveBeenCalledOnce();
  expect(printed).toBe(before);
});

it.each(LANGUAGES.map(({ code }) => code))('displays an authored pathway on both reading routes in %s', async language => {
  for (const [prefix, element] of [['/clinical', <ClinicalLibrary/>], ['/guides', <ClinicalGuides/>]] as const) {
    const view = await renderAt(`${prefix}/clinical-scores-calculators`, [{ path: `${prefix}/:id`, element }], language);
    const labels = readerControls[language as keyof typeof readerControls];
    expect(view.getByRole('button', { name: labels.print })).toBeInTheDocument();
    expect(view.container.querySelector('header .section-title, .clinical-guide-sheet header p')).toHaveTextContent(prefix === '/clinical' ? labels.module : labels.guide);
    const steps = view.getByTestId('guide-learning-steps');
    expect(steps.querySelectorAll('li').length).toBeGreaterThan(1);
    expect(steps.getAttribute('lang')).toBeTruthy();
    expect(view.container.querySelector('.canonical-body')).toBeNull();
    view.unmount();
  }
});
