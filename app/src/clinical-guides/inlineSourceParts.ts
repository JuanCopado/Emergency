// Use the same boundaries for the rendered links and the translation integrity check.
export const inlineSourceParts = (text: string) => text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
export const sourceLink = (part: string) => /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);

export function sourceTargets(text: string): string[] {
  if (!text.includes('](')) return [];
  return inlineSourceParts(text).flatMap(part => {
    const target = sourceLink(part)?.[2];
    return target ? [target] : [];
  });
}
