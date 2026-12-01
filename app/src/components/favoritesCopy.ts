import { useTranslation } from 'react-i18next';
import copy from './favoritesCopy.locales.json';

export type FavoritesCopy = (typeof copy)['en'];
export function useFavoritesCopy(): FavoritesCopy {
  const { i18n } = useTranslation();
  return (copy as Record<string, FavoritesCopy>)[i18n.resolvedLanguage ?? 'en'] ?? copy.en;
}
