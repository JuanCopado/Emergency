import {useState,type ComponentType} from 'react';
import {createPortal} from 'react-dom';
import {calculatePediatric,findRegimen,type Regimen,type Fields} from './catalog';

type Item={name:string;kind:string;body:Fields;result:Fields;instructions:string[]};
export type PlanForm={regimen:Regimen;initialValues?:Record<string,string>;onAdd?:(body:Fields,result:Fields)=>void};
const options=[
 ['Dolor o fiebre','Paracetamol','paracetamol-pain-fever-home'],
 ['Dolor o fiebre','Ibuprofeno','ibuprofen-pain-fever-home'],
 ['Antibiótico oral','Amoxicilina','amoxicillin-aom'],
 ['Antibiótico oral','Claritromicina · alergia a penicilina','clarithromycin-aom-penicillin-allergy'],
 ['Gotas','Fenazona y lidocaína · tímpano íntegro, sin otorrea ni antibiótico inmediato','phenazone-lidocaine-aom-pain'],
 ['Gotas','Ciprofloxacino · tímpano íntegro','ciprofloxacin-aoe-ge1y-intact-tm'],
 ['Gotas','Ciprofloxacino y dexametasona','ciprofloxacin-dexamethasone-aoe-ge1y'],
 ['Urticaria independiente','Cetirizina · solo si hay urticaria sin anafilaxia','cetirizine-urticaria-ge1y']
] as const;
const labels=['Presentación y concentración verificadas','Cantidad por toma y cómo administrarla','Horario, intervalo y límite diario','Duración y cuándo suspender','Alimentos y precauciones'];
export default function FamilyPlan({Form,Summary,translate}:{Form:ComponentType<PlanForm>;Summary:ComponentType<{result:Fields;regimen:Regimen}>;translate:(s:string)=>string}){
 const [patient,set]=useState<Record<string,string>>({});
 const [list,update]=useState<Item[]>([]);
 const [id,choose]=useState('');
 const [checked,check]=useState(false);
 const [busy,pending]=useState(false);
 const [error,fail]=useState('');
 const [edit,change]=useState<Item>();
 const age=Number(patient.age_months),weight=Number(patient.actual_weight_kg);
 const ready=patient.age_months?.trim()&&Number.isInteger(age)&&age>=0&&age<216&&Number.isFinite(weight)&&weight>0&&patient.reviewed==='yes'&&patient.diagnosis;
 const selected=findRegimen(id);
 const adjust=(key:string,value:string)=>{set({...patient,[key]:value,...(key==='reviewed'?{}:{reviewed:''})});choose('');change(undefined);update([]);check(false);fail('')};
 const available=options.filter(([kind,,key])=>!list.some(x=>x.kind===kind)&&
   (key.includes('aoe')?patient.diagnosis==='external':!key.includes('aom')||patient.diagnosis==='middle')&&
   !(kind==='Antibiótico oral'&&list.some(x=>x.kind==='Gotas'))&&!(key.includes('phenazone')&&list.some(x=>x.kind==='Antibiótico oral')));
 const sheet=<div className="p-5 space-y-4"><b className="text-danger">SIMULACIÓN · NO USAR EN PACIENTES</b>
  <h2 className="text-2xl font-bold">Cuidados en casa · {patient.diagnosis==='middle'?'Otitis media':'Otitis externa'}</h2>
  <p>{age} meses · {weight} kg · Alergias revisadas · {patient.allergies||'Ninguna conocida'}</p>
  {list.map((item,i)=><section key={item.kind} style={{breakInside:'avoid'}} className="rounded-xl border p-4">
   <h3 className="font-bold text-lg">{i+1}. {item.name}</h3>{item.instructions.map((text,j)=><p key={j}><b>{labels[j]}</b> · {text}</p>)}</section>)}
  <p>Buscar asistencia urgente si aparece hinchazón detrás de la oreja, empeoramiento importante, somnolencia anormal o dificultad para respirar.</p></div>;
 async function print(){
  pending(true);fail('');
  try{for(const item of list){
    const res=await calculatePediatric(item.body);
    if(!document.querySelector(".family-sheet"))return;
    if(res.blocked||!res.result||res.safety.alerts.some(a=>a.severity==='STOP')||JSON.stringify(res.result)!==JSON.stringify(item.result))throw Error();
   }window.print();
  }catch{fail('No se pudo confirmar el cálculo. Revisar la pauta antes de imprimir.')}finally{pending(false)}
 }
 return <fieldset disabled={busy} className="min-w-0 space-y-4">
  <section className="card p-4 space-y-3"><h2 className="text-xl font-bold">Otitis · plan familiar de prueba</h2>
   <p>Usar solo datos ficticios. Cambiar los datos iniciales borra toda la pauta. Ningún medicamento se añade automáticamente.</p>
   <label className="block">Diagnóstico confirmado<select className="input" value={patient.diagnosis??''} onChange={e=>adjust('diagnosis',e.target.value)}><option value="">Seleccionar</option><option value="middle">Otitis media aguda</option><option value="external">Otitis externa</option></select></label>
   <div className="grid gap-3 sm:grid-cols-2">{Object.entries({age_months:'Edad en meses',actual_weight_kg:'Peso en kg',allergies:'Alergias, separadas por comas',active_medications:'Medicamentos actuales, separados por comas'}).map(([key,label])=><label key={key}>{label}<input className="input" value={patient[key]??''} onChange={e=>adjust(key,e.target.value)}/></label>)}</div>
   <label className="block"><input type="checkbox" checked={patient.reviewed==='yes'} onChange={e=>adjust('reviewed',e.target.checked?'yes':'')}/> He comprobado alergias y medicación. Si están vacías, confirmo que no se conocen.</label>
  </section>
  {ready&&!edit&&<section className="card p-4 space-y-3"><h3 className="font-bold">¿Qué necesita tratar?</h3>
   <p>Revisar primero el dolor. Valorar si precisa antibiótico. Los antihistamínicos no tratan la otitis. <a className="underline" href="https://www.nice.org.uk/guidance/ng91/chapter/Recommendations">NICE NG91 (EN)</a></p>
   <p>Ottoduo de Portugal contiene ofloxacino y dexametasona. No se sustituye por ciprofloxacino. Pendiente de pauta local verificada.</p>
   <div className="grid gap-2 sm:grid-cols-2">{available.map(([kind,name,key])=><button type="button" key={key} className="btn-ghost text-left" onClick={()=>{check(false);change(undefined);choose(key.startsWith('cetirizine')&&age<12?'cetirizine-urticaria-6to11mo':key)}}>{kind} · {name}</button>)}</div>
  </section>}
  {selected&&ready&&<Form key={id} regimen={selected} initialValues={{...patient,allergies_reviewed:'yes',active_medications_reviewed:'yes',active_medications:[patient.active_medications,...list.map(x=>findRegimen(String(x.body.regimen_id))?.drug)].filter(Boolean).join(',')}} onAdd={(body,result)=>{
    const option=available.find(x=>x[2]===id||(id.includes('cetirizine')&&x[2].includes('cetirizine')));
    if(option){change({name:option[1].split(' · ')[0]!,kind:option[0],body,result,instructions:['','',typeof selected.frequency==='string'?translate(selected.frequency):'',typeof result.duration_days==='number'?result.duration_days+' días':'',typeof selected.administration==='string'?translate(selected.administration):'']});choose('')}
  }}/>}
  {edit&&<section className="card p-4 space-y-3"><h3 className="font-bold">{edit.name} · instrucciones del profesional</h3>
   <p>Transcribir la pauta verificada. El programa no valida el texto libre ni todas las interacciones.</p>
   <Summary result={edit.result} regimen={findRegimen(String(edit.body.regimen_id))!}/>
   {labels.map((label,i)=><label className="block" key={label}>{label}<input className="input" value={edit.instructions[i]} onChange={e=>change({...edit,instructions:edit.instructions.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
   <button type="button" className="btn-primary" disabled={edit.instructions.some(v=>!v.trim())} onClick={()=>{update([...list,edit]);change(undefined);check(false)}}>Añadir a la hoja familiar</button>
  </section>}
  {!!list.length&&<section className="card p-4 space-y-3">{sheet}
   <button className="btn-ghost" type="button" onClick={()=>{update(list.slice(0,-1));choose('');change(undefined);check(false)}}>Quitar el último medicamento</button>
   {!edit&&!selected&&<><label className="block"><input type="checkbox" checked={checked} onChange={e=>check(e.target.checked)}/> He cotejado dosis, presentación, instrucciones, alertas, alergias, duplicidades e interacciones de la pauta completa ficticia.</label>
    <button className="btn-primary" type="button" disabled={!checked||busy} onClick={print}>Imprimir o guardar PDF de simulación</button></>}
   {error&&<p role="alert">{error}</p>}
   {busy&&createPortal(<div className="pediatric-print-sheet family-sheet">{sheet}</div>,document.body)}
  </section>}
 </fieldset>
}
