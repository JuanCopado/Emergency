import type {TreatmentLine} from './actionReview';
import {checkPotassium} from '../clinical-guides/potassiumCheck';
import type {Sample} from './guidePotassium';

export type Choice={
  id:string;
  label:string;
  confirm:string;
  detail:string;
  source?:string;
  line?:Omit<TreatmentLine,'id'|'sources'>;
};
export type Selection={trandateAirway?:string;trandateCardiac?:string;moderate?:boolean;listeria?:boolean;ampBase?:string;ampDaily?:string;ampCount?:string;resistance?:boolean;kDiluent?:string;kVolume?:string;kAmount?:string;kConcentration?:string;kRate?:string;kDaily?:string;adjunct?:string;regimen?:string;reviewedRegimen?:string;prophylaxis?:boolean;kclProduct?:string;kclRenal?:string;kclDiuresis?:string;kclReviewedProduct?:string;braunReview?:string;focus?:string;focusConfirmed?:boolean;option?:string;confirmed?:boolean;pleuralConfirmation?:string;side?:string;site?:string;device?:string;considered?:Record<string,string>};

const bridge:Choice={
  id:'volume',label:'Expansión limitada como puente',source:'9525d2f8dec99e',
  confirm:'He confirmado hipotensión con hipovolemia, sin congestión pulmonar, mientras se prepara el drenaje.',
  detail:'Reevaluar perfusión y congestión tras cada aporte. Evitar sobrecarga, diuréticos y nitratos. El soporte no sustituye ni retrasa el drenaje. La cifra de 250 mL es un ejemplo local sin respaldo de guía localizado.',
  line:{name:'Cristaloide isotónico',dose:'250 mL',route:'IV',timing:'Un aporte como puente, sin repetición automática.',
    administration:'Verificar la solución isotónica y el acceso. Reevaluar de inmediato PA, perfusión y congestión. La cifra de 250 mL es un ejemplo local sin respaldo de guía localizado.',
    condition:'Solo en hipotensión con hipovolemia sin congestión. Interrumpir ante deterioro. La cifra de 250 mL es un ejemplo local sin respaldo de guía localizado.'},
};
const bacterial:Choice[]=[
  {id:'steroid',label:'Adyuvante en sospecha bacteriana',
    confirm:'He confirmado indicación según protocolo, momento de la primera dosis antibiótica y ausencia de contraindicaciones.',
    detail:'Considerar dexametasona antes o junto al primer antibiótico sin retrasarlo. Reevaluar al identificar el agente. Confirmar pauta y duración por separado según protocolo y evolución.'},
  {id:'mixed',label:'Posible encefalitis concomitante',
    confirm:'He comprobado la indicación de cobertura antiviral simultánea, las alergias, la hidratación y la función renal.',
    source:'c4a25c83a19d11',
    detail:'Asociar aciclovir IV ante sospecha de encefalitis mientras se investiga la etiología. No sustituye al antibiótico. Revisar función renal, diuresis y neurotoxicidad.'},
];
// Shock phenotype and cardiogenic-shock references. These are references, never
// preselected orders: they carry no dose, concentration, rate or volume line. The
// numeric vasoactive examples of the canon are draft, without clinical review and stay in their own
// infusion module, which is the single source; the calculator is only a calculation tool.
const shockAliquots:Choice={
  id:'aliquots',label:'Líquido en alícuotas pequeñas con reevaluación dinámica',
  confirm:'He valorado probable respuesta a volumen y descartado congestión, y la hemorragia no es la causa dominante. Reevaluaré de forma dinámica tras cada alícuota.',
  detail:'Dar líquido solo si es probable que responda y no hay congestión. Con fenotipo incierto, usar alícuotas pequeñas y reevaluar tras cada una de forma dinámica (por ejemplo, elevación pasiva de las piernas con cambio del volumen sistólico, si es factible). Detener ante congestión o ausencia de respuesta. Sin volumen, tipo de solución ni ritmo seleccionados en esta propuesta. No es tratamiento de la hemorragia.'};
const shockBlood:Choice={
  id:'blood-pathway',label:'Vía de hemoderivados y control del foco',
  confirm:'He confirmado sospecha de hemorragia y activado con el equipo responsable la vía de hemoderivados y el control del foco.',
  detail:'La hemorragia sigue la vía de hemoderivados y control del foco, no cristaloide repetido. Si el contexto es traumático, seguir la guía de traumatismo y hemorragia grave. Si hay una causa relacionada con el embarazo, seguir la guía obstétrica. Sin componentes, relación ni volúmenes seleccionados en esta propuesta.'};
const csVolume:Choice={
  id:'volume-test',label:'Prueba de volumen pequeña con reevaluación inmediata',source:'c7afbb59e77492',
  confirm:'He valorado como plausible una hipovolemia verdadera o un shock derecho dependiente de precarga y no hay congestión pulmonar ni venosa que lo desaconseje. Reevaluaré de inmediato pulmón, congestión venosa y perfusión.',
  detail:'Sin bolos grandes automáticos. Solo si es plausible una hipovolemia verdadera o un shock derecho dependiente de precarga, una prueba de volumen pequeña con reevaluación inmediata de pulmón, congestión venosa y perfusión. Detener si empeora la congestión o no mejora la perfusión. Sin volumen, tipo de solución ni ritmo seleccionados en esta propuesta.'};
const renal='He comprobado función renal, diuresis, magnesio, ECG, producto, protocolo y ausencia de contraindicaciones. He excluido oliguria y necesidad de ajuste renal para esta pauta.';
const options:Record<string,Choice[]>={
  'hyper-ecg':[
    {id:'gluconate',label:'Gluconato de calcio · fuera de parada y periparada',
      confirm:'He confirmado toxicidad ECG fuera de parada y periparada, sal, concentración, vía permeable y monitorización.',
      detail:'No intercambiar sales. Repetir ECG y decidir con el equipo si persiste la toxicidad. Continuar redistribución y eliminación.',
      line:{name:'Gluconato de calcio',dose:'30 mL al 10 %',route:'IV',timing:'En 10 minutos. Repetición solo tras reevaluación.',
        administration:'Usar una vena de buen calibre, vigilar extravasación y ritmo. Verificar compatibilidad de la vía.',
        condition:'Toxicidad eléctrica fuera de reanimación. La protección cardiaca no reduce el potasio.'}},
    {id:'chloride',label:'Cloruro de calcio · periparada con pulso',
      confirm:'He confirmado periparada con pulso, sal y concentración, acceso seguro y monitorización continua.',
      detail:'Revisar ECG y respuesta antes de repetir. La parada requiere su propio protocolo. No extrapolar esta velocidad a RCP.',
      line:{name:'Cloruro de calcio',dose:'10 mL al 10 %',route:'IV',timing:'En 5 minutos en periparada.',
        administration:'Preferir vía central ya disponible. Si es periférica, vena de gran calibre y vigilancia de extravasación. Separar de bicarbonato y fosfato.',
        condition:'Solo periparada con pulso y toxicidad eléctrica. No intercambiar volúmenes con gluconato.'}},
  ],
  'hyper-severe':[
    {id:'shift',label:'Insulina y glucosa · perfusión hospitalaria',
      confirm:'He verificado glucemia previa, concentración y volumen de glucosa, acceso, doble control de insulina y vigilancia de hipoglucemia.',
      detail:'Si glucemia previa inferior a 7 mmol/L (<126 mg/dL), revisar la segunda fase profiláctica UKKA de glucosa al 10 % a 50 mL/h durante 5 h. No se activa automáticamente. Valorar salbutamol nebulizado solo como complemento, sin selección automática.',
      line:{name:'Insulina soluble con glucosa',dose:'10 unidades de insulina soluble y 25 g de glucosa',route:'IV',
        timing:'Perfusión hospitalaria en 15–30 minutos. Sin repetición automática.',
        administration:'Verificar una sola presentación equivalente de glucosa, 250 mL al 10 %, 125 mL al 20 % o 50 mL al 50 %. Comprobar acceso y preparación local. No trasladar aquí el tiempo de inyección del apéndice 4b.',
        condition:'Hiperpotasemia grave. Mantener vigilancia de glucemia y rebote. No sustituye la eliminación de potasio.'}},
  ],
  'hypo-oral':[
    {id:'oral-mild',label:'Reposición oral · leve',confirm:renal,
      detail:'Confirmar tolerancia y absorción oral. Corregir pérdidas y déficit de magnesio. Reevaluar antes de repetir.',
      line:{name:'Potasio oral',dose:'24 mmol de potasio',route:'Oral',timing:'Hasta 2–3 veces al día según controles.',
        administration:'Con o después de la comida. Verificar contenido en mmol del producto y tolerancia digestiva.',
        condition:'Déficit leve sin indicación IV. Reevaluar si deterioro renal o disminuye la diuresis.'}},
    {id:'oral-moderate',label:'Reposición oral · moderada',confirm:renal,
      detail:'Confirmar tolerancia, pérdidas, síntomas y necesidad de vigilancia hospitalaria antes de repetir.',
      line:{name:'Potasio oral',dose:'24–36 mmol de potasio',route:'Oral',timing:'Hasta 3–4 veces al día según controles.',
        administration:'Con o después de la comida. Verificar formulación y tolerancia digestiva.',
        condition:'Déficit moderado sin criterios de reposición urgente. Revisar ajuste renal.'}},
  ],
  'hypo-iv':[
    {id:'pump',label:'Reposición hospitalaria con bomba',confirm:renal,
      detail:'Solución diluida lista para usar sin glucosa si es posible. Por vía periférica no superar 40 mmol/L. Velocidad habitual monitorizada de 10 mmol/h. Techo general de 20 mmol/h con bomba, sujeto al límite inferior de cada ficha. Esta simulación solo admite hasta 10 mmol/h. Comprobar cantidad total en mmol, concentración final, vía y bomba. La concentración no determina la dosis. No generar volumen ni velocidad en mL/h.'},
  ],
  'organ-injury':[
    {id:'general',label:'Sin síndrome con objetivo propio',
      confirm:'He descartado gestación, ictus y cuadros con objetivo o ventana específicos. He fijado límites de perfusión.',
      detail:'Limitar el descenso de PAS al 25 % en la primera hora. Solo si permanece estable, objetivo inferior a 160/100 mmHg en las siguientes 2–6 horas. No aplicar el porcentaje a la PAM.'},
    {id:'aorta',label:'Síndrome aórtico agudo',confirm:'He confirmado el circuito aórtico y revisado la seguridad del betabloqueo.',
      detail:'Controlar primero el impulso aórtico con el equipo experto. En disección y con perfusión preservada, contrastar objetivos de PAS <120 mmHg y FC <60 lpm (ESC, emergencias hipertensivas). Reducción inmediata de PAS, en ≤20 min según la guía brasileña de 2020. No generalizar a otros síndromes ni atribuir estos plazos a AHA/ACC. Valorar esmolol o labetalol si son seguros. Solo después valorar vasodilatación adicional y activar cirugía según anatomía.'},
    {id:'pulmonary',label:'Edema pulmonar hipertensivo o isquemia coronaria seleccionada',
      confirm:'He descartado hipotensión, dependencia de precarga, infarto de ventrículo derecho, estenosis crítica e inhibidores recientes de PDE5.',
      detail:'En edema pulmonar cardiogénico hipertensivo, objetivo de PAS <140 mmHg si la perfusión lo permite. Evitar betabloqueantes en edema pulmonar agudo. Valorar nitrato IV diluido titulable según protocolo. Contraindicado con inhibidores de PDE5. Monitorizar presión, síntomas, perfusión y respuesta respiratoria. Suspender ante hipotensión.'},
    {id:'neuro',label:'Objetivo neurológico específico',confirm:'He confirmado diagnóstico neurológico, reperfusión prevista, objetivo y límites propios del circuito.',
      detail:'Diferenciar hemorragia intracerebral, ictus isquémico y encefalopatía. Acordar agente titulable y objetivo con neurología o neurocríticos. Evitar nitroprusiato en hemorragia intracerebral por riesgo de elevar la presión intracraneal. Reevaluar exploración y perfusión antes de cada ajuste. No sustituir nicardipino por nimodipino.'},
  ],
  'no-injury':[{id:'follow',label:'Seguimiento tras reevaluación',confirm:'He verificado estabilidad, ausencia de lesión aguda y acceso a seguimiento.',
    detail:'Revisar tratamiento oral y adherencia. Acordar control de PA y reevaluación. Indicar retorno urgente por dolor torácico, disnea o síntomas neurológicos.'}],
  'bacterial-lp':bacterial,'bacterial-defer':bacterial,
  hsv:[{id:'renal',label:'Vigilancia del antiviral IV',source:'df183fdac2172b',
    confirm:'He revisado aclaramiento renal, diálisis, peso aplicable, alergia a aciclovir o valaciclovir, litio y nefrotóxicos.',
    detail:'Referencia española de seguridad. Verificar ficha y producto locales antes de aplicar. Asegurar hidratación, evitar bolo IV y revisar preparación con farmacia. Controlar diuresis, función renal y cambios neurológicos. Conciliar pauta y duración con infecciosas.'}],
  peptic:[
    {id:'ppi-continuous',label:'IBP continuo tras hemostasia ulcerosa de alto riesgo',
      confirm:'He confirmado hemostasia, estigmas de alto riesgo y viabilidad de la perfusión continua según protocolo.',
      detail:'IBP continuo tras hemostasia. Verificar compatibilidad, estabilidad y recambio de la preparación con farmacia. Vigilar resangrado y planificar control de H. pylori.'},
    {id:'ppi-intermittent',label:'IBP intermitente tras hemostasia ulcerosa de alto riesgo',
      confirm:'He confirmado hemostasia, estigmas de alto riesgo y una pauta intermitente respaldada por el protocolo.',
      detail:'IBP intermitente tras hemostasia. Verificar vía e intervalos con digestivo según protocolo. Vigilar resangrado y planificar control de H. pylori.'},
    {id:'rescue',label:'Resangrado tras hemostasia',confirm:'He confirmado recidiva y activado reevaluación especializada.',
      detail:'Nueva hemostasia endoscópica. Valorar clip de rescate y, si fracasa, embolización. Cirugía si no es posible o resulta ineficaz.'}],
  variceal:[
    ...([['terlipressin','Terlipresina'],['octreotide','Octreótido'],['somatostatin','Somatostatina']] as const).map(([id,drug])=>({
      id,
      label:drug+' ante sospecha varicosa',
      confirm:'He revisado indicación, contraindicaciones y protocolo local para '+drug.toLowerCase()+'.',
      detail:drug+' como vasoactivo ante sospecha varicosa. Verificar pauta local y duración con hepatología.'+
        (drug==='Terlipresina'?' Vigilar sodio.':''),
    })),
    {id:'esophageal',label:'Origen esofágico confirmado',confirm:'He comprobado localización esofágica y disponibilidad de endoscopia terapéutica.',
      detail:'Coordinar ligadura endoscópica y estratificar indicación de TIPS precoz. Tras el control, valorar profilaxis secundaria con hepatología.'},
    {id:'gastric',label:'Origen gástrico confirmado',confirm:'He confirmado la anatomía de las varices gástricas y la vía de derivación.',
      detail:'Coordinar obliteración o técnica endoscópica especializada y tratamiento vascular definitivo según anatomía. No aplicar ligadura esofágica por defecto.'}],
  percutaneous:[bridge],surgical:[bridge],
  hypovolemic:[shockBlood,shockAliquots],
  distributive:[shockAliquots],
  mixed:[shockAliquots],
  'cs-hypotension':[
    {id:'norepinephrine',label:'Noradrenalina como primer inopresor · referencia sin pauta',source:'bfd0b6b2c71ce2',
      confirm:'He confirmado hipotensión que amenaza la perfusión mientras se trata la causa. Producto, concentración, vía y límites se fijan con el protocolo local. Esta propuesta no calcula la pauta.',
      detail:'Con hipotensión que amenaza la perfusión, la noradrenalina es un primer inopresor razonable mientras se trata la causa. Titular a un objetivo individualizado de presión y perfusión, con registro de ritmo, perfusión de las extremidades, diuresis y lactato. Sin dosis, concentración ni velocidad en esta propuesta. Dosis, rango de inicio, preparación, concentración y velocidad: fuente única en vasoactive-inotrope-infusions, cuyas pautas siguen pendientes de revisión clínica y sujetas a producto y protocolo local. La calculadora de perfusiones solo es una herramienta de cálculo.'},
    csVolume],
  'cs-low-output':[
    {id:'inotrope',label:'Inotrópico selectivo por bajo gasto · referencia sin pauta',source:'214315df20135c',
      confirm:'He confirmado hipoperfusión persistente por bajo gasto y he corregido antes la presión, el ritmo, la precarga y la causa reversible. He revisado taquiarritmia, isquemia e hipotensión.',
      detail:'Añadir un inotrópico solo ante hipoperfusión persistente por bajo gasto, tras corregir presión, ritmo, precarga y causa reversible. Titular según perfusión y gasto cardiaco. Detener o reducir ante taquiarritmia, isquemia o hipotensión que empeora. La milrinona no sustituye por defecto a otro inotrópico en hipotensión o insuficiencia renal. Sin dosis, concentración ni velocidad en esta propuesta. Dosis, rango de inicio, preparación, concentración y velocidad: fuente única en vasoactive-inotrope-infusions, cuyas pautas siguen pendientes de revisión clínica y sujetas a producto y protocolo local. La calculadora de perfusiones solo es una herramienta de cálculo.'},
    csVolume],
};

export const isVaricealFocus=(id:string)=>id==='esophageal'||id==='gastric';

export const guideChoices=(branch:string):readonly Choice[]=>Object.hasOwn(options,branch)?options[branch]!:[];

export function choiceIssue(option:Choice,sample?:Sample){
  if(!['gluconate','chloride','shift','pump','oral-mild','oral-moderate'].includes(option.id))return '';
  if(!sample?.date||!sample.time||!sample.origin||!sample.value)
    return 'La opción requiere una muestra revisada con origen, fecha y hora.';
  const result=checkPotassium({population:'adult',value:sample.value,lower:sample.lower,upper:sample.upper,
    doubtful:false,unit:sample.unit==='mmol/L'||sample.unit==='mEq/L'?sample.unit:'other'});
  if(option.id.startsWith('oral-')&&(result.kind!=='hypo'||option.id!=='oral-'+result.severity))
    return 'La intensidad seleccionada no concuerda con la muestra.';
  return '';
}
