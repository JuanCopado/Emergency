"""Verify paragraph markers in every single-language PDF from the integrated reader."""
import json,re,sys
from pathlib import Path
import pypdfium2 as pdf
base=Path(__file__).parent/'workbench'
out=Path(sys.argv[1])
def read(name):return json.loads((base/(name+'.json')).read_text(encoding='utf8'))
stats={}
for l in read('manifest'):
 issues=[];pages=0;blocks=0
 data=read(l)
 assert len(data)==131
 for k,v in data.items():
  n=len(v['blocks'])
  doc=pdf.PdfDocument(out/l/(k+'.pdf'))
  pages+=len(doc);blocks+=n
  text='\n'.join(doc[i].get_textpage().get_text_bounded() for i in range(len(doc)))
  doc.close()
  pattern=rf'(?<!\d){n}\s*/\s*(\d+)' if l=='ar' else rf'(\d+)\s*/\s*{n}(?!\d)'
  missing=sorted(set(range(1,n+1))-set(map(int,re.findall(pattern,text))))
  if missing:issues.append([k,missing])
 stats[l]=dict(files=len(data),pages=pages,blocks=blocks,issues=issues)
 print(l,pages,len(issues),issues[:1],flush=True)
(out/'summary.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
assert not any(v['issues'] for v in stats.values())
