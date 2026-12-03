import {useState} from 'react';

export function Ventilation(){
 const [group,select]=useState('');
 const ped=group==='ped';
 return <section className="card p-5 space-y-4" data-testid="ventilation">
  <h2 className="text-xl font-bold">Tras la intubación · ventilación invasiva</h2>
  <p className="border-l-4 border-danger pl-3">Si hay deterioro brusco, comprobar tubo, circuito, presiones y atrapamiento aéreo. Pedir ayuda y valorar ventilación manual. Se excluyen RCP y neonatología.</p>
  <div className="grid grid-cols-2 gap-3">{[['adult','Adultos'],['ped','Pediatría']].map(([id,label])=><button key={id} type="button" aria-pressed={group===id} className={group===id?'btn-primary':'btn-ghost'} onClick={()=>select(id!)}>{label}</button>)}</div>
  {!group?<p>Selecciona la población para consultar la estrategia protectora.</p>:<div aria-live="polite" className="space-y-3">
   <h3 className="text-lg font-bold">{ped?'SDRA pediátrico · PALICC-2':'SDRA del adulto · ATS/ESICM/SCCM'}</h3>
   <p>Referencias para síndrome de distrés respiratorio agudo (SDRA). Fuera de este escenario, individualizar según diagnóstico y mecánica pulmonar.</p>
   <div className="grid gap-3 md:grid-cols-2">{[
    ['01 · Modo',ped?'Volumen o presión según experiencia de la UCI pediátrica':'Control por volumen o presión','En volumen, vigilar la presión resultante. En presión, comprobar el volumen espirado tras cada cambio.'],
    ['02 · Volumen corriente',ped?'6–8 mL/kg':'4–8 mL/kg',ped?'Usar el menor entre peso predicho y real. Puede requerirse menos volumen para limitar presiones.':'Usar peso predicho por talla y sexo. La referencia inicial habitual en SDRA es 6 mL/kg.'],
    ['03 · Frecuencia respiratoria',ped?'Según edad y ventilación minuto':'Según ventilación minuto','Valorar pH, PaCO₂, capnografía y demanda metabólica. Comprobar que el flujo espiratorio vuelva a cero antes del siguiente ciclo. Evitar acortar la espiración si hay obstrucción.'],
    ['04 · Presión meseta',ped?'≤28 cmH₂O':'<30 cmH₂O',ped?'Objetivo si la distensibilidad de la pared torácica está conservada. Revisar con UCI pediátrica si está reducida.':'Medir en pausa inspiratoria sin esfuerzo activo. Si se supera, revisar volumen y mecánica.'],
   ].map(([label,value,help])=><div className="rounded-xl bg-surface-2 p-4" key={label}><p className="section-title">{label}</p><strong className="block my-2 text-lg">{value}</strong><p className="text-sm">{help}</p></div>)}</div>
   <p><b>Oxigenación → </b>Ajustar FiO₂ y PEEP según oxigenación, mecánica y tolerancia hemodinámica. Revisar alarmas, curvas, gasometría y respuesta tras cada cambio.</p>
   <a className="underline text-primary" target="_blank" rel="noreferrer" href={ped?'https://pmc.ncbi.nlm.nih.gov/articles/PMC9848214/':'https://www.thoracic.org/statements/resources/cc/ards-guidelines.pdf'}>{ped?'PALICC-2 · ventilación pediátrica':'ATS/ESICM/SCCM · ventilación en adultos'} (EN)</a>
  </div>}
 </section>
}
