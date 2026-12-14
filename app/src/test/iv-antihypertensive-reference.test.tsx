import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import ClinicalGuides from '../pages/ClinicalGuides';
import { renderAt } from './render';

const moduleId = 'iv-antihypertensive-selection';
const languages = [
  ['es', 'Referencia informativa de antihipertensivos IV'],
  ['pt', 'Referência informativa de anti-hipertensores IV'],
  ['en', 'IV antihypertensive reference information'],
  ['zh', '静脉降压药参考信息'],
] as const;
const drugs = ['nicardipine', 'labetalol', 'clevidipine', 'esmolol', 'nitroglycerin', 'hydralazine', 'nitroprusside'];
const routes = [
  { path: '/clinical/:id', element: <ClinicalLibrary /> },
  { path: '/guides/:id', element: <ClinicalGuides /> },
];

function selectors(panel: HTMLElement) {
  const controls = within(panel).getAllByRole('combobox');
  expect(controls).toHaveLength(2);
  return controls as [HTMLSelectElement, HTMLSelectElement];
}

for (const base of ['/clinical', '/guides']) {
  describe(`${base} informational product reference`, () => {
    it.each([
      ['labetalol', 'Labetalol Pharmakern', '5767504'],
      ['esmolol', 'Brevibloc', '5303045'],
      ['nitroglycerin', 'Gtn', '2585081'],
    ])('separates Portuguese %s documentary identity from an operational profile', async (id, product, registration) => {
      const user = userEvent.setup();
      await renderAt(`${base}/${moduleId}`, routes, 'en');
      const panel = screen.getByRole('region', { name: languages[2][1] });
      const [drug, country] = selectors(panel);
      await user.selectOptions(drug, id);
      expect(within(panel).queryByRole('article')).not.toBeInTheDocument();
      await user.selectOptions(country, 'PT');
      const document = within(panel).getByRole('article');
      expect(document).toHaveTextContent(product);
      expect(document).toHaveTextContent(registration);
      expect(panel).toHaveTextContent('Current national status and local stock remain unverified');
      expect(panel).toHaveTextContent('Not enabled: information only');
      if (id === 'labetalol') expect(panel).toHaveTextContent('original labetalol product in the compound source remains unidentified');
      if (id === 'nitroglycerin') {
        expect(document).toHaveTextContent('11/2022');
        expect(document).toHaveTextContent('Sections 4.2 and 4.3 differ');
      }
      expect(panel.querySelector('input, output, button')).toBeNull();
      expect(panel).not.toHaveTextContent(/mg\/h|mL\/h/);
      await user.selectOptions(drug, 'nicardipine');
      expect(within(panel).queryByRole('article')).not.toBeInTheDocument();
      expect(panel).not.toHaveTextContent(registration);
    });
    it.each(languages)('requires manual drug and jurisdiction even in %s', async (lang, name) => {
      await renderAt(`${base}/${moduleId}`, routes, lang);
      const panel = screen.getByRole('region', { name });
      const selects = selectors(panel);
      expect(selects).toHaveLength(2);
      expect(selects[0]).toHaveValue('');
      expect(selects[1]).toHaveValue('');
      expect(within(selects[0]).getAllByRole('option').map(option => option.getAttribute('value'))).toEqual(['', ...drugs]);
      expect(within(selects[1]).getAllByRole('option').map(option => option.getAttribute('value'))).toEqual(['', 'US', 'ES', 'PT']);
      expect(panel).toHaveTextContent('CLINICALLY_PENDING');
      expect(within(panel).queryByRole('article')).not.toBeInTheDocument();
      expect(within(panel).queryByRole('link')).not.toBeInTheDocument();
      expect(panel.querySelector('input, output, button')).toBeNull();
    });

    it('separates US/ES source scope and keeps Portugal unknown through a language change', async () => {
      const user = userEvent.setup();
      await renderAt(`${base}/${moduleId}`, routes, 'en');
      const panel = screen.getByRole('region', { name: languages[2][1] });
      const [drug, country] = selectors(panel);
      await user.selectOptions(drug, 'clevidipine');
      expect(within(panel).queryByRole('link')).not.toBeInTheDocument();
      await user.selectOptions(country, 'US');
      expect(within(panel).getByRole('link')).toHaveAttribute('href', expect.stringContaining('dailymed.nlm.nih.gov'));
      expect(panel).toHaveTextContent('Not enabled: information only');
      await user.selectOptions(country, 'ES');
      expect(within(panel).getByRole('link')).toHaveAttribute('href', 'https://cima.aemps.es/cima/dochtml/ft/76595/FT_76595.html');
      expect(panel).toHaveTextContent('Adult perioperative rapid BP reduction');
      expect(panel).not.toHaveTextContent('a6826aa3-fabb-4ff1-a7a3-cd4c34e3a330');
      await user.selectOptions(country, 'PT');
      expect(within(panel).queryByRole('article')).not.toBeInTheDocument();
      expect(panel).toHaveTextContent('this proves neither absence nor stock');
      expect(within(panel).getByRole('link')).toHaveAttribute('href', expect.stringContaining('infarmed.pt'));
      await user.selectOptions(screen.getByTestId('language-switcher'), 'pt');
      const translated = await screen.findByRole('region', { name: languages[1][1] });
      expect(selectors(translated)[0]).toHaveValue('clevidipine');
      expect(selectors(translated)[1]).toHaveValue('PT');
      expect(translated).toHaveTextContent('não demonstra ausência nem stock');
      expect(translated.querySelector('input, output, button')).toBeNull();
    });

    it.each([
      ['es', 'es', 'La ausencia de broncoespasmo activo', 'asma bronquial o enfermedad obstructiva', 'No usar en caso de asma'],
      ['pt', 'pt', 'A ausência de broncospasmo ativo', 'asma brônquica ou doença obstrutiva', 'Não utilizar em caso de asma'],
      ['en', 'en', 'Absence of active bronchospasm', 'bronchial asthma or obstructive airway disease', 'Do not use in patients with asthma'],
      ['zh', 'en', 'Absence of active bronchospasm', 'bronchial asthma or obstructive airway disease', 'Do not use in patients with asthma'],
    ])('shows label-specific exclusions before selection and preserves the guard in %s', async (locale, lang, first, hikma, trandate) => {
      const user = userEvent.setup();
      await renderAt(`${base}/${moduleId}`, routes, locale);
      const note = screen.getByRole('complementary', { name: 'Labetalol IV' });
      expect(note).toBeVisible();
      expect(note).toHaveAttribute('lang', lang);
      expect(note).toHaveTextContent(first);
      expect(note).toHaveTextContent(hikma);
      expect(note).toHaveTextContent(trandate);
      const onesource = within(note).getByRole('link', { name: /Onesource/ }).closest('li');
      expect(onesource).toHaveTextContent({
        es: 'No debe usarse si hay antecedentes de obstrucción de las vías respiratorias',
        pt: 'Não deve ser utilizado em caso de antecedentes de obstrução das vias respiratórias',
        en: 'Should not be used in patients with a history of obstructive airway disease',
      }[lang as 'es' | 'pt' | 'en']);
      expect(within(note).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
        'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509',
        'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=99a715a0-4579-410c-b102-7ef6fab8db55',
        'https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html',
      ]);
      const panel = screen.getByRole('region', { name: languages.find(([code]) => code === locale)![1] });
      const [drug, country] = selectors(panel);
      expect(drug).toHaveValue('');
      expect(country).toHaveValue('');
      await user.selectOptions(drug, 'labetalol');
      expect(panel).toHaveTextContent('Bradycardia, AV block, bronchospasm, decompensated heart failure');
      expect(country).toHaveValue('');
      expect(note).toBeVisible();
    });

    it('keeps the two US labetalol products distinct without identifying the original compound source', async () => {
      const user = userEvent.setup();
      await renderAt(`${base}/${moduleId}`, routes, 'en');
      const panel = screen.getByRole('region', { name: languages[2][1] });
      const [drug, country] = selectors(panel);
      await user.selectOptions(drug, 'labetalol');
      await user.selectOptions(country, 'US');
      expect(within(panel).getAllByRole('article')).toHaveLength(2);
      expect(within(panel).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
        'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509',
        'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=99a715a0-4579-410c-b102-7ef6fab8db55',
      ]);
      expect(panel).toHaveTextContent('original labetalol product in the compound source remains unidentified');
      expect(panel).toHaveTextContent('Not enabled: information only');
      expect(panel).not.toHaveTextContent(/mg\/h|mL\/h/);
      await user.selectOptions(drug, 'esmolol');
      expect(within(panel).queryByRole('article')).not.toBeInTheDocument();
      expect(panel).toHaveTextContent('No product identified for this combination');
      expect(panel).not.toHaveTextContent('6cb2c117-584c-4440-acfb-e4b1af4dc509');
    });

    it('distinguishes inherited source metadata from an enabled administration profile', async () => {
      const user = userEvent.setup();
      await renderAt(`${base}/${moduleId}`, routes, 'en');
      const panel = screen.getByRole('region', { name: languages[2][1] });
      const [drug, country] = selectors(panel);
      await user.selectOptions(drug, 'nicardipine');
      await user.selectOptions(country, 'US');
      expect(panel).toHaveTextContent('Inherited metadata: not a new complete label review');
      expect(panel).toHaveTextContent('Not enabled: information only');
      expect(panel.querySelector('input, output, button')).toBeNull();
    });

    it('is absent from an unrelated canonical module', async () => {
      await renderAt(`${base}/critical-valvular-disease`, routes, 'en');
      expect(screen.queryByRole('region', { name: languages[2][1] })).not.toBeInTheDocument();
      expect(screen.queryByRole('complementary', { name: 'Labetalol IV' })).not.toBeInTheDocument();
    });
  });
}
