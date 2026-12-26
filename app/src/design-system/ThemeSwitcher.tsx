import { useTranslation } from 'react-i18next';
import copy from './locales.json';
import { THEMES, setTheme, useTheme } from './themes';

/** Evaluation selector of the design system: presentation only, no clinical state depends on it. */
export function ThemeSwitcher() {
  const { i18n } = useTranslation();
  const text = copy[i18n.resolvedLanguage as keyof typeof copy] ?? copy.en;
  const active = useTheme();
  return (
    <fieldset className="card p-4 sm:p-5" data-testid="ds-theme-switcher">
      <legend className="sr-only">{text.title}</legend>
      <h2 className="mb-1 text-base font-bold" aria-hidden="true">{text.title}</h2>
      <p className="mb-3 text-sm text-muted">{text.note}</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {THEMES.map((theme) => {
          const checked = theme.id === active.id;
          return (
            <label key={theme.id} className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${checked ? 'border-primary bg-primary/5 ring-1 ring-primary/40' : 'border-border bg-surface hover:bg-surface-2'}`}>
              <input type="radio" name="ds-theme" value={theme.id} checked={checked} onChange={() => setTheme(theme.id)} className="h-4 w-4 accent-[rgb(var(--c-primary))]" data-testid={`ds-theme-${theme.id}`} />
              {text[theme.id]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
