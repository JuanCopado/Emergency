/* Run with playwright-core on NODE_PATH and the audit server on loopback. */
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const dir=path.join(__dirname,'workbench')
const read=file=>JSON.parse(fs.readFileSync(path.join(dir,file+'.json'),'utf8'))
const output=process.argv[2]
if(!output || !path.isAbsolute(output))throw Error('Supply an absolute output directory')
const manifest=read('manifest'),source=read('source')
const targets=process.argv.slice(3)
if(process.env.QA_SAMPLE && fs.existsSync(output) && fs.readdirSync(output).length)throw Error('Use an empty sample directory')
if(process.env.QA_SINGLE==='1' && fs.existsSync(output) && fs.readdirSync(output).length && !fs.existsSync(path.join(output,'.single')))throw Error('Use a separate directory for single-language output')
if(process.env.QA_SINGLE==='1'){fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'.single'),'QA')}
else if(fs.existsSync(path.join(output,'.single')))throw Error('Use a separate comparison directory')
async function run(){
 const browser=await chromium.launch({channel:'msedge'})
 try{
 for(const l of targets.length?targets:Object.keys(manifest)){
  if(!Object.hasOwn(manifest,l)||manifest[l].count!==131)throw Error('Incomplete locale '+l)
  const docs=read(l),folder=path.join(output,l)
  fs.mkdirSync(folder,{recursive:true})
  const p=await browser.newPage({viewport:{width:390,height:840}})
  p.setDefaultTimeout(15000)
  await p.goto('http://127.0.0.1:5192/#'+l+'/clinical-image-interpretation')
  await p.waitForSelector('article')
  const single=process.env.QA_SINGLE==='1'
  if(single)await p.click('#single')
  const selected=process.env.QA_REPRINT?.split(',')
  const log=selected?JSON.parse(fs.readFileSync(path.join(output,l+'.json'),'utf8')).filter(x=>!selected.includes(x.id)):[]
  for(const [id,item] of Object.entries(docs)){
   if(selected&&!selected.includes(id))continue
   if(process.env.QA_SAMPLE && id!==process.env.QA_SAMPLE)continue
   if(!/^[a-z0-9-]+$/.test(id))throw Error(id)
   await p.selectOption('#list',id)
   const stats=await p.evaluate(({blocks,orig,single})=>{
    const nodes=[...document.querySelectorAll('article')]
    if(single && nodes.some(node=>node.querySelector('p').getClientRects().length || !node.querySelector('p:last-child').getClientRects().length))throw Error('Language visibility')
    const equal=nodes.length===blocks.length && nodes.every((node,i)=>node.querySelector('p').textContent===orig[i] && node.querySelector('p:last-child').textContent===blocks[i])
    const width=document.documentElement.scrollWidth
    document.querySelector('details').open=false
    return {equal,width}
   },{single,blocks:item.blocks,orig:source[id].blocks})
   if(!stats.equal)throw Error(l+'/'+id)
   const expected=require('../../app/src/clinical-guides/reviewConflicts.json')[id]||{}
   if(Object.keys(expected).length){
    await p.emulateMedia({media:'print'})
    if(await p.locator('header').isVisible()||await p.locator('#list').isVisible())throw Error('Print controls visible '+l+'/'+id)
    const label=require('../../app/src/clinical-guides/reviewNotes.json')[l][id]
    for(const [index,url] of Object.entries(expected)){
     const aside=p.locator('article').nth(Number(index)).locator('aside')
     if(!await aside.isVisible()||!(await aside.textContent()).includes(label)||await aside.locator('a').getAttribute('href')!==url)throw Error('Missing clinical caution '+l+'/'+id+'/'+index)
    }

   }
   const pdf=await p.pdf({format:'A4',preferCSSPageSize:true,path:path.join(folder,'QA-'+id+'.pdf')})
   if(Object.keys(expected).length)await p.emulateMedia({media:null})
   const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length
   if(!pages||pdf.length<3000)throw Error('PDF '+id)
   log.push({id,blocks:item.blocks.length,pages,width:stats.width})
  }
  await p.close()
  fs.writeFileSync(path.join(output,l+'.json'),JSON.stringify(log))
  console.log(l,log.length,log.reduce((a,x)=>a+x.pages,0),log.filter(x=>x.width>390).length,new Date().toISOString())
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
