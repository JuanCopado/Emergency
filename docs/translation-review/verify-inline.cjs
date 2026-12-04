const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const out=process.argv[2]
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 for(const lang of Object.keys(require('./workbench/manifest.json'))){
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
  await root.locator('select').selectOption('pediatric-burns')
  await root.locator('details').evaluate(d=>d.open=false)
  await page.emulateMedia({media:'print'})
  const visible=await root.locator('section p:visible').allTextContents()
  assert.deepEqual(visible,docs['pediatric-burns'].blocks)
  await page.pdf({format:'A4',path:path.join(out,lang+'.pdf')})
  fs.writeFileSync(path.join(out,lang+'.json'),JSON.stringify(checked))
  console.log(lang,checked.length,Math.max(...checked.map(r=>r[2])))
  await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
