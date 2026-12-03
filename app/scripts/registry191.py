# Run after the CIMA snapshot and INFOMED "Comercializado" XLSX exports.
import collections, json, sys, hashlib
from pathlib import Path
import openpyxl

base = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "src" / "registry"
out.mkdir(exist_ok=True)
def load(name):
    return json.loads((base/name).read_bytes())

def pages(kind):
    first = load(kind+"1.json")
    count = first["totalFilas"]
    rows = []
    for i in range(1, 2+(count-1)//first["tamanioPagina"]):
        page = load(f"{kind}{i}.json")
        assert page["pagina"] == i and page["totalFilas"] == count
        rows.extend(page["resultados"])
    assert len(rows) == count and all(x["comerc"] for x in rows)
    return rows

def sheet(name):
    with (base/name).open("rb") as stream:
        data = list(openpyxl.load_workbook(stream).active.values)
    assert data[0][:4] == ("Substância Ativa/DCI","Nome do Medicamento","Forma Farmacêutica","Dosagem")
    assert all(x[6:] == ("Autorizado","Comercializado") for x in data[1:])
    return data[1:]

def write(name, rows):
    rows.sort(key=lambda x:x[1])
    buf=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()
    (out/name).write_bytes(buf)
    print(name,len(rows),len(buf),sum(not x[2] for x in rows),hashlib.sha256(buf).hexdigest())

meds={x["nregistro"]:x for x in pages("medicamentos")}
es=[]
for p in pages("presentaciones"):
    m=meds[p["nregistro"]]
    if m["estado"].get("rev") or m["estado"].get("susp") or p["estado"].get("rev") or p["estado"].get("susp"):
        continue
    es.append([p["pactivos"],p["nombre"],[v["nombre"] for v in m["viasAdministracion"]],p["nregistro"],p["cn"]])
assert len(set(x[4] for x in es))==len(es)
for i in range(3):
    write(f"es{i}.json",es[i::3])
pt=collections.Counter(sheet("pt.xls"))
routes=collections.defaultdict(list)
for i,label in enumerate(load("routes.json")):
    name=f"via{i}.xlsx"
    if not (base/name).exists():continue
    subset=collections.Counter(sheet(name))
    assert not subset-pt, name
    for key,n in subset.items():
        if n==pt[key]:routes[key].append(label)
write("pt.json",[[a,' · '.join(filter(None,[b,c,d])),routes[key],"",e] for key in pt for a,b,c,d,e,*_ in [key] if a and b and c and d])
