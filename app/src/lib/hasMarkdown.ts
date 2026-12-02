/** True when a canonical text uses the Markdown subset that MiniMarkdown renders. */
export const hasMarkdown = (text: string) => /^\s{0,3}#{1,6}\s|\*\*[^*\n]+\*\*|^\s*[-*]\s+\S|^\s*\d+[.)]\s+\S/m.test(text);
