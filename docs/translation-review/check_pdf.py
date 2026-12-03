from pathlib import Path
import json,re,sys
from pypdf import PdfReader
q=Path(sys.argv[1])
g=Path('app/src/clinical-guides')
names=json.loads((g/'titles.json').read_text(encoding='utf8'))
fr=json.loads((g/'titles.fr.json').read_text(encoding='utf8'))
def norm(t):return ''.join(c.lower() for c in t if c.isalnum())
data=[]
for id in names:
 for i,l in enumerate(['es','pt','fr']):
  p=q/f'{id}-{l}.pdf'
  if not p.is_file():continue
  pdf=PdfReader(p);text=' '.join(x.extract_text() for x in pdf.pages)
  title=fr[id] if l=='fr' else names[id][i]
  data.append(dict(id=id,lang=l,pages=len(pdf.pages),missingTitle=norm(title) not in norm(text),english=bool(re.search(r'Shared gate|Special.population modules|Cardiovascular modules|Clinical Image Interpretation|clinical reference|Clinical guide|Source module|\bthe patient\b',text,re.I)),missingAction=id=='sodium-emergencies' and not all(t in norm(text) for t in ['150ml','450mlh','20min'])))
if len(data)!=len(names)*3: raise SystemExit('Faltan documentos de impresión')
for k in ('missingTitle','english','missingAction'):
 bad=[(x['id'],x['lang']) for x in data if x[k]]
 print(k,len(bad),bad[:5])
print('pdf',len(data),'pages',sum(x['pages'] for x in data))
Path('docs/translation-review/pdf-audit.json').write_text(json.dumps(data,indent=1)+'\n',encoding='utf8')
