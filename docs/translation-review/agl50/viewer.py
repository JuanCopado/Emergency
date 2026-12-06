"""Genera el comparador HTML autónomo, sin red ni dependencias externas."""
from __future__ import annotations

import json


TEMPLATE = r"""<!doctype html>
<html lang="es" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Comparador AG-L50 · Emergency</title>
<style>
:root{--ink:#18232d;--muted:#586875;--paper:#f4f7f9;--card:#fff;--line:#d7e0e6;--blue:#155a82;--red:#9b2c2c;--amber:#845b00;--green:#226346;--violet:#64458a}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}a{color:var(--blue)}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #e09b24;outline-offset:2px}header.top{background:#173d55;color:#fff;padding:18px 24px;position:sticky;top:0;z-index:5;box-shadow:0 2px 8px #0003}header.top h1{font-size:20px;margin:0 0 4px}header.top p{margin:0;color:#e2eef5}nav{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px}nav a{color:#fff;font-weight:650}main{max-width:1540px;margin:auto;padding:20px}.notice{border-inline-start:6px solid var(--amber);background:#fff6db;padding:12px 16px;margin:12px 0}.notice.error{border-color:var(--red);background:#fff0f0}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:14px 0}.metric{background:var(--card);border:1px solid var(--line);border-radius:9px;padding:12px}.metric b{display:block;font-size:25px}.metric span{color:var(--muted)}.metric.link{font:inherit;color:inherit;text-align:left;cursor:pointer;text-decoration:none}.metric.link:hover{border-color:#5d7f95;box-shadow:0 1px 4px rgba(0,0,0,.12)}.metric.link span::after{content:' →'}.proposal-index{display:grid;gap:4px;max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:6px}.index-row{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;padding:3px 0;border-bottom:1px solid var(--line)}.index-module{font:inherit;font-size:13px;font-weight:700;background:none;border:0;padding:0;cursor:pointer;text-align:left;color:inherit;text-decoration:underline;min-width:260px}.index-blocks{display:flex;flex-wrap:wrap;gap:3px}.index-block{display:inline-block;min-width:26px;text-align:center;border-radius:4px;padding:1px 4px;font-size:12px;font-weight:700;text-decoration:none;background:#e8edf1;color:#26323a}.index-block.bad{background:#ffd9d9;color:#7d1717}.index-block.warn{background:#fff0bd;color:#6a4800}.record:target,.record:focus{outline:3px solid #e09b24;outline-offset:2px}.panel{background:var(--card);border:1px solid var(--line);border-radius:9px;padding:14px;margin:12px 0}.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;align-items:end}.filters label{font-weight:700;display:flex;flex-direction:column;gap:4px}.filters input,.filters select,.filters button{font:inherit;padding:8px;border:1px solid #9cabb6;border-radius:5px;background:#fff;color:inherit;min-height:40px}.filters button{cursor:pointer;background:#e7eff4;font-weight:700}.search{grid-column:span 2}.counts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.badge{display:inline-block;border-radius:999px;padding:2px 8px;margin:2px 3px 2px 0;background:#e8edf1;font-size:12px;font-weight:750}.badge.risk{background:#ffe4cc;color:#763200}.badge.bad{background:#ffd9d9;color:#7d1717}.badge.warn{background:#fff0bd;color:#6a4800}.badge.ok{background:#dcf2e6;color:#174d35}.badge.repeat{background:#eadffd;color:#4e2c74}.badge.version{background:#ffe1e8;color:#821c3b}.record{border:1px solid var(--line);border-inline-start:6px solid #6b8798;border-radius:9px;background:var(--card);padding:14px;margin:14px 0;scroll-margin-top:120px}.record.human{border-inline-start-color:#b06a00}.record h3{margin:0;font-size:17px}.record .meta{color:var(--muted);font-size:13px;overflow-wrap:anywhere}.triad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}.text-field{min-width:0;border:1px solid var(--line);border-radius:7px;padding:9px;background:#fbfcfd}.text-field h4{margin:0 0 6px;color:#334d5e;font-size:13px;text-transform:uppercase;letter-spacing:.025em}.prose{white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;min-height:2.5em;unicode-bidi:plaintext;text-align:start}.prose[dir=rtl]{text-align:right;font-size:16px}.prose.pipes{font-variant-numeric:tabular-nums;background:repeating-linear-gradient(0deg,transparent,transparent 27px,#edf2f5 28px);border-radius:4px}.proposal{border-color:#8eb8a4;background:#f3fbf6}.empty{color:var(--muted);font-style:italic}details{margin:9px 0}summary{cursor:pointer;font-weight:750}details.checks{border-top:1px dashed var(--line);padding-top:7px}.clause-pair{border:1px solid #e1c58f;background:#fffaf0;border-radius:7px;padding:9px;margin:8px 0}.clause-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fragment{white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f6f7;padding:7px;border-radius:4px}.positions{max-height:260px;overflow:auto;padding-inline-start:25px}.pagination{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0}.pagination button{font:inherit;padding:7px 12px}.titles-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:10px}.title-card{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px}.title-card h3{font-size:15px;margin:0 0 6px}.issue{border-bottom:1px solid var(--line);padding:8px 0}.issue button{font:inherit;cursor:pointer}.small{font-size:13px;color:var(--muted)}.footer{padding:24px 0;color:var(--muted)}code{overflow-wrap:anywhere}#input-summary,.title-card .small,.record .notice a{overflow-wrap:anywhere}@media(max-width:900px){.triad{grid-template-columns:1fr}.clause-grid{grid-template-columns:1fr}header.top{position:static}.search{grid-column:auto}main{padding:12px}.record{scroll-margin-top:10px}}@media print{header.top{position:static;background:#fff;color:#000}nav,.filters,.pagination{display:none}.record{break-inside:avoid}.triad{grid-template-columns:1fr}body{background:#fff}main{max-width:none}.prose{white-space:pre-wrap}}
</style>
</head>
<body>
<header class="top">
  <h1>Comparador AG-L50 · correcciones lingüísticas</h1>
  <p>Emergency · <span id="header-assignment"></span> · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false</p>
  <nav aria-label="Secciones"><a href="#resumen">Resumen</a><a href="#bloques">Bloques</a><a href="#titulos">Títulos</a><a href="#incidencias">Incidencias QA</a><a href="#interpretacion">Cómo interpretar</a></nav>
</header>
<main>
<section id="resumen">
  <h2>Resumen reconciliado</h2>
  <div class="notice"><strong>Herramienta documental, no validación clínica.</strong> La valoración de Antigravity se conserva separada de los controles de esta herramienta. Ninguna marca convierte una propuesta en aprobada ni autoriza su aplicación automática. No contiene datos de pacientes.</div>
  <div id="stats" class="cards"></div>
  <div id="literal-summary" class="panel"></div>
  <div id="proposal-index" class="panel"></div>
  <div id="input-summary" class="panel small"></div>
</section>
<section id="bloques">
  <h2>Bloques</h2>
  <div class="filters" aria-label="Filtros de bloques">
    <label class="search">Buscar texto, tarea o módulo<input id="q" type="search" placeholder="p. ej. AG-L50-01, capnography, 1.2"></label>
    <label>Módulo<select id="module"></select></label>
    <label>Idioma<select id="language"></select></label>
    <label>Impacto AG<select id="impact"></select></label>
    <label>Estado AG<select id="state"></select></label>
    <label>Discrepancia / control<select id="discrepancy"></select></label>
    <label>Por página<select id="page-size"><option>25</option><option>50</option><option>100</option></select></label>
    <button id="reset" type="button">Restablecer filtros</button>
  </div>
  <div id="filter-count" class="counts" aria-live="polite"></div>
  <div id="records"></div>
  <div class="pagination" aria-label="Paginación"><button id="previous" type="button">← Anterior</button><span id="page-label"></span><button id="next" type="button">Siguiente →</button></div>
</section>
<section id="titulos">
  <h2>Observaciones sobre los títulos</h2>
  <p class="small">Sección propia con el título original, el borrador, la observación y el dictamen de Antigravity. Sigue los filtros de módulo e idioma; los demás filtros solo afectan a bloques.</p>
  <div id="titles" class="titles-grid"></div>
</section>
<section id="incidencias">
  <h2>Incidencias de recepción y QA</h2>
  <p class="small">Duplicados, filas ajenas, correcciones sin texto, fragmentos no literales y diferencias de versión no se corrigen silenciosamente.</p>
  <div id="issues"></div>
</section>
<section id="interpretacion" class="panel">
  <h2>Cómo interpretar</h2>
  <ul>
    <li><strong>Cifras/signos:</strong> compara grupos de dígitos y los signos <code>&gt;=</code>, <code>&lt;=</code>, <code>&lt;</code>, <code>&gt;</code>, <code>±</code> y <code>%</code> del original con la propuesta. Las categorías «dígitos», «signos» y «ambas» se solapan; la unión es la cifra que debe filtrarse.</li>
    <li><strong>Original repetido:</strong> la coincidencia identifica otras posiciones del catálogo para revisar el contexto. La propuesta se aplica, si Work lo decide, únicamente en su tarea/módulo/idioma/bloque asignado.</li>
    <li><strong>Valoración AG:</strong> estado, impacto, fragmentos y motivo proceden del retorno. Los controles de la herramienta no sustituyen esa revisión ni certifican corrección lingüística o clínica.</li>
    <li><strong>Versiones:</strong> con <code>--catalog</code>, «YA_PRESENTE_EN_CATALOGO» significa que el borrador actual ya coincide con la propuesta; «SIGUE_PROPUESTA», que el catálogo sigue en el borrador del encargo; «CATALOGO_DIVERGENTE», que difiere de ambos. Un cambio del original exige revisión de versión.</li>
    <li><strong>Tablas y Unicode:</strong> el texto se presenta literalmente con saltos de línea y marcas de tabla conservados; el árabe usa dirección RTL. El JSON/CSV mantiene los mismos valores sin copiar de pantalla.</li>
  </ul>
</section>
<p class="footer">Base documental <span id="base-commit"></span>. Sin conexión. Salida reproducible; sin marcas de tiempo variables. Revisión humana y decisión del propietario siguen siendo necesarias.</p>
</main>
<script>
const DATA = __AGL50_DATA__;
const byId = id => document.getElementById(id);
const records = DATA.records;
const modules = DATA.modules;
const state = {q:'',module:'all',language:'all',impact:'all',state:'all',discrepancy:'all',page:1,pageSize:25};
const moduleById = Object.fromEntries(modules.map(m => [m.task_id,m]));
function node(tag, className, text, parent){
  const element = document.createElement(tag);
  if(className) element.className = className;
  if(text !== undefined && text !== null) element.textContent = String(text);
  if(parent) parent.appendChild(element);
  return element;
}
function badge(parent,text,kind){
  if(text !== '' && text !== null && text !== undefined) node('span','badge ' + (kind || ''),text,parent);
}
function textField(parent,label,text,language,extra){
  const box = node('section','text-field ' + (extra || ''),null,parent);
  node('h4','',label,box);
  const hasText = text !== null && text !== undefined && String(text).length > 0;
  const content = node('div','prose' + (/\|[^\n]*\|/.test(text || '') ? ' pipes' : ''),hasText ? text : '—',box);
  content.dir = language === 'ar' ? 'rtl' : 'auto';
  if(language) content.lang = language;
  if(!hasText) content.classList.add('empty');
  return box;
}
function valuesLine(values){
  return values && values.length ? values.join(' · ') : '∅';
}
function recordAnchor(record){ return 'registro-' + record.task_id + '-' + record.block; }
function addMetric(parent,value,label,kind,filter){
  const card = node(filter ? 'button' : 'div','metric ' + (kind || '') + (filter ? ' link' : ''),null,parent);
  node('b','',value,card);
  node('span','',label,card);
  if(filter){
    card.type = 'button';
    card.title = 'Abrir estos bloques en la lista';
    card.addEventListener('click',() => applyFilters(filter));
  }
}
const FILTER_IDS = ['module','language','impact','state','discrepancy'];
function syncControls(){
  byId('q').value = state.q;
  for(const id of FILTER_IDS) byId(id).value = state[id];
  byId('page-size').value = String(state.pageSize);
}
function applyFilters(filter){
  Object.assign(state,{q:'',module:'all',language:'all',impact:'all',state:'all',discrepancy:'all',page:1},filter);
  syncControls();
  render();
  byId('bloques').scrollIntoView({behavior:'instant',block:'start'});
}
function renderProposalIndex(){
  const box = byId('proposal-index');
  node('h3','','Abrir cualquier propuesta',box);
  node('p','small','Cada número es un bloque CORREGIR de su módulo e idioma; abre ese registro en la lista. Rojo: cambia la conducta · ámbar: comprensión · gris: estilo · ◆ diferencia literal · ↻ original repetido.',box);
  const list = node('div','proposal-index',null,box);
  for(const module of modules){
    const proposals = records.filter(r => r.task_id === module.task_id && r.state === 'CORREGIR');
    const row = node('div','index-row',null,list);
    const label = node('button','index-module',module.task_id + ' · ' + module.module + ' · ' + module.language_label + ' (' + proposals.length + ')',row);
    label.type = 'button';
    label.title = 'Ver todos los bloques de este módulo';
    label.addEventListener('click',() => applyFilters({module:module.task_id}));
    const blocks = node('span','index-blocks',null,row);
    for(const record of proposals){
      const link = node('a','index-block ' + (record.impact === 'cambia la conducta' ? 'bad' : record.impact === 'dificulta la comprensión' ? 'warn' : 'style'),String(record.block) + (record.literal_checks && record.literal_checks.any ? '◆' : '') + (record.repeat.count ? '↻' : ''),blocks);
      link.href = '#' + recordAnchor(record);
      link.title = record.task_id + ' · bloque ' + record.block + ' · ' + record.impact;
      link.addEventListener('click',event => {
        event.preventDefault();
        history.pushState(null,'',link.getAttribute('href'));
        goToRecord(record.task_id,record.block);
      });
    }
  }
}
function renderSummary(){
  const s = DATA.summary;
  byId('header-assignment').textContent = DATA.metadata.assignment + ' · base ' + DATA.metadata.base_commit.slice(0,12);
  byId('base-commit').textContent = DATA.metadata.base_commit;
  const stats = byId('stats');
  addMetric(stats,s.modules,'módulos','',{});
  addMetric(stats,s.blocks,'bloques','',{});
  addMetric(stats,s.conforme,'conformes','',{state:'CONFORME'});
  addMetric(stats,s.propuestas,'propuestas CORREGIR','',{state:'CORREGIR'});
  addMetric(stats,s.impacts['cambia la conducta'],'cambian conducta','bad',{impact:'cambia la conducta'});
  addMetric(stats,s.impacts['dificulta la comprensión'],'dificultan comprensión','warn',{impact:'dificulta la comprensión'});
  addMetric(stats,s.impacts['estilo'],'estilo','',{impact:'estilo'});
  addMetric(stats,s.literal_differences.total,'diferencias literales','warn',{discrepancy:'literal'});
  addMetric(stats,s.repeated_original_proposals,'originales repetidos','',{state:'CORREGIR',discrepancy:'repeat'});
  addMetric(stats,s.warnings,'advertencias entre fuentes','warn',{discrepancy:'warning'});
  addMetric(stats,s.duda,'dudas','',{state:'DUDA'});
  addMetric(stats,s.no_devueltos,'bloques no devueltos','bad',{discrepancy:'missing'});
  const literal = byId('literal-summary');
  node('h3','', 'Controles literales de las ' + s.propuestas + ' propuestas',literal);
  const p = node('p','','',literal);
  p.append('Unión: ');
  node('strong','',s.literal_differences.total + ' propuestas',p);
  p.append(' con diferencia de cifras/signos: ' + s.literal_differences.digits + ' afectan a grupos de dígitos, ' + s.literal_differences.signs + ' a signos y ' + s.literal_differences.both + ' a ambas categorías. Desglose exclusivo: ' + s.literal_differences.digits_only + ' solo cifras y ' + s.literal_differences.signs_only + ' solo signos. Las categorías con diferencia se solapan; no deben sumarse como 81 + 3.');
  const version = node('p','','',literal);
  if(s.versions.checked){
    version.textContent = 'Catálogo posterior: ' + s.versions.original_changed + ' originales y ' + s.versions.draft_changed + ' borradores cambiados; ' + s.versions.already_present + ' ya presentes, ' + s.versions.still_proposed + ' siguen propuestas, ' + s.versions.divergent + ' divergentes y ' + s.versions.requires_review + ' requieren revisión de versión.';
  }else{
    version.textContent = 'No se aportó catálogo posterior: se muestra la versión del encargo. Use --catalog para contrastar original/borrador actuales y distinguir cambios ya presentes.';
  }
  const input = byId('input-summary');
  const src = DATA.metadata.source_package, ret = DATA.metadata.return_package;
  node('div','','Partida: ' + src.name + ' · ' + (src.sha256 || 'directorio') + (src.size ? ' · ' + src.size + ' bytes' : '') + ' · manifiesto ' + (DATA.metadata.source_manifest.ok ? 'verificado' : 'CON INCIDENCIAS'),input);
  node('div','','Retorno: ' + ret.name + ' · ' + (ret.sha256 || 'directorio') + (ret.size ? ' · ' + ret.size + ' bytes' : '') + ' · manifiesto ' + (DATA.metadata.return_manifest.ok ? 'verificado' : 'CON INCIDENCIAS'),input);
  node('div','','Índice de repetidos: ' + DATA.metadata.duplicates_index.modules + ' módulos / ' + DATA.metadata.duplicates_index.blocks + ' bloques' + (DATA.metadata.duplicates_index.path ? ' · ' + DATA.metadata.duplicates_index.path : ' · índice parcial del encargo'),input);
  node('div','','Cobertura del retorno: ' + s.returned_blocks + '/' + s.blocks + ' bloques (' + s.coverage_percent + '%). ' + s.title_observations + ' observaciones de título. QA: ' + s.errors + ' errores y ' + s.warnings_qa + ' avisos.',input);
}
function fillSelect(id,label,options){
  const select = byId(id);
  select.textContent = '';
  const all = node('option','',label,select); all.value = 'all';
  for(const option of options){
    const item = node('option','',option.label,select); item.value = option.value;
  }
}
function setupFilters(){
  fillSelect('module','Todos los módulos',modules.map(m => ({value:m.task_id,label:m.task_id + ' · ' + m.module})));
  const seen = new Set();
  const languages = [];
  for(const m of modules){ if(!seen.has(m.language)){ seen.add(m.language); languages.push({value:m.language,label:m.language_label + ' (' + m.language + ')'}); } }
  fillSelect('language','Todos los idiomas',languages);
  fillSelect('impact','Todos los impactos',[
    {value:'cambia la conducta',label:'Cambia la conducta'},
    {value:'dificulta la comprensión',label:'Dificulta la comprensión'},
    {value:'estilo',label:'Estilo'},
    {value:'__none__',label:'Sin impacto (no CORREGIR)'}
  ]);
  fillSelect('state','Todos los estados',[
    {value:'CORREGIR',label:'CORREGIR'}, {value:'CONFORME',label:'CONFORME'},
    {value:'DUDA',label:'DUDA'}, {value:'PENDIENTE',label:'PENDIENTE'},
    {value:'NO_DEVUELTO',label:'No devuelto'}
  ]);
  fillSelect('discrepancy','Todas las discrepancias',[
    {value:'human',label:'Requiere revisión humana'},
    {value:'literal',label:'Cualquier diferencia de cifras/signos'},
    {value:'digits',label:'Diferencia de cifras (incluye ambas)'},
    {value:'signs',label:'Diferencia de signos (incluye ambas)'},
    {value:'both',label:'Diferencia de cifras y signos'},
    {value:'repeat',label:'Original repetido en otra posición'},
    {value:'warning',label:'Advertencia vinculada entre fuentes'},
    {value:'fragment',label:'Fragmento de AG no literal'},
    {value:'version',label:'Versión posterior distinta / revisión'},
    {value:'already',label:'Cambio ya presente en catálogo'},
    {value:'proposed',label:'Cambio que sigue propuesto'},
    {value:'divergent',label:'Catálogo divergente'},
    {value:'missing',label:'Bloque no devuelto'},
    {value:'no_text',label:'CORREGIR sin texto'}
  ]);
  for(const id of ['q','module','language','impact','state','discrepancy','page-size']){
    byId(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
      state.q = byId('q').value;
      state.module = byId('module').value;
      state.language = byId('language').value;
      state.impact = byId('impact').value;
      state.state = byId('state').value;
      state.discrepancy = byId('discrepancy').value;
      state.pageSize = Number(byId('page-size').value);
      state.page = 1;
      render();
    });
  }
  byId('reset').addEventListener('click',() => {
    Object.assign(state,{q:'',module:'all',language:'all',impact:'all',state:'all',discrepancy:'all',page:1,pageSize:25});
    for(const id of ['module','language','impact','state','discrepancy']) byId(id).value = 'all';
    byId('q').value = ''; byId('page-size').value = '25';
    render();
  });
  byId('previous').addEventListener('click',() => { if(state.page > 1){state.page--;render();window.scrollTo(0,byId('bloques').offsetTop);} });
  byId('next').addEventListener('click',() => { state.page++;render();window.scrollTo(0,byId('bloques').offsetTop); });
}
function matches(record){
  if(state.module !== 'all' && record.task_id !== state.module) return false;
  if(state.language !== 'all' && record.language !== state.language) return false;
  if(state.state !== 'all' && record.state !== state.state) return false;
  if(state.impact !== 'all'){
    if(state.impact === '__none__' ? record.impact !== '' : record.impact !== state.impact) return false;
  }
  const risk = record.literal_checks, version = record.version;
  switch(state.discrepancy){
    case 'human': if(!record.human_review_reasons.length) return false; break;
    case 'literal': if(!(risk && risk.any)) return false; break;
    case 'digits': if(!(risk && risk.digits)) return false; break;
    case 'signs': if(!(risk && risk.signs)) return false; break;
    case 'both': if(!(risk && risk.digits && risk.signs)) return false; break;
    case 'repeat': if(!record.repeat.count) return false; break;
    case 'warning': if(!record.warning) return false; break;
    case 'fragment': if(!(record.fragment_checks.original.requires_review || record.fragment_checks.draft.requires_review)) return false; break;
    case 'version': if(!(version && (version.requires_review || version.original_changed || version.draft_changed))) return false; break;
    case 'already': if(!(version && version.change_status === 'YA_PRESENTE_EN_CATALOGO')) return false; break;
    case 'proposed': if(!(version && version.change_status === 'SIGUE_PROPUESTA')) return false; break;
    case 'divergent': if(!(version && version.change_status === 'CATALOGO_DIVERGENTE')) return false; break;
    case 'missing': if(record.returned) return false; break;
    case 'no_text': if(!(record.state === 'CORREGIR' && !record.proposal.text.trim())) return false; break;
  }
  if(state.q.trim()){
    const needle = state.q.toLocaleLowerCase('es');
    if(!record._search.includes(needle)) return false;
  }
  return true;
}
function indexSearch(){
  for(const record of records){
    const module = moduleById[record.task_id];
    record._search = [record.task_id,record.module,record.language,record.language_label,record.block,record.state,record.impact,record.original.text,record.draft.text,record.proposal.text,record.proposal.reason,module.original_title,module.draft_title,module.title_observation].join('\n').toLocaleLowerCase('es');
  }
}
function addVersion(parent,record){
  const version = record.version;
  if(!version) return;
  const box = node('div','panel',null,parent);
  node('strong','','Contraste con catálogo posterior: ' + version.change_status,box);
  const badges = node('div','',null,box);
  badge(badges,version.original_changed === null ? 'original no comparado' : version.original_changed ? 'ORIGINAL CAMBIÓ' : 'original sin cambios',version.original_changed ? 'version':'');
  badge(badges,version.draft_changed === null ? 'borrador no aportado' : version.draft_changed ? 'BORRADOR CAMBIÓ' : 'borrador sin cambios',version.draft_changed ? 'version':'');
  if(version.requires_review) badge(badges,'REVISIÓN DE VERSIÓN','bad');
  if(version.original_changed){
    textField(box,'Original en el catálogo posterior',version.current_original,'','version');
    textField(box,'Original conservado del encargo',record.original.text,record.language === 'ar' ? '' : '', '');
  }
  if(version.draft_changed){
    textField(box,'Borrador en el catálogo posterior',version.current_draft,record.language,'version');
    textField(box,'Borrador conservado del encargo',record.draft.text,record.language,'');
  }
  if(version.change_status === 'YA_PRESENTE_EN_CATALOGO') node('p','small','La propuesta ya está presente en el borrador actual; no debe aplicarse dos veces.',box);
  if(version.change_status === 'SIGUE_PROPUESTA') node('p','small','El catálogo conserva el borrador del encargo: la propuesta sigue pendiente de decisión/aplicación por Work.',box);
}
function renderRecord(record){
  const article = node('article','record' + (record.human_review_reasons.length ? ' human' : ''));
  article.id = recordAnchor(record);
  const heading = node('h3','',record.task_id + ' · ' + record.module + ' · ' + record.language_label + ' · bloque ' + record.block,article);
  const badges = node('div','counts',null,article);
  badge(badges,record.state,record.state === 'CORREGIR' ? 'warn' : record.state === 'CONFORME' ? 'ok' : 'bad');
  if(record.impact) badge(badges,record.impact,record.impact === 'cambia la conducta' ? 'bad' : 'warn');
  if(record.literal_checks && record.literal_checks.any) badge(badges,record.literal_checks.category === 'ambas' ? 'CIFRAS Y SIGNOS' : record.literal_checks.category.toUpperCase(),'risk');
  if(record.repeat.count) badge(badges,'ORIGINAL REPETIDO ×' + record.repeat.count,'repeat');
  if(record.warning) badge(badges,'ADVERTENCIA ENTRE FUENTES','warn');
  if(record.version && record.version.requires_review) badge(badges,'VERSIÓN: REVISAR','version');
  if(record.human_review_reasons.length) badge(badges,'REVISIÓN HUMANA','bad');
  const meta = node('div','meta','Encargo ' + record.assignment + ' · SHA módulo ' + record.original.sha256 + ' · ' + (record.original.path || 'ruta no declarada') + (record.csv_record ? ' · fila CSV ' + record.csv_record + ' (termina en línea ' + record.csv_line_end + ')' : ' · sin fila devuelta'),article);
  const triad = node('div','triad',article);
  textField(triad,'Original de Emergency · encargo',record.original.text,record.language === 'ar' ? '' : '','');
  textField(triad,'Borrador revisado · AG',record.draft.text,record.language,'');
  textField(triad,record.state === 'CORREGIR' ? 'Propuesta de corrección · AG' : 'Propuesta · AG',record.proposal.text,record.language,'proposal');
  addVersion(article,record);
  const ag = node('details','',null,article);
  node('summary','','Valoración y evidencia de Antigravity',ag);
  const agBody = node('div','panel',null,ag);
  node('p','','Estado: ' + record.state + ' · Impacto: ' + (record.impact || 'sin impacto') + '.',agBody);
  if(record.proposal.reason) node('p','',record.proposal.reason,agBody);
  if(record.proposal.source_fragment) textField(agBody,'Fragmento/cláusula aportada por AG · original',record.proposal.source_fragment,'','');
  if(record.proposal.draft_fragment) textField(agBody,'Fragmento/cláusula aportada por AG · borrador',record.proposal.draft_fragment,record.language,'');
  if(record.warning){
    const warningBox = node('div','notice',null,ag);
    node('strong','','Precaución vinculada al bloque ' + record.block,warningBox);
    textField(warningBox,'Nota de revisión en inglés',record.warning.note_en,'en','');
    if(record.warning.note_target) textField(warningBox,'Nota en el idioma revisado',record.warning.note_target,record.language,'');
    if(record.warning.url){
      const p = node('p','small','Referencia: ',warningBox);
      const link = node('a','',record.warning.url,p); link.href = record.warning.url; link.target = '_blank'; link.rel = 'noreferrer noopener';
    }
    node('div','small','Nota canónica PARES: ' + (record.warning.canonical_note_matches ? 'coincide' : 'DIFIERE') + ' · marcada en retorno: ' + (record.warning.declared_in_return ? 'sí' : 'no'),warningBox);
  }
  const checks = node('details','checks',null,article);
  if(record.human_review_reasons.length) checks.open = true;
  node('summary','','Comprobaciones independientes de la herramienta',checks);
  const checkBody = node('div','',null,checks);
  if(record.literal_checks && record.literal_checks.any){
    const literal = node('div','clause-pair',null,checkBody);
    node('strong','','Diferencia literal: ' + record.literal_checks.category,literal);
    node('div','small','Grupos de dígitos · original: ' + valuesLine(record.literal_checks.source_digit_groups) + ' · propuesta: ' + valuesLine(record.literal_checks.target_digit_groups),literal);
    node('div','small','Signos · original: ' + valuesLine(record.literal_checks.source_signs) + ' · propuesta: ' + valuesLine(record.literal_checks.target_signs),literal);
    for(const clause of record.literal_checks.clauses){
      const pair = node('div','clause-pair',null,literal);
      node('strong','',clause.kind + ' · ' + clause.operation + ' · ' + clause.alignment,pair);
      const grid = node('div','clause-grid',pair);
      textField(grid,'Cláusula de origen',clause.source_clause,'','');
      textField(grid,'Cláusula de destino',clause.target_clause,record.language,'');
      node('div','small','Valores origen: ' + valuesLine(clause.source_values) + ' · valores destino: ' + valuesLine(clause.target_values),pair);
    }
  }else{
    node('p','small',record.state === 'CORREGIR' ? 'Sin diferencia de grupos de dígitos o signos entre original y propuesta. No descarta otros errores.' : 'Control literal de propuesta no aplicable a este estado.',checkBody);
  }
  const fragment = node('p','small','Fragmentos AG · original: ' + record.fragment_checks.original.status + '; borrador: ' + record.fragment_checks.draft.status + '.',checkBody);
  if(record.fragment_checks.original.requires_review || record.fragment_checks.draft.requires_review) fragment.classList.add('badge','warn');
  if(record.repeat.count){
    const repeat = node('details','',null,checkBody);
    node('summary','','Original repetido en ' + record.repeat.count + ' posiciones del catálogo',repeat);
    node('p','small','Aplicar como máximo en ' + record.repeat.apply_to.task_id + ' / ' + record.repeat.apply_to.module + ' / ' + record.repeat.apply_to.language + ' / bloque ' + record.repeat.apply_to.block + '. Las demás posiciones son solo referencia; no propagar la propuesta.',repeat);
    const list = node('ul','positions',null,repeat);
    for(const position of record.repeat.positions){
      node('li','',position.module + ' · bloque ' + position.block + (position.title ? ' · ' + position.title : '') + (position.path ? ' · ' + position.path : ''),list);
    }
  }else if(record.state === 'CORREGIR'){
    node('p','small','El original no se repite en otra posición del índice de catálogo aportado.',checkBody);
  }
  if(record.human_review_reasons.length) node('p','small','Motivos de revisión humana: ' + record.human_review_reasons.join('; ') + '.',checkBody);
  if(record.issues.length){
    const list = node('ul','small',null,checkBody);
    for(const issue of record.issues) node('li','',issue.code + ': ' + issue.message,list);
  }
  return article;
}
function filteredRecords(){ return records.filter(matches); }
function renderTitles(){
  const container = byId('titles'); container.textContent = '';
  const selected = modules.filter(m => (state.module === 'all' || m.task_id === state.module) && (state.language === 'all' || m.language === state.language));
  if(!selected.length){ node('p','empty','No hay títulos para este filtro.',container); return; }
  for(const module of selected){
    const card = node('article','title-card',null,container);
    card.id = 'titulo-' + module.task_id;
    node('h3','',module.task_id + ' · ' + module.module + ' · ' + module.language_label,card);
    textField(card,'Título original',module.original_title,'','');
    textField(card,'Título del borrador',module.draft_title,module.language,'');
    textField(card,'Observación de AG sobre el título',module.title_observation,'es','');
    const counts = node('div','small','Bloques: ' + module.counts.conforme + ' conformes · ' + module.counts.corregir + ' corregir · ' + module.counts.duda + ' dudas · ' + module.counts.literal_differences + ' diferencias literales · ' + module.counts.repeated_originals + ' repetidos.',card);
    if(module.version){
      const version = module.version;
      const text = 'Versión: ' + (version.source_available ? 'original actual localizado' : 'módulo no localizado') + (version.block_count_changed === null ? '' : version.block_count_changed ? '; CAMBIÓ EL NÚMERO DE BLOQUES (' + module.total_blocks + ' → ' + version.current_block_count + ')' : '; mismo número de bloques') + (version.title_changed ? '; TÍTULO ORIGINAL CAMBIADO' : '') + (version.draft_title_changed ? '; TÍTULO DE BORRADOR CAMBIADO' : '') + '.';
      node('p','small',text,card);
      if(version.title_changed) textField(card,'Título original actual',version.current_title,'','version');
      if(version.draft_title_changed) textField(card,'Título de borrador actual',version.current_draft_title,module.language,'version');
    }
    const verdict = node('details','',null,card);
    node('summary','','Dictamen de AG',verdict);
    node('p','small',module.verdict || 'Sin dictamen',verdict);
    node('div','small','SHA ' + module.source_sha256 + ' · ' + module.source_path + ' · ' + module.ficha,card);
  }
}
function goToRecord(taskId,block){
  Object.assign(state,{q:'',module:taskId,language:'all',impact:'all',state:'all',discrepancy:'all',page:1});
  const position = filteredRecords().findIndex(r => String(r.block) === String(block));
  if(position >= 0) state.page = Math.floor(position / state.pageSize) + 1;
  syncControls();
  render();
  const element = byId('registro-' + taskId + '-' + block);
  if(element){
    const details = element.querySelector('details');
    if(details) details.open = true;
    element.scrollIntoView({behavior:'instant',block:'start'}); element.setAttribute('tabindex','-1'); element.focus({preventScroll:true});
  }
  return Boolean(element);
}
function openFromHash(){
  const match = /^#registro-(.+)-(\d+)$/.exec(decodeURIComponent(location.hash));
  if(match) goToRecord(match[1],match[2]);
}
function renderIssues(){
  const container = byId('issues'); container.textContent = '';
  if(!DATA.issues.length){ node('p','','Sin incidencias de recepción o QA.',container); return; }
  const counts = {};
  for(const issue of DATA.issues) counts[issue.level] = (counts[issue.level] || 0) + 1;
  node('p','',counts.error ? counts.error + ' errores. ' : 'Sin errores. ' + (counts.aviso ? counts.aviso + ' avisos.' : 'Sin avisos.'),container);
  for(const issue of DATA.issues){
    const row = node('div','issue',null,container);
    badge(row,issue.level,issue.level === 'error' ? 'bad' : 'warn');
    node('strong','',issue.code + ' · ',row);
    row.append(issue.message + ' ');
    if(issue.task_id){
      node('span','small',issue.task_id + (issue.block ? ' · bloque ' + issue.block : '') + (issue.csv_record ? ' · CSV ' + issue.csv_record : '') + ' ',row);
      if(issue.block){ const button = node('button','','Ver bloque',row); button.type = 'button'; button.addEventListener('click',() => goToRecord(issue.task_id,issue.block)); }
    }else if(issue.csv_record){
      node('span','small','CSV ' + issue.csv_record,row);
    }
  }
}
function render(){
  const filtered = filteredRecords();
  const pages = Math.max(1,Math.ceil(filtered.length / state.pageSize));
  if(state.page > pages) state.page = pages;
  const start = (state.page - 1) * state.pageSize;
  const visible = filtered.slice(start,start + state.pageSize);
  const container = byId('records'); container.textContent = '';
  if(!visible.length) node('p','empty','Ningún bloque coincide con los filtros.',container);
  for(const record of visible) container.appendChild(renderRecord(record));
  byId('page-label').textContent = 'Página ' + state.page + ' de ' + pages;
  byId('previous').disabled = state.page <= 1;
  byId('next').disabled = state.page >= pages;
  const count = byId('filter-count'); count.textContent = '';
  badge(count,(filtered.length ? start + 1 : 0) + '–' + Math.min(filtered.length,start + state.pageSize) + ' de ' + filtered.length + ' coincidentes','');
  badge(count,records.length + ' bloques totales','');
  badge(count,filtered.filter(r => r.literal_checks && r.literal_checks.any).length + ' con diferencias literales','risk');
  badge(count,filtered.filter(r => r.repeat.count).length + ' con original repetido','repeat');
  badge(count,filtered.filter(r => r.warning).length + ' con advertencia','warn');
  renderTitles();
}
indexSearch();
renderSummary();
setupFilters();
renderProposalIndex();
renderIssues();
render();
window.addEventListener('hashchange',openFromHash);
openFromHash();
</script>
</body>
</html>
"""


def render_html(data: dict) -> bytes:
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    payload = payload.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")
    payload = payload.replace(" ", "\\u2028").replace(" ", "\\u2029")
    return TEMPLATE.replace("__AGL50_DATA__", payload).encode("utf-8")