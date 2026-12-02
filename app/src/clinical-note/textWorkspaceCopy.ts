import { useTranslation } from 'react-i18next';
import localizedCopy from './textWorkspace.locales.json';
import reviewCopy from './textWorkspaceReview.locales.json';

type Copy = typeof localizedCopy.es & typeof reviewCopy.es;
// Review/undo feedback is available in all 14 UI languages. Older workspace text
// keeps its existing English fallback; this does not expand clinical language support.
export const TEXT_WORKSPACE_COPY = Object.fromEntries(
  Object.entries(reviewCopy).map(([language, feedback]) => [language, {
    ...(localizedCopy[language as keyof typeof localizedCopy] ?? localizedCopy.en),
    ...feedback,
  }]),
) as Record<keyof typeof reviewCopy, Copy>;
export function useTextWorkspaceCopy(): Copy {
  const { i18n } = useTranslation();
  return TEXT_WORKSPACE_COPY[i18n.resolvedLanguage as keyof typeof TEXT_WORKSPACE_COPY] ?? TEXT_WORKSPACE_COPY.en;
}
