from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import urllib.request,json,time
base=Path.home()/'E191fuentes'
base.mkdir(exist_ok=True)
def get(t,i):
 f=base/f'{t}{i}.json'
 if f.exists():return json.loads(f.read_bytes())
 for n in range(4):
  try:
   with urllib.request.urlopen(f'https://cima.aemps.es/cima/rest/{t}?comerc=1&pagina={i}',timeout=35) as r:b=r.read()
   d=json.loads(b)
   assert d['pagina']==i
   f.write_bytes(b)
   return d
  except Exception:
   if n==3:raise
   time.sleep(2+n)
for t in ['medicamentos','presentaciones']:
 d=get(t,1)
 with ThreadPoolExecutor(4) as pool:
  rows=[x for page in pool.map(partial(get, t),range(1,2+(d['totalFilas']-1)//d['tamanioPagina'])) for x in page['resultados']]
 print(t,len(rows),d['totalFilas'],flush=True)
