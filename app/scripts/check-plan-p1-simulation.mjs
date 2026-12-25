// Local evaluation only. Nothing from the draft HC contract is consumed by a plan.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {chromiumPath} from './chromium.mjs';
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
let browser;
const note=['Varón de 64 años. Disnea aguda. HTA.', 'En tratamiento con metformina. Tomaba apixabán hace un año; actualmente no lo toma.', 'Alergia a penicilina. Nega alergia à dipirona.', 'Peso 78 kg.', 'TA 124/82 mmHg. SpO2 96%. ClCr 60 mL/min.', 'ECG: ritmo sinusal. POCUS: sin derrame pericárdico.'].join('\n');
const correction='Correção: peso real medido 80 kg (não 78 kg).';
try {
 browser=await chromium.launch({executablePath:chromiumPath(),headless:true});
 for(const width of [1280,375]){
  const page=await browser.newPage({viewport:{width,height:812},serviceWorkers:'block'});page.setDefaultTimeout(8000);
  await page.addInitScript(()=>localStorage.setItem('emergency.lang','es'));
  await page.goto(server.resolvedUrls.local[0]+'clinical-note');
  // UX-PR220-01: the classic note entry is optional and collapsed by default; open it before using its free text.
  await page.getByTestId('note-classic-entry').locator(':scope > summary').click();const input=page.getByTestId('free-text-original');
  await input.fill(note);await input.press('Control+Enter');await input.fill(note+'\n'+correction);await input.press('Control+Enter');
  const toPlan=()=>page.getByRole('link',{name:'Elegir y revisar tratamiento completo'}).first().click();
  const toNote=()=>page.getByRole('link',{name:'Ir a la historia del episodio'}).click();
  await toPlan();const condition=page.getByRole('combobox',{name:/Patología del adulto/});
  await condition.selectOption('embolia-pulmonar');
  const choose=(name,value)=>page.getByLabel(name,{exact:false}).selectOption(value);
  await choose('Riesgo TEP','intermediate');await choose('Estrategia farmacológica TEP','enoxaparin');
  const recon=page.getByTestId('plan-recon-weight');
  await recon.getByRole('button',{name:/Confirmar 80/}).waitFor();
  assert.match(await recon.locator('del').first().innerText(),/78/);
  const text=()=>page.locator('main').innerText();
  const gate=async()=>{await choose('Contexto clínico de este candidato','standard');
    await choose('Alergias a los tratamientos propuestos','none');await choose('Hemorragia mayor','no');
    await choose('Anticoagulante/antiagregante','no');await choose('TIH relevante','no');
    await page.getByLabel(/He comprobado riesgo/).check();await page.getByLabel(/He verificado productos/).check();
    await page.getByLabel(/He revisado el caso completo/).check();
  };
  await gate();assert.doesNotMatch(await text(),/(?:78|80) mg por dosis/i);
  const shoot=async s=>{if(process.env.UI_QA_SCREENSHOTS){mkdirSync(process.env.UI_QA_SCREENSHOTS,{recursive:true});await recon.screenshot({path:join(process.env.UI_QA_SCREENSHOTS,s+'-'+width+'.png')});if(s==='peso-confirmado')await page.getByText(/80 mg por dosis/i).first().screenshot({path:join(process.env.UI_QA_SCREENSHOTS,'dosis-vigente-'+width+'.png')});}};
  await shoot('peso-pendiente');await recon.getByRole('button',{name:/Confirmar 80/}).click();
  // The age of the text waits for its own confirmation too.
  await page.getByTestId('plan-recon-age').getByRole('button',{name:/^Es la edad del paciente: 64/}).click();
  await gate();await page.getByText(/80 mg por dosis/i).first().waitFor();
  assert.doesNotMatch(await text(),/78 mg por dosis/i);await shoot('peso-confirmado');
  await condition.selectOption('asma-adulto');
  await condition.selectOption('embolia-pulmonar');assert.match(await recon.innerText(),/Vigente confirmado/);
  await toNote();await input.fill(note+'\n'+correction+'\nPeso actual 82 kg.');await input.press('Control+Enter');await toPlan();
  assert.doesNotMatch(await text(),/(?:78|80|82) mg por dosis/i);await recon.getByText('Dato pendiente de conciliación.').waitFor();
  await page.getByRole('button',{name:'Nuevo caso',exact:true}).click();await page.getByRole('button',{name:'Confirmar nuevo caso'}).click();
  assert.equal(await recon.count(),0);assert.equal(await condition.inputValue(),'');
  await page.close();console.log('PASS',width,'px: 78 replaced, no numeric dose before confirmation, only 80 after review, stale on edit, same and new episode');
 }
} finally {await browser?.close();await server.close();}
