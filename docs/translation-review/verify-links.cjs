const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const manifest=require('./workbench/manifest.json')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 const page=await browser.newPage({viewport:{width:390,height:840}})
 page.setDefaultTimeout(10000)
 let count=0
 for(const lang of Object.keys(manifest)){
  const id='pediatric-cns-infection'
  const docs=require('./workbench/'+lang+'.json')
  await page.goto('http://127.0.0.1:5191/guides/'+id+'?reviewLang='+lang)
  const link=page.locator('a[href*="5192/?view=single"]')
  const url=await link.getAttribute('href')
  assert.equal(url,'http://127.0.0.1:5192/?view=single#'+lang+'/'+id)
  const p=await browser.newPage({viewport:{width:390,height:840}})
  await p.goto(url)
  await p.waitForSelector('body.single article')
  assert.equal(await p.locator('h1').textContent(),docs[id].title)
  const checked=await p.evaluate(data=>{
   const select=document.getElementById('list')
   for(const [key,doc] of Object.entries(data)){
    select.value=key
    select.dispatchEvent(new Event('change'))
    const rows=[...document.querySelectorAll('article .row')]
    if(rows.length!==doc.blocks.length||rows.some((row,i)=>row.lastChild.textContent!==doc.blocks[i]||row.firstChild.getClientRects().length||!row.lastChild.getClientRects().length))throw Error(key)
   }
   return Object.keys(data).length
  },docs)
  assert.equal(checked,131)
  await p.selectOption('#list',id)
  await p.evaluate(()=>document.querySelector('details').open=false)
  const pdf=await p.pdf({format:'A4'})
  assert(pdf.length>3000)
  assert.equal(await p.locator('details').evaluate(d=>d.open),false)
  await p.close();count+=checked;console.log(lang,count)
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
