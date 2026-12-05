"""Prepare isolated side-by-side linguistic review packs, never app resources."""
from pathlib import Path
import sys,json,re,hashlib,os
root=Path(__file__).resolve().parent
src=root.parents[1]/'app/src'
dest=root/'workbench'
cache=Path(sys.argv[1])
def get(p):return json.loads(p.read_text(encoding='utf8'))
def write(name,v):
 p=dest/(name+'.json')
 tmp=p.with_suffix('.tmp')
 tmp.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
 os.replace(tmp,p)
guides=get(src/'data/generatedClinicalGuides.json')
languages=get(src/'i18n/locales/languages.json')
hashes=get(root/'sourceHashes.json')
raw=get(cache/'graw.json')
pivot=get(cache/'es_inter.json')
native={'toxicology','anticoagulation-reversal','emergency-procedures','clinical-scores-calculators','pediatric-outpatient-medications'}
titles=get(src/'clinical-guides/titles.json')
fr=get(src/'clinical-guides/titles.fr.json')
ui=get(src/'clinical-guides/stroke.review.json')
ui['en']=dict(back='Guides',print='Print / save PDF',summary='Full text and precautions',warning='Simulation only · medical review pending')
images=get(src/'clinical-guides/other-image.review.json')
source={}
for g in guides:
 k=g['id'];original=g['sharedPreamble']+'\n'+g['sectionBody']
 assert hashlib.sha256(original.encode()).hexdigest()==hashes[k],k
 blocks=[' '.join(parts) for group in raw[k] for heading,parts in group]
 assert all(blocks)
 source[k]=dict(title=g['title'],blocks=blocks,refs=list(dict.fromkeys(re.findall(r'\]\(([^)]+)\)',original))),sha=hashes[k],path=g['sourcePath'])
# These printed cautions must stay attached to their original statements.
conflicts=get(src/'clinical-guides/reviewConflicts.json')
expected={'empiric-antibiotics':{12:'Review at 24'},'pediatric-burns':{8:'If presentation is delayed'},'status-epilepticus':{5:'Reviewed adult phenytoin'},'pediatric-acute-asthma':{6:'Salbutamol/albuterol'},'toxicology':{26:'Sulfonilureas:',76:'| Sulfonilurea |'}}
assert conflicts.keys()==expected.keys()
notes=get(src/'clinical-guides/reviewNotes.json')
assert set(notes)=={language['code'] for language in languages}
for lng,note in notes.items():
 assert note.keys()==expected.keys()
 for key,value in note.items():
  assert value.strip() and re.findall(r'\d+',value)==re.findall(r'\d+',notes['en'][key]),(lng,key)
for guide,markers in expected.items():
 assert set(map(int,conflicts[guide]))==set(markers)
 for i,prefix in markers.items():
  assert source[guide]['blocks'][i].startswith(prefix),(guide,i)
  assert conflicts[guide][str(i)].startswith('https://')
write('source',source)
def digits(s):return re.findall(r'\d+',s)
def signs(s):return re.findall(r'>=|<=|[<>±%]',s.replace('≥','>=').replace('≤','<=').replace('->','→'))
def check(a,b,source_lang,target_lang):
 flags=[]
 if not b.strip():flags.append('∅')
 if digits(a)!=digits(b):flags.append('123')
 if signs(a)!=signs(b):flags.append('≤')
 if source_lang!=target_lang and a==b and len(a)>40:flags.append('=')
 if len(a)>90 and (len(b)<.16*len(a) or len(b)>4*len(a)):flags.append('…')
 return flags
revisions={l:{} for l in ('es','pt','fr')}
for line in (root/'shared-v15.txt').read_text(encoding='utf-8-sig').splitlines():
 key,index,*translations=line.split('|')
 assert len(translations)==3
 original=source[key]['blocks'][int(index)]
 for language,text in zip(revisions,translations):
  if text: revisions[language][original]=text
for patch in ('corrections-v17.json','corrections-v19.json','corrections-v20.json','corrections-v21.json','corrections-v22.json','corrections-v23.json','corrections-v24.json','corrections-v25.json','corrections-v26.json','corrections-zh-clinical-image.json'):
 for guide,edits in get(root/patch).items():
  for index,corrections in edits.items():
   original=source[guide]['blocks'][int(index)]
   for code,value in corrections.items():
    assert digits(original)==digits(value) and signs(original)==signs(value),(guide,index,code)
    revisions.setdefault(code,{})[original]=value
review_titles=get(src/'clinical-guides/imageTitles.json')
manifest={}
for lang in languages:
 l=lang['code']
 file=cache/f'all4-{l}.json'
 if l not in ('en','es','pt','fr') and not file.exists():continue
 m=get(file) if file.exists() else {}
 old=get(root/f'full.{l}.json') if l in ('es','pt','fr') else {}
 docs={}
 for g in guides:
  k=g['id'];o=source[k];title=g['title']
  if l in ('es','pt'):title=titles[k][int(l=='pt')]
  elif l=='fr':title=fr[k]
  elif l!='en':title=m.get(title,'')
  if l in ('es','pt','fr'):blocks=old[k]
  else:
   blocks=[]
   for j,group in enumerate(raw[k]):
    for heading,parts in group:
     pieces=[pivot[s] if j==1 and k in native else s for s in parts]
     if l!='en':pieces=[m.get(s,'') for s in pieces]
     blocks.append(' '.join(pieces) if all(pieces) else '')
  assert len(blocks)==len(o['blocks']),(k,l)
  title=review_titles[l].get(k,title)
  if not title or not all(x.strip() for x in blocks):continue
  blocks=[revisions.get(l,{}).get(a,b) for a,b in zip(o['blocks'],blocks)]
  # A table row containing only decimal values has no prose to translate.
  blocks=[a if re.fullmatch(r'\|(?: *[0-9]+(?:[.,][0-9]+)? *\|)+',a) else b for a,b in zip(o['blocks'],blocks,strict=True)]
  # Only the section body of the five Spanish originals uses the Spanish pivot.
  origins=['es' if j==1 and k in native else 'en' for j,group in enumerate(raw[k]) for _ in group]
  flags=[check(a,b,lang0,l) for a,b,lang0 in zip(o['blocks'],blocks,origins,strict=True)]
  docs[k]=dict(title=title,blocks=blocks,flags=flags)
  if k in conflicts:
   docs[k]['cautions']={i:dict(text=notes[l][k],url=url) for i,url in conflicts[k].items()}
 if not docs:continue
 write(l,docs)
 manifest[l]=dict(label=lang['label'],dir=lang['dir'],count=len(docs),flagged=sum(any(x['flags']) for x in docs.values()),controls={k:ui[l][k] for k in ('back','print','warning','summary')})
print({k:v['count'] for k,v in manifest.items()})
write('manifest',manifest)
