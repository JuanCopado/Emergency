import { useState } from 'react';
import { MAX_FAVORITES, sameFavorite, toggleFavorite, useFavorites, type Favorite } from '../lib/favorites';
import { useFavoritesCopy } from './favoritesCopy';

/** Pin or unpin a tool or drug sheet. Pressed state is exposed to assistive technology; a full list is announced, not hidden. */
export function FavoriteButton({ favorite, subject, compact = false }: { favorite: Favorite; subject: string; compact?: boolean }) {
  const c = useFavoritesCopy();
  const list = useFavorites();
  const [full, setFull] = useState(false);
  const pressed = list.some(item => sameFavorite(item, favorite));
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        data-testid="favorite-toggle"
        aria-pressed={pressed}
        className={compact ? 'btn-ghost min-h-[44px] min-w-[44px] !px-2' : 'btn-ghost min-h-[44px]'}
        onClick={() => setFull(toggleFavorite(favorite).full)}
      >
        <span aria-hidden="true">{pressed ? '★' : '☆'}</span> <span className={compact ? 'sr-only' : undefined}>{pressed ? c.remove : c.add}</span><span className="sr-only">: {subject}</span>
      </button>
      {full && <span role="status" className="text-xs text-warn">{c.full.replace('{max}', String(MAX_FAVORITES))}</span>}
    </span>
  );
}
