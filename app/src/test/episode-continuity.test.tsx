import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';

afterEach(cleanup);

// The episode exists before the physician opens the tool: children mount only after the draft holds the data.
function Seed({ age, ageUnit, weight, children }: { age: string; ageUnit: 'years' | 'months'; weight: string; children: ReactNode }) {
  const { draft, setDraft } = useClinicalNoteDraft();
  useEffect(() => { setDraft((d) => ({ ...d, age, ageUnit, therapyWeight: weight })); }, [age, ageUnit, weight, setDraft]);
  return draft.age === age ? <>{children}</> : null;
}

async function mount(seed: { age: string; ageUnit: 'years' | 'months'; weight: string } | null) {
  await i18n.changeLanguage('es');
  render(<MemoryRouter initialEntries={['/pediatrics?regimen=paracetamol-pain-fever-home']}><SettingsProvider>
    <ClinicalNoteDraftProvider>{seed ? <Seed {...seed}><PediatricOutpatient /></Seed> : <PediatricOutpatient />}</ClinicalNoteDraftProvider>
  </SettingsProvider></MemoryRouter>);
  await act(async () => {});
}

it('prefills age (months) and weight from the episode, flags them and clears the flag on edit', async () => {
  await mount({ age: '2', ageUnit: 'years', weight: '12' });
  expect((screen.getByLabelText('Edad (meses)') as HTMLInputElement).value).toBe('24');
  expect((screen.getByLabelText('Peso real (kg)') as HTMLInputElement).value).toBe('12');
  expect(screen.getByTestId('episode-prefill-note')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Peso real (kg)'), { target: { value: '13' } });
  expect(screen.getByTestId('episode-prefill-note')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Edad (meses)'), { target: { value: '25' } });
  expect(screen.queryByTestId('episode-prefill-note')).toBeNull();
});

it('accepts age expressed in months and leaves fields empty without an episode or with invalid data', async () => {
  await mount({ age: '18', ageUnit: 'months', weight: 'abc' });
  expect((screen.getByLabelText('Edad (meses)') as HTMLInputElement).value).toBe('18');
  expect((screen.getByLabelText('Peso real (kg)') as HTMLInputElement).value).toBe('');
  cleanup();
  await mount(null);
  expect((screen.getByLabelText('Edad (meses)') as HTMLInputElement).value).toBe('');
  expect(screen.queryByTestId('episode-prefill-note')).toBeNull();
});
