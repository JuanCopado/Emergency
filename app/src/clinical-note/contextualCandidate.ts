/** C44 review-only projection. Never authorizes calculations or writes structured inputs. */
import {emptyState, integrate, makeDoc, upsertDoc} from './integration/engine';

export function contextualCandidates(text:string, document='c44') {
  // Restrict qualifiers to explicit clauses. Decimal commas are not separators.
  const clauses=[...text.matchAll(/[^;\n]+/gu)].flatMap(line=>{
    const raw=line[0];
    const out:{text:string;start:number}[]=[];
    let start=0;
    for(const cut of raw.matchAll(/,(?!\d)|[.!?](?=\s|$)/gu)){
      const end=(cut.index??0)+cut[0].length;
      out.push({text:raw.slice(start,end),start:(line.index??0)+start});start=end;
    }
    out.push({text:raw.slice(start),start:(line.index??0)+start});return out;
  });
  const observations=clauses.flatMap(clause=>{
    const note=integrate(upsertDoc(emptyState(),makeDoc({id:document,name:document,kind:'paste',text:clause.text})));
    return note.items.flatMap(item=>item.facts.filter(f=>f.kind==='vital').map(fact=>({
      ...fact,document,literal:clause.text,start:clause.start,end:clause.start+clause.text.length,
      temporal:/\b(?:basal|baseline|previo|previa|anterior|ayer|ontem)\b/iu.test(clause.text)?'historical_or_baseline':'unspecified',
      uncertain:Boolean(item.uncertain)||/\?|\b(?:posible|probable|estimad[oa]|no consta|sin confirmar)\b/iu.test(clause.text),
      negated:item.negated,calcAllowed:false as const,needsReview:true as const,
    })));
  });
  const conflicts=[...new Set(observations.filter(a=>observations.some(b=>a.key===b.key&&(a.value!==b.value||a.unit!==b.unit))).map(a=>a.key))];
  return {observations,conflicts,runtime_allowed:false as const};
}
