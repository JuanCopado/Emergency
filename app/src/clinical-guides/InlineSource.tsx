import { inlineSourceParts, sourceLink } from './inlineSourceParts';

export function InlineSource({text}:{text:string}) {
  return <>{inlineSourceParts(text).map((part,i)=>{
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2,-2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <span key={i}>{part.slice(1,-1)}</span>;
    const link=sourceLink(part);
    if (link) return link[2]?.startsWith('https://') ? <a key={i} className="underline" target="_blank" rel="noreferrer" href={link[2]}>{link[1]}</a> : <span key={i}>{link[1]}</span>;
    return part;
  })}</>;
}
