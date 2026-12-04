"""Review queue only. A matching token sequence cannot establish clinical equivalence."""
from collections import Counter
from pathlib import Path
import json, hashlib, re
base=Path(__file__).resolve().parent
src=base.parents[1]/'app/src'
def read(p): return json.loads(p.read_text(encoding='utf-8'))
guides=read(src/'data/generatedClinicalGuides.json')
languages=[v['code'] for v in read(src/'i18n/locales/languages.json')]
drafts={l:read(base/f'full.{l}.json') for l in ('es','pt','fr')}
hashes=read(base/'sourceHashes.json')
stroke=read(src/'clinical-guides/stroke.review.json')
patterns={'numbers':r'\d+(?:[.,]\d+)?','bounds':r'<=|>=|<|>|±|%','units':r'(?<![a-z])(?:mg|mcg|g|kg|ml|mmol|meq|mmhg|mL/h|mg/dL|mg/kg|mmol/L|J/kg|J)(?![a-z])'}
def tokens(text,pattern):
 text=text.replace('≤','<=').replace('≥','>=').replace('μg','mcg').replace('µg','mcg')
 return Counter(x.lower().replace(',','.') for x in re.findall(pattern,text,re.I))
rows=[]
for g in guides:
 k=g['id']
 original=g['sharedPreamble']+'\n'+g['sectionBody']
 digest=hashlib.sha256(original.encode()).hexdigest()
 issues={}
 for lang,docs in drafts.items():
  translated='\n'.join(docs[k])
  flags={}
  for label,pattern in patterns.items():
   a,b=tokens(original,pattern),tokens(translated,pattern)
   if a!=b:flags[label]={'source_only':dict(a-b),'draft_only':dict(b-a)}
  if flags:issues[lang]=flags
 rows.append({'id':k,'sourceChanged':digest!=hashes.get(k),'draftFlags':issues,'reviewTranslations':list(stroke) if k=='acute-ischemic-stroke' else [],'clinicalSignoffForNewTranslations':False})
assert len(rows)==len({x['id'] for x in rows})==131
out={'languages':languages,'guides':rows}
(base/'clinical-language-audit.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(len(rows),len(languages),sum(r['sourceChanged'] for r in rows),sum(bool(r['draftFlags']) for r in rows),sum(len(r['draftFlags']) for r in rows))
