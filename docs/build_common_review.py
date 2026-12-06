from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
src=root/'app/src'
work=root/'docs/translation-review'
original=json.loads((work/'workbench/source.json').read_text(encoding='utf8'))
guides=json.loads((src/'data/generatedClinicalGuides.json').read_text(encoding='utf8'))
common={}
for line in (work/'shared-v15.txt').read_text(encoding='utf-8-sig').splitlines():
 k,n,*parts=line.split('|')
 if k=='clinical-scores-calculators' and int(n)>0: continue
 name=original[k]['blocks'][0]
 assert len(parts)==3 and all(parts)
 common.setdefault(name,[]).append((int(n),parts))
out={}
for g in guides:
 name=g['sharedPreamble'].splitlines()[0][2:]
 assert name in common
 entries=sorted(common[name])
 assert [n for n,_ in entries]==list(range(len(entries)))
 for n,_ in entries: assert original[g['id']]['blocks'][n]==original[next(x['id'] for x in guides if x['sharedPreamble']==g['sharedPreamble'])]['blocks'][n]
 out[name]=[parts for _,parts in entries]
(src/'clinical-guides/commonReview.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(len(out),'families',len(guides),'guides')
