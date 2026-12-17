// Development-only simulation from app/: node scripts/check-guide-exports.mjs [guide-id ...]
// With no arguments exercise the current batch. Keep samples synthetic and outside the repository.
import {withClinicalApp} from './functional-harness.mjs';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const identity=()=>execFileSync('git',['log','-1','--format=%H %T']).toString().trim();
const head=identity();
const output=mkdtempSync(join(process.env.GUIDE_QA_DIR||tmpdir(),'guide-'));
console.log('GUIDE_QA',head,output);
const languages=JSON.parse(readFileSync('src/i18n/locales/languages.json'));
const labels=JSON.parse(readFileSync('../clinical/qa/document-labels.json'));
// Synthetic manual selections only. A new batch supplies its own guide, branch, option and profile IDs.
const cases=new Map([
 ['potassium-emergencies',['hyper-ecg','gluconate','shift-gluconate']],
 ['hypertensive-emergencies',['organ-injury','aorta','vasonase-aorta']],
 ['cns-infection',['bacterial-lp','steroid','normon-meningitis']],
 ['upper-gi-bleeding',['variceal','octreotide','sandostatin']],
 ['cardiac-tamponade-pericardial-emergency',['percutaneous',null,'echo-drain']],
 ['tension-pneumothorax',['catheter',null,'catheter-rescue']],
]);
const ids=process.argv.length>2?process.argv.slice(2):[...cases.keys()];
assert.equal(new Set(ids).size,ids.length);
for(const id of ids)assert(cases.has(id),'Unknown guide '+id);
const results=[];
await withClinicalApp(async({page,base,browser})=>{
  page.setDefaultTimeout(36000);console.log(browser.version());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const id of ids){
   const [branch,option,profile]=cases.get(id);
   console.log('START',id);
   await page.goto(base+'/clinical-note');
   await page.getByTestId('note-tab-history').click();
   await page.getByLabel('Edad',{exact:true}).fill('48');
   await page.getByTestId('note-tab-text').click();
   const classic=page.getByTestId('note-classic-entry');
   if(!await classic.locator('textarea[dir=auto]').first().isVisible())await classic.locator('summary').first().click();
   await classic.locator('textarea[dir=auto]').first().fill('Caso ficticio IMP-12. Sin datos personales. Peso actual 70 kg. ClCr 85 mL/min.');
   await page.getByTestId('note-tab-problems').click();
   await page.locator('textarea[aria-label="Problemas"]').fill('Simulación '+id);
   await page.getByRole('button',{name:'Más',exact:true}).click();
   await page.locator('a[href="/guides"]:visible').first().click();
   await page.locator('a[href="/guides/'+id+'"]').first().click();
   await page.locator('a[href="/treatment-plans?guide='+id+'"]').first().click();
   await page.getByText('Preparar propuesta para este episodio',{exact:true}).click();
   const ui=page.getByTestId('guide-case-form');
   const close=ui.getByText('Vincular actuaciones revisadas',{exact:true});
   await ui.getByLabel('Rama clínica').selectOption(branch);
   if(id==='potassium-emergencies'){
     await ui.getByLabel('Informe de laboratorio').check();
     await ui.getByLabel('Fecha de muestra').fill('2026-12-13');
     await ui.getByLabel('Hora de muestra').fill('10:10');
     await ui.getByLabel('Potasio medido').fill('6,8');
     await ui.getByLabel('mmol/L',{exact:true}).check();
   }
   if(id==='tension-pneumothorax'){
     await ui.getByLabel('Lado derecho').check();
     await ui.getByLabel('Sitio anatómico previsto').selectOption('Intercostal lateral');
     await ui.getByLabel('Material o dispositivo previsto').selectOption('Catéter de descompresión');
     await ui.getByLabel(/Confirmo la concordancia/).check();
   }
   if(option){
     await ui.locator('input[name=guide-option][value="'+option+'"]').check();
     await ui.locator('[data-guide-options=option] [data-confirm-option]').check();
   }
   const regimen=ui.locator('[data-regimen]');
   await regimen.locator('select').first().selectOption(profile);
   await regimen.locator('input[type=checkbox]').first().check();
   for(const el of await ui.locator('[data-guide-check]').all())await el.selectOption('yes');
   await ui.getByLabel(/He revisado el alcance/).check();
   for(const el of await ui.locator('[data-review-action]').all()){
     if(!await el.isEnabled())assert.fail((await ui.innerText()).slice(-1400));
     await el.click();
   }
   assert(await close.isEnabled());
   const langSwitch=page.locator('[data-testid=language-switcher]:visible').first();
   for(const {code} of languages){
     await langSwitch.selectOption(code);
     if(code!=='es'){
        const pane=page.getByTestId('guide-episode').locator('[data-translation-status=pending]').first();
        assert.equal(await pane.locator(':scope > [role=alert]').count(),0);
        await pane.locator(':scope > details > summary').click();
     }
     assert(await close.isEnabled());
     assert.equal(await ui.getByLabel('Rama clínica').inputValue(),branch);
     assert(await ui.getByLabel(/He revisado el alcance/).isChecked());
     console.log('READY',id,code);
   }
   await langSwitch.selectOption('es');
   await close.click();
   await page.getByText('Revisar la historia del episodio',{exact:true}).click();
   await page.getByTestId('note-tab-discharge').click();
   const editor=page.getByTestId('discharge-editor');
   const field=editor.locator('textarea').first();
   const report=await field.inputValue();
   const heading='Propuesta parcial revisada del episodio';
   const at=report.indexOf(heading);
   assert(at>=0,report.slice(0,130));
   const reviewStart=report.indexOf('Revisión de acciones',at);
   assert(reviewStart>at);
   const reviewEnd=report.indexOf(labels.es.end,reviewStart);
   assert(reviewEnd>reviewStart);
   const reviewed=report.slice(reviewStart,reviewEnd).trimEnd();
   assert(reviewed.length>1);
   if(option)assert(/\d\s*(?:mg|g\b|microgramos|mmol)/iu.test(reviewed),id);
   const encounter=(await page.getByTestId('note-encounter').textContent()).trim();
   const switcher=page.locator('[data-testid=language-switcher]:visible').first();
   const controls=editor.locator('textarea');
   await controls.nth(1).fill('PATIENTTEST '+id+' · 98%');
   const tab=async name=>page.getByTestId('note-tab-'+name).click();
   const downloads=[];
   const onDownload=file=>downloads.push(file);
   page.on('download',onDownload);
   const path='**/api/clinical-note/export';
   for(const [i,{code,dir,htmlLang}] of languages.entries()){
     const index=[2,1,3,4][i%4];
     await switcher.selectOption(code);
     await page.waitForFunction(lang=>globalThis.document.documentElement.lang===lang,htmlLang);
     assert.equal(await page.locator('html').evaluate(n=>n.ownerDocument.defaultView.getComputedStyle(n).direction),dir);
     assert.equal(await field.inputValue(),report);
     if(code!=='es')assert(await editor.locator('[data-translation-status=pending]').first().isVisible());
     const info=page.locator('details').filter({has:page.getByTestId('note-encounter')}).last();
     if(!await info.evaluate(d=>d.open))await info.locator('summary').first().click();
     const warning=info.locator('p[data-translation-status=pending]');
     const draft=languages.find(x=>x.code===code).review!=='maintained';
     assert.equal(await warning.count(),draft?1:0,code);
     if(draft)assert(await warning.isVisible(),code);
     await info.locator('summary').first().click();
     await tab('export');
     const checks=page.locator('input[type=checkbox]:visible');
     assert.equal(await checks.count(),2);
     for(const c of await checks.all())await c.check();
     const buttons=page.locator('button:visible');
     const json=page.getByRole('button',{name:'JSON',exact:true}).first();
     const pdf=page.getByRole('button',{name:'PDF',exact:true}).first();
     const docx=buttons.filter({hasText:/^Word \(\.docx\)$/}).first();
     const button=[json,pdf,docx][i%3];
     let arrived,release;
     const pending=new Promise(r=>arrived=r), resume=new Promise(r=>release=r);
     const gate=async route=>{
       const res=await route.fetch();
       assert.equal(res.status(),200);
       arrived();await resume;
       await route.fulfill({response:res});
     };
     await page.route(path,gate);
     await button.click();
     await Promise.race([pending,page.waitForTimeout(14000).then(()=>{throw Error('Export pending timeout '+id+' '+code)})]);
     await tab('discharge');
     const target=controls.nth(index);
     const marker='DOCSIM-'+code+'-'+i+' · 12,5 µg/mL';
     await target.fill(marker);
     if(i%3===1){await target.fill('');await target.fill(marker)}
     assert.equal(await target.inputValue(),marker);
     await tab('export');
     assert.equal(await checks.last().isChecked(),false);
     const ready=page.waitForResponse(r=>r.url().endsWith('/api/clinical-note/export'));
     release();await (await ready).finished();
     await page.unroute(path,gate);
     assert(await json.isDisabled());
     await checks.last().check();
     await page.waitForFunction(()=>[...globalThis.document.querySelectorAll('button')].some(b=>b.textContent==='JSON'&&!b.disabled));
     assert.equal(downloads.length,i*3);
     const root=join(output,id+'-'+code);
     let request;
     for(const [ext,b] of [['json',json],['docx',docx],['pdf',pdf]]){
       const [download,sent]=await Promise.all([page.waitForEvent('download'),
         page.waitForRequest(r=>r.url().endsWith('/api/clinical-note/export')),b.click()]);
       if(ext==='json')request=sent.postDataJSON();
       await download.saveAs(root+'.'+ext);
       assert(download.suggestedFilename().endsWith('.'+ext));
     }
     const doc=JSON.parse(readFileSync(root+'.json','utf8'));
     assert.equal(doc.discharge[['report','instructions','treatment','follow_up','warning_signs'][index]],marker);
     assert(doc.assessment.active_problems.join(' ').includes('Simulación '+id));
     assert(doc.clinician_validation.reviewed && doc.therapeutic_review.status==='validated' && doc.therapeutic_review.validation_token);
     assert.equal(doc.encounter.encounter_id,encounter);
     const med=doc.therapeutic_plan.sections.medications;
     const start=med.indexOf('Revisión de acciones');
     assert(start>0);
     assert.equal(med.slice(start),reviewed,id+' '+code);
     assert.equal(doc.language,({es:'es-ES',pt:'pt-PT',zh:'zh'})[code]||code);
     assert.equal(doc.discharge.report.split(labels[code].partial).length,2);
     assert(doc.therapeutic_plan.sections.medications.includes('Vigilancia y reevaluación'));
     assert(doc.evidence_references_resolved.length>0&&doc.evidence_references_resolved.every(r=>r.status==='verified'));
     assert.equal(downloads.length,(i+1)*3);
     // Same reviewed request, using the two distinct discharge contracts (no separate JSON).
     for(const document of ['patient','professional']){
       for(const format of ['pdf','docx']){
         const response=await page.request.post(base+'/api/clinical-note/export',{
           data:{...request,document,format},
         });
         assert.equal(response.status(),200,document+' '+format);
         const data=await response.json();
         assert.equal(data.filename,'clinical-note-'+document+'.'+format);
         writeFileSync(root+'-'+document+'.'+format,Buffer.from(data.content_base64,'base64'));
       }
     }
     results.push({id,code,marker,index,encounter,stale:['json','pdf','docx'][i%3]});
     console.log('PASS',id,code,doc.language,index,['json','pdf','docx'][i%3],marker);
     await tab('discharge');
   }
   page.off('download',onDownload);
   await switcher.selectOption('es');
  }
  assert.deepEqual(errors,[]);
},{},{development:true});
assert.equal(identity(),head);
writeFileSync(join(output,'run.json'),JSON.stringify({head,ids,results},null,2));
execFileSync(process.env.CLINICAL_QA_PYTHON||'python',['scripts/check_guide_exports.py',output],{stdio:'inherit'});
