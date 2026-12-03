import { official } from './scoreReviewRules';
import {useState} from 'react';
import entries from './scoreIndex.json';

const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const groups:Record<string,string>={'Respiratorio':'Respiratório','Infecciosas':'Infecciosas','Sepsis':'Sépsis','Cirugía':'Cirurgia','Quemados':'Queimaduras','Dolor':'Dor','Rehabilitación':'Reabilitação','Hemodinámica':'Hemodinâmica','Electrolitos':'Eletrólitos','Ventilación':'Ventilação','Obstetricia':'Obstetrícia'};
const formulas='Pressão arterial média|Índice de choque|Índice de choque modificado|Hiato aniónico|Hiato aniónico corrigido pela albumina|Razão delta|Fórmula de Winter|Sódio corrigido pela glicemia|Osmolalidade calculada|Osmolalidade efetiva|Défice de água livre|Cálcio corrigido|Cockcroft-Gault|CKD-EPI 2021|Schwartz à cabeceira|Excreção fracionada de sódio|Excreção fracionada de ureia|PaO₂/FiO₂|SpO₂/FiO₂|Índice ROX|Gradiente alvéolo-arterial|Oxigénio alveolar|Complacência estática|Pressão de distensão|Ventilação minuto|Peso ideal de Devine|Superfície corporal de Mosteller|Índice de massa corporal|Holliday-Segar|Regra 4-2-1|Défice por desidratação|Parkland|Dose por peso|µg/kg/min para mL/h|mg/kg/h para mL/h|Unidades/kg/h para mL/h|Concentração final|QTc de Bazett|QTc de Fridericia|Conteúdo arterial de oxigénio|Transporte de oxigénio|Índice cardíaco|Resistência vascular sistémica|MELD-Na|Função discriminante de Maddrey'.split('|');
const formulaNames=new Map(entries.filter(x=>x.formula).map((x,i)=>[x.id,formulas[i]]));
export default function ScoreIndex({pt,ids,open,local}:{pt:boolean;ids:string[];open:(id:string)=>void;local:(s:string)=>string}){
 const [query,setQuery]=useState(''),[kind,setKind]=useState('scales'),[group,setGroup]=useState('');
 const t=(es:string,p:string)=>pt?p:es;
 const area=(s:string)=>pt?s.split('/').map(k=>groups[k]??k.replace(/ía/g,'ia')).join(' / '):s;
 const name=(x:typeof entries[number])=>x.formula?(pt?formulaNames.get(x.id):x.measures):local(x.name);
 const rows=entries.filter(x=>(kind==='all'||(kind==='forms'?ids.includes(x.id):kind==='formulas'?!!x.formula:!x.formula))&&(!group||x.group.split('/').includes(group))&&fold([x.name,name(x),x.measures,x.use,area(x.group),x.id].join(' ')).includes(fold(query.trim())));
 return <section className="card p-4 space-y-3" data-testid="score-index">
 <h2 className="font-bold text-xl">{t('Buscar escalas y fórmulas','Pesquisar escalas e fórmulas')}</h2>
 <div className="flex flex-wrap gap-2">{[['scales','135 escalas'],['formulas','45 fórmulas'],['forms',ids.length+' '+t('fichas interactivas','fichas interativas')],['all',t('Todo','Tudo')]].map(([key,label])=><button key={key} className={key===kind?'btn-primary':'btn-ghost'} aria-pressed={key===kind} onClick={()=>{setKind(key!);setGroup('')}}>{label}</button>)}</div>
 <div className="grid gap-2 sm:grid-cols-2"><input type="search" className="input" aria-label={t('Buscar escala','Pesquisar escala')} placeholder="NIHSS, Glasgow, PECARN…" value={query} onChange={e=>{setQuery(e.target.value);setKind('all')}}/>
 <select className="input" aria-label={t('Especialidad','Especialidade')} value={group} onChange={e=>setGroup(e.target.value)}><option value="">{t('Todas las especialidades','Todas as especialidades')}</option>{[...new Set(entries.flatMap(x=>x.group.split('/')))].sort().map(g=><option key={g} value={g}>{area(g)}</option>)}</select></div>
 <p role="status">{rows.length} {t('resultados · Comprueba la versión.','resultados · Verifique a versão.')}</p>
 <div className="max-h-80 overflow-y-auto divide-y">{rows.map(x=><details key={x.id} className="py-3">
 <summary className="cursor-pointer"><strong>{name(x)}</strong> · {area(x.group)} · {ids.includes(x.id)?official.has(x.id)?t('Instrumento oficial','Instrumento oficial'):t('Calcular','Calcular'):t('Consulta','Consulta')}</summary>
 {ids.includes(x.id)&&<button className="btn-primary my-2" onClick={()=>open(x.id)}>{official.has(x.id)?t('Abrir ficha','Abrir ficha'):t('Abrir calculadora','Abrir calculadora')}</button>}
 {x.formula&&<p className="break-words font-mono">{x.formula} · {x.unit}</p>}
 {pt&&local(x.use)===x.use?<details><summary>Descrição original em espanhol</summary><p lang="es">{x.measures} · {x.use}</p></details>:<p>{local(x.measures)} · {local(x.use)}</p>}
 {x.source_url?.startsWith('https://')&&<a className="underline" href={x.source_url} target="_blank" rel="noreferrer">{t('Consultar fuente','Consultar fonte')}</a>}
 </details>)}</div></section>
}
