import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEMES, resolveThemeId, setTheme, useApplyTheme } from './themes';

describe('design system · theme registry', () => {
  afterEach(() => { act(() => setTheme(DEFAULT_THEME)); });

  it('keeps the original appearance as the default and resolves ids', () => {
    expect(DEFAULT_THEME).toBe('classic');
    expect(THEMES.find((theme) => theme.id === 'classic')?.managed).toBe(false);
    expect(resolveThemeId('pilot')).toBe('minimal');
    expect(resolveThemeId('dense')).toBe('dense');
    expect(resolveThemeId('unknown')).toBeNull();
    expect(resolveThemeId(null)).toBeNull();
  });

  it('reflects the active theme on <html data-ds> and removes it for classic', () => {
    function Shell() { useApplyTheme(); return null; }
    render(<MemoryRouter><Shell /></MemoryRouter>);
    expect(document.documentElement.dataset.ds).toBeUndefined();
    act(() => setTheme('dense'));
    expect(document.documentElement.dataset.ds).toBe('dense');
    act(() => setTheme('pulso'));
    expect(document.documentElement.dataset.ds).toBe('pulso');
    act(() => setTheme('classic'));
    expect(document.documentElement.dataset.ds).toBeUndefined();
  });
});
