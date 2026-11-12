import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {withClinicalApp} from './functional-harness.mjs';
import {cases} from './pediatric-engine-cases.mjs';

function compare(actual, expected, path='result') {
  if (typeof expected==='number') {
    assert.ok(typeof actual==='number' && Math.abs(actual-expected)<=1e-9*Math.max(1,Math.abs(expected)),path+': '+actual+' != '+expected);
  } else if(expected && typeof expected==='object') {
    if(Array.isArray(expected)) assert.equal(actual.length,expected.length,path);
    for(const [k,v] of Object.entries(expected)) compare(actual[k],v,path+'.'+k);
  } else assert.equal(actual,expected,path);
}

const results=[];
await withClinicalApp(async({page,base})=>{
  const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  await page.goto(base+'/pediatrics');
  const loading=page.waitForResponse(r=>r.url().endsWith('/pediatric-calculators/catalog'));
  await page.getByRole('link',{name:'Calculadoras pediátricas'}).click();
  const catalog=await (await loading).json();
  assert.equal(catalog.length,10);
  for(const engine of catalog) for(const op of engine.operations){
    const matching=cases.filter(c=>c.engine===engine.id && c.operation===op.name);
    assert.ok(matching.length,engine.id+'/'+op.name);
    const nominal=matching.find(c=>!(c.expected instanceof RegExp));
    for(const field of op.fields){
      if(field.kind==='choice') for(const option of field.options) assert.ok(matching.some(c=>c.inputs[field.name]===option),option);
      if(field.kind!=='number' || field.required_for_entry) continue;
      const nonnegative=['age_years','hours_since_burn'].includes(field.name);
      for(const v of nonnegative?[-1]:[-1,0]){
        cases.push({engine:engine.id,operation:op.name,inputs:{...nominal.inputs,[field.name]:v},expected:new RegExp(field.name==='concentration_per_ml'?'concentration':field.name,'i')});
      }
    }
  }
  for(const {engine,operation,inputs,expected,unavailableEntry,missingField} of cases){
    const record={engine,operation,inputs,expected:expected instanceof RegExp?String(expected):expected};
    try {
      if(await page.getByLabel('Calculadora',{exact:true}).inputValue()!==engine)
        await page.getByLabel('Calculadora',{exact:true}).selectOption(engine);
      const select=page.getByLabel('Operación',{exact:true});
      await select.selectOption('');await select.selectOption(operation);
      if(unavailableEntry){
        const choices=page.locator('select[name="entry_id"] option');
        assert.ok(await choices.count()>1);
        assert.ok(!(await choices.evaluateAll(options=>options.map(o=>o.value))).includes(inputs.entry_id));
        const rejected=await page.request.post(base+'/api/pediatric-calculators/calculate',{data:{calculator:engine,operation,inputs}});
        record.http=rejected.status();
        assert.equal(record.http,422);
        record.message=(await rejected.json()).error;
        assert.match(record.message,expected);
        results.push({...record,status:'PASS'});
        continue;
      }
      for(const [key,value] of Object.entries(inputs)){
        const field=page.locator('[name="'+key+'"]');
        if(typeof value==='number') await field.fill(String(value));
        else await field.selectOption(String(value));
      }
      if(missingField){
        const field=page.locator('[name="'+missingField+'"]');
        assert.equal(await field.inputValue(),'');
        assert.ok(await field.evaluate(el=>el.validity.valueMissing));
        await page.getByRole('button',{name:'Calcular',exact:true}).click();
        assert.equal(await page.getByRole('region',{name:'Resultado'}).count(),0);
        const rejected=await page.request.post(base+'/api/pediatric-calculators/calculate',{data:{calculator:engine,operation,inputs}});
        record.http=rejected.status();
        assert.equal(record.http,422);
        results.push({...record,missingField,status:'PASS'});
        continue;
      }
      const pending=page.waitForResponse(r=>r.url().endsWith('/pediatric-calculators/calculate'));
      await page.getByRole('button',{name:'Calcular',exact:true}).click();
      const response=await pending;
      record.http=response.status();
      const result=page.getByRole('region',{name:'Resultado'});
      if(expected instanceof RegExp){
        assert.equal(record.http,422);
        record.message=await page.getByRole('alert').innerText();assert.match(record.message,expected);
        assert.equal(await result.count(),0);
      }else{
        assert.equal(record.http,200,JSON.stringify(await response.json()));
        compare(JSON.parse(await result.locator('pre').innerText()),expected);
        if(engine==='antibiotic'){
          const amount=expected.dose_range?.join('–') ?? expected.dose;
          assert.equal(await result.locator('output').innerText(),amount+' '+expected.dose_unit);
        }
      }
      record.status='PASS';
    }catch(error){record.status='FAIL';record.reason=String(error);console.error(engine,operation,JSON.stringify(inputs),record.reason);}
    results.push(record);
  }
  await writeFile(new URL('../../pediatric-engine-coverage.json',import.meta.url),JSON.stringify({pageErrors,results},null,2));
  assert.equal(pageErrors.length,0);
});
console.log(results.length+' escenarios; '+results.filter(r=>r.status==='FAIL').length+' fallos');
if(results.some(r=>r.status==='FAIL')) process.exitCode=1;
