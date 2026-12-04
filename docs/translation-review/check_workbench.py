"""Verify each rendered comparison against the paragraph count and measured mobile width."""
from pathlib import Path
import json,sys,re
import pypdfium2 as pdf
out=Path(sys.argv[1])
base=Path(__file__).parent
def read(p):return json.loads(p.read_text(encoding='utf8'))
source=read(base/'workbench/source.json')
manifest=read(base/'workbench/manifest.json')
for file in sorted(out.glob('??.json')):
 l=file.stem
 result=out/f'{l}.checked'
 if result.exists() and not read(result)["issues"] and result.stat().st_mtime>file.stat().st_mtime:continue
 rows=read(file)
 assert len(rows)==131 and set(x['id'] for x in rows)==set(source)
 issues=[];pages=0;blocks=0
 for row in rows:
  k=row['id']
  assert row['blocks']==len(source[k]['blocks'])
  blocks+=row['blocks']
  doc=pdf.PdfDocument(out/l/('QA-'+k+'.pdf'))
  assert len(doc)==row['pages']
  pages+=len(doc)
  numbers=[]
  for i,page in enumerate(doc):
   t=page.get_textpage().get_text_bounded()
   if len(t.strip())<25:issues.append([k,i+1,'short page'])
   numbers.extend(int(v) for v in re.findall(r'(?m)(?:^|\x02)(\d{2,3})[ \t]*·',t))
   if l=="ar":numbers.extend(int(v) for v in re.findall(r"(?m)^(?:· |(?:(?:≤|123|=) · )+)(\d{2,3})\r?$",t))
   page.close()
  doc.close()
  if not set(range(1,row['blocks']+1)).issubset(numbers):issues.append([k,'paragraph marker extraction'])
  if row['width']>390:issues.append([k,'mobile overflow'])
 stats=dict(guides=len(rows),pages=pages,blocks=blocks,issues=issues)
 result.write_text(json.dumps(stats,ensure_ascii=False),encoding='utf8')
 print(l,pages,blocks,len(issues),issues[:3],flush=True)
