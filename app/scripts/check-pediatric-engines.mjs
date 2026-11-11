import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { withClinicalApp } from './functional-harness.mjs';

// Synthetic reference cases. Each expected value is independent of the live API.
const cases = [
  ['antibiotic', 'calculate', {entry_id:'sepsis-community-ceftriaxone', weight_kg:20}, r => assert.equal(r.dose,1600)],
  ['bolus', 'calculate', {entry_id:'anaphylaxis-epinephrine-im', weight_kg:20}, r => assert.equal(r.volume_ml,0.2)],
  ['pump', 'pump_table', {drug:'epinephrine', weight_kg:20}, r => assert.equal(r.rows.find(x=>x.dose===0.1)?.ml_h,1)],
  ['emergency', 'infusion_per_kg_min_ml_h', {dose_per_kg_min:0.1,weight_kg:20,concentration_per_ml:10}, r=>assert.equal(r,12)],
  ['fluid','maintenance_ml_day',{weight_kg:25},r=>assert.equal(r,1600)],
  ['blood','trauma_rbc_ml',{weight_kg:20},r=>assert.equal(r,200)],
  ['burn','burn_plan',{weight_kg:20,tbsa_percent:10,hours_since_burn:8},r=>{assert.equal(r.resuscitation_24h_ml,600);assert.equal(r.first_phase_rate_ml_h,0);}],
  ['dka','insulin_ml_h',{weight_kg:20,units_per_kg_h:0.1,concentration_units_ml:1},r=>assert.equal(r,2)],
  ['hypertension','labetalol_ml_h',{weight_kg:20,dose_mg_kg_h:1,concentration_mg_ml:2},r=>assert.equal(r,10)],
  ['respiratory','hfno_flow_l_min',{weight_kg:20},r=>assert.equal(r,28)],
];
const results = [];
await withClinicalApp(async ({page,base})=>{
  for (const [engine,operation,inputs,verify] of cases) {
    for (const scenario of ['resultado','rechazo','invalidación']) {
      try {
        await page.goto(base+'/pediatrics');
        await page.getByRole('link',{name:'Calculadoras pediátricas'}).click();
        await page.getByLabel('Calculadora',{exact:true}).selectOption(engine);
        await page.getByLabel('Operación',{exact:true}).selectOption(operation);
        for (const [name,value] of Object.entries(inputs)) {
          const field=page.locator('[name="'+name+'"]');
          if (typeof value==='string') await field.selectOption(value);
          else await field.fill(String(name==='weight_kg' && scenario==='rechazo' ? -1 : value));
        }
        const pending=page.waitForResponse(r=>r.url().endsWith('/api/pediatric-calculators/calculate'));
        await page.getByRole('button',{name:'Calcular',exact:true}).click();
        const response=await pending;
        const region=page.getByRole('region',{name:'Resultado'});
        if (scenario==='rechazo') {
          assert.equal(response.status(),422);
          await page.getByRole('alert').waitFor();
          assert.match(await page.getByRole('alert').innerText(),/weight/i);
          assert.equal(await region.count(),0);
        } else {
          assert.equal(response.status(),200);
          verify(JSON.parse(await region.locator('pre').innerText()));
          if (scenario==='invalidación') {
            await page.locator('[name="weight_kg"]').fill('21');
            await region.waitFor({state:'detached'});
          }
        }
        results.push({engine,operation,scenario,status:'PASS'});
      } catch(error) {
        console.error(engine,scenario,String(error)); results.push({engine,operation,scenario,status:'FAIL',reason:String(error)});
      }
    }
  }
});
await writeFile(new URL('../../pediatric-engines-e2e.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
console.table(results.map(({engine,scenario,status,reason})=>({engine,scenario,status,reason})));
if(results.some(r=>r.status==='FAIL')) process.exitCode=1;
