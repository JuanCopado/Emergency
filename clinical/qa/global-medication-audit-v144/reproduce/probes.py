import json,sys,math,hashlib,datetime
from pathlib import Path
R=next(p for p in Path(__file__).resolve().parents if (p/'CODEX.md').is_file() and (p/'clinical/scripts').is_dir()); W=Path(__file__).parent
sys.path.insert(0,str(R/'clinical/scripts'))
import infusion_calculator as inf
import pediatric_bolus_calculator as bol
import pediatric_antibiotic_calculator as ab
import acute_medication_api as acute
import pediatric_catalog as ped
import clinical_calculator as generic
records=[]
def probe(id, fn, args, expected):
    try:r=fn(*args);out={'returned':r}
    except Exception as e:out={'error':type(e).__name__,'message':str(e)}
    records.append({'id':id,'function':fn.__module__+'.'+fn.__name__,'arguments':args,'expected_contract':expected,**out})
probe('PY-INF-NEGATIVE',inf.infusion_ml_h,(1,10,1,-1),'reject negative weight')
probe('PY-INF-NAN',inf.infusion_ml_h,(1,10,float('nan'),10),'reject non-finite dose')
probe('PY-INF-ZERO-VOLUME',inf.infusion_ml_h,(1,0,1,10),'controlled input rejection')
probe('PY-INF-FIXED-NAN',inf.fixed_dose_ml_h,(1,float('nan')),'reject non-finite concentration')
probe('PY-INF-FIXED-NEGATIVE',inf.fixed_dose_ml_h,(-1,1),'reject negative dose')
probe('PY-GENERIC-NEGATIVE',generic.calculate,('mgkg-dose',{'mg_per_kg':1,'weight_kg':-1}),'reject negative weight')
probe('PY-GENERIC-NAN',generic.calculate,('mcgkgmin-to-mlh',{'dose_mcg_kg_min':float('nan'),'weight_kg':10,'concentration_mcg_mL':1}),'reject non-finite dose')
for fname,engine in [('pediatric-bolus-medications.json',bol),('pediatric-antibiotics.json',ab)]:
    data=json.loads((R/'clinical/qa'/fname).read_text(encoding='utf-8'))
    for row in data['entries']:
        probe(fname+':'+row['id'],engine.calculate,(row['id'],20),'total dose unit removes /kg after weight multiplication; no clinical selection implied')
sources={}
for kind,path,result in [('acute','clinical/qa/product-reconciliation-v144/V1.44_ACUTE_ALL_BROWSER_RESULTS.json',acute.catalog()),('pediatric','clinical/qa/product-reconciliation-v144/V1.44_PEDIATRIC_COMPLETE_BROWSER_RESULTS.json',ped.build_catalog())]:
    old=json.loads((R/path).read_text(encoding='utf-8'));sources[kind]={'evidence':path,'recorded_revision':old.get('source_revision'),'current_revision':result.get('source_revision'),'match':old.get('source_revision')==result.get('source_revision')}
def safe(v):
    if isinstance(v,float) and not math.isfinite(v):return str(v)
    if isinstance(v,list) or isinstance(v,tuple):return [safe(x) for x in v]
    if isinstance(v,dict):return {k:safe(x) for k,x in v.items()}
    return v
report={'recorded_at_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'clinical_status':'CLINICALLY_PENDING','synthetic_boundary_probes_not_clinical_validation':True,'probes':safe(records),'evidence_revisions':sources}
(W/'probes.json').write_text(json.dumps(report,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
print('probes',len(records),'source revision matches', {k:v['match'] for k,v in sources.items()})
print('total dose outputs retaining /kg',sum('/kg' in str(x['returned'].get('dose_unit','')) for x in records if isinstance(x.get('returned'),dict)))
