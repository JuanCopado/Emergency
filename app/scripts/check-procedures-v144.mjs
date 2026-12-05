import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import { spawnSync } from 'node:child_process';
import {withClinicalApp} from './functional-harness.mjs';
const sheets=JSON.parse(readFileSync(new URL('../src/data/generatedProcedureSheets.json',import.meta.url),'utf8'));
const catalog=JSON.parse(readFileSync(new URL('../src/data/generatedProcedures.json',import.meta.url),'utf8'));
const publications=JSON.parse(readFileSync(new URL('../src/clinical-guides/procedurePublications.json',import.meta.url),'utf8'));
const printCases=new Set(['PROC-AIR-010','PROC-SP-013','PROC-VASC-009']);
const results=[];
const aliases={'PROC-ENT-011':'PROC-ORTHO-022','PROC-PED-008':'PROC-ORTHO-004','PROC-SP-006':'PROC-EYE-001','PROC-US-007':'PROC-CV-006'};
await withClinicalApp(async({page,base})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const sheet of sheets){
    await page.goto(`${base}/procedures/${sheet.procedure_id}`);
    const article=page.getByRole('article');await article.waitFor();
    assert.equal(await article.getByRole('heading',{level:1}).innerText(),sheet.name);
    for(const label of ['STOP','Confirmación','Preámbulo canónico'])assert.equal(await article.getByRole('region',{name:label,exact:true}).isVisible(),true);
    assert.ok(await article.getByRole('region',{name:'Referencias y revisión de la técnica'}).isVisible());
    const plain = text => text.replace(/^\s{0,3}#{1,6}\s+|^\s*[-*]\s+/gm,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
    const text = plain(await article.innerText());
    for (const [title, value] of Object.entries(sheet.provenance.sections)) {
      if (title === 'Técnica paso a paso' && /^1\) /.test(value) && value.includes('; 2) ')) {
        const actions = value.split(/;\s+(?=\d+\)\s)/).map(step => step.replace(/^\d+\) /, ''));
        const visible = await article.getByRole('region',{name:title,exact:true}).locator('ol li').allInnerTexts();
        assert.deepEqual(visible, actions, sheet.procedure_id);
      } else assert.ok(text.includes(plain(value)), `${sheet.procedure_id} ${title}`);
    }
    for (const value of [sheet.provenance.family_preamble,...(sheet.rescue||[]),...(sheet.escalation||[])]) assert.ok(text.includes(plain(value)),sheet.procedure_id);
    assert.ok(await article.getByRole('region',{name:'Puntos de decisión durante la técnica'}).isVisible());
    assert.equal(await article.locator('details details').count(),0);
    assert.equal(await article.getByRole('region',{name:'Rescate y escalada'}).count(),sheet.rescue?.length || sheet.escalation?.length ? 1 : 0);
    if (printCases.has(sheet.procedure_id)) {
      const pdf = await page.pdf({ preferCSSPageSize:true, printBackground:true });
      const extract = spawnSync(process.env.CLINICAL_QA_PYTHON || 'python', ['-B','-c',
        'import io,sys; from pypdf import PdfReader; sys.stdout.buffer.write(chr(10).join(p.extract_text() or "" for p in PdfReader(io.BytesIO(sys.stdin.buffer.read())).pages).encode("utf-8"))',
      ], { input:pdf, maxBuffer:10*1024*1024 });
      assert.equal(extract.status,0,extract.stderr?.toString());
      const compact = value => value.normalize('NFKC').replace(/\s|\u00ad/g,'').toLowerCase();
      const printed = compact(extract.stdout.toString('utf8'));
      const expected=[sheet.name, sheet.provenance.sections.STOP, sheet.provenance.sections.Confirmación, sheet.provenance.sections.Complicaciones,
        sheet.provenance.sections.Fuentes, ...publications.filter(entry=>entry.procedures.includes(sheet.procedure_id)).map(entry=>entry.title)];
      for (const item of expected) assert.ok(printed.includes(compact(plain(item))), `${sheet.procedure_id}: missing in PDF: ${item}`);
    }
    results.push({id:sheet.procedure_id,status:'PASS',all_sections_visible:true,...(printCases.has(sheet.procedure_id) ? {default_pdf_safety_and_references:'PASS'} : {})});
  }
  for(const [alias,id] of Object.entries(aliases)){
    await page.goto(`${base}/procedures/${alias}`);
    assert.equal(await page.getByRole('article').getByRole('heading',{level:1}).innerText(),sheets.find(s=>s.procedure_id===id).name);
    await page.getByRole('link',{name:'← Procedimientos',exact:true}).click();
    await page.getByLabel('Nombre o PROC-ID').fill(alias);
    assert.equal(await page.getByRole('status').innerText(),'1 procedimientos');
    assert.equal(await page.getByRole('link',{name:new RegExp(id)}).getAttribute('href'),`/procedures/${id}`);
  }
  await page.getByLabel('Nombre o PROC-ID').fill(catalog[0].name);
  assert.ok((await page.getByRole('status').innerText())!=='0 procedimientos');
  await page.getByLabel('Nombre o PROC-ID').fill(catalog[0].id);
  await page.getByLabel('Familia').selectOption(catalog[0].family);await page.getByLabel('Nivel').selectOption(catalog[0].level);
  assert.equal(await page.getByRole('status').innerText(),'1 procedimientos');
  assert.deepEqual(errors,[]);
});
writeFileSync(process.env.PROCEDURE_BROWSER_RECEIPT || new URL('../../clinical/qa/V1.44_PROCEDURE_BROWSER_RESULTS.json',import.meta.url),JSON.stringify({cases:results,aliases,search_and_filters:'PASS',clinical_status:'CLINICALLY_PENDING'},null,2)+'\n');
console.log('PASS 196 canonical sheets, 4 aliases, search/filter/navigation and source fidelity');
