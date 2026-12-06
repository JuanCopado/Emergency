import type { CanonicalGuide } from './canonical';
import frenchTitles from './titles.fr.json';
import titles from './titles.json';
import frenchAxes from './axes.fr.json';
import axes from './axes.json';

export function guideName(guide: CanonicalGuide, lang: string) {
  if (lang === 'fr') return frenchTitles[guide.id as keyof typeof frenchTitles];
  return titles[guide.id as keyof typeof titles]?.[['es', 'pt'].indexOf(lang)] ?? guide.title;
}

export function guideTopics(guide: CanonicalGuide, lang: string) {
  if (lang === 'fr') return frenchAxes[guide.id as keyof typeof frenchAxes].join(' · ');
  return axes[guide.id as keyof typeof axes]?.[['es', 'pt'].indexOf(lang)]?.join(' · ') ?? '';
}
