const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const out=process.argv[2]
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const languages=Object.keys(require('./workbench/manifest.json'))
 async function run(lang){
  const docs=require('./workbench/'+lang+'.json')
  const page=await browser.newPage({viewport:{width:390,height:850}})
  page.setDefaultTimeout(9000)
  await page.goto('http://127.0.0.1:5191/guides/pediatric-burns?reviewLang='+lang)
  await page.getByTestId('audit-inline').click()
  const root=page.getByTestId('audit-reader')
  await root.waitFor()
  const checked=await root.evaluate(async (root,data)=>{
   const select=root.querySelector('select')
   const results=[]
   for(const [id,doc] of Object.entries(data)){
    select.value=id
    select.dispatchEvent(new Event('change',{bubbles:true}))
    for(let n=0;n<100 && (root.querySelector('h1').textContent!==doc.title||!location.pathname.endsWith('/'+id));n++)await new Promise(r=>setTimeout(r,5))
    const rows=[...root.querySelectorAll('details section p')]
    if(root.querySelector('h1').textContent!==doc.title||rows.length!==doc.blocks.length||rows.some((p,i)=>p.textContent!==doc.blocks[i]))throw Error(id)
    results.push([id,rows.length,document.documentElement.scrollWidth])
   }
   return results
  },docs)
  assert.equal(checked.length,131)
  const full=process.argv.includes('--all')
  const folder=full?path.join(out,lang):out
  fs.mkdirSync(folder,{recursive:true})
  for(const key of full?Object.keys(docs).filter(k=>!process.env.QA_REPRINT||process.env.QA_REPRINT.split(',').includes(k)):['pediatric-burns']){
  await root.locator('select').selectOption(key)
  await page.waitForFunction(k=>location.pathname.endsWith('/'+k)&&document.querySelector('[data-testid=audit-reader] select')?.value===k,key)
  await root.locator('details').evaluate(d=>d.open=false)
  await page.emulateMedia({media:'print'})
  const visible=await root.locator('section p:visible').allTextContents()
  assert.deepEqual(visible,docs[key].blocks)
  const conflicts=require('../../app/src/clinical-guides/reviewConflicts.json')[key]||{}
  const markers=await root.locator('section aside:visible').evaluateAll(nodes=>nodes.map(node=>[node.closest('section').querySelector('p').textContent,node.querySelector('a').href,node.textContent]))
  assert.equal(markers.length,Object.keys(conflicts).length)
  for(const [index,url] of Object.entries(conflicts)){
    assert(markers.some(([text,href,label])=>text===docs[key].blocks[index]&&url===href&&label.includes(require('../../app/src/clinical-guides/reviewNotes.json')[lang][key])))
  }
  await page.pdf({format:'A4',path:path.join(folder,(full?key:lang)+'.pdf')})
  await page.emulateMedia({media:'screen'})
  }
  fs.writeFileSync(path.join(out,lang+'.json'),JSON.stringify(checked))
  console.log(lang,checked.length,Math.max(...checked.map(r=>r[2])))
  await page.close()
 }
 for(let i=0;i<languages.length;i+=3)await Promise.all(languages.slice(i,i+3).map(run))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
