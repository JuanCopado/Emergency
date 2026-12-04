from pathlib import Path
import json,csv,hashlib,re
root=Path(__file__).resolve().parents[1]
def read(path):return json.loads((root/path).read_text(encoding='utf-8-sig'))
reg=read('clinical/references/evidence-registry.json')['modules']
audit=read('clinical/references/module-field-evidence-20261130.json')['modules']
paths=read('app/src/clinical-guides/decisionPaths.json')
guides={g['id']:g for g in read('app/src/data/generatedClinicalGuides.json')}
als='https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines'
ssc='https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026'
refs={
 'adult-cardiac-arrest':[
 ('**Adrenaline:',als,'RCUK 2025 · Adrenalina · inicio y repetición','RCUK 2025 · Adrenalina · início e repetição'),
 ('**Amiodarone for refractory',als,'RCUK 2025 · Amiodarona · tercera y quinta descargas','RCUK 2025 · Amiodarona · terceiro e quinto choques')],
 'anaphylaxis':[
 ('**Fluids:', 'https://www.resus.org.uk/sites/default/files/2021-05/Emergency%20Treatment%20of%20Anaphylaxis%20May%202021_0.pdf#page=31','RCUK · Cristaloides en adultos y niños · pág. 31','RCUK · Cristaloides em adultos e crianças · pág. 31'),
 ('**Observation/discharge','https://www.nice.org.uk/guidance/ng258/resources/anaphylaxis-assessment-and-referral-after-emergency-treatment-pdf-66144023784133#page=8','NICE NG258 · Observación según riesgo · 2, 6 y 12 h','NICE NG258 · Observação conforme o risco · 2, 6 e 12 h')],
 'sepsis-shock':[
 ('Give antimicrobials immediately',ssc,'SSC 2026 · Antibióticos · 1 h o 3 h según probabilidad y choque','SSC 2026 · Antibióticos · 1 h ou 3 h conforme probabilidade e choque'),
 ('For sepsis-induced hypoperfusion',ssc,'SSC 2026 · Fluidos iniciales · sugerencia condicional, reevaluar','SSC 2026 · Fluidos iniciais · sugestão condicional, reavaliar'),
 ('Start norepinephrine first-line',ssc,'SSC 2026 · Noradrenalina y objetivo inicial de presión arterial media','SSC 2026 · Noradrenalina e objetivo inicial de pressão arterial média')]}
rch='https://www.rch.org.au/clinicalguide/guideline_index/Diabetic_ketoacidosis/'
ada='https://pmc.ncbi.nlm.nih.gov/articles/PMC11272983/'
for key,url,authority,lines in [
 ('pediatric-dka',rch,'RCH',[
 ('Scope: diabetic ket','Tríada diagnóstica pediátrica','Tríade diagnóstica pediátrica'),
 ('Fluids: RCH','Expansión inicial con signos de hipoperfusión','Expansão inicial com sinais de hipoperfusão'),
 ('Potassium: use','Potasio, diuresis y límites de reposición','Potássio, diurese e limites de reposição'),
 ('Begin IV insulin','Insulina tras la primera hora de hidratación','Insulina após a primeira hora de hidratação'),
 ('Source-supported pump','Concentraciones de insulina y preparación para bomba','Concentrações de insulina e preparação para bomba'),
 ('Glucose: when','Aporte de glucosa según glucemia y acidosis','Aporte de glicose conforme glicemia e acidose'),
 ('Hypoglycaemia <4','Hipoglucemia durante el tratamiento','Hipoglicemia durante o tratamento'),
 ('Corrected sodium','Corrección del sodio por glucemia','Correção do sódio pela glicemia'),
 ('Cerebral injury','Sospecha de lesión cerebral y terapia hiperosmolar','Suspeita de lesão cerebral e terapêutica hiperosmolar'),
 ('Transition to subcu','Transición a insulina rápida subcutánea','Transição para insulina rápida subcutânea'),
 ('**Monitoring and tr','Control de potasio y solapamiento de insulina rápida','Vigilância do potássio e sobreposição de insulina rápida')]),
 ('diabetic-ketoacidosis-hhs',ada,'ADA/EASD 2024',[
 ('Diagnose adult DKA','Criterios de cetoacidosis · figura 2A','Critérios de cetoacidose · figura 2A'),
 ('Diagnose HHS only','Estado hiperosmolar · figura 2B','Estado hiperosmolar · figura 2B'),
 ('Restore perfusion','Cristaloides iniciales y riesgo de sobrecarga','Cristaloides iniciais e risco de sobrecarga'),
 ('Check potassium','Potasio antes de iniciar insulina','Potássio antes de iniciar insulina'),
 ('For DKA or mixed','Insulina en cetoacidosis y cuadros mixtos','Insulina na cetoacidose e em quadros mistos'),
 ('When glucose falls','Adición de glucosa y ajuste de insulina','Adição de glicose e ajuste de insulina'),
 ('In HHS without','Insulina en estado hiperosmolar sin acidosis','Insulina no estado hiperosmolar sem acidose'),
 ('Check capillary','Intervalos de control metabólico','Intervalos de controlo metabólico'),
 ('Do not give bicarbo','Indicaciones restringidas de bicarbonato y fosfato','Indicações restritas de bicarbonato e fosfato'),
 ('Define DKA resoluti','Criterios de resolución de ambas crisis','Critérios de resolução das duas crises')])]:
 refs[key]=[(prefix,url,authority+' · '+es,authority+' · '+pt) for prefix,es,pt in lines]
ng='https://www.nice.org.uk/guidance/ng29/chapter/Recommendations'
cg='https://www.nice.org.uk/guidance/CG84/chapter/recommendations'
refs['pediatric-iv-fluid-therapy']=[
 ('**Fluid types:',ng,'NICE NG29 §1.3 · Sodio del cristaloide de reanimación','NICE NG29 §1.3 · Sódio do cristaloide de reanimação'),
 ('**General resuscitation',ng,'NICE NG29 §1.3 · Bolo IV, reevaluación y consulta intensiva','NICE NG29 §1.3 · Bólus IV, reavaliação e consulta intensiva'),
 ('**Gastroenteritis without shock:',cg,'NICE CG84 · Menores de 5 años · rehidratación oral','NICE CG84 · Menores de 5 anos · reidratação oral'),
 ('**Gastroenteritis with shock:',cg,'NICE CG84 §1.3.3 · Menores de 5 años · choque y reevaluación','NICE CG84 §1.3.3 · Menores de 5 anos · choque e reavaliação'),
 ('**IV rehydration after gastroenteritis',cg,'NICE CG84 §1.3.3 · Menores de 5 años · reposición IV sin hipernatremia','NICE CG84 §1.3.3 · Menores de 5 anos · reposição IV sem hipernatremia'),
 ('**Hypernatraemic dehydration:','https://www.rch.org.au/clinicalguide/guideline_index/Hypernatraemia/','RCH · Límite de descenso de sodio en hipernatremia','RCH · Limite de descida do sódio na hipernatremia'),
 ('**Acute symptomatic hyponatraemia',ng,'NICE NG29 · Hiponatremia aguda sintomática · NaCl al 2,7 %','NICE NG29 · Hiponatremia aguda sintomática · NaCl a 2,7 %'),
 ('**Routine maintenance:',ng,'NICE NG29 §1.4 · Holliday-Segar diario','NICE NG29 §1.4 · Holliday-Segar diário'),
 ('**Concentration boundary:',ng,'NICE NG29 · Concentración específica del 2,7 %, sin conversión al 3 %','NICE NG29 · Concentração específica de 2,7 %, sem conversão para 3 %'),
 ('**Resource/condition boundary:', 'https://sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-the-management-of-sepsis-and-septic-shock-in','SSC pediátrica 2026 · Bolos según hipotensión y acceso a UCI','SSC pediátrica 2026 · Bólus conforme hipotensão e acesso a cuidados intensivos')]
hse='https://www2.healthservice.hse.ie/files/584/#page='
rchbase='https://www.rch.org.au/clinicalguide/guideline_index/'
extra={
'388f4b98592a21':(hse+'6','HSE · Reconocimiento de una convulsión prolongada','HSE · Identificação de uma convulsão prolongada'),
'4479e7c6909785':(hse+'6','HSE · Glucosa durante una convulsión y nuevo control','HSE · Glicose durante a convulsão e reavaliação'),
'712ea3148a7b82':(hse+'7','HSE · Midazolam bucal por peso o tramo de edad','HSE · Midazolam bucal por peso ou grupo etário'),
'e6ad1bebd97e3f':(hse+'7','HSE · Lorazepam IV y dilución','HSE · Lorazepam IV e diluição'),
'e303e14ee2bd6b':(hse+'7','HSE · Diazepam rectal y límite por dosis','HSE · Diazepam retal e limite por dose'),
'0442f5f8e6665d':(hse+'8','HSE · Levetiracetam tras dos dosis de benzodiacepina','HSE · Levetiracetam após duas doses de benzodiazepina'),
'8d37e7daa702cd':(hse+'9','HSE · Fenitoína IV después de levetiracetam','HSE · Fenitoína IV após levetiracetam'),
'27a1362793598d':(hse+'10','HSE · Lacosamida y valproato bajo supervisión especializada','HSE · Lacosamida e valproato sob supervisão especializada'),
'37ea70b084315c':(rchbase+'Hyperkalaemia/','RCH · Calcio y monitorización en hiperpotasemia','RCH · Cálcio e monitorização na hipercaliemia'),
'aceea9924402b0':(rchbase+'Hyperkalaemia/','RCH · Insulina y glucosa para hiperpotasemia grave','RCH · Insulina e glicose na hipercaliemia grave'),
'c10736b8312d60':(rchbase+'Hypokalaemia/','RCH · Reposición oral de potasio','RCH · Reposição oral de potássio'),
'809d500215569b':(rchbase+'Hypokalaemia/','RCH · Límites de perfusión de potasio según área asistencial','RCH · Limites de perfusão de potássio por área assistencial'),
'8594d446a229da':(rchbase+'Hypomagnesaemia/','RCH · Magnesio por vía oral e intravenosa','RCH · Magnésio por via oral e intravenosa'),
'6a34c47a60be06':('https://www.medicines.org.uk/emc/product/6264/smpc','Ficha británica · Gluconato cálcico al 10 % en hipocalcemia sintomática','Ficha britânica · Gluconato de cálcio a 10 % na hipocalcemia sintomática'),
'd366b2e6135566':(rchbase+'Hypernatraemia/','RCH · Corrección gradual de hipernatremia','RCH · Correção gradual da hipernatremia'),
'43ef8b8ffdcf41':(ng,'NICE NG29 · Hiponatremia sintomática durante fluidoterapia IV','NICE NG29 · Hiponatremia sintomática durante fluidoterapia IV'),
'4d5309199decd1':(rchbase+'hypoglycaemia_guideline/','RCH · Hipoglucemia grave, glucosa intravenosa','RCH · Hipoglicemia grave, glicose intravenosa')}
ema='https://www.ema.europa.eu/en/documents/product-information/'
extra.update({
'5005f268429de9':('https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=472f158a-5ab9-4308-8e49-1116e6ea3d39','DailyMed · Paracetamol, nomograma y comienzo de acetilcisteína','DailyMed · Paracetamol, nomograma e início de acetilcisteína'),
'5deaad8f3ab55d':('https://www.ciusss-capitalenationale.gouv.qc.ca/sites/d8/files/Microsites/CAPQ/Webinaires/02-Diagnostic-differentiel-et-approche-de-l%E2%80%99acidose-metabolique-des-trous-anioniques-et-osmolaires.pdf#page=19','CAPQ · Piridoxina y convulsiones por isoniazida en adultos','CAPQ · Piridoxina e convulsões por isoniazida em adultos'),
'b2ce381f191ced':('https://www.extrip-workgroup.org/metformin','EXTRIP · Metformina, criterios de tratamiento extracorpóreo','EXTRIP · Metformina, critérios de tratamento extracorporal'),
'27be52c35f6018':(ema+'voraxaze-epar-product-information_en.pdf#page=3','EMA · Glucarpidasa, dosis y tiempo de administración','EMA · Glucarpidase, dose e tempo de administração'),
'4e46f84eafd51e':('https://www.ema.europa.eu/en/documents/overview/cyanokit-epar-summary-public_en.pdf#page=1','EMA · Cianuro, dosis inicial de hidroxocobalamina y duración','EMA · Cianeto, dose inicial de hidroxocobalamina e duração'),
'df28d1d9f39e69':(ema+'methylthioninium-chloride-proveblue-epar-product-information_en.pdf#page=2','EMA · Azul de metileno, concentración, dosis y tiempo','EMA · Azul de metileno, concentração, dose e tempo'),
'f0e059f6439364':('https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c045b5a8-b220-4f0a-a831-155b29c19454','DailyMed · Fomepizol, carga, mantenimiento y diálisis','DailyMed · Fomepizol, carga, manutenção e diálise'),
'e0c55083b6605c':('https://www.medicines.org.uk/emc/files/pil.3813.pdf#page=7','Desferal · Intoxicación aguda por hierro, ritmo inicial y reducción','Desferal · Intoxicação aguda por ferro, velocidade inicial e redução')})
from sys import argv
version='v16'
if '--v24' in argv and '--v23' not in argv:argv.append('--v23')
if any(v in argv for v in ('--v17','--v18','--v19','--v20','--v21','--v22','--v23')):
 version=next(f'v{n}' for n in range(23,16,-1) if f'--v{n}' in argv)
 additional=read('docs/evidence_v17.json')
 for revision in range(18,int(version[1:])+1):
  patch=read(f'docs/evidence_v{revision}.json')
  for key in ('sources','fields'):
   assert not additional[key].keys() & patch[key].keys()
   additional[key].update(patch[key])
 for tag,entry in additional['fields'].items():
  assert tag not in extra
  code,es,pt=entry
  extra[tag]=(additional['sources'][code],es,pt)
if '--v24' in argv:
 assert version=='v23', 'use --v23 --v24'
 version='v24'
 reconciliation=read('docs/reconciliation-v24.json')
out=[];links={}
for row in audit.values() if isinstance(audit,dict) else audit:
 k=row['module_id']
 for prefix in row['pending_evidence_fields']:
  guide=guides[k]
  hits=[s.strip()[2:] for s in guide['sectionBody'].splitlines() if s.strip()[2:].startswith(prefix)]
  assert len(hits)==1,(k,prefix)
  s=hits[0]
  line=[i for i,v in enumerate((root/guide['sourcePath']).read_text(encoding='utf8').splitlines(),1) if v.strip()[2:]==s]
  source=guide['sourcePath']+('#L'+str(line[0]) if len(line)==1 else '')
  tag=hashlib.sha256((k+'\n'+s).encode()).hexdigest()[:14]
  ref=next((r for r in refs.get(k,[]) if s.startswith(r[0])),None)
  if tag in extra:ref=(None,*extra[tag])
  if version=='v24' and tag in reconciliation:ref=(None,*reconciliation[tag])
  if ref:links.setdefault(k,[]).append([tag,*ref[1:]])
  kind='masa o unidades' if re.search(r'\d\s*(?:mg|mcg|µg|mmol|mEq|IU|units?|g)\b',s,re.I) else 'volumen' if re.search(r'\d\s*mL\b',s,re.I) else 'energía' if re.search(r'\d\s*J\b',s) else 'tiempo, umbral u otro'
  out.append([tag,k,'308' if k in paths else '12',kind,source,s,reg[k]['primary_source_url'],ref[1] if ref else '',ref[2] if ref else 'Sin cotejar','Pendiente de revisión clínica'])
assert len(out)==len({x[0] for x in out})==320 and sum(x[2]=='308' for x in out)==308
assert sum(map(len,links.values()))==63+(len(additional['fields']) if version!='v16' else 0)
with (root/f'docs/EMERGENCY_EVIDENCIA_320_{version}.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f,lineterminator='\n')
 header=['id','modulo','lote','clasificacion_orientativa','ubicacion','texto_integro','fuente_general_no_equivale_a_cita','fuente_contrastada','alcance_cotejado','estado']
 if version in ('v23','v24'):
  from urllib.parse import urlparse
  assert len(out)==sum(len(v) for v in links.values())==320
  assert len(set(r[0] for r in out))==320
  header += ['procedencia','limite_de_revision']
  for r in out:
   u=urlparse(r[7])
   assert u.scheme=='https' and u.hostname and r[8] and r[8]!='Sin cotejar',r[0]
   internal=u.hostname=='github.com'
   limit='Cotejo limitado al alcance indicado. No implica aprobación.'
   if 'v136-horta-tce' in r[7]:limit='Bloqueado. Falta protocolo institucional vigente, fechado y versionado.'
   elif version=='v24' and r[0] in reconciliation:limit='Fuentes diferenciadas. Selección clínica local pendiente.'
   elif r[0] in {'d0b1b9e7d1ea25','0b7854c322e549','2a62e74b0c5ccb','2dc4ac76909549','637f57c3c64cc3'}:limit='Discrepancia pendiente de resolución clínica.'
   elif internal:limit='Trazabilidad interna. Pendiente de comprobación independiente.'
   r.extend(['Documento interno' if internal else 'Referencia externa',limit])
 w.writerow(header)
 w.writerows(out)
if version in ('v23','v24'):(root/'app/src/clinical-guides/evidenceLinks.json').write_text(json.dumps(links,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
from collections import Counter
print(len(out),Counter(x[3] for x in out),sum('#L' in x[4] for x in out))
