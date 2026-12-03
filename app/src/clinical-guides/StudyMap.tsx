import { useState } from 'react';

const es: [string,string][] = [
 ['Seguridad y alcance','Solo sedación para procedimientos. La sedoanalgesia continua del paciente intubado se aborda en la guía de UCI. Verifica identidad, indicación, consentimiento y capacidad, monitorización, alergias, peso, embarazo, función renal y hepática, anticoagulación, equipo, personal experto, rescate y reevaluación. Aplica los requisitos del país y del centro. En líquidos orales conserva los mg y calcula los ml con la concentración verificada. Para gotas usa únicamente el factor específico verificado y expresa gotas enteras.'],
 ['Riesgo y profundidad','Elige la menor profundidad necesaria. Valora vía aérea, aspiración, tipo y hora de ingesta, embarazo, edad, fragilidad, opioides previos y reserva cardiorrespiratoria. La clase ASA por sí sola no determina la idoneidad. Pregunta por agonistas GLP-1, aumento de dosis y síntomas digestivos por posible retraso del vaciamiento gástrico. Individualiza precauciones. En urgencias documenta el balance riesgo-beneficio sin retrasar automáticamente por ayuno.'],
 ['Equipo y vigilancia','El modelo RCEM separa al responsable de sedación, al operador y a enfermería. La excepción ACEP citada en el módulo permite un profesional entrenado y un asistente competente dedicado a vigilar y documentar solo en procedimientos breves que puedan interrumpirse de inmediato, con autorización local, competencia y capacidad de rescate. Vigila directamente ventilación y vía aérea de forma continua. Siempre que sea posible usa ECG, pulsioximetría, capnografía continua y presión arterial no invasiva. Prepara antes oxígeno, aspiración, bolsa y mascarilla, dispositivos de vía aérea, vasopresor y antagonistas.'],
 ['Fármacos en adultos','Referencias RCEM 2022 del módulo. ACEP no establece estas dosis. Reducir sustancialmente en mayores, fragilidad, shock o exposición a opioides.\nKetamina IV · 1 mg/kg en 30–60 s. Repetición de 0,25–0,5 mg/kg cada 5–10 min.\nPropofol IV · 0,5–1 mg/kg lentamente. Repetición de 0,5 mg/kg cada 3–5 min.\nMidazolam IV · 1–2 mg en 1–2 min. Pequeñas dosis adicionales tras 2–5 min.\nFentanilo IV · 0,5 microgramos/kg con otro sedante o 0,5–1 microgramos/kg para analgesia y sedación. Esperar al menos 2 min antes de repetir.'],
 ['Elección y riesgos','Ajusta al procedimiento y a la fisiología. La ketamina aporta analgesia y disociación, pero puede aumentar secreciones o demanda simpática. El propofol no aporta analgesia y puede causar apnea e hipotensión. Midazolam y opioides potencian la depresión respiratoria y pueden tener efecto tardío. La anestesia local o regional reduce las necesidades de sedación.'],
 ['Rescate','Prioriza la vía aérea y la ventilación. Prepara naloxona y flumazenilo. Titula naloxona IV en incrementos de 0,1–0,2 mg según ventilación. El flumazenilo solo procede en casos seleccionados, 0,1–0,2 mg IV cada minuto hasta 1 mg. Puede precipitar convulsiones o abstinencia.'],
 ['Recuperación y destino','Registra profundidad prevista y alcanzada, fármaco, hora, dosis, capnografía y eventos adversos. Observa hasta recuperar el estado mental basal, constantes estables, autonomía de la vía aérea, control de dolor y náuseas y criterios de destino seguro. Alta con adulto responsable e instrucciones verbales y escritas. En ingreso o traslado, traspaso estructurado.'],
];
const pt: [string,string][] = [
 ['Segurança e âmbito','Apenas sedação para procedimentos. A sedoanalgesia contínua do doente intubado consta do guia de cuidados intensivos. Confirme identidade, indicação, consentimento e capacidade, monitorização, alergias, peso, gravidez, função renal e hepática, anticoagulação, equipamento, pessoal qualificado, resgate e reavaliação. Aplique os requisitos nacionais e locais. Nos líquidos orais mantenha os mg e calcule ml só com a concentração confirmada. Para gotas use o fator específico confirmado e indique gotas inteiras.'],
 ['Risco e profundidade','Escolha a menor profundidade necessária. Avalie via aérea, aspiração, hora e tipo de ingestão, gravidez, idade, fragilidade, opioides prévios e reserva cardiorrespiratória. A classificação ASA isolada não determina a adequação. Pergunte sobre agonistas GLP-1, aumento de dose e sintomas digestivos devido a possível atraso do esvaziamento gástrico. Individualize precauções. Na urgência explicite o risco-benefício sem adiar automaticamente pelo jejum.'],
 ['Equipa e vigilância','O modelo RCEM prevê responsável pela sedação, operador e enfermeiro. A exceção ACEP citada no módulo admite profissional treinado e assistente competente dedicado à vigilância e registo apenas em procedimentos breves e imediatamente interrompíveis, com autorização local, competências e capacidade de resgate. Vigie diretamente ventilação e via aérea de forma contínua. Sempre que possível use ECG, oximetria, capnografia contínua e pressão arterial não invasiva. Prepare oxigénio, aspiração, insuflador e máscara, dispositivos de via aérea, vasopressor e antagonistas antes de administrar.'],
 ['Fármacos no adulto','Referências RCEM 2022 do módulo. A ACEP não estabelece estas doses. Reduzir substancialmente em idosos, fragilidade, choque ou exposição a opioides.\nCetamina IV · 1 mg/kg em 30–60 s. Repetir 0,25–0,5 mg/kg a cada 5–10 min.\nPropofol IV · 0,5–1 mg/kg lentamente. Repetir 0,5 mg/kg a cada 3–5 min.\nMidazolam IV · 1–2 mg em 1–2 min. Pequenas doses adicionais após 2–5 min.\nFentanilo IV · 0,5 microgramas/kg com outro sedativo ou 0,5–1 microgramas/kg para analgesia e sedação. Aguardar pelo menos 2 min antes de repetir.'],
 ['Escolha e riscos','Adapte ao procedimento e à fisiologia. A cetamina produz analgesia e dissociação, mas pode aumentar secreções ou exigência simpática. O propofol não é analgésico e pode causar apneia e hipotensão. Midazolam e opioides potenciam a depressão respiratória e podem ter efeito tardio. Anestesia local ou regional reduz a necessidade de sedação.'],
 ['Resgate','Priorize a via aérea e a ventilação. Prepare naloxona e flumazenilo. Titule naloxona IV em incrementos de 0,1–0,2 mg conforme a ventilação. Apenas em casos selecionados, flumazenilo 0,1–0,2 mg IV a cada minuto até 1 mg. Pode precipitar convulsões ou abstinência.'],
 ['Recuperação e destino','Registe profundidade prevista e atingida, fármaco, hora, dose, capnografia e eventos adversos. Observe até recuperar estado mental basal, sinais vitais estáveis, autonomia da via aérea, controlo da dor e náuseas e critérios de destino seguro. Alta com adulto responsável e instruções verbais e escritas. No internamento ou transferência faça passagem estruturada.'],
];

export function StudyMap({lang,items}:{lang:string;items:string[]}) {
  const [current,setCurrent]=useState(0);
  const title=lang==='pt'?'Mapa de leitura':lang==='es'?'Mapa de lectura':'Reading map';
  return <nav aria-label={title} className="no-print my-5 rounded-xl bg-sky-50 p-4 text-sky-950">
    <h2 className="mb-3 font-bold">{title}</h2>
    <div className="flex flex-wrap gap-2">{items.map((text,i)=><button type="button" key={i}
      aria-current={current===i?'location':undefined}
      className={'rounded-lg border px-3 py-2 text-start text-sm font-semibold '+(current===i?'bg-sky-800 text-white':'border-sky-200 bg-white text-sky-950')}
      onClick={()=>{const target=document.getElementById('study-'+i);setCurrent(i);target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});}}>
      {String(i+1).padStart(2,'0')} · {text}</button>)}</div>
  </nav>;
}
export function Sedation({lang}:{lang:'es'|'pt'}) {
  const content=lang==='pt'?pt:es;
  const tr=(es:string,pt:string)=>lang==='pt'?pt:es;
  return <section lang={lang} className="clinical-flow">
    <div className="flow-node start"><h3>{tr('Sedación para procedimientos','Sedação para procedimentos')}</h3>{tr('Valorar vía aérea, aspiración, profundidad prevista, edad y reserva cardiorrespiratoria.','Avaliar via aérea, aspiração, profundidade prevista, idade e reserva cardiorrespiratória.')}</div>
    <h2 className="decision-question">{tr('¿Hay personal, vigilancia y material de rescate adecuados?','Há equipa, monitorização e material de resgate adequados?')}</h2>
    <div className="flow-fork">
      <div className="flow-node route-0"><h3>{tr('Sí → preparar','Sim → preparar')}</h3>{tr('Definir funciones y comprobar monitorización, oxígeno, aspiración y ventilación antes de seleccionar el fármaco.','Definir funções e verificar monitorização, oxigénio, aspiração e ventilação antes de selecionar o fármaco.')}</div>
      <div className="flow-node route-1"><h3>{tr('No o incierto → pedir apoyo','Não ou incerto → pedir apoio')}</h3>{tr('Resolver las carencias y reevaluar el riesgo con el equipo responsable.','Resolver as lacunas e reavaliar o risco com a equipa responsável.')}</div>
    </div>
    <div className="flow-node join">{tr('Vigilar ventilación y vía aérea → rescate si hay deterioro → documentar recuperación y destino.','Vigiar ventilação e via aérea → resgate se houver deterioração → documentar recuperação e destino.')}</div>
    <p className="mt-4 rounded-lg bg-amber-50 p-3 font-bold text-amber-950">{lang==='pt'?'Tradução para estudo. Validação médica pendente.':'Traducción para estudio. Validación médica pendiente.'}</p>
    <StudyMap lang={lang} items={content.map(x=>x[0])}/>
    {content.map(([title,body],i)=><article key={title} tabIndex={-1} id={'study-'+i}
      className={'mb-4 scroll-mt-24 break-inside-avoid border-s-4 p-4 '+(i===5?'border-red-600 bg-red-50':'border-sky-700 bg-slate-50')}>
      <h2 className="text-lg font-bold">{i+1}. {title}</h2>
      {body.split('\n').map((line,j)=><p key={j} className={j?'mt-2 border-t border-slate-300 pt-2':'mt-2'}>{line}</p>)}
    </article>)}
    <a className="underline" href="https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf" target="_blank" rel="noreferrer">{lang==='es'?'Guía de sedación para procedimientos':'Guia de sedação para procedimentos'} · RCEM 2022 (EN)</a>
  </section>;
}
