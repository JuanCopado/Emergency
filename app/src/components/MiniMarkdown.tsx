import { Fragment, type ReactNode } from 'react';

/**
 * Minimal, safe rendering of the Markdown subset used by the canonical texts: headings (#), **bold**,
 * bullet and numbered lists, paragraphs. React nodes only (no HTML injection); the wording is never changed.
 */
export const hasMarkdown = (text: string) => /^\s{0,3}#{1,6}\s|\*\*[^*\n]+\*\*|^\s*[-*]\s+\S|^\s*\d+[.)]\s+\S/m.test(text);

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*)/g).filter(Boolean).map((part, index) =>
    /^\*\*[^*\n]+\*\*$/.test(part) ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
}

export default function MiniMarkdown({ text, lang }: { text: string; lang?: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let paragraph: string[] = [];
  const flushParagraph = () => { if (paragraph.length) { blocks.push(<p key={blocks.length}>{inline(paragraph.join(' '))}</p>); paragraph = []; } };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, index) => <li key={index}>{inline(item)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length} className="ms-5 list-decimal">{items}</ol> : <ul key={blocks.length} className="ms-5 list-disc">{items}</ul>);
    list = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    if (heading) {
      flushParagraph(); flushList();
      blocks.push(<p key={blocks.length} className="mt-2 font-bold">{inline(heading[2] ?? '')}</p>);
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1] ?? '');
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph(); flushList();
  return <div lang={lang} className="space-y-2">{blocks.map((block, index) => <Fragment key={index}>{block}{' '}</Fragment>)}</div>;
}
