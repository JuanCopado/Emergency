import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getDrug } from '../data';
import { sameFavorite, toggleFavorite, useFavorites, type Favorite } from '../lib/favorites';
import { useFavoritesCopy } from './favoritesCopy';

/** Home shortcuts the clinician pinned. Unknown drug ids (for example from an older catalogue) are skipped, never shown broken. */
export function QuickAccess() {
  const { t } = useTranslation();
  const c = useFavoritesCopy();
  const list = useFavorites();
  const items = list.flatMap((favorite): { favorite: Favorite; to: string; label: string }[] => {
    if (favorite.kind === 'route') return [{ favorite, to: favorite.id, label: (c.routes as Record<string, string>)[favorite.id] ?? favorite.id }];
    const drug = getDrug(favorite.id);
    return drug ? [{ favorite, to: `/drugs/${drug.id}`, label: t(`drugNames.${drug.id}`, { defaultValue: drug.name }) }] : [];
  });
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="quick-access-title" data-testid="quick-access">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="quick-access-title" className="text-lg font-bold">{c.title}</h2>
        <span className="text-xs text-muted">{c.note}</span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ favorite, to, label }) => (
          <li key={`${favorite.kind}:${favorite.id}`} className="flex items-center overflow-hidden rounded-xl border border-border bg-surface-2">
            <Link to={to} className="min-h-[44px] px-3 py-2.5 text-sm font-semibold hover:text-primary">{label}</Link>
            <button type="button" className="min-h-[44px] min-w-[44px] border-s border-border text-muted hover:text-danger" aria-label={`${c.remove}: ${label}`}
              onClick={() => toggleFavorite(list.find(item => sameFavorite(item, favorite)) ?? favorite)}>×</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
