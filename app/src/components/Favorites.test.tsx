import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import '../i18n';
import { readFavorites } from '../lib/favorites';
import { FavoriteButton } from './FavoriteButton';
import { QuickAccess } from './QuickAccess';

describe('favourites UI', () => {
  beforeEach(() => localStorage.clear());

  it('pins a tool, shows it as a shortcut with an accessible name and unpins it', () => {
    render(<MemoryRouter><FavoriteButton favorite={{ kind: 'route', id: '/calculator' }} subject="Calculator" /><QuickAccess /></MemoryRouter>);
    expect(screen.queryByTestId('quick-access')).toBeNull();
    const toggle = screen.getByTestId('favorite-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('quick-access').querySelector('a')?.getAttribute('href')).toBe('/calculator');
    expect(readFavorites()).toEqual([{ kind: 'route', id: '/calculator' }]);
    const remove = screen.getAllByRole('button').find(button => button.textContent === '×');
    expect(remove?.getAttribute('aria-label')).toMatch(/Calcul/);
    fireEvent.click(remove!);
    expect(readFavorites()).toEqual([]);
  });

  it('skips a drug id the catalogue does not have instead of showing a broken link', () => {
    localStorage.setItem('emergency.favorites.v1', JSON.stringify([{ kind: 'drug', id: 'no-such-drug' }]));
    render(<MemoryRouter><QuickAccess /></MemoryRouter>);
    expect(screen.queryByTestId('quick-access')).toBeNull();
  });
});
