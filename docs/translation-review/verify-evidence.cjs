const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const refs=require('../../app/src/clinical-guides/evidenceLinks.json')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 for(const lang of ['es','pt']){
  const page=await browser.newPage({viewport:{width:390,height:850}})
  page.setDefaultTimeout(8000)
  await page.goto('http://127.0.0.1:5191/guides/pediatric-burns?reviewLang='+lang)
  await page.getByTestId('audit-inline').waitFor()
  let total=0
  for(const [id,entries] of Object.entries(refs)){
   await page.evaluate(url=>{history.pushState({},'',url);window.dispatchEvent(new PopStateEvent('popstate'))},'/guides/'+id+'?reviewLang='+lang)
   const root=page.getByTestId('evidence-links')
   await page.waitForFunction(([href,n])=>{
     const links=document.querySelectorAll('[data-testid=evidence-links] a')
     return links.length===n&&links[0]?.getAttribute('href')===href
   },[entries[0][1],entries.length],{timeout:4000}).catch(()=>{throw Error(lang+'/'+id)})
   const ui=await root.locator('a').evaluateAll(links=>links.map(a=>[a.getAttribute('href'),a.textContent]))
   for(const [i,[,url,es,pt]] of entries.entries()){
     assert.equal(ui[i][0],url,id)
     assert(ui[i][1].includes(lang==='pt'?pt:es),id)
   }
   if(['toxicology','empiric-antibiotics','traumatic-intracranial-mass-effect'].includes(id)){
     await page.emulateMedia({media:'print'})
     assert.equal(await root.locator('xpath=following-sibling::section[1]').locator('li a:visible').count(),entries.length,id)
     await page.emulateMedia({media:'screen'})
   }
   total+=entries.length
  }
  console.log(lang,total)
  assert.equal(total,320)
  await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
