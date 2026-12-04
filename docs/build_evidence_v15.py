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
  if ref:links.setdefault(k,[]).append([tag,*ref[1:]])
  kind='masa o unidades' if re.search(r'\d\s*(?:mg|mcg|µg|mmol|mEq|IU|units?|g)\b',s,re.I) else 'volumen' if re.search(r'\d\s*mL\b',s,re.I) else 'energía' if re.search(r'\d\s*J\b',s) else 'tiempo, umbral u otro'
  out.append([tag,k,'308' if k in paths else '12',kind,source,s,reg[k]['primary_source_url'],ref[1] if ref else '',ref[2] if ref else 'Sin cotejar','Pendiente de revisión clínica'])
assert len(out)==len({x[0] for x in out})==320 and sum(x[2]=='308' for x in out)==308
assert sum(map(len,links.values()))==38
with (root/'docs/EMERGENCY_EVIDENCIA_320_v15.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['id','modulo','lote','clasificacion_orientativa','ubicacion','texto_integro','fuente_general_no_equivale_a_cita','fuente_contrastada','alcance_cotejado','estado'])
 w.writerows(out)
(root/'app/src/clinical-guides/evidenceLinks.json').write_text(json.dumps(links,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
from collections import Counter
print(len(out),Counter(x[3] for x in out),sum('#L' in x[4] for x in out))
