import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import '../i18n';
import { SettingsProvider } from '../state/settings';
import { readFavorites, writeFavorites } from '../lib/favorites';
import { PreferencesTransfer } from './PreferencesTransfer';

const fileOf = (text: string) => new File([text], 'p.json', { type: 'application/json' });

describe('preferences transfer', () => {
  beforeEach(() => localStorage.clear());

  it('imports a valid file into storage and live settings, and says so', async () => {
    render(<SettingsProvider><PreferencesTransfer /></SettingsProvider>);
    const text = JSON.stringify({ schema: 'emergency.preferences.v1', theme: 'dark', micro: 'µg', favorites: [{ kind: 'route', id: '/scores' }] });
    fireEvent.change(screen.getByTestId('preferences-file'), { target: { files: [fileOf(text)] } });
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(localStorage.getItem('emergency.theme')).toBe('dark');
    expect(localStorage.getItem('emergency.micro')).toBe('µg');
    expect(readFavorites()).toEqual([{ kind: 'route', id: '/scores' }]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('refuses a file that is not a preferences file and leaves storage untouched', async () => {
    writeFavorites([{ kind: 'route', id: '/fast' }]);
    render(<SettingsProvider><PreferencesTransfer /></SettingsProvider>);
    fireEvent.change(screen.getByTestId('preferences-file'), { target: { files: [fileOf('{"schema":"other"}')] } });
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(readFavorites()).toEqual([{ kind: 'route', id: '/fast' }]);
    expect(localStorage.getItem('emergency.theme')).toBeNull();
  });
});
