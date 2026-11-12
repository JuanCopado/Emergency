import json,re,collections,hashlib
from pathlib import Path
W=Path(__file__).parent
R=next(p for p in Path(__file__).resolve().parents if (p/'CODEX.md').is_file() and (p/'clinical/scripts').is_dir())
aliases=[]
for line in (W/'aliases.txt').read_text(encoding='utf-8').splitlines():
    if not line or line.startswith('#'):continue
    names=line.split('|'); ident=names[0].lstrip('@'); kind='complex' if names[0].startswith('@') else 'active'
    for a in names: aliases.append((a.lstrip('@'),ident,kind))
aliases.sort(key=lambda x:len(x[0]),reverse=True)
lookup={a.lower():(i,k) for a,i,k in aliases}
pattern=re.compile(r'(?<![\w])(?:'+ '|'.join(re.escape(x[0]) for x in aliases)+r')(?![\w])',re.I)
core=['clinical/qa/pediatric-outpatient-medications.json','clinical/qa/pediatric-bolus-medications.json','clinical/qa/pediatric-infusion-localization.json','clinical/qa/localization-portugal-azores.json','app/src/data/drugs.json','clinical/calculators/registry.json']
core += ['clinical/qa/pediatric-antibiotics.json','clinical/qa/pediatric-antibiotics-by-syndrome.json','clinical/qa/pediatric-outpatient-alert-rules.json']
core += ['clinical/references/verified-oral-drop-products.json']
def classify(p):
    if p in core:return 'structured_catalog'
    if p.startswith('clinical/modules/'):return 'canonical_narrative'
    if p.startswith('clinical/data/procedures/'):return 'canonical_procedure'
    if '/test' in p or '/__fixtures__/' in p or 'regressions' in p:return 'tests_or_fixtures'
    if '/generated' in p:return 'generated_mirror'
    if p.startswith('clinical/updates/'):return 'source_reconciliation_or_history'
    if p.startswith('clinical/references/'):return 'evidence_or_reference'
    if p.startswith('clinical/qa/'):return 'qa_evidence_or_history'
    if p.startswith('clinical/scripts/') or p.startswith('app/src/') or p.startswith('app/scripts/'):return 'runtime_or_tooling'
    return 'governance_build_or_other'
manifest=json.loads((W/'manifest.json').read_text())
hits=[]; unknown=collections.defaultdict(list); bold=[]
for f in manifest:
    p=f['path']; f['classification']=classify(p)
    if f['binary']:continue
    t=(R/p).read_text(encoding='utf-8-sig')
    if p=='app/package-lock.json':continue
    section='preamble'
    for n,line in enumerate(t.splitlines(),1):
        if line.startswith('## '):section=line[3:]
        found=list(pattern.finditer(line))
        if found:
            hits.append({'path':p,'line':n,'section':section,'class':f['classification'], 'entities':sorted(set(lookup[m.group().lower()][0] for m in found)), 'text':line})
        if f['classification'] in ['canonical_narrative','canonical_procedure','structured_catalog']:
            masked=pattern.sub('',line)
            for word in re.findall(r'\b[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ-]{3,}\b',masked):
                if re.search(r'(?:caine|caina|zepam|zolam|pril|sartan|olol|mycin|micina|cillin|cilina|cycline|ciclina|azole|azol|xone|xona|mab|nib|vir|parin|parina|pine|pina|tropium|sone|sona|olone|olona|ine|ina|amide|amida|grel|xaban|statin|tamine|tamina|pressin|dazol|plase|tide|curonium|sartan|prazole|prazol)$',word.lower()):
                    unknown[word.lower()].append(f'{p}:{n}')
        if f['classification']=='canonical_narrative':
            for word in re.findall(r'\*\*([^*]+)\*\*',line):
                if len(word)<90 and not pattern.search(word):bold.append([p,n,word])
(W/'hits.json').write_text(json.dumps(hits,ensure_ascii=False,indent=2),encoding='utf-8')
(W/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
(W/'unmatched-terms.json').write_text(json.dumps(unknown,ensure_ascii=False,indent=2),encoding='utf-8')
(W/'unmatched-bold.json').write_text(json.dumps(bold,ensure_ascii=False,indent=2),encoding='utf-8')
names=collections.defaultdict(set)
for h in hits:
    for e in h['entities']: names[h['class']].add(e)
print('entities by source class',[(c,len(es)) for c,es in names.items()])
print('unmatched lexical terms',len(unknown))
