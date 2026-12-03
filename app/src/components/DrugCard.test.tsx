import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { SettingsProvider } from '../state/settings';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import { drugs } from '../data';
import { DrugCard } from './DrugCard';

it('uses the selected language for every catalog heading', async () => {
  const locale = i18n.cloneInstance();
  for (const lang of ['es', 'pt', 'zh', 'en']) {
    await locale.changeLanguage(lang);
    for (const drug of drugs) {
      const view = render(
        <I18nextProvider i18n={locale}><MemoryRouter><SettingsProvider><DrugCard drug={drug} /></SettingsProvider></MemoryRouter></I18nextProvider>
      );
      expect(view.container.querySelector('h3')?.textContent).toBe(locale.t(`drugNames.${drug.id}`));
      view.unmount();
    }
  }
});
