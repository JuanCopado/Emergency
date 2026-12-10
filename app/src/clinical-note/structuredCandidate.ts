/** Offline F4 review projection; never writes demographics or clinical inputs. */
import {findDemographics} from './integration/engine';
import {contextualCandidates} from './contextualCandidate';
export function structuredCandidate(text:string,existing:Record<string,unknown>={}) {
  const ambiguousContext=/[?¿]|\b(?:posible|probable|quizá|aproximad\w*|estimated)\b/iu.test(text);
  const observations=[...text.matchAll(/[^;\n.!?]+/gu)].flatMap(match=>{
    const demo=findDemographics(match[0]);
    if(!demo||/\?|¿|\b(?:posible|probable|quizá|aproximad|estimated)\b/iu.test(match[0]))return [];
    return (['age','sex'] as const).flatMap(key=>{
      const value=demo[key];
      return value?[{key,value:value.value,literal:value.raw,start:(match.index??0)+value.start,end:(match.index??0)+value.end,document:'c44',needsReview:true,calcAllowed:false}]:[];
    });
  });
  const vitals=contextualCandidates(text);
  const candidates:Record<string,unknown>={};
  const conflicts:string[]=[];
  for(const key of ['age','sex']){
    const facts=observations.filter(f=>f.key===key);
    if(new Set(facts.map(f=>f.value)).size>1)conflicts.push(key);
    else if(!ambiguousContext&&facts.length===1&&existing[key]===undefined)candidates[key]=facts[0];
  }
  for(const fact of vitals.observations){
    if(ambiguousContext||vitals.conflicts.includes(fact.key)||fact.negated||fact.uncertain||fact.temporal!=='unspecified'||existing[fact.key]!==undefined)continue;
    if(vitals.observations.filter(f=>f.key===fact.key).length===1)candidates[fact.key]=fact;
  }
  return {observations,vitals,candidates,conflicts:[...conflicts,...vitals.conflicts],needsReview:true,calcAllowed:false,runtime_allowed:false};
}
