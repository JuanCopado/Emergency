import frequent from './frequentEvidence.json';
import acute from './acuteEvidence.json';
import four from './fourPlanEvidence.json';
/** Transport only an ID. The export server owns the bibliography body. */
export function canonicalReferenceToken(source:{title:string;url:string}) {
  for(const [family,catalog] of Object.entries({frequent,acute,four})){
    for(const [id,entry] of Object.entries(catalog.sources)){
      if(entry.title===source.title&&entry.url===source.url)return `[C44REF:${family}:${id}]`;
    }
  }
  // Unrecognized text remains untrusted and subject to the normal privacy scan.
  return source.title+' · '+source.url;
}
