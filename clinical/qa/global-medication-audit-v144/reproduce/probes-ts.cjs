const fs=require('node:fs');
const path=require('node:path');
let root=__dirname; while(!fs.existsSync(path.join(root,'CODEX.md'))) { const p=path.dirname(root); if(p===root) throw new Error('Repository root not found'); root=p; }
const esbuild=require(path.join(root,'app/node_modules/esbuild'));
(async()=>{
 const source=fs.readFileSync(path.join(root,'app/src/lib/infusion.ts'),'utf8');
 const out=await esbuild.transform(source,{loader:'ts',format:'esm'});
 const engine=await import('data:text/javascript;base64,'+Buffer.from(out.code).toString('base64'));
 const cases=[
 ['forward-normal','doseToRate',{dose:1,doseUnit:'mcg/kg/min',concentration:{value:10,unit:'mcg/mL'},weightKg:10}],
 ['forward-overflow','doseToRate',{dose:1e308,doseUnit:'mcg/kg/min',concentration:{value:10,unit:'mcg/mL'},weightKg:10}],
 ['reverse-overflow','rateToDose',{mlPerHour:1e308,doseUnit:'mg/h',concentration:{value:100,unit:'mg/mL'}}],
 ['zero-concentration','doseToRate',{dose:1,doseUnit:'mg/h',concentration:{value:0,unit:'mg/mL'}}],
 ['incompatible-units','doseToRate',{dose:1,doseUnit:'units/h',concentration:{value:1,unit:'mg/mL'}}],
 ['negative-dose','doseToRate',{dose:-1,doseUnit:'mg/h',concentration:{value:1,unit:'mg/mL'}}],
 ];
 const probes=cases.map(([id,method,input])=>{try{return {id,method,input,returned:engine[method](input)}}catch(e){return {id,method,input,error:e.message,code:e.code}}});
 fs.writeFileSync(path.join(__dirname,'probes-ts.json'),JSON.stringify({recorded_at:new Date().toISOString(),synthetic_boundary_probes_not_clinical_validation:true,probes},(k,v)=>typeof v==='number'&&!Number.isFinite(v)?String(v):v,2));
 console.log(probes.map(x=>({id:x.id,status:x.returned?.status,error:x.code,nonfinite:x.returned&&(!Number.isFinite(x.returned.mlPerHour??x.returned.dose))})));
})();
