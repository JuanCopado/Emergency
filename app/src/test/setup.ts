import '@testing-library/jest-dom/vitest';
import { translationCatalogReady } from '../clinical-guides/guideLanguage';

// Guide drafts load as lazy chunks; tests render with the full catalog loaded.
await translationCatalogReady;

// jsdom does not implement scrolling.
if (typeof window !== 'undefined') {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
}
