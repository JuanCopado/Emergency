import {controls} from './controls.js'
const $=id=>document.getElementById(id)
const warnings={
es:'Traducción automática sin validar · solo auditoría · prohibido el uso clínico',
pt:'Tradução automática não validada · apenas auditoria · não utilizar em cuidados clínicos',
en:'Source comparison and unverified machine translation · audit only · no clinical use',
fr:'Traduction automatique non validée · audit uniquement · aucun usage clinique',
de:'Ungeprüfte maschinelle Übersetzung · nur zur Prüfung · nicht klinisch verwenden',
it:'Traduzione automatica non verificata · solo revisione · vietato l’uso clinico',
ar:'ترجمة آلية غير معتمدة للمراجعة فقط. يُمنع الاستخدام السريري',
zh:'机器翻译未经验证，仅供审核，禁止临床使用',
ja:'未検証の機械翻訳・監査専用・臨床使用禁止',
ko:'검증되지 않은 기계 번역 · 검토 전용 · 임상 사용 금지',
ru:'Непроверенный машинный перевод · только для аудита · не для клинического применения',
tr:'Doğrulanmamış makine çevirisi · yalnızca inceleme için · klinik kullanım yasaktır',
hi:'असत्यापित मशीन अनुवाद · केवल समीक्षा के लिए · नैदानिक उपयोग निषिद्ध',
id:'Terjemahan mesin belum divalidasi · hanya untuk audit · dilarang untuk penggunaan klinis'}
const read=async file=>{let res=await fetch('./'+file+'.json',{cache:'no-store'});if(!res.ok)throw Error(file);return res.json()}
const [languages,source]=await Promise.all([read('manifest'),read('source')])
const storage='emergency.audit.v1'
let notes=JSON.parse(localStorage.getItem(storage)||'{}'),lang,items,id,seq=0
const el=(tag,str)=>{let x=document.createElement(tag);x.textContent=str;return x}
for(const [code,meta] of Object.entries(languages))$('lang').add(new Option(meta.label+' · '+meta.count,code))
const only={es:'Solo español',pt:'Só português',en:'English only',fr:'Français uniquement',de:'Nur Deutsch',it:'Solo italiano',ru:'Только русский',ar:'العربية فقط',ja:'日本語のみ',ko:'한국어만',zh:'仅中文',hi:'केवल हिन्दी',tr:'Yalnızca Türkçe',id:'Hanya bahasa Indonesia'}
$('single').onclick=()=>{
 const active=document.body.classList.toggle('single')
 $('single').setAttribute('aria-pressed',String(active))
 $('single').textContent=(active?'✓ ':'')+only[lang]
}
function render(key){
 if(!Object.hasOwn(items,key))return
 id=key
 $('list').value=id
 const doc=items[id],orig=source[id],meta=languages[lang]
 history.replaceState(null,'','#'+lang+'/'+id)
 document.title='QA · '+lang+' · '+id
 document.querySelector('h1').textContent=doc.title
 document.querySelector('h1').dir=meta.dir
 $('alert').textContent=$('stamp').textContent=warnings[lang]
 $('alert').dir=meta.dir
 $('single').textContent=(document.body.classList.contains('single')?'✓ ':'')+only[lang]
 $('print').textContent=meta.controls.print
 document.querySelector('summary').textContent=meta.controls.summary+' · '+doc.blocks.length
 document.querySelector('details').open=true
 $('count').textContent=doc.title+' · '+orig.path+' · '+orig.sha.slice(0,12)
 $('blocks').replaceChildren()
 doc.blocks.forEach((v,i)=>{
  let box=el('article',''),row=el('div',''),right=el('p',v)
  row.className='row';right.lang=lang;right.dir=meta.dir
  const left=el('p',orig.blocks[i]);left.dir='auto';row.append(left,right)
  box.append(el('b',String(i+1).padStart(2,'0')+' · '))
  if(doc.flags[i].length){let span=el('span',doc.flags[i].join(' · '));span.className='flag';box.append(span)}
  let field=el('textarea',''),k=[lang,id,orig.sha,i+1].join('/')
  field.placeholder='✎  '+(i+1);field.setAttribute('aria-label',controls[lang][5]+' '+(i+1));field.dir=meta.dir;field.value=notes[k]||''
  field.oninput=()=>{if(field.value.trim())notes[k]=field.value;else delete notes[k];try{localStorage.setItem(storage,JSON.stringify(notes));$('notice').textContent='✓ '+Object.keys(notes).length}catch{$('notice').textContent=controls[lang][6]}}
  const issue=doc.cautions?.[i]
  if(issue){
   const notice=el('aside','⚠ '+issue.text+' ')
   notice.dir=meta.dir
   notice.lang=lang
   notice.style.cssText='border-inline-start:4px solid #bf5000;padding:.5rem;font-weight:bold;break-after:avoid;overflow-wrap:anywhere'
   const ref=new URL(issue.url)
   if(ref.protocol!=='https:')throw Error('Invalid reference')
   const link=el('a',ref.hostname+' ↗')
   link.href=ref.href
   link.target='_blank'
   link.rel='noreferrer'
   notice.append(link)
   box.append(notice)
  }
  const caution=el('small',warnings[lang]);caution.className='caution';caution.dir=meta.dir;box.append(caution,row,field);$('blocks').append(box)
 })
 $('links').replaceChildren()
 for(const ref of orig.refs){let link=el('a',ref);if(/^https:\/\//i.test(ref)){link.href=ref;link.target='_blank';link.rel='noreferrer'}$('links').append(link)}
}
function filter(key){
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase(lang);const q=normalize($('query').value.trim())
 const keys=Object.keys(items).filter(k=>[k,source[k].title,items[k].title].some(t=>normalize(t).includes(q)))
 $('list').replaceChildren(...keys.map(k=>new Option(items[k].title,k)))
 $('notice').textContent=keys.length+' / '+Object.keys(items).length
 if(!keys.length){$('blocks').replaceChildren();$('links').replaceChildren();document.querySelector('h1').textContent='—';$('print').disabled=true;return}
 $('print').disabled=false;render(keys.includes(key)?key:keys[0])
}
async function load(code,key){
 const n=++seq
 const content=await read(code)
 if(n!==seq)return
 const ui=controls[code]
 document.documentElement.lang=code
 document.documentElement.dir=languages[code].dir
 for(const [i,key] of ['lang','query','list','prev','next'].entries())$(key).setAttribute('aria-label',ui[i])
 $('query').placeholder=ui[1]+'…'
 $('help').textContent=ui[7]+'  123 · ≤ · = · …'
 $('prev').textContent=code==='ar'?'→':'←'
 $('next').textContent=code==='ar'?'←':'→'
 lang=code;items=content;$('lang').value=code;$('query').value='';filter(key)
}
$('lang').onchange=()=>load($('lang').value,id)
$('query').oninput=()=>filter(id)
$('list').onchange=()=>render($('list').value)
for(const [btn,delta] of [['prev',-1],['next',1]])$(btn).onclick=()=>{let s=$('list');if(s.length)render(s.options[(s.selectedIndex+delta+s.length)%s.length].value)}
$('print').onclick=()=>window.print()
let openBefore
window.onbeforeprint=()=>{openBefore=document.querySelector('details').open;document.querySelector('details').open=true}
window.onafterprint=()=>{document.querySelector('details').open=openBefore}
$('export').onclick=()=>{let a=el('a','');a.download='Emergency-QA.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(notes,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const [code,key]=location.hash.slice(1).split('/')
if(new URLSearchParams(location.search).get('view')==='single'){
 if(!Object.hasOwn(languages,code)||!Object.hasOwn(source,key))throw Error('Unknown review language or guide')
 document.body.classList.add('single')
 $('single').setAttribute('aria-pressed','true')
}
await load(Object.hasOwn(languages,code)?code:'es',key)
