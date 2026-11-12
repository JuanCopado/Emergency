import json,re,subprocess,hashlib,sys
from pathlib import Path
ROOT=next(p for p in Path(__file__).resolve().parents if (p/'CODEX.md').is_file() and (p/'clinical/scripts').is_dir())
sys.path.insert(0,str(ROOT/'clinical/scripts'))
import acute_medication_contracts
OUT=Path(__file__).parent
def read(p): return (ROOT/p).read_text(encoding='utf-8-sig')
files=subprocess.check_output(['git','ls-files'],cwd=ROOT,text=True).splitlines()
manifest=[]
for p in files:
    b=(ROOT/p).read_bytes()
    try: t=b.decode('utf-8-sig'); binary='\x00' in t
    except UnicodeDecodeError: t='';binary=True
    manifest.append({'path':p,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'lines':len(t.splitlines()),'binary':binary})
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
mods=[m['path'] for m in manifest if m['path'].startswith('clinical/modules/') and m['path'].endswith('.md')]
rows=[]
for p in mods:
    section='preamble'
    for n,line in enumerate(read(p).splitlines(),1):
        if line.startswith('## '):section=line[3:]
        if re.search(r'\b(?:mg|micrograms?|mcg|ng|IU|units|mmol|mEq|mL|ml|g/kg|antibiotic|antidot|infusion|drug|medication)\b',line,re.I):
            rows.append({'file':p,'line':n,'section':section,'text':line})
(OUT/'narrative-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'acute.json').write_text(json.dumps(acute_medication_contracts.regimens(),ensure_ascii=False,indent=2),encoding='utf-8')
print('manifest',len(manifest),'modules',len(mods),'narrative candidate lines',len(rows))
print('json outside qa/generated',[(m['path'],m['bytes']) for m in manifest if m['path'].endswith('.json') and '/qa/' not in m['path'] and 'generated' not in m['path'] and 'package-lock' not in m['path']][:12])
