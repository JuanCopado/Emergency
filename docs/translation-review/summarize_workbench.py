"""Consolidate the technical review without assigning any clinical acceptance."""
import csv,json,sys
from pathlib import Path
base=Path(__file__).parent
out=Path(sys.argv[1])
def read(p):return json.loads(p.read_text(encoding='utf8'))
langs=read(base.parents[1]/'app/src/i18n/locales/languages.json')
src=read(base/'workbench/source.json')
rows=[];summary={}
for lng in langs:
 l=lng['code']
 items=read(base/'workbench'/f'{l}.json')
 result=read(out/f'{l}.checked')
 logs={r['id']:r for r in read(out/f'{l}.json')}
 assert len(items)==131 and set(items)==set(src)==set(logs)
 assert result['guides']==131
 for k,v in items.items():
  assert len(v['blocks'])==len(src[k]['blocks'])==logs[k]['blocks'] and all(t.strip() for t in v['blocks'])
  rows.append([l,k,len(v['blocks']),sum(bool(x) for x in v['flags']),logs[k]['pages'],logs[k]['width'],sum(issue[0]==k for issue in result['issues']),'pending'])
 summary[l]=dict(**result,flaggedBlocks=sum(bool(x) for item in items.values() for x in item['flags']))
assert len(rows)==1834
with (base/'audit-matrix.csv').open('w',encoding='utf8',newline='') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['locale','module','sourceBlocks','blocksWithHeuristicFlags','pdfPages','mobileWidth','technicalIssues','clinicalReview'])
 w.writerows(rows)
(base/'audit-summary.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8')
print('combinations',len(rows),'pages',sum(x[4] for x in rows),'blocks',sum(x[2] for x in rows),'flags',sum(x[3] for x in rows),'technical issues',sum(x[6] for x in rows))
