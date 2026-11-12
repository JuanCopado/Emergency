"""Non-runtime audit: preserve source text, unknowns and distinct counting denominators."""
import json,re,hashlib,collections,datetime,subprocess,csv,shutil
from functools import lru_cache
from pathlib import Path
W=Path(__file__).parent; R=next(p for p in Path(__file__).resolve().parents if (p/'CODEX.md').is_file() and (p/'clinical/scripts').is_dir()); QA=R/'clinical/qa'; OUT=QA/'global-medication-audit-v144'
OUT.mkdir(exist_ok=True)
ND='NOT_DOCUMENTED'
def read(p): return (R/p).read_text(encoding='utf-8-sig')
def data(p): return json.loads(read(p))
def save(name,x): (OUT/name).write_text(json.dumps(x,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def nonempty(v):return v if v is not None and v!='' and v!=[] and v!={} else ND
def cell(v):
    if isinstance(v,(dict,list)):v=json.dumps(v,ensure_ascii=False,separators=(',',':'))
    return str(v).replace('|','&#124;').replace('\n','<br>')
def table(head,rows):return '| '+' | '.join(head)+' |\n| '+' | '.join('---' for _ in head)+' |\n'+''.join('| '+' | '.join(cell(v) for v in row)+' |\n' for row in rows)
def ref(p,n=None,id=None):return p+(':'+str(n) if n else '')+(' #'+id if id else '')
manifest=json.loads((W/'manifest.json').read_text(encoding='utf-8'))
hits=json.loads((W/'hits.json').read_text(encoding='utf-8'))
narrative=json.loads((W/'narrative-candidates.json').read_text(encoding='utf-8'))
alias_lines=[x for x in (W/'aliases.txt').read_text(encoding='utf-8').splitlines() if x and not x.startswith('#')]
aliases={};kinds={};lookup={}
for line in alias_lines:
    names=line.split('|'); key=names[0].lstrip('@');kinds[key]='UNRESOLVED_OR_COMPLEX' if names[0].startswith('@') else 'NAMED_ACTIVE_SUBSTANCE'
    aliases[key]=[x.lstrip('@') for x in names]
    for a in aliases[key]:lookup[a.lower()]=key
pat=re.compile(r'(?<![\w])(?:'+'|'.join(re.escape(a) for a in sorted(lookup,key=len,reverse=True))+r')(?![\w])',re.I)
@lru_cache(maxsize=20000)
def names(s):
    found=set(lookup[m.group().lower()] for m in pat.finditer(str(s)))
    if 'amoxicillin-clavulanate'in found:found.update(['amoxicillin','clavulanic acid'])
    if 'trimethoprim-sulfamethoxazole'in found:found.update(['trimethoprim','sulfamethoxazole'])
    if 'macrogol with electrolytes'in found:found.add('macrogol 3350')
    return sorted(found)
primary_classes={'structured_catalog','canonical_narrative','canonical_procedure'}
primary_hits=[x for x in hits if x['class'] in primary_classes]
entities_names=set(e for h in primary_hits for e in names(h['text']))
evidence=data('clinical/references/evidence-registry.json')['modules']
if isinstance(evidence,list):evidence={x['id']:x for x in evidence}
head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
branch=subprocess.check_output(['git','branch','--show-current'],cwd=R,text=True).strip()
assert head=='42b7d2bbc4acaa19c5072ad9a5fccbbaa19de95d' and branch=='v1.44-clinical-functional-validation'
protected={}
for p in ['refs/remotes/origin/main','refs/heads/v1.42-rc1','refs/heads/v1.42-codex-consolidation','refs/heads/v1.43-clinical-ui-validation']:
    protected[p]=subprocess.check_output(['git','rev-parse',p],cwd=R,text=True).strip()
oldbaseline=data('clinical/qa/product-reconciliation-v144/BASELINE.json')
unchanged_old={p:hashlib.sha256((R/p).read_bytes()).hexdigest()==h for p,h in oldbaseline['unchanged_files'].items() if (R/p).is_file()}
source_cats=[
 ('adult','app/src/data/drugs.json','drugs','adult'),
 ('outpatient','clinical/qa/pediatric-outpatient-medications.json','entries','pediatric'),
 ('bolus','clinical/qa/pediatric-bolus-medications.json','entries','pediatric'),
 ('pump','clinical/qa/pediatric-infusion-localization.json','drugs','pediatric'),
 ('antibiotic','clinical/qa/pediatric-antibiotics.json','entries','pediatric'),
 ('antibiotic-syndrome','clinical/qa/pediatric-antibiotics-by-syndrome.json','entries','pediatric'),
 ('acute','clinical/scripts/acute_medication_contracts.py',None,None)]
records=[]
adult_browser=data('clinical/qa/product-reconciliation-v144/V1.44_PHARMACOLOGY_BROWSER_RESULTS.json')['adult']
acute_browser=data('clinical/qa/product-reconciliation-v144/V1.44_ACUTE_ALL_BROWSER_RESULTS.json')['cases']
ped_browser=data('clinical/qa/product-reconciliation-v144/V1.44_PEDIATRIC_COMPLETE_BROWSER_RESULTS.json')['cases']
probe_data=json.loads((W/'probes.json').read_text(encoding='utf-8'))
for catalog,p,key,pop in source_cats:
    entries=data(p)[key] if key else json.loads((W/'acute.json').read_text(encoding='utf-8'))
    text=read(p)
    for row in entries:
        rid=row.get('id',row.get('drug'));drug=row.get('name',row.get('drug',ND))
        population=pop or next((f.get('expected') for f in row.get('fields',[]) if f['key']=='population'),ND)
        line=next((n for n,t in enumerate(text.splitlines(),1) if ('"'+rid+'"') in t or ("'"+rid+"'") in t),None)
        if catalog=='pump':line=next((n for n,t in enumerate(text.splitlines(),1) if '"drug": "'+drug+'"' in t),None)
        module=row.get('moduleId',row.get('module',ND))
        id=catalog+':'+rid
        e=names(drug)
        # Clinical block labels (VKA, thrombolytics, superwarfarins) are not invented ingredients.
        rec={'id':id,'source_id':rid,'catalog':catalog,'entities':e,'drug_label':drug,'population':population,'source':ref(p,line,rid),'source_path':p,'source_line':line,'module':module,'raw':row,'source_state':'SOURCE_CONFLICT' if 'protamine' in e else 'SOURCE_INCOMPLETE','original_registry_status':nonempty(row.get('status',row.get('reviewStatus'))),'evidence_registry_entry':evidence.get(module,ND),'clinical_status':'CLINICALLY_PENDING'}
        dosing=row.get('dosing',{})
        def pick(*keys):return nonempty({k:row[k] for k in keys if k in row and row[k] is not None})
        rec['regimen']={
         'indication':nonempty(row.get('diagnosis',row.get('indication',row.get('syndrome',row.get('label',row.get('position')))))),
         'age_group':pick('min_age_months','max_age_months','age_band_doses','bands','restrictions'),
         'weight_or_bsa':pick('weight_basis','weight_band_doses','max_weight_kg'),
         'route':nonempty(row.get('route')),
         'initial_dose':nonempty(dosing.get('loading') or dosing.get('start')) if catalog=='adult' else pick('dose_per_kg','dose_per_kg_min','dose_per_kg_max','fixed_dose','dose_mg_per_kg','dose_mg_per_kg_range','fixed_dose_mg','dose','dose_ladder','volume_ml_per_kg','volume_per_administration_ml','drops_per_dose','bands','age_band_doses','weight_band_doses'),
         'maintenance':nonempty(dosing.get('range') or dosing.get('alternativeDosing')) if catalog=='adult' else pick('schedule','frequency','dose_ladder','insulin_key','components'),
         'interval':pick('frequency','doses_per_day','doses_per_day_range','repeat'),
         'duration':pick('duration_days','duration_min','duration','administration_hours'),
         'maximum':nonempty(dosing.get('max')) if catalog=='adult' else pick('max_dose','max_dose_unit','max_mg_per_dose','daily_max_mg_per_kg','adult_max_daily_mg','maximum','daily_limit'),
         'unit':nonempty(row.get('doseUnit',row.get('dose_unit',row.get('fixed_dose_unit')))),
         'repetition':pick('repeat','frequency','schedule'),
         'monitoring':pick('administration','cautions','limitations','fields'),
         'modeled_contraindications':pick('contraindications','excluded_patient_flags','required_patient_flags','renal_adjustment','hepatic_adjustment','fields'),
         'administration_type':nonempty(row.get('dose_model',row.get('model', 'continuous_infusion' if catalog in ['adult','pump'] else None))),
         'canonical_source':nonempty(row.get('source',row.get('source_url',module))),
        }
        ui='ABSENT';export='ABSENT';api='ABSENT';engine='IMPLEMENTED';tests=[];gate='NOT_VERIFIED_PER_REGIMEN'
        if catalog=='adult':
            ui='BROWSER_PASS_2026-10-17';tests=[x['id'] for x in adult_browser if x['drug']==rid and x['status']=='PASS'];gate='WARNING_ONLY_FOR_DOSE_LIMITS'
        elif catalog=='outpatient':
            cases=[x for x in ped_browser if x['regimen_id']==rid];ui='BROWSER_PASS_2026-10-17';export='JSON_PASS_PER_REGIMEN_2026-10-17';api='IMPLEMENTED';tests=[x['id'] for x in cases if x['status']=='PASS'];gate='STOP_CASES_VERIFIED' if any(x.get('blocked') for x in cases) else 'NOT_VERIFIED_PER_REGIMEN'
        elif catalog=='acute':
            cases=[x for x in acute_browser if x.get('regimen')==rid];blocked=bool(row.get('block_reason'));ui='BLOCK_ONLY_PASS_2026-10-17' if blocked else 'BROWSER_PASS_2026-10-17';export='BLOCKED' if blocked else 'FOUR_FORMATS_PASS_2026-10-17';api='IMPLEMENTED';engine='PERMANENTLY_BLOCKED' if blocked else 'IMPLEMENTED';tests=[x['id'] for x in cases if x['status']=='PASS'];gate='STOP_CASES_VERIFIED'
        elif catalog in ['bolus','antibiotic']:
            tests=[x['id'] for x in probe_data['probes'] if x['id']==Path(p).name+':'+rid];gate='STATIC_NUMERIC_GUARDS_ONLY';ui='ABSENT_REGIMEN_FORM';export='ABSENT_CLINICAL_EXPORT'
        elif catalog=='antibiotic-syndrome':
            engine='IMPLEMENTED_VIA_EXPLICIT_REGISTRY_PATH';ui='ABSENT_REGIMEN_FORM';export='ABSENT_CLINICAL_EXPORT';gate='STATIC_NUMERIC_GUARDS_ONLY'
        elif catalog=='pump':
            engine='IMPLEMENTED_OR_SOURCE_STATUS_BLOCKED';ui='ABSENT_REGIMEN_FORM';export='ABSENT_CLINICAL_EXPORT';gate='SOURCE_STATUS_AND_NUMERIC_GUARDS_STATIC'
        rec['coverage']={'source':rec['source_state'],'data':'PRESENT','engine':engine,'api':api,'ui':ui,'export':export,'test_evidence_ids':tests,'gate':gate}
        records.append(rec)
duplicates=[]
for rid in set(x['source_id'] for x in records):
    rs=[x for x in records if x['source_id']==rid]
    if len(rs)>1:duplicates.append({'type':'SAME_ID_DIFFERENT_SOURCE','id':rid,'records':[x['id'] for x in rs],'resolution':'KEEP_BOTH_VARIANTS; not two confirmed unique clinical regimens'})
# Stable individual records: source IDs retain their namespace; unresolved semantic duplicates are NEVER silently merged.
for old,new in [('cap-severe-coamoxiclav-iv-3m-17y','cap-severe-coamoxiclav-iv-ge3mo'),('cap-severe-clarithromycin-iv-1m-11y','cap-severe-clarithromycin-iv-1mto11y'),('lower-uti-trimethoprim-3m-11y','lower-uti-trimethoprim'),('lower-uti-nitrofurantoin-3m-11y','lower-uti-nitrofurantoin'),('pyelonephritis-ceftriaxone-3m-11y','pyelonephritis-ceftriaxone')]:
    duplicates.append({'type':'SEMANTIC_DUPLICATE_CANDIDATE','records':['antibiotic-syndrome:'+old,'antibiotic:'+new],'resolution':'REVIEW_AGE_DURATION_AND_DOSE_BASIS; not included as proven disjoint regimens'})
# Narrative definitions are kept as source records. Their multiple alternatives and repeated summaries prevent an honest global atomic-regimen total.
narrative_rows=[]
for n in narrative:
    n=dict(n);n['id']='NAR-'+digest([n['file'],n['line']]);n['entities']=names(n['text'])
    n['classification']='GENERIC_CONTEXT_OR_UNRESOLVED_SUBJECT' if not n['entities'] else 'DRUG_OR_FORMULATION_SOURCE_STATEMENT'
    if re.search(r'worked example|example only|arithmetic example',n['text'],re.I):n['classification']='WORKED_EXAMPLE_EXCLUDED_FROM_REGIMEN_COUNT'
    n['atomic_regimen_count']='NOT_DETERMINABLE_WITHOUT_SEMANTIC_RECONCILIATION'
    n['source']=ref(n['file'],n['line'],n['section']);narrative_rows.append(n)
products={};preps=[]
def product(entities,route,description,source,identity=ND,form=ND,extra=None,kind='CONCENTRATION_OR_FORMULATION_DESCRIPTOR'):
    signature=[entities,route,description,identity,form,(extra or {}).get('container_volume_ml')]; pid='PROD-'+digest(signature)
    obj=products.setdefault(pid,{'id':pid,'entities':entities,'route':nonempty(route),'description':description,'product_identity':identity,'pharmaceutical_form':form,'concentration_content_units':description,'sources':[],'kind':kind,'state':'DOCUMENTED_PRODUCT' if identity!=ND else 'PRODUCT_REVIEW_REQUIRED','local_confirmation':ND,'raw':extra or {}})
    if source not in obj['sources']:obj['sources'].append(source)
    return pid
for rec in records:
    row=rec['raw'];pids=[];preparation_ids=[]
    for c in row.get('verified_concentrations',[]):pids.append(product(rec['entities'],row.get('route'),c,rec['source']))
    if row.get('product_strength'):pids.append(product(rec['entities'],row.get('route'),row['product_strength'],rec['source']))
    if row.get('source_concentration_per_ml') is not None:pids.append(product(rec['entities'],row.get('route'),{'value':row['source_concentration_per_ml'],'unit':row.get('concentration_unit',ND)},rec['source']))
    if rec['catalog']=='acute' and row.get('concentration') and row['concentration'].get('role')!='final':pids.append(product(rec['entities'],row.get('route'),row['concentration'],rec['source']))
    if row.get('dose_model')=='topical':pids.append(product(rec['entities'],row.get('route'),row['drug'],rec['source'],form='topical'))
    for b in row.get('bands',[]):
        for k in ['device','alternative']:
            if b.get(k):pids.append(product(rec['entities'],row.get('route'),b[k],rec['source']))
    for pr in row.get('preparations',[]):
        pid='PREP-'+pr['id'];amount=pr['amount'];conc=pr['concentration'];factor={'mg':1000,'mcg':1,'ng':.001,'units':1};expected=amount['value']*factor[amount['unit']]/pr['finalVolumeMl']/factor[conc['unit'].split('/')[0]] if amount and pr.get('finalVolumeMl') else None
        preps.append({'id':pid,'entities':rec['entities'],'regimen_ids':[rec['id']],'source':rec['source'],'source_product':ND,'original_concentration':ND,'amount_used':nonempty(amount),'diluent':nonempty(pr.get('diluent')),'added_diluent_volume':ND,'final_volume_ml':nonempty(pr.get('finalVolumeMl')),'final_concentration':conc,'route':ND,'rate':rec['regimen']['maintenance'],'compatibility':ND,'stability':ND,'storage':ND,'source_version':'app/src/data/drugs.json meta.contentVersion='+data('app/src/data/drugs.json')['meta']['contentVersion'],'local_protocol':ND,'reconciliation':'PHARMACY_REVIEW_REQUIRED','arithmetic':{'expected':expected,'documented':conc['value'],'match':abs(expected-conc['value'])<1e-8 if expected is not None else 'NOT_APPLICABLE_PREMIX_OR_ABSENT_AMOUNT'},'raw':pr})
        preparation_ids.append(pid)
    if rec['catalog']=='pump':
        pid='PREP-PED-'+slug(row['drug']);preps.append({'id':pid,'entities':rec['entities'],'regimen_ids':[rec['id']],'source':rec['source'],'source_product':ND,'original_concentration':nonempty(row.get('product_strength')),'amount_used':{k:v for k,v in row.items() if 'amount' in k},'diluent':nonempty(row.get('diluent')),'added_diluent_volume':ND,'final_volume_ml':nonempty(row.get('final_volume_ml')),'final_concentration':{k:v for k,v in row.items() if 'concentration' in k},'route':ND,'rate':row.get('dose_ladder',ND),'compatibility':ND,'stability':nonempty(row.get('stability')),'storage':ND,'source_version':row['source'],'local_protocol':ND,'reconciliation':'PHARMACY_REVIEW_REQUIRED','arithmetic':'SYMBOLIC_WEIGHT_DEPENDENT_OR_NOT_INDEPENDENTLY_RECHECKED','raw':row});preparation_ids.append(pid)
    rec['product_ids']=sorted(set(pids));rec['preparation_ids']=preparation_ids
dossier=data('clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.json')
for p in dossier['products']:
    product(names(p.get('generic_name','')+' '+p.get('drug','')),p.get('authorised_route'),p.get('concentration'),p['source'],p['product_name'],p['pharmaceutical_form'],p,'NAMED_REGULATORY_PRODUCT_PROFILE')
for p in data('clinical/references/verified-oral-drop-products.json')['products']:
    product(names(p['drug']),ND,{k:p[k] for k in ['concentration_mg_per_ml','mg_per_drop','derived_drops_per_ml']},'clinical/references/verified-oral-drop-products.json #'+p['id'],p['brand'],p['form'],p,'NAMED_REGULATORY_PRODUCT_PROFILE')
for p in dossier['preparations']:
    es=sorted(set(e for q in dossier['products'] if q['id'] in p.get('product_ids',[]) for e in names(q.get('generic_name','')+' '+q.get('drug',''))))
    preps.append({'id':p['id'],'entities':es,'regimen_ids':[],'source':p['source'],'source_product':p.get('product_ids',ND),'original_concentration':'SEE_PRODUCT_PROFILE','amount_used':nonempty(p.get('withdrawn_amount')),'diluent':nonempty(p.get('diluent')),'added_diluent_volume':ND,'final_volume_ml':nonempty(p.get('final_volume')),'final_concentration':nonempty(p.get('final_concentration')),'route':nonempty(p.get('route')),'rate':nonempty(p.get('administration_rate')),'compatibility':nonempty(p.get('compatibility')),'stability':nonempty(p.get('stability')),'storage':nonempty(p.get('storage')),'source_version':p['source'],'local_protocol':ND,'reconciliation':'PHARMACY_REVIEW_REQUIRED','arithmetic':'DOCUMENTARY_REFERENCE_NOT_APPROVED_RECIPE','raw':p})
for prep_id,group in [('PREP_INSULIN','insulin'),('PREP_NACL3','sodium'),('PREP_ADRENALINE_IM','anaphylaxis'),('PREP_AMIO','amiodarone')]:
    preparation=next(x for x in preps if x['id']==prep_id)
    related=[x for x in records if x['catalog']=='acute' and x['raw']['group']==group and not x['raw'].get('block_reason')]
    preparation['regimen_ids']=[x['id'] for x in related]
    preparation['additional_canonical_sources']=[x['source'] for x in related]
    for x in related:x['preparation_ids'].append(prep_id)
for row in data('clinical/qa/localization-portugal-azores.json')['items']:
    if row.get('product_strength'):product(names(row['drug']),ND,row['product_strength'],'clinical/qa/localization-portugal-azores.json #'+row['drug'],extra=row,kind='LOCALIZATION_DESCRIPTOR_NOT_STOCK_CONFIRMATION')
# Narrative product/preparation mentions are a separate unresolved ledger; never inflate the count by treating every concentration as an SKU or a new recipe.
product_preparation_candidates=[x for x in narrative_rows if re.search(r'prepar|dilut|diluy|ampoul|vial|tablet|capsul|\bmg/mL\b|micrograms/mL|\b\d+(?:\.\d+)?%',x['text'],re.I)]
combination_specs=[('amoxicillin + clavulanic acid',['amoxicillin','clavulanic acid']),('azelastine + fluticasone propionate',['azelastine','fluticasone propionate']),('budesonide + formoterol',['budesonide','formoterol']),('ciprofloxacin + dexamethasone',['ciprofloxacin','dexamethasone']),('phenazone + lidocaine',['phenazone','lidocaine']),('trimethoprim + sulfamethoxazole',['trimethoprim','sulfamethoxazole']),('piperacillin + tazobactam',['piperacillin','tazobactam'])]
combinations=[]
for label,components in combination_specs:
    refs=[x['id'] for x in records if set(components)<=set(x['entities'])]
    if refs:combinations.append({'id':'COMBO-'+slug(label),'name':label,'components':components,'regimen_records':refs,'counting_rule':'explicit named fixed combination, not coadministration'})
family_names={1:'Reanimación y paro cardíaco',2:'Vasopresores e inotrópicos',3:'Antiarrítmicos y cardiovasculares',4:'Sedación, analgesia y anestesia',5:'Secuencia rápida de intubación',6:'Anticonvulsivantes y neurología',7:'Anticoagulantes y antiagregantes',8:'Reversión y antídotos',9:'Fibrinolíticos y hemostasia',10:'Antibióticos',11:'Antivirales y antifúngicos',12:'Emergencias respiratorias',13:'Anafilaxia',14:'Toxicología',15:'Electrolitos y soluciones',16:'Endocrinología y metabolismo',17:'Gastroenterología',18:'Obstetricia y ginecología',19:'Pediatría hospitalaria',20:'Pediatría ambulatoria',21:'Otras familias y menciones de seguridad'}
groups={
2:'norepinephrine|epinephrine|vasopressin|dobutamine|dopamine|milrinone|levosimendan|phenylephrine|angiotensin II|selepressin',
3:'amiodarone|adenosine|atropine|procainamide|isoprenaline|labetalol|esmolol|nicardipine|clevidipine|hydralazine|nifedipine|nitroprusside|propranolol|verapamil|digoxin',
4:'fentanyl|remifentanil|morphine|hydromorphone|propofol|ketamine|dexmedetomidine|midazolam|paracetamol|ibuprofen|nitrous oxide|lidocaine',
5:'rocuronium|succinylcholine|etomidate',
6:'lorazepam|diazepam|levetiracetam|fosphenytoin|phenytoin|phenobarbital|lacosamide|sodium valproate|nimodipine|rizatriptan',
7:'heparin|enoxaparin|dalteparin|nadroparin|tinzaparin|fondaparinux|danaparoid|apixaban|rivaroxaban|dabigatran|edoxaban|betrixaban|argatroban|bivalirudin|desirudin|lepirudin|warfarin|aspirin|clopidogrel|ticagrelor|prasugrel',
8:'protamine|idarucizumab|andexanet alfa|phytomenadione|naloxone|flumazenil|acetylcysteine|fomepizole|hydroxocobalamin|methylene blue|pralidoxime|pyridoxine|deferoxamine|cyproheptadine|physostigmine|glucarpidase|prussian blue|dimercaprol|succimer|calcium disodium edetate|silibinin|levocarnitine|folinic acid|digoxin immune fab|4-factor prothrombin complex concentrate|activated prothrombin complex concentrate|botulism antitoxin|antivenom|lipid emulsion',
9:'alteplase|tenecteplase|tranexamic acid|fibrinogen|factor VIIa, recombinant|desmopressin',
10:'amoxicillin|clavulanic acid|ampicillin|benzylpenicillin|phenoxymethylpenicillin|cefalexin|cefotaxime|ceftriaxone|cefepime|flucloxacillin|gentamicin|amikacin|azithromycin|clarithromycin|erythromycin|clindamycin|lincomycin|ciprofloxacin|chloramphenicol|nitrofurantoin|trimethoprim|sulfamethoxazole|vancomycin|piperacillin|tazobactam|mupirocin|linezolid',
11:'aciclovir|valaciclovir|oseltamivir|clotrimazole|fluconazole|ketoconazole',
12:'salbutamol|ipratropium|aminophylline|terbutaline|budesonide|formoterol|fluticasone propionate|ciclesonide|montelukast|oxygen',
14:'charcoal, activated|ethanol|amphetamine|lithium|metformin|methotrexate|isoniazid|colchicine',
15:'sodium chloride|sodium bicarbonate|potassium chloride|magnesium sulfate|calcium chloride|calcium gluconate|glucose|mannitol|albumin|oral rehydration solution|Hartmann solution|Ringer solution',
16:'insulin|hydrocortisone|fludrocortisone|dexamethasone|prednisolone|prednisone|methylprednisolone|propylthiouracil|methimazole|carbimazole|levothyroxine|liothyronine|iodine|cholestyramine|glucagon|thiamine',
17:'octreotide|somatostatin|terlipressin|ondansetron|metoclopramide|lactulose|macrogol 3350|macrogol with electrolytes|docusate sodium',
18:'oxytocin'}
family_for={e:n for n,es in groups.items() for e in es.split('|')}
def rec_lot(rec):
    if rec['catalog']=='acute' and rec['raw']['group'] in ['amiodarone','insulin','sodium','anaphylaxis','reversal']:return 'A'
    if rec['catalog']=='acute' and rec['raw']['group']=='status':return 'B'
    if rec['catalog']=='outpatient':return 'E'
    if rec['population']=='pediatric':return 'D'
    fams={family_for.get(e,21) for e in rec['entities']}
    if fams & {1,2,3,7,9,13}:return 'A'
    if fams & {4,5,6,8,14}:return 'B'
    if fams & {10,11,15,16,17,18}:return 'C'
    return 'F'
def fallback_lot(entity):
    fam=entity['family_ids'][0]
    if fam in {1,2,3,7,9,13}:return 'A'
    if fam in {4,5,6,8,14}:return 'B'
    if fam in {10,11,15,16,17,18}:return 'C'
    return 'F'
for x in records:x['lot']=rec_lot(x)
entities=[]
for e in sorted(entities_names):
    rs=[x for x in records if e in x['entities']]; hs=[x for x in primary_hits if e in names(x['text'])];fam=family_for.get(e,21);fs={fam}
    if any(x['population']=='pediatric' and x['catalog']!='outpatient' for x in rs):fs.add(19)
    if any(x['catalog']=='outpatient' for x in rs):fs.add(20)
    if e=='epinephrine':fs.update([1,13])
    if e in ['amiodarone','adenosine','atropine']:fs.add(1)
    direct=any(x['class']=='structured_catalog' and not x['path'].endswith('alert-rules.json') for x in hs)
    narrative_sources=any(x['class'] in ['canonical_narrative','canonical_procedure'] for x in hs)
    scope='REGIMEN_OR_PRODUCT_RECORD' if rs or direct else ('NARRATIVE_ONLY_OR_CONTEXT' if narrative_sources else 'INTERACTION_OR_CONTRAINDICATION_ONLY')
    risk='ALTA' if fam in {1,2,3,4,5,6,7,8,9,13,14} else ('MEDIA' if fam in {10,11,15,16,17,18} or 19 in fs else 'ORDINARIA')
    entities.append({'id':'SUB-'+slug(e),'name':e,'kind':kinds[e],'aliases':aliases[e],'scope':scope,'family_ids':sorted(fs),'families':[family_names[f] for f in sorted(fs)],'review_priority':risk,'adult':'YES' if any(r['population']=='adult' for r in rs) else ND,'pediatric':'YES' if any(r['population']=='pediatric' for r in rs) else ND,'indications':[r['regimen']['indication'] for r in rs],'regimen_record_ids':[r['id'] for r in rs],'narrative_statement_ids':[n['id'] for n in narrative_rows if e in n['entities']],'products':[p['id'] for p in products.values() if e in p['entities']],'preparations':[p['id'] for p in preps if e in p['entities']],'engine':'IMPLEMENTED_FOR_SUBSET' if any(r['coverage']['engine']=='IMPLEMENTED' for r in rs) else 'ABSENT_OR_NONCALCULABLE','frontend':'FUNCTIONAL_SUBSET' if any(r['coverage']['ui'].startswith('BROWSER_PASS') for r in rs) else 'ABSENT_OR_BLOCK_ONLY','export':'FUNCTIONAL_SUBSET' if any('PASS' in r['coverage']['export'] for r in rs) else 'ABSENT_OR_BLOCKED','evidence':'SOURCE_INCOMPLETE','status':'CLINICALLY_PENDING','source_references':sorted(set(ref(x['path'],x['line'],x['section'] if x['class']=='canonical_narrative' else None) for x in hs))})
for entity in entities:
    entity['original_evidence_registry_entries']={section:evidence[section] for section in sorted(set(h['section'] for h in primary_hits if h['class']=='canonical_narrative' and entity['name'] in names(h['text']))) if section in evidence}
    if entity['name']=='protamine':entity['evidence']='SOURCE_CONFLICT'
findings=[
 {'id':'GMA-P1-001','priority':'P1','kind':'REPRODUCED_UNIT_DEFECT','title':'Dosis total pediátrica conserva unidad por kg','evidence':['clinical/scripts/pediatric_bolus_calculator.py:38','clinical/scripts/pediatric_bolus_calculator.py:59','clinical/scripts/pediatric_antibiotic_calculator.py:40','probes.json'],'detail':'23 resultados de bolo y 21 de antibióticos multiplican por peso y devuelven dose/dose_range con dose_unit aún mg/kg, mL/kg u otra unidad por kg. El campo total y su etiqueta no son dimensionalmente coherentes. Son CLIs independientes; no atribuir este fallo al calculador ambulatorio ni al flujo agudo sin prueba.','next':'Definir contrato de unidad de dosis total con revisión clínica y probar máximos, rangos, concentraciones y consumidores antes de autorizar corrección.'},
 {'id':'GMA-P1-002','priority':'P1','kind':'REPRODUCED_INPUT_GUARD_DEFECT','title':'Entradas inválidas producen resultados numéricos en calculadoras independientes','evidence':['clinical/scripts/infusion_calculator.py:4','clinical/scripts/infusion_calculator.py:16','clinical/scripts/clinical_calculator.py:192','probes.json'],'detail':'Peso/dosis negativos y NaN producen dosis o tasas negativas/no finitas; volumen cero en infusion_ml_h genera ZeroDivisionError. Las validaciones de las APIs aguda y ambulatoria no protegen estas entradas CLI.','next':'Auditar todos los consumidores y acordar rechazo uniforme antes de corregir. No usar salidas de los casos sintéticos.'},
 {'id':'GMA-P1-003','priority':'P1','kind':'DOCUMENTED_SOURCE_CONFLICT','title':'Protamina: límite de velocidad canónico y perfil de producto no coinciden en la igualdad','evidence':['clinical/modules/procedures-pharmacology.md:103','clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.json #PROTAMINE_HOSPIRA_10','clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.md'],'detail':'El dossier previo registra <5 mg/min en el producto frente a ≤5 mg/min en la referencia canónica. Se conserva como discrepancia documental; esta auditoría no cambia ni aprueba el límite ni declara una nueva verificación regulatoria completa.','next':'Farmacia y medicina deben conciliar el producto exacto y firmar la decisión; conservar ambas fuentes.'},
 {'id':'GMA-P2-001','priority':'P2','kind':'REPRODUCED_NUMERIC_BOUNDARY_DEFECT','title':'El motor TypeScript permite overflow con entradas finitas extremas','evidence':['app/src/lib/infusion.ts:183','app/src/lib/infusion.ts:230','probes-ts.json'],'detail':'doseToRate y rateToDose retornan status=ok con Infinity tras multiplicación de entradas finitas extremas. Cero, negativos e incompatibilidad de unidades sí se rechazan en los casos focales. No se ha reproducido administración clínica ni recorrido navegador con estos extremos.','next':'Revisar finite checks de resultados y límites de UI sin modificar fórmulas clínicas.'},
 {'id':'GMA-P2-002','priority':'P2','kind':'COVERAGE_AND_IDENTITY_GAP','title':'No existe denominador global de regímenes atómicos conciliado','evidence':['regimens.json','regimen-duplicates.json','narrative-statements.json'],'detail':'Los siete contenedores estructurados y los módulos narrativos solapan indicaciones, etapas, bandas y alternativas. Contar sus filas como regímenes clínicos únicos sería incorrecto. La matriz conserva todas las filas y señala duplicados; el total global atómico queda NOT_DETERMINABLE.','next':'Conciliar IDs clínicos por ingrediente/indicación/población/vía/etapa y descomponer alternativas, con trazabilidad.'},
 {'id':'GMA-P2-003','priority':'P2','kind':'INTEGRATION_GAP','title':'Bolos, antibióticos y bombas pediátricos carecen de formulario farmacológico equivalente','evidence':['regimens.json','clinical/scripts/pediatric_bolus_calculator.py','clinical/scripts/pediatric_antibiotic_calculator.py','clinical/scripts/pediatric_pump_table.py','app/src/pages/PediatricOutpatient.tsx'],'detail':'La UI ambulatoria cubre sus 89 IDs; no acredita formularios, exportación ni gates de los catálogos pediátricos hospitalarios. Las guías visibles no son formularios de cálculo.','next':'Después de conciliar fuentes y corregir contratos, planificar integración y pruebas por ID.'},
 {'id':'GMA-P2-004','priority':'P2','kind':'KNOWN_SAFE_BLOCK_AND_PROFESSIONAL_DEPENDENCY','title':'Diecinueve contratos agudos continúan bloqueados','evidence':['regimens.json','clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.json #blocked_contracts'],'detail':'Status epiléptico: 2; anafilaxia: 2; reversión/antídotos: 15. Un PASS de bloqueo acredita rechazo, no tratamiento implementado. Son bloqueos prioritarios del proyecto, de revisión ALTA, sin evidencia de bypass en los casos revisados.','next':'Mantener todos los bloqueos hasta producto/protocolo y revisión profesional nominal fechada.'},
 {'id':'GMA-P2-005','priority':'P2','kind':'PRODUCT_AND_PREPARATION_GAP','title':'Concentraciones documentadas no equivalen a productos o preparaciones locales conciliados','evidence':['products.json','preparations.json','narrative-product-preparation-candidates.json'],'detail':'No hay identidad/localización/protocolo/aprobación humana completos para uso local. Hay recetas sin volumen añadido, estabilidad o compatibilidad y menciones narrativas aún sin descomponer. La aritmética de 23 referencias adultas con cantidad/volumen explícitos es coherente; tres no son comprobables por datos ausentes. Esto no acredita compatibilidad.','next':'Farmacia concilia SKU/presentación, base/sal, volumen final versus añadido, estabilidad, acceso y conservación.'},
 {'id':'GMA-P2-006','priority':'P2','kind':'GATE_SCOPE_LIMITATION','title':'Gates clínicos heterogéneos y revisión manual de seguridad','evidence':['app/src/pages/Calculator.tsx:143','clinical/scripts/acute_medication_contracts.py:8','clinical/scripts/pediatric_outpatient_alert_engine.py:311'],'detail':'Adulto perfusiones: advertencias de máximo/rango. Agudos: STOP por campos/confirmaciones, pero una casilla no identifica alergias, interacciones o protocolos locales. Ambulatorio: STOP bloquea; ALERT/CAUTION no. No hay base exhaustiva universal de incompatibilidades, embarazo o ajuste de órgano.','next':'Definir por régimen qué debe bloquear, qué es aviso y qué revisión humana es obligatoria.'},
 {'id':'GMA-P2-007','priority':'P2','kind':'EXPORT_COVERAGE_GAP','title':'Exportación farmacológica incompleta fuera de los pilotos','evidence':['regimens.json','clinical/qa/product-reconciliation-v144/V1.44_PHARMACOLOGY_BROWSER_RESULTS.json'],'detail':'Las 17 referencias de perfusión adulta constan con exportación no disponible. El éxito JSON de cada pauta ambulatoria no prueba PDF/DOCX/impresión de cada una; esos formatos tienen un piloto focal. Ningún bloqueo agudo cuenta como exportación funcional.','next':'Definir snapshot con unidades correctas, fuentes, alertas y caducidad; verificar los cuatro formatos por riesgo.'},
 {'id':'GMA-P2-008','priority':'P2','kind':'EVIDENCE_AND_APPROVAL_GAP','title':'Falta conciliación profesional nominal y fechada','evidence':['clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.json','clinical/qa/PEDIATRIC_OUTPATIENT_PHARMACY_REVIEW.json','clinical/qa/PEDIATRIC_OUTPATIENT_PEDIATRIC_CLINICAL_REVIEW.json'],'detail':'Las revisiones automatizadas y los perfiles regulatorios son evidencia documental. No sustituyen aprobación de farmacia, medicina/pediatría ni validación prospectiva. No se ha certificado vigencia actual de todas las fuentes externas.','next':'Cola profesional por lotes con responsables, fecha, producto/protocolo y decisión explícita.'},
 {'id':'GMA-P3-001','priority':'P3','kind':'DOCUMENTATION_CURRENCY','title':'Los resúmenes históricos conservan cifras y estados de etapas previas','evidence':['clinical/CURRENT_STATE.md','clinical/SKILL.md','clinical/qa/V1.44_PHARMACOLOGY_INVENTORY.json'],'detail':'Los contadores históricos no son un inventario global actual. Esta auditoría separa revisión de hoy, evidencia técnica del 17 de octubre y estados anteriores.','next':'Mantener fecha, HEAD, alcance y denominador junto a cada métrica; sin sustituir evidencia histórica.'},
 {'id':'GMA-P3-002','priority':'P3','kind':'MAINTAINABILITY','title':'Sinónimos, mezclas y productos no tienen identidad global común','evidence':['entity-inventory.json','regimen-duplicates.json'],'detail':'El catálogo distingue fármacos por fuentes locales, incluyendo sinónimos, productos nombrados, mezclas sin composición y menciones sólo de interacción. Falta un identificador de principio activo compartido entre todos los dominios.','next':'Aprobar diccionario y reglas de deduplicación antes de reutilizarlos en ejecución.'}
]
calc_paths=['app/src/lib/infusion.ts','clinical/scripts/infusion_calculator.py','clinical/scripts/clinical_calculator.py','clinical/scripts/acute_medication_api.py','clinical/scripts/acid_base_hyperglycemia.py','clinical/scripts/sodium_water_balance.py','clinical/scripts/pediatric_outpatient_calculator.py','clinical/scripts/pediatric_bolus_calculator.py','clinical/scripts/pediatric_antibiotic_calculator.py','clinical/scripts/pediatric_pump_table.py','clinical/scripts/pediatric_emergency_calculator.py','clinical/scripts/pediatric_hypertension_calculator.py','clinical/scripts/pediatric_dka_calculator.py','clinical/scripts/pediatric_fluid_calculator.py','clinical/scripts/pediatric_burn_calculator.py','clinical/scripts/pediatric_blood_product_calculator.py']
assert all((R/p).exists() for p in calc_paths)
lots=[]
for lot in 'ABCDEF':
    rs=[x for x in records if x['lot']==lot]; es=set(e for x in rs for e in x['entities']); ps=set(p for x in rs for p in x['preparation_ids'])
    lots.append({'lot':lot,'entities_with_structured_records':len(es),'source_regimen_records':len(rs),'regimen_ids':[x['id'] for x in rs],'preparation_ids':sorted(ps),'preparations_pending':len(ps),'medical_review':'REQUIRED_NAMED_DATED','pharmacy_review':'REQUIRED_NAMED_DATED','existing_tested_records':sum(bool(x['coverage']['test_evidence_ids']) for x in rs),'missing_individual_test_records':[x['id'] for x in rs if not x['coverage']['test_evidence_ids']],'gate_summary':dict(collections.Counter(x['coverage']['gate'] for x in rs))})
    all_entities=es|{x['name'] for x in entities if not x['regimen_record_ids'] and fallback_lot(x)==lot}
    lots[-1]['all_documented_entities']=len(all_entities)
    lots[-1]['entity_names']=sorted(all_entities)
    lots[-1]['narrative_statement_ids']=[x['id'] for x in narrative_rows if set(x['entities'])&all_entities]
    lots[-1]['narrative_preparation_candidates']=[x['id'] for x in product_preparation_candidates if set(x['entities'])&all_entities]
queue=[{'id':'REVIEW-'+x['id'],'entity_id':x['id'],'name':x['name'],'priority':x['review_priority'],'family_ids':x['family_ids'],'lots':sorted(set(r['lot'] for r in records if r['id'] in x['regimen_record_ids'])) or ['F'],'source_review':'SOURCE_INCOMPLETE','product_review':'PHARMACY_REVIEW_REQUIRED','local_protocol':'LOCAL_PROTOCOL_REQUIRED','medical_review':'NAMED_DATED_REVIEW_REQUIRED','reviewer':ND,'review_date':ND,'regimen_records':x['regimen_record_ids'],'sources':x['source_references']} for x in entities]
for q,e in zip(queue,entities):
    if not e['regimen_record_ids']:q['lots']=[fallback_lot(e)]
    q['source_review']=e['evidence']
counts={
 'adult_preparation_arithmetic_pass':sum(isinstance(x['arithmetic'],dict) and x['arithmetic']['match'] is True for x in preps),
 'adult_preparation_arithmetic_not_determined':sum(isinstance(x['arithmetic'],dict) and x['arithmetic']['match'] is not True for x in preps),
 'named_active_substances':sum(x['kind']=='NAMED_ACTIVE_SUBSTANCE' for x in entities),
 'unresolved_or_complex_entities':sum(x['kind']!='NAMED_ACTIVE_SUBSTANCE' for x in entities),
 'all_named_entities':len(entities),
 'explicit_fixed_combinations':len(combinations),
 'source_regimen_records':len(records),
 'adult_source_records':sum(x['population']=='adult' for x in records),
 'pediatric_source_records':sum(x['population']=='pediatric' for x in records),
 'unique_atomic_regimens_global':'NOT_DETERMINABLE',
 'product_records':len(products),
 'named_regulatory_product_profiles':sum(x['kind']=='NAMED_REGULATORY_PRODUCT_PROFILE' for x in products.values()),
 'product_descriptors_without_exact_identity':sum(x['product_identity']==ND for x in products.values()),
 'preparation_source_records':len(preps),
 'narrative_statements':len(narrative_rows),
 'narrative_product_preparation_candidates':len(product_preparation_candidates),
 'named_dated_local_pharmacology_protocols':0,
 'calculator_entry_files':len(calc_paths),
 'generic_pharmacology_formula_ids':5,
 'source_records_with_functional_ui_evidence':sum(x['coverage']['ui'].startswith('BROWSER_PASS') for x in records),
 'source_records_with_functional_export_evidence':sum('PASS' in x['coverage']['export'] for x in records),
 'source_records_with_individual_automated_evidence':sum(bool(x['coverage']['test_evidence_ids']) for x in records),
 'source_records_with_stop_case_evidence':sum(x['coverage']['gate']=='STOP_CASES_VERIFIED' for x in records),
 'complete_local_documentary_evidence_records':0,
 'locally_confirmed_products':0,
 'entities_queued_pharmacy_review':len(queue),
 'entities_queued_medical_review':len(queue),
 'regimen_records_reproducing_unit_discrepancy':sum(isinstance(x.get('returned'),dict) and '/kg' in x['returned'].get('dose_unit','') for x in probe_data['probes']),
 'findings_by_priority':{p:sum(x['priority']==p for x in findings) for p in ['P0','P1','P2','P3']},
 'source_file_count':len(manifest),
 'binary_files':sum(x['binary'] for x in manifest),
 'clinical_modules_md':sum(x['path'].startswith('clinical/modules/') and x['path'].endswith('.md') for x in manifest),
 'procedure_json':sum(x['path'].startswith('clinical/data/procedures/') and x['path'].endswith('.json') for x in manifest)}
save('counts.json',counts);save('entity-inventory.json',entities);save('combinations.json',combinations);save('regimens.json',records);save('regimen-duplicates.json',duplicates);save('products.json',list(products.values()));save('preparations.json',preps);save('narrative-statements.json',narrative_rows);save('narrative-product-preparation-candidates.json',product_preparation_candidates);save('source-manifest.json',manifest);save('findings.json',findings);save('review-queue.json',queue);save('lots.json',lots)
save('calculator-manifest.json',{'counting_unit':'file exposing drug/dilution/infusion/fluid/transfusion calculations; helpers not separate calculators','files':calc_paths,'generic_formula_ids':['mgkg-dose','mcgkgmin-to-mlh','mgkgh-to-mlh','unitskgh-to-mlh','final-concentration']})
save('baseline.json',{'date':'2026-10-18','timezone':'Atlantic/Azores','head':head,'branch':branch,'initial_worktree':'CLEAN','protected_refs':protected,'evidence_registry_sha256':hashlib.sha256((R/'clinical/references/evidence-registry.json').read_bytes()).hexdigest(),'prior_source_file_hash_comparison':unchanged_old,'clinical_status':'CLINICALLY_PENDING','scope':'audit-only; not clinical implementation or professional approval'})
source_coverage=[]
for f in manifest:
    hs=[x for x in hits if x['path']==f['path']]
    source_coverage.append({**f,'identified_entities':sorted(set(e for h in hs for e in h['entities'])),'mention_lines':len(hs),'counted_in_primary_inventory':f['classification'] in primary_classes,'review_method':'BINARY_CATALOGUED_NOT_VISUALLY_REVIEWED' if f['binary'] else ('DEPENDENCY_LOCKFILE_READ_HASHED_EXCLUDED_FROM_LEXICAL_SCAN' if f['path']=='app/package-lock.json' else 'UTF8_TEXT_READ_AND_LEXICAL_SCAN'),'exclusion_reason':None if f['classification'] in primary_classes else 'mirror/test/evidence/history/tooling: cross-check only, no extra ingredient count'})
save('source-coverage.json',source_coverage)
for fname in ['probes.json','probes-ts.json','aliases.txt','unmatched-terms.json']:
    shutil.copyfile(W/fname,OUT/fname)
for name in ['regimens','products','preparations','entity-inventory']:
    vals=json.loads((OUT/(name+'.json')).read_text(encoding='utf-8'))
    with (OUT/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as fh:
        keys=list(dict.fromkeys(k for v in vals for k in v));wr=csv.DictWriter(fh,fieldnames=keys);wr.writeheader();wr.writerows({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else v for k,v in row.items()} for row in vals)
banner=f'> Auditoría documental y técnica — 18/10/2026. Rama `{branch}`; HEAD `{head}`. Árbol inicial limpio. **v1.44 ABIERTA / CLINICALLY_PENDING**. Sin modificación de lógica clínica, gates, dosis, evidencia ni ramas protegidas.\n\n'
method='''## Criterios de identidad y exhaustividad

Se leyó el contenido UTF-8 de todos los archivos textuales versionados del HEAD y se inventariaron sus hashes. `global-medication-audit-v144/source-coverage.json` contiene una fila por archivo, clasificación, menciones y exclusión. Se recorrieron los módulos, procedimientos JSON, catálogos, motores, APIs, frontend, exportadores, tests, evidencia y documentación histórica. Los binarios se catalogaron, no se les hizo OCR/lectura visual; capturas, iconos, fuentes y artefactos generados no aportan un principio activo independiente.

**El recuento identifica nombres documentados, no certifica un catálogo farmacéutico molecular completo.** Los sinónimos explícitos se concilian con `aliases.txt`; marca, concentración y forma no crean un nuevo principio activo. Las combinaciones fijas conservan componentes separados y un ID de combinación. Los complejos/mezclas sin composición, clases y esteres sin especificar se mantienen separados; no se inventan componentes. Los fármacos citados sólo en interacciones/contraindicaciones no se presentan como tratamientos implementados. Un medicamento mencionado en toxicología puede ser el tóxico, no el antídoto: ver siempre contexto fuente.

Los registros estructurados se cuentan por **catálogo + ID**, conservando variantes. No son automáticamente regímenes clínicos únicos: existen IDs repetidos entre catálogos, equivalencias candidatas, dosis alternativas, etapas y resúmenes narrativos. `regimen-duplicates.json` y `narrative-statements.json` impiden esconder esta incertidumbre. No se suman filas narrativas ni capturas a los regímenes estructurados. Cuando falta granularidad o conciliación, el total global figura `NOT_DETERMINABLE`; no se estima. Un campo realmente ausente permanece `NOT_DOCUMENTED`; el texto no estructurado se conserva íntegro con su referencia, sin inferirlo.

Los ejemplos aritméticos, fixtures y datos sintéticos se excluyen del inventario terapéutico principal. Los JSON generados son espejos; las versiones anteriores y los informes QA son evidencia/contraste, no altas nuevas. Las dos tablas pediátricas de antibióticos se conservan con sus variantes y solapamientos. La búsqueda léxica y la lectura de los campos estructurados permiten trazabilidad documental, pero no demuestran por sí solas exhaustividad semántica de todos los regímenes o presentaciones narrativas.

La evidencia de navegador del 17/10/2026 se reutiliza como **evidencia previa**, con revisiones actuales aguda/ambulatoria iguales a las registradas; no se representa como una nueva ejecución de navegador. El artefacto `baseline.json` compara hashes de fuentes del bloque anterior. Las pruebas de esta auditoría son las sondas numéricas y las suites focales registradas en `verification.json`.

'''
metrics=[
('1. Principios activos únicos identificados',counts['named_active_substances'],'Nombres normalizados en fuentes primarias del repositorio; incluye menciones de seguridad. Total molecular completo: NOT_DETERMINABLE por entidades genéricas/complejas.'),
('2. Combinaciones farmacológicas explícitas',len(combinations),'Combinaciones fijas con componentes nombrados; ORS, electrolitos no desglosados y mezclas biológicas no se descomponen por inferencia.'),
('3. Regímenes adultos',counts['adult_source_records'],'Registros fuente; total de regímenes clínicos atómicos únicos: NOT_DETERMINABLE.'),
('4. Regímenes pediátricos',counts['pediatric_source_records'],'Registros fuente; total atómico único: NOT_DETERMINABLE. No sumar alternativas narrativas como si estuvieran conciliadas.'),
('5. Presentaciones registradas',len(products),'Registros documentales deduplicados por entidad/vía/descriptor/identidad/forma; no son SKUs. '+str(counts['named_regulatory_product_profiles'])+' perfiles de producto nombrado; total global de presentaciones narrativas únicas: NOT_DETERMINABLE.'),
('6. Preparaciones/diluciones',len(preps),'Registros: 26 recetas adultas + 10 referencias pediátricas + 11 referencias del dossier. No implica 47 recetas locales únicas o completas; candidatas narrativas aparte.'),
('7. Protocolos locales registrados',0,'Protocolos farmacológicos locales identificados/versionados con identidad de producto y receta conciliada; las casillas de confirmación y referencias a protocolo no son un protocolo registrado.'),
('8. Calculadoras farmacológicas',len(calc_paths),'Archivos de entrada matemática, incluyendo fluidos y hemoderivados; cinco fórmulas farmacológicas genéricas dentro de un mismo motor, no cinco archivos más.'),
('9. Registros con UI funcional',counts['source_records_with_functional_ui_evidence'],'Resultado calculable probado individualmente en evidencia previa; excluye bloqueos y guías de consulta.'),
('10. Con exportación funcional',counts['source_records_with_functional_export_evidence'],'JSON por cada ID ambulatorio y cuatro formatos por contrato agudo calculable; no afirmar cuatro formatos por todo el catálogo.'),
('11. Con evidencia automatizada individual',counts['source_records_with_individual_automated_evidence'],'Registros con casos identificados de navegador o sondas actuales; incluye pruebas que detectan fallos y bloqueos esperados. No equivale a PASS de seguridad.'),
('12. Con al menos un gate de STOP probado',counts['source_records_with_stop_case_evidence'],'Registros agudos/ambulatorios con evidencia de rechazo. No acredita todos los gates, medicamentos ni riesgos posibles.'),
('13. Evidencia documental local completa',0,'Criterio: fuente exacta vigente, reconciliación de producto/preparación/protocolo aplicables y revisión nominal/fechada. No satisfecha globalmente.'),
('14. Pendientes de identificar producto',counts['product_descriptors_without_exact_identity'],'Descriptores sin producto exacto. Además, todos los perfiles regulatorios carecen de confirmación local. Los regímenes sin descriptor no se convierten en productos inventados.'),
('15. Pendientes de revisión farmacéutica',len(queue),'Entidades documentadas en cola, incluidas complejas y menciones de seguridad; cero aprobaciones profesionales nuevas.'),
('16. Pendientes de revisión médica',len(queue),'Mismo denominador de entidades; especialidad/pediatría según lote.'),
('17. Con discrepancias conocidas',counts['regimen_records_reproducing_unit_discrepancy'],'Registros con fallo de unidad reproducido; además conflicto de protamina, defectos transversales y duplicados detallados. No sumar defectos a medicamentos como denominador único.'),
('18. Bloques P0/P1/P2/P3',counts['findings_by_priority'],'Hallazgos agrupados; prioridad de revisión ALTA/MEDIA/ORDINARIA se mantiene separada.')]
inventory='# V1.44 — Inventario farmacológico global\n\n'+banner+method+'## Estadísticas verificables y límites de denominador\n\n'+table(['Métrica','Valor observado','Denominador / límite'],metrics)
inventory+='\n## Fuentes y cobertura\n\n'+table(['Clase','Archivos','Uso'],[(k,v,'Inventario primario' if k in primary_classes else 'Contraste / exclusión del cómputo primario') for k,v in sorted(collections.Counter(x['classification'] for x in manifest).items())])
inventory+='\nSe identifican '+str(len(entities))+' entidades en total, de las que '+str(counts['unresolved_or_complex_entities'])+' son mezclas/complejos/identidades genéricas. '+str(counts['clinical_modules_md'])+' Markdown de módulos y '+str(counts['procedure_json'])+' JSON de procedimientos están incluidos. Se conservan '+str(len(narrative_rows))+' declaraciones narrativas candidatas; ninguna se convierte automáticamente en un nuevo régimen.\n'
inventory+='\n## Índice de principios activos y otras entidades\n\nTodos los campos completos —sinónimos, indicaciones, referencias de regímenes, productos, preparaciones, evidencia y procedencia— están también en `entity-inventory.json` y CSV. «Ausente» se refiere al formulario/motor farmacológico identificado, no a que el nombre no pueda aparecer en una guía.\n\n'
inventory+=table(['ID / entidad','Tipo / alcance','Familia','Adulto / pediatría','Registros / productos / preparaciones','Motor / UI / export','Evidencia / revisión','Referencia inicial'],[(x['id']+' — '+x['name'],x['kind']+'; '+x['scope'],','.join(map(str,x['family_ids'])),x['adult']+' / '+x['pediatric'],str(len(x['regimen_record_ids']))+' / '+str(len(x['products']))+' / '+str(len(x['preparations'])),x['engine']+' / '+x['frontend']+' / '+x['export'],x['evidence']+'; '+x['review_priority'],x['source_references'][0]) for x in entities])
inventory+='\n## Combinaciones fijas\n\n'+table(['ID','Componentes','Registros'],[(x['id'],x['components'],x['regimen_records']) for x in combinations])
inventory+='\n## Familias\n\n'+table(['Familia','Nombre','Entidades'],[(k,v,sum(k in e['family_ids'] for e in entities)) for k,v in family_names.items()])
inventory+='\n## Cierre de esta entrega\n\nInventario documental reproducible y cola de revisión entregados. **No se certifica aún exhaustividad semántica de regímenes, productos ni preparaciones narrativas**; los denominadores globales que dependen de esa conciliación siguen abiertos. No hay cierre clínico ni de v1.44. Próximo bloque: corregir con autorización los contratos de unidad/entradas tras revisión y conciliar el Lote A.\n'
(QA/'V1.44_GLOBAL_MEDICATION_INVENTORY.md').write_text(inventory,encoding='utf-8')
reg='# V1.44 — Matriz global de regímenes\n\n'+banner+method
reg+='## Campos íntegros y criterio\n\n`regimens.json` / CSV contienen una fila por catálogo+ID: principio activo/etiqueta, indicación, población, edad, peso/BSA, vía, dosis inicial, mantenimiento, intervalo, duración, máximo, unidad, repetición, monitorización, contraindicaciones, fuente, raw original, motor/API/UI/export/tests/gate. Las bandas de edad, secuencias y alternativas se mantienen en raw; no se inventa una selección numérica. `NOT_DOCUMENTED` en un campo estructurado significa que no existe en ese registro; no significa que se haya descartado información narrativa en otro módulo. La documentación narrativa íntegra está en `narrative-statements.json`.\n\n'
reg+=table(['Catálogo','Registros','Población'],[(c,sum(x['catalog']==c for x in records),p or 'según contrato') for c,_,_,p in source_cats])
reg+='\n## Matriz de datos, cálculo e integración\n\n'+table(['ID','Fármaco','Población / vía','Motor','API','UI','Export','Casos identificados / gate','Fuente'],[(x['id'],x['drug_label'],x['population']+' / '+str(x['regimen']['route']),x['coverage']['engine'],x['coverage']['api'],x['coverage']['ui'],x['coverage']['export'],str(len(x['coverage']['test_evidence_ids']))+' / '+x['coverage']['gate'],x['source']) for x in records])
reg+='\n## Dosis y condiciones transcritas, no recomendaciones nuevas\n\n'+table(['ID','Indicación / edad','Inicial / mantenimiento','Intervalo / duración / máximo','Unidad / repetición','Fuente'],[(x['id'],{'indication':x['regimen']['indication'],'age':x['regimen']['age_group']},{'initial':x['regimen']['initial_dose'],'maintenance':x['regimen']['maintenance']},{'interval':x['regimen']['interval'],'duration':x['regimen']['duration'],'maximum':x['regimen']['maximum']},{'unit':x['regimen']['unit'],'repetition':x['regimen']['repetition']},x['source']) for x in records])
reg+='\n## Duplicados y candidatos a conciliación\n\n'+table(['Tipo','Registros','Resolución'],[(x['type'],x['records'],x['resolution']) for x in duplicates])
reg+='\n## Inventario narrativo completo de candidatos\n\nNo sumar esta tabla a las cifras estructuradas. Cada referencia preserva la frase original íntegra en JSON, incluyendo dosis alternativas, repeticiones, advertencias y ejemplos.\n\n'+table(['ID','Entidades','Tipo','Referencia'],[(x['id'],x['entities'],x['classification'],x['source']) for x in narrative_rows])
(QA/'V1.44_MEDICATION_REGIMEN_MATRIX.md').write_text(reg,encoding='utf-8')
prod='# V1.44 — Registro global de productos y preparaciones\n\n'+banner
prod+='## Reglas\n\nProducto/presentación comercial, concentración de referencia y preparación son entidades distintas. `DOCUMENTED_PRODUCT` identifica un perfil de producto nombrado con fuente; **no** afirma comercialización actual, stock en Portugal/Horta ni aprobación local. No hay `LOCALLY_CONFIRMED_PRODUCT`. Los descriptores sin identidad llevan `PRODUCT_REVIEW_REQUIRED`. La clave de deduplicación de descriptores usa entidad+vía+descripción+identidad+forma; una equivalencia semántica entre catálogos no conciliada puede seguir representada en dos registros. Por eso esta cifra no es un total de SKUs únicos.\n\nLas 47 filas de preparación son referencias estructuradas, no 47 recetas locales únicas. De las 26 adultas, 23 tienen cantidad y volumen explícitos y pasan la comprobación aritmética independiente; tres carecen de cantidad/volumen documentados y no se declaran comprobadas. Las 10 pediátricas pueden depender del peso o tener restricciones. Las 11 del dossier incluyen alternativas y lagunas. Los '+str(len(product_preparation_candidates))+' candidatos narrativos se conservan aparte y no se cuentan como nuevas preparaciones aprobadas.\n\n**Volumen de diluyente añadido y volumen final no son intercambiables.** Si el campo no está explícito no se rellena restando un volumen de producto supuesto. Compatibilidad, estabilidad, conservación y disponibilidad jamás se derivan de que la división sea correcta. Los detalles literales de cada perfil fuente están en `raw` y las fuentes del dossier, sin reescribir sus condiciones.\n\n'
prod+=table(['ID','Entidades','Forma / vía','Concentración / contenido','Identidad / estado','Fuente'],[(x['id'],x['entities'],x['pharmaceutical_form']+' / '+str(x['route']),x['description'],x['product_identity']+' / '+x['state'],x['sources']) for x in products.values()])
prod+='\n## Preparaciones\n\n'+table(['ID / fármaco','Producto / concentración original','Cantidad / diluyente','Añadido / final','Concentración final / vía / velocidad','Compatibilidad / estabilidad / conservación','Aritmética / estado','Fuente'],[(x['id']+' / '+', '.join(x['entities']),{'product':x['source_product'],'concentration':x['original_concentration']},{'amount':x['amount_used'],'diluent':x['diluent']},{'added':x['added_diluent_volume'],'final':x['final_volume_ml']},{'concentration':x['final_concentration'],'route':x['route'],'rate':x['rate']},{'compatibility':x['compatibility'],'stability':x['stability'],'storage':x['storage']},{'arithmetic':x['arithmetic'],'state':x['reconciliation']},x['source']) for x in preps])
prod+='\n## Candidatos narrativos y fuentes\n\n'+table(['ID','Entidades','Fuente'],[(x['id'],x['entities'],x['source']) for x in product_preparation_candidates])
prod+='\n## Revisión externa\n\nSe conserva la procedencia de 29 capturas del dossier del 17/10/2026, incluidos accesos fallidos y fuentes no locales. No se atribuye verificación de vigencia del 18/10 a todas esas capturas. Identificación y aprobación local siguen pendientes. El conflicto de protamina se conserva; ningún producto candidato activa un régimen bloqueado.\n'
(QA/'V1.44_PRODUCT_PREPARATION_REGISTRY.md').write_text(prod,encoding='utf-8')
gates='# V1.44 — Seguridad farmacológica y gates\n\n'+banner
gates+='## Alcance de la verificación\n\nLas sondas actuales son sintéticas, sin pacientes ni cambios terapéuticos. `probes.json` conserva peticiones, funciones y respuestas de 56 sondas Python; `probes-ts.json` conserva seis sondas TypeScript. Detectar un defecto es un resultado de auditoría, no un test clínico aprobado. Reutilizar una prueba de bloqueo demuestra rechazo del caso, no habilitación del tratamiento. Los resultados de navegador siguen fechados 17/10/2026.\n\n'
gates+=table(['Control','Adulto perfusión UI','Agudos API/UI','Pediatría ambulatoria','CLIs pediátricos/otros'],[
('Alergias / contraindicación','Texto/cautela; sin paciente estructurado','STOP por declaración booleana; no identificación automática','STOP en reglas modeladas; catálogo de reglas finito','Generalmente selección externa; no gate clínico integral'),
('Interacciones','Advertencia textual','Confirmación manual de revisión','STOP / ALERT / CAUTION según regla; sólo STOP bloquea','No base universal'),
('Compatibilidad / estabilidad','Fuente/nota, no motor químico','Datos faltantes permanecen ausentes; algunas pautas bloqueadas','No inferencia química de productos','No inferencia por concentración'),
('Concentración/producto','Positividad y unidades; permite preparación personalizada','Expected concentration y product_verified por pauta','Concentración exacta/verificada; producto/gotas según contrato','Bolus selected concentration exige positividad, no ficha técnica nominal'),
('Máximos / fuera de rango','Warning; no STOP general por máximo','Caps o STOP según campos; no intervalo universal','Caps + flags/rangos de selección','Caps donde documentados; unidades totales defectuosas en dos motores'),
('Vía / población / edad / peso','Peso UI ≤400; sin verificación clínica completa','STOP por vía/población/edad definidos','Revisión por régimen y fuente','Peso numérico; edad/indicación generalmente fuera de firma CLI'),
('Renal / hepático / embarazo','Notas; no ajuste automático general','Casilla de revisión; no ajuste fisiológico universal','Reglas de órgano modeladas; no cobertura universal de embarazo','Sin selector individual en motores aritméticos'),
('NaN / Infinity / división por cero','Entradas básicas validadas; overflow de salida reproducido','Validación de entrada y finite_tree de salida','pediatric_numbers/finite_result y alertas','Motores pediátricos decorados; calculadoras infusion/generic tienen fallos reproducidos'),
('mg/mL vs µg/mL vs mg/h vs mL/h','Conversión dimensional; incompatibilidad units/mass rechazada en sonda','Campos distintos de extracción/administración/bomba','Snapshot canónico','Dos motores devuelven totales con etiqueta por kg'),
('Valores ausentes','Resultado omitido si falta dato numérico requerido','STOP/rechazo por contrato','Rechazo/STOP en dato requerido','Sólo parámetros requeridos, no contexto clínico completo'),
('Presentación no conciliada','No gate nominal de stock/protocolo','Confirmación manual o bloqueo permanente; no repositorio firmado','Concentración verificada por entrada no equivale a farmacia local','Fuente/protocolo local no autenticados')])
gates+='\n## Hallazgos priorizados\n\nNo se confirmó P0 en las comprobaciones ejecutadas. Esto no certifica ausencia global de P0. Un bloqueo esperado sigue siendo seguro y prioritario de revisar; no se reclasifica como bypass.\n\n'
for x in findings:gates+=f"### {x['id']} — {x['title']}\n\n{x['detail']}\n\nEvidencia: "+'; '.join('`'+s+'`' for s in x['evidence'])+f".\n\nSiguiente acción propuesta: {x['next']}\n\n"
gates+='## Límites de las pruebas\n\nNo se ejecutó un nuevo E2E exhaustivo de todos los medicamentos del repositorio. No se verificaron todas las combinaciones de interacciones, todas las edades o condiciones de uso, ni la vigencia de todas las fuentes externas. Las funciones expuestas sólo por CLI se evalúan por su propio contrato; no se supone que un fallo suyo ocurra también en las APIs protegidas. El error inicial de DOCX bajo el directorio temporal del sandbox se registra separadamente del resultado del reintento con TEMP dentro del workspace.\n'
gates=gates.replace('La aritmética de 26 recetas adultas estructuradas es coherente','La aritmética de 23 referencias adultas con cantidad y volumen explícitos es coherente; otras tres no permiten esta comprobación')
(QA/'V1.44_MEDICATION_SAFETY_GATES.md').write_text(gates,encoding='utf-8')
review='# V1.44 — Cola de revisión farmacéutica y clínica\n\n'+banner
review+='## Condiciones comunes\n\nCada decisión necesita profesional nominal, función/especialidad, fecha, versión/fuente, producto local y protocolo aplicable, decisión y justificación. `SOURCE_VERIFIED` documental no es validación clínica ni promoción GREEN. En esta entrega: `SOURCE_INCOMPLETE` para la conciliación global, `SOURCE_CONFLICT` en protamina y `LOCAL_PROTOCOL_REQUIRED` / `PHARMACY_REVIEW_REQUIRED` donde corresponden. Cero firmas nuevas. Los candidatos regulatorios no prueban stock.\n\nEl JSON `review-queue.json` incluye una tarea por entidad con IDs de regímenes y todas las fuentes. ALTA/MEDIA/ORDINARIA es urgencia de revisión; P0/P1/P2/P3 clasifica hallazgos distintos. No confundirlas.\n\n'
lotnames={'A':'Farmacología vital y alto riesgo (incluye amiodarona, insulina/DKA, NaCl 3%, anafilaxia y reversión)','B':'Sedación, analgesia, neurología y toxicología (incluye status epiléptico)','C':'Antimicrobianos y tratamientos médicos hospitalarios adultos','D':'Pediatría hospitalaria','E':'Pediatría ambulatoria','F':'Resto del catálogo y menciones narrativas/de seguridad sin registro estructurado'}
review+=table(['Lote','Alcance','Entidades totales (con registro) / registros fuente','Preparaciones estructuradas / candidatos narrativos pendientes','Registros con casos / sin casos','Revisión'],[(x['lot'],lotnames[x['lot']],str(x['all_documented_entities'])+' ('+str(x['entities_with_structured_records'])+') / '+str(x['source_regimen_records']),str(x['preparations_pending'])+' / '+str(len(x['narrative_preparation_candidates'])),str(x['existing_tested_records'])+' / '+str(len(x['missing_individual_test_records'])),'Medicina + farmacia; pediatría en D/E y contratos pediátricos') for x in lots])
review+='\nLos recuentos por lote son de registros fuente; las entidades pueden aparecer en varios lotes y **no se suman para obtener principios activos únicos**. Las entidades narrativas o de seguridad sin registro estructurado se asignan por familia a A/B/C/F; cero registros estructurados no significa cero trabajo. Los candidatos narrativos no son recetas atómicas y pueden involucrar más de un lote. Las preparaciones aún no conciliadas no se ocultan dentro de un número estimado.\n\n'
for x in lots:
    review+=f"### Lote {x['lot']} — {lotnames[x['lot']]}\n\nDependencias: identidad y fuente canónica, resolver duplicados, revisar producto y preparación, preservar gates y corregir defectos sólo en fase autorizada. Revisiones: farmacia y medicina de la especialidad; pediatría cuando corresponda.\n\nGates existentes: `{json.dumps(x['gate_summary'],ensure_ascii=False)}`.\n\nPruebas pendientes: entradas válidas e inválidas, unidades de dosis total y perfusión, máximos, edad/peso/órganos/contraindicaciones aplicables, selección→cálculo→avisos, export y bloqueos. Los registros sin evidencia individual están enumerados en `lots.json` (`missing_individual_test_records`); un caso existente no prueba todas esas dimensiones.\n\nCriterio de cierre del lote: todas las fuentes/variantes conciliadas con IDs clínicos únicos; todos los P0/P1 aplicables resueltos y reprobadados; producto/preparación/protocolo válidos; pruebas previstas con evidencia; decisiones profesionales nominales y fechadas. QA técnico por sí solo no satisface el último criterio ni cierra v1.44.\n\n"
review+='## Seis flujos originales: trazabilidad de bloqueos\n\n'+table(['ID de contrato','Grupo / lote','Motivo conservado','Acción'],[(x['source_id'],x['raw']['group']+' / '+x['lot'],x['raw']['block_reason'],'Revisión profesional; mantener STOP') for x in records if x['catalog']=='acute' and x['raw'].get('block_reason')])
review+='\nAmiodarona, insulina y NaCl tienen resultados calculables en su alcance contractual; siguen pendientes de conciliación profesional/local, sin extrapolar a otras indicaciones. Los otros tres grupos conservan los bloqueos individuales de la tabla.\n\n## Cola por entidad\n\n'+table(['ID / nombre','Prioridad','Lotes','Registros','Estado','Fuente inicial'],[(x['entity_id']+' / '+x['name'],x['priority'],x['lots'],len(x['regimen_records']),'SOURCE_INCOMPLETE; PHARMACY_REVIEW_REQUIRED; NAMED_DATED_REVIEW_REQUIRED',x['sources'][0]) for x in queue])
review+='\n## Próximo bloque recomendado\n\n1. Aprobar el alcance de corrección de GMA-P1-001/002 y el contrato de unidades totales; conservar pruebas que reproduzcan el fallo.\n2. Conciliar profesionalmente protamina y el Lote A, manteniendo los 19 STOP originales.\n3. Completar identidad semántica de los regímenes narrativos, productos y preparaciones por lotes; sólo entonces certificar sus totales globales.\n4. Integrar y probar los catálogos hospitalarios, completar exportaciones y recoger revisión humana.\n\n**main/origin-main, RC1 y cierre v1.43 intactos; sin merge, push, promoción YELLOW ni modificación de lógica clínica. v1.44 permanece abierta y CLINICALLY_PENDING.**\n'
(QA/'V1.44_PHARMACY_CLINICAL_REVIEW_QUEUE.md').write_text(review,encoding='utf-8')
save('external-source-access.json',{'existing_dossier':'clinical/qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.json','source_captures':dossier['sources'],'current_audit_network_verification':'Not certified; web tools returned no usable content. Existing capture dates preserved.','no_new_professional_signoff':True})
print(json.dumps(counts,ensure_ascii=False,indent=2))
