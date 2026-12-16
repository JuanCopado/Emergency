import {isAllergyStatusUncertainty,isStrictGeneralAllergyNegation} from '../clinical-note/allergyStatus';
import {classesOf} from '../clinical-note/integration/drugClasses';
import {products} from './guideProductData';
import {mixedBoundaryTerms} from './sncB';
import {guideChoices,type Choice,type Selection} from './guideInterventions';
import type {EpisodePlanFacts} from './episodePlanFacts';
import type {Sample} from './guidePotassium';

type Regimen={
  id:string; branches:string[]; option?:string; product?:string;
  label:string; source:string; extra?:string; trandate?:boolean; detail:string; check:string;
  line?:Choice['line']; eligible?:(facts:EpisodePlanFacts,sample?:Sample)=>boolean;
};
// Comparative references only. Never add these to a selected profile, order or episode document.
export const cnsComparison={
  ampicillin:'OMS · ampicilina 2 g IV cada 4 horas en adultos. Referencia internacional si se confirma por separado riesgo de Listeria y son admisibles los betalactámicos. No trasladar este intervalo a Noridem 91126 ni seleccionar por edad.',
  vancomycin:'Vancomicina Normon · ficha general adulta, no específica de meningitis. 15–20 mg/kg IV cada 8–12 h, máximo 2 g/dosis. Con ClCr 20–49 mL/min se puede considerar cada 24 h. Con ClCr <20 mL/min o terapia renal sustitutiva, individualizar por niveles, función residual y modalidad. Consultar con infecciosas y farmacia. Sin pauta individual.',
};
export const oralContinuation='España · solo consulta tras completar la prevención IV del resangrado ulceroso. Esomeprazol Normon 40 mg oral una vez al día durante 4 semanas según ficha 81798. No es la pauta intermitente inicial. Confirmar tolerancia oral, revisar interacciones y no triturar los gránulos. No aplicar esta pauta de 40 mg en insuficiencia hepática grave (máximo de ficha 20 mg), hipersensibilidad a benzimidazoles o uso concomitante de nelfinavir.';
const [lab]=products['hypertensive-emergencies'];
const [cef,acic]=products['cns-infection'];
const shift=guideChoices('hyper-severe').find(c=>c.id==='shift')!;
const bacterial=['bacterial-lp','bacterial-defer'];
const numeric=(s?:string)=>s&&/^\d+(?:[.,]\d+)?$/u.test(s)?Number(s.replace(',','.')):NaN;
// Manual review only. A missing history or an unrecorded heart rate cannot establish eligibility.
export const trandateChecks=[
  ['trandateAirway','Asma, EPOC, antecedente de obstrucción respiratoria o broncoespasmo'],
  ['trandateCardiac','Tras revisar FC, PA, perfusión y ECG, bloqueo AV de segundo o tercer grado, bradicardia grave, shock cardiogénico o hipotensión grave prolongada'],
] as const;
export function trandateIssue(s:Selection,allergies:string){
  // The generic medication review only sees the part of the label before «·».
  if(/(?:^|[^\p{L}])(?:trandate|labetalol)(?!\p{L})/iu.test(allergies.normalize('NFKC')))
    return 'Conciliar la alergia a labetalol o Trandate antes de proponer esta modalidad.';
  if(trandateChecks.some(([field])=>s[field]==='present'))return 'Contraindicación de Trandate registrada. Retirar la modalidad y revisar otra alternativa.';
  return trandateChecks.every(([field])=>s[field]==='excluded')?'':'Revisar las exclusiones respiratorias y cardiovasculares de Trandate por separado.';
}
const labetalol={
  trandate:true,
  branches:['organ-injury'],option:'general',source:'4907177b90618c',
  check:'He descartado por separado las exclusiones respiratorias y cardiovasculares. He confirmado la presentación española, el objetivo individual, el límite de descenso y el registro de dosis previas. He excluido infarto, bajo gasto, insuficiencia cardiaca y las contraindicaciones descritas.',
  detail:[lab.indication,lab.limits,lab.monitor,'Interrumpir si se alcanza el objetivo o hay signos de hipoperfusión, bloqueo, bradicardia, broncoespasmo o hipotensión. No combinar modalidades.'].join(' '),
};
const trandateBolus={name:lab.name,dose:'50 mg',route:'IV',timing:'En al menos 1 minuto. Reevaluar antes de cada repetición a intervalos de 5 minutos.',
  administration:'Solución de 5 mg/mL. Máximo acumulado 200 mg por esta modalidad.'};
const impulse='Control del impulso con objetivos de FC y PA del protocolo aórtico. No combinar con esmolol. Nicardipino solo si persiste la hipertensión tras controlar el impulso.';
const cefSafety=[cef.contra,cef.limits,cef.monitor].join(' ');
// These precautions also apply to preparation alone. Never imply a technique was selected.
export const preparationSafety={
  percutaneous:{regimen:'echo-drain',title:'Seguridad si se realiza el drenaje',source:'90df8c7d5c8ad8',
    detail:'Drenar lentamente por etapas hasta aliviar el compromiso, habitualmente <500 mL inicialmente si es posible (ESC 2025 §6.3.2.1). En esta simulación, no superar 1 L (1000 mL) al inicio ni tomar ese límite como objetivo. No hay volumen seguro garantizado. Se ha comunicado síndrome de descompresión pericárdica (PDS) incluso con 450 mL (PMID 25178691). Ante disnea aguda, edema pulmonar o hipotensión posdrenaje, detener la evacuación, dar soporte hemodinámico, oxígeno si hipoxemia y realizar ecocardiografía urgente para descartar complicaciones. La ESC 2025 describe retirada con débito inferior a 30 mL/24 h. Revisar con cardiología según evolución y ecografía, sin retirada automática.'},
  catheter:{regimen:'catheter-rescue',title:'Rescate previsto si falla el catéter',source:'b8157262f7b2f1',
    detail:'Si persiste el compromiso, revisar acodamiento, longitud y posición sin demorar rescate experto. Completar drenaje definitivo.'},
  open:{regimen:'open-drain',title:'Rescate previsto tras toracostomía',source:'b8157262f7b2f1',
    detail:'Ante deterioro o recidiva, revisar desplazamiento, fuga, obstrucción o sangrado y activar rescate torácico.'},
};

const profiles:Regimen[]=[
  ...['gluconate','chloride'].map(option=>({
    id:'shift-'+option,option,branches:['hyper-ecg'],label:'Redistribución tras protección cardíaca · K ≥ 6,0 mmol/L según contexto',
    source:'b7f77d8a0d0075',detail:shift.detail,check:shift.confirm+' He confirmado el contexto fuera de parada y el plan de eliminación.',
    line:{...shift.line!,condition:'Hiperpotasemia grave o moderada con indicación contextual confirmada. Vigilar glucemia y rebote. No sustituye la eliminación.'},
    eligible:(_:EpisodePlanFacts,s?:Sample)=>numeric(s?.value)>=6,
  })),
  {id:'braun-peripheral',branches:['hypo-iv'],option:'pump',product:'es-60354',source:'ea5f6a90441f24',
    label:'Braun 60354 · comprobación de la reposición periférica',
    detail:'Concentrado 2 mEq/mL. Diluir, homogeneizar y verificar con bomba. Nunca directo. Límites de ficha adulta de 50 mmol/L, 15 mmol/h y 150 mmol/día. En esta vía mantener el límite más restrictivo de 40 mmol/L y revisar el ritmo habitual de 10 mmol/h. No confundir máximos con objetivos.',
    check:'He cotejado con farmacia la suma diaria de aportes, dilución periférica, ritmo y bomba. Revisión inmediata ante oliguria, cambios ECG o deterioro renal.'},
  {id:'meinsol-peripheral',branches:['hypo-iv'],option:'pump',product:'es-61371',source:'00d164a1b9652e',
    label:'Meinsol 61371 · comprobación de la reposición periférica',
    detail:'Concentrado 2 mEq/mL. Diluir y mezclar antes de conectar la bomba. Nunca directo. Hasta 40 mEq/L en esta propuesta periférica. Ritmo habitual 10 mEq/h, máximo 20 mEq/h y 150 mEq/día. Hiperpotasemia contraindicada (§4.3). Si cambia la función renal, suspender la validación y revisar reducción individual y diuresis.',
    check:'He verificado pauta sin ajuste, aportes acumulados, dilución, ritmo, bomba y vigilancia renal y ECG. No aplicar excepciones de concentración.'},
  {...labetalol,id:'trandate-bolus',label:'España · '+lab.name+' · bolos',
    line:{...trandateBolus,condition:labetalol.check}},
  {...labetalol,id:'trandate-infusion',label:'España · '+lab.name+' · perfusión para otras causas',
    line:{name:lab.name,dose:'Aproximadamente 2 mg/min',route:'IV',timing:'Hasta respuesta. Interrumpir entonces y reevaluar.',
      administration:'Preparar 1 mg/mL en glucosa al 5 %. Confirmar límite individual y bomba. No aplicar al posinfarto.',condition:labetalol.check}},
  {id:'aorta-labetalol',trandate:true,option:'aorta',branches:['organ-injury'],label:'Control inicial · España · Trandate IV',
    source:'4907177b90618c',detail:labetalol.detail+' '+impulse,
    check:labetalol.check+' He confirmado objetivos de FC y PA del protocolo aórtico y descartado esmolol concomitante.',
    line:{...trandateBolus,condition:impulse}},
  {id:'aorta-esmolol',option:'aorta',branches:['organ-injury'],label:'Control inicial · esmolol · conciliación de presentación',
    source:'46fb0277f37188',detail:'España · AEMPS 72608 §4.3. Excluir hipersensibilidad, bradicardia sinusal <50 lpm, disfunción sinusal, trastorno AV grave sin marcapasos o bloqueo AV de segundo o tercer grado, shock cardiogénico, hipotensión grave, insuficiencia cardiaca descompensada, verapamilo IV concomitante o en las 48 h previas, feocromocitoma sin tratar, hipertensión pulmonar, crisis asmática aguda y acidosis metabólica. Brevibloc 10 mg/mL no corresponde a la preparación de referencia de 20 mg/mL. Su ficha no recoge una pauta específica para disección. No trasladar la velocidad de otra formulación. Verificar protocolo con el equipo aórtico y farmacia. Monitorizar ECG y PA y detener titulación ante hipotensión o bradicardia.',
    check:'He revisado la necesidad de control del impulso y la seguridad del betabloqueo. Pendiente validar indicación, producto y titulación. Sin orden de esmolol.'},
  ...(['aorta','neuro'] as const).map(option=>({
    id:'vasonase-'+option,option,branches:['organ-injury'],source:'60d6ffca1461da',
    label:'España · Vasonase 1 mg/mL · '+(option==='aorta'?'disección tras control del impulso':'encefalopatía hipertensiva · consulta sin dosis'),
    eligible:(e:EpisodePlanFacts)=>numeric(e.values.age)<65,
    check:(option==='aorta'?'He confirmado disección y presión persistente por encima del objetivo tras control del impulso con betabloqueante. Mantener el control de frecuencia.':'He confirmado encefalopatía hipertensiva, sin aplicar esta pauta a un ictus.')+
      ' He comprobado objetivo específico, sin insuficiencia renal o hepática, estenosis aórtica grave, hipertensión compensatoria, angina inestable, infarto en los últimos 8 días ni hipersensibilidad.',
    detail:'Hospital con vigilancia continua. Comprobar interacciones CYP3A4. Revisar presión y frecuencia al menos cada 5 minutos durante la perfusión y continuar hasta estabilización, al menos 12 horas tras finalizar. Ante hipotensión o taquicardia refleja reevaluar de inmediato y valorar reducir a la mitad o suspender.',
    // A neurological target requires its own pathway. Do not project a general dose.
    line:option==='neuro'?undefined:{name:'Nicardipino · Vasonase',dose:'3–5 mg/h durante 15 minutos',route:'IV',
      timing:'Si es preciso subir, escalones de 0,5 o 1 mg/h cada 15 minutos. Máximo 15 mg/h. Al objetivo reducir progresivamente, habitualmente a 2–4 mg/h.',
      administration:'Perfusión continua con bomba, nunca en bolo. En vía no central diluir a 0,1–0,2 mg/mL con solución compatible.',
      condition:'Solo pauta general de adulto menor de 65 años sin necesidad de ajuste. Vigilar transición a tratamiento oral.'},
  })),
  {id:'fuerte-pulmonary',option:'pulmonary',branches:['organ-injury'],source:'7b5474d581e05f',
    label:'España · Solinitrina Fuerte 5 mg/mL · edema pulmonar por insuficiencia ventricular izquierda aguda',
    check:'He confirmado edema pulmonar hipertensivo con perfusión conservada. He excluido shock, hipovolemia, taponamiento, anemia grave, hipertensión intracraneal o intraocular, obstrucción, alergia, PDE5, riociguat y necesidad de ajuste hepático o renal.',
    detail:'España · AEMPS 57127. Monitorización clínica y hemodinámica continua. Revisar oxigenación, presión y perfusión antes de ajustar. Interrumpir ante hipotensión o deterioro. Evitar PAS inferior a 90 mmHg. No extrapolar a la pauta quirúrgica o de angina.',
    line:{name:'Nitroglicerina · Solinitrina Fuerte',dose:'1 mg en perfusión durante 3 minutos',route:'IV',
      timing:'Después perfusión continua de 2–8 mg/h durante 1–2 días solo si la presión lo permite. Revisar respuesta.',
      administration:'Nunca bolo ni inyección directa. Preparar 50 mg en volumen final de 500 mL de glucosa al 5 % o NaCl al 0,9 % (100 microgramos/mL). Evitar PVC.',
      condition:'Insuficiencia ventricular izquierda aguda con edema pulmonar. Confirmar tolerancia y pauta concreta bajo vigilancia.'}},
  {id:'normon-meningitis',branches:bacterial,source:'e1baa425d5e771',extra:'0e8b5a9b94b387',label:'España · '+cef.name+' · cobertura empírica de base',
    detail:cefSafety+' Revisar por separado la cobertura de Listeria y neumococo resistente. No constituye por sí sola el esquema completo.',
    eligible:e=>numeric(e.values.weight)>=50&&numeric(e.values.crcl)>=10,
    check:'He confirmado peso actual ≥50 kg y ClCr ≥10 mL/min en la historia, sin diálisis, hipersensibilidad ni conflicto con calcio. He conciliado riesgo de Listeria, resistencias y cobertura adicional con el protocolo.',
    line:{name:cef.name,dose:'2 g',route:'IV',timing:'Cada 12 horas, máximo 4 g/día.',administration:cef.preparation,condition:'Adulto sin contraindicación. Revisar microbiología y cobertura adicional de inmediato.'}},
  {id:'severe-allergy',branches:bacterial,source:'a834fa234876c2',label:'Alergia grave · consulta inmediata con infecciosas',
    detail:'NICE NG240 §1.6.16. Valorar cloranfenicol con el especialista y, ante riesgo de Listeria, la combinación con cotrimoxazol. Revisar alergias, interacciones, función renal y hemograma. Sin pauta validada en esta propuesta.',
    check:'He confirmado alergia grave y activación del circuito especializado, sin seleccionar un betalactámico.'},
  ...([
    ['normal','Función renal normal confirmada',8,50,Infinity],
    ['intermediate','ClCr mayor de 25 y hasta 50 mL/min',12,25,50],
    ['low','ClCr mayor de 10 y menor de 25 mL/min',24,10,25],
    ['very-low','ClCr de 0 a menos de 10 mL/min',24,-1,10],
  ] as const).map(([id,band,h,min,max])=>({
    id:'hikma-'+id,branches:['hsv'],option:'renal',label:'España · '+acic.name+' · '+band,source:'df183fdac2172b',
    detail:acic.limits+' '+acic.monitor,check:'He confirmado '+band+', peso de dosificación, hidratación, ausencia de diálisis y de contraindicaciones. No uso filtrado indexado.',
    eligible:(e:EpisodePlanFacts)=>{
      const cl=numeric(e.values.crcl);
      return numeric(e.values.weight)>0&&cl>min&&(max===50?cl<=max:cl<max);
    },
    line:{name:acic.name,dose:id==='very-low'?'5 mg/kg':'10 mg/kg',route:'IV',timing:'Cada '+h+' horas.',administration:acic.preparation,condition:band+'. Sin cálculo automático. Reevaluar si cambia la función renal.'},
  })),
  {id:'hikma-dialysis',branches:['hsv'],option:'renal',label:'España · '+acic.name+' · hemodiálisis intermitente',source:'df183fdac2172b',
    detail:acic.limits+' '+acic.monitor,eligible:e=>numeric(e.values.weight)>0,
    check:'He confirmado hemodiálisis intermitente, sesión, horario posterior, peso de dosificación, hidratación y ausencia de contraindicaciones. No extrapolar a otras modalidades.',
    line:{name:acic.name,dose:'5 mg/kg',route:'IV',timing:'Cada 24 horas tras la hemodiálisis.',administration:acic.preparation,condition:'Hemodiálisis confirmada. Conciliar el horario con nefrología.'}},
  {id:'eso-continuous',branches:['peptic'],option:'ppi-continuous',label:'España · Esomeprazol Normon 40 mg · tras endoscopia terapéutica',source:'5532f05be537e4',extra:'516d234b76f6be',
    detail:'Controlar resangrado, revisar interacciones y estabilidad de cada preparación y continuar supresión ácida oral según digestivo.',
    check:'He confirmado hemostasia de úlcera gástrica o duodenal, sin hepatopatía grave, alergia a benzimidazoles ni nelfinavir. He revisado clopidogrel e interacciones.',
    line:{name:'Esomeprazol · Normon',dose:'80 mg en 30 minutos',route:'IV',timing:'Después 8 mg/h durante 71,5 horas. Total 72 horas incluida la carga.',
      administration:'Para 80 mg disolver dos viales de 40 mg en hasta 100 mL de NaCl al 0,9 %. Comprobar recambios con farmacia.',condition:'Solo tras hemostasia endoscópica. No extrapolar a insuficiencia hepática grave.'}},
  ...(['IV','oral'] as const).map(route=>({
    id:'ppi-'+route,branches:['peptic'],option:'ppi-intermittent',source:'upper-gi-bleeding',
    extra:route==='IV'?'5532f05be537e4':'516d234b76f6be',label:'Consulta sin pauta individual · IBP intermitente · '+route,
    detail:'Alternativa de alta dosis por vía '+route+' cada 12 horas en las primeras 72 horas tras hemostasia. Concretar producto, dosis y transición con digestivo. Vigilar recidiva. '+(route==='IV'
      ?'La ficha 76898 de esomeprazol IV respalda carga y perfusión continua. No fraccionar esa pauta en bolos intermitentes.'
      :'La ficha 81798 de esomeprazol oral describe continuación tras prevención IV. No trasladarla a esta fase inicial.'),
    check:'He verificado viabilidad de la vía '+route+' y protocolo de alta dosis. Sin sumar perfusión continua.',
  })),
  ...(['under','middle','over'] as const).map((band,i)=>({
    id:'glypressin-'+band,branches:['variceal'],option:'terlipressin',source:'1e73b967a46832',
    label:'España · Glypressin · acetato de terlipresina · '+['menos de 50 kg','50–70 kg','más de 70 kg'][i],
    check:'He confirmado hemorragia por varices esofagogástricas y peso actual. He descartado cardiopatía isquémica, vasculopatía periférica grave, hiponatremia grave y demás contraindicaciones.',
    eligible:(e:EpisodePlanFacts)=>{
      const w=numeric(e.values.weight);
      return w>0&&(band==='under'?w<50:band==='middle'?w>=50&&w<=70:w>70);
    },
    detail:'Vigilar PA, ECG, QT, oxigenación, isquemia, sodio y balance. Ante reacción adversa reevaluar de inmediato. Si procede continuar, la ficha permite reducir las dosis posteriores a 1 mg IV cada 4 horas. Sin cambio automático. Prevalece el máximo de esta presentación sobre el intervalo general de la guía.',
    line:{name:'Terlipresina acetato · Glypressin',dose:['1 mg','1,5 mg','2 mg'][i]!,route:'IV',timing:'Bolo cada 4 horas. Revisar control de la hemorragia a las 24 horas. Máximo 48 horas.',
      administration:'Comprobar ampolla de 1 mg de acetato y acceso IV. No usar pauta de síndrome hepatorrenal.',condition:'Confirmar peso y tolerancia antes de repetir.'},
  })),
  {id:'sandostatin',branches:['variceal'],option:'octreotide',source:'247b5db5201552',label:'España · Octreótido · Sandostatin 50 microgramos/mL',
    check:'He confirmado sangrado por varices gastroesofágicas en cirrosis, tratamiento específico asociado, tolerancia y seguridad cardiaca y metabólica.',
    detail:'Revisar frecuencia, conducción cardiaca, glucemia y tratamientos hipoglucemiantes. Reevaluar respuesta y duración con hepatología.',
    line:{name:'Octreótido · Sandostatin',dose:'25 microgramos/h',route:'IV',timing:'Perfusión continua durante 5 días.',administration:'Admite dilución en suero salino fisiológico. Verificar bomba.',condition:'Asociado a tratamiento específico de las varices.'}},
  {id:'gp-pharm',branches:['variceal'],option:'somatostatin',source:'e07c9fa27fb87b',label:'España · Somatostatina GP Pharm 3 mg · origen esofágico',
    eligible:e=>numeric(e.values.crcl)>30&&numeric(e.values.weight)>0,
    check:'He confirmado origen esofágico, peso, ClCr superior a 30 mL/min y ausencia de contraindicaciones. He conciliado la carga con el protocolo.',
    detail:'Monitorizar PA durante la carga y controlar glucemia y frecuencia. No aplicar a insuficiencia renal grave.',
    line:{name:'Somatostatina · GP Pharm',dose:'250 microgramos de carga IV en unos 3 minutos',route:'IV',timing:'Inmediatamente después, perfusión continua de 3,5 microgramos/kg/h durante 48–120 horas.',
      administration:'Comprobar reconstitución y bomba para perfusión uniforme sin interrupciones.',condition:'Varices esofágicas. Complementa el control del foco.'}},
  {id:'echo-drain',branches:['percutaneous'],label:'Drenaje ecoguiado · preparación y seguridad',source:'9525d2f8dec99e',extra:preparationSafety.percutaneous.source,
    check:'He confirmado ventana segura, operador experto, material estéril, monitorización y rescate quirúrgico. He descartado causa de resolución quirúrgica inmediata.',
    detail:'1. Preparar ecógrafo con funda estéril, anestesia local, aguja con vaina, jeringa, guía J, dilatador, catéter pigtail y colector. 2. Elegir por eco la ruta segura a la colección y aspirar bajo control. 3. Confirmar posición pericárdica antes de dilatar. Si hay sangre o duda de punción miocárdica, detener el avance y verificar por eco. 4. Pasar guía, controlar posición, dilatar y colocar catéter. Retirar guía, conectar, fijar y registrar débito. 5. Reevaluar perfusión y derrame por eco. Ante arritmia, hemorragia, deterioro o reacumulación activar rescate especializado. '+preparationSafety.percutaneous.detail},
  {id:'surgical-backup',branches:['surgical'],label:'Transferencia a cirugía · contingencia',source:'9525d2f8dec99e',
    check:'He confirmado mecanismo, destino quirúrgico, equipos de traslado y rescate.',
    detail:'Comunicar causa sospechada, eco, perfusión y evolución al equipo quirúrgico. Coordinar traslado monitorizado con soporte de reanimación. Ante deterioro, reevaluación inmediata con cirugía. No extrapolar la vía percutánea de rutina.'},
  {id:'catheter-rescue',branches:['catheter'],label:'Catéter · comprobación y rescate',source:'tension-pneumothorax',extra:preparationSafety.catheter.source,
    check:'He cotejado lado, sitio, longitud útil y calibre con el protocolo y confirmado disponibilidad de drenaje y rescate.',
    detail:'1. Preparar antiséptico, protección estéril, dispositivo verificado y equipo de drenaje. 2. Confirmar referencias anatómicas y descomprimir según protocolo. 3. Comprobar respuesta ventilatoria y circulatoria, fijación y permeabilidad. 4. '+preparationSafety.catheter.detail},
  {id:'open-drain',branches:['open'],label:'Trauma · toracostomía y drenaje',source:'e181f46faf8453',extra:preparationSafety.open.source,
    check:'He confirmado trauma, equipo entrenado, protección, analgesia según contexto, instrumental, tubo, sutura y sistema de drenaje.',
    detail:'1. Preparar campo estéril y confirmar acceso lateral y material según protocolo. 2. Toracostomía abierta por experto seguida de drenaje pleural. 3. Conectar, asegurar con sutura y comprobar permeabilidad y respuesta. 4. '+preparationSafety.open.detail},
];

export const prophylaxis:Regimen={
  id:'cirrhosis-prophylaxis',branches:['variceal'],source:'d258c7d1edb367',extra:'ddcdfa91165291',label:'Profilaxis antibiótica · Baveno VII §6.9',
  check:'He confirmado cirrosis avanzada, contexto de resistencia a quinolonas o profilaxis previa con ellas, política antimicrobiana local, ausencia de alergia relevante y compatibilidad IV.',
  detail:'Revisar necesidad, tolerancia y fin de profilaxis con el equipo según evolución y protocolo local.',
  line:{name:'Ceftriaxona',dose:'1 g',route:'IV',timing:'Cada 24 horas desde el ingreso, hasta 7 días según protocolo.',administration:'Confirmar presentación, dilución y compatibilidad antes de utilizar.',condition:'Solo según epidemiología y protocolo local.'},
};

export function regimens(branch:string,s?:Selection){
  return profiles.filter(p=>p.branches.includes(branch)&&(!s||(
    (!p.option||p.option===s.option)&&(!p.product||p.product===s.kclProduct))));
}
export const moderateCheck='He confirmado K de 6,0 a menos de 6,5 mmol/L con toxicidad ECG e indicación contextual de redistribución según protocolo, tras ponderar el riesgo de hipoglucemia.';
export const isModerate=(s?:Sample)=>numeric(s?.value)>=6&&numeric(s?.value)<6.5;
export function vancomycinReviewIssue(allergies:string){
  const normalizedAllergies=allergies.normalize('NFKC');
  // Split ignorable marks (CGJ/variation selectors) before accent removal erases boundaries.
  const controls=/\p{Cf}|(?=\p{M})\p{Default_Ignorable_Code_Point}/gu;
  const analysis=normalizedAllergies.replace(controls,'');
  const segments=normalizedAllergies.split(controls).map(segment=>
    segment.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase());
  const text=segments.join('');
  // A format control can separate words or occur inside the same name.
  // Retain both boundaries as UTF-16 offsets for the sticky matcher.
  const starts=new Set([0]);
  const ends=new Set<number>();
  let offset=0;
  for(const segment of segments){
    for(const match of segment.matchAll(/[^\p{L}]/gu)){
      ends.add(offset+match.index);
      starts.add(offset+match.index+match[0].length);
    }
    offset+=segment.length;
    ends.add(offset);
    starts.add(offset);
  }
  // A drug/class mention requires reconciliation, not an inferred allergy or cross-reaction.
  // Match before removing combining marks (kana and Devanagari). A suffix or adjacent
  // text need not be separated by whitespace in these histories.
  const localized=/万古霉素|萬古黴素|[糖醣]肽|替考拉宁|替考拉寧|バンコマイシン|グリコペプチド|テイコプラニン|タゴシッド|반코마이신|글리코펩타이드|테이코플라닌|वैनकोमाइसिन|वैंकोमाइसिन|वैनकोमायसिन|ग्लाइकोपेप्टाइड|टेकोप्लानिन|ванкомицин|гликопептид|тейкопланин|таргоцид|فانكوميسين|فانكومايسين|تايكوبلانين|غليكوببتيد|الببتيدات السكرية/iu;
  // Only the existing stems accept free Latin suffixes. Keep exact names bounded.
  const latin=/(?<stem>vanco(?:m[yi])?cin|vankomisin|(?:lipo)?gl(?:uco|ico|yco|iko|yko)pepti[dt]|tei[ck]oplanin|targocid)|(?<vancin>(?:dalba|orita|tela)vancin)|vankomycin|vanco/uy;
  if(localized.test(analysis)||Array.from(starts).some(start=>{
    latin.lastIndex=start;
    const match=latin.exec(text);
    if(!match)return false;
    let end=latin.lastIndex;
    if(ends.has(end))return true;
    if(match.groups?.vancin)return /[ae]/u.test(text.charAt(end))&&ends.has(end+1);
    if(!match.groups?.stem)return false;
    while(/[a-z]/u.test(text.charAt(end))){
      if(ends.has(++end))return true;
    }
    return false;
  }))
    return 'Conciliar el antecedente de glucopéptidos antes de considerar vancomicina.';
  if(!text.trim()||text.split(/[\n;]/u).some(isAllergyStatusUncertainty))
    return 'Aclarar las alergias antes de considerar vancomicina.';
  // F-VAN-03b: owner-approved conservative reconciliation, not an allergy inference.
  // Reuse the canonical whole-line negation contract; an unrecognized negation is held too.
  const unresolved=allergies.split(/[\n;]/u).some(line=>{
    if(isStrictGeneralAllergyNegation(line))return false;
    const normalized=line.normalize('NFKC').replace(/\p{Cf}/gu,'');
    // Known isolated clinical symbols in Latin text are not an unknown script.
    // Keep single unknown CJK letters, Greek words and embedded homoglyphs held.
    // Invisible format controls cannot manufacture a symbol boundary.
    const scriptText=/\p{Script=Latin}/u.test(normalized)?normalized
      .replace(/(?<![\p{L}\p{M}])β(?=[\s\p{Pd}]*lact)/giu,'b')
      .replace(/(?<![\p{L}\p{M}])[αβγμ](?![\p{L}\p{M}])/gu,'')
      .replace(/(?<![\p{L}\p{M}])μ(?=(?:g|[Ll]|m(?:ol)?|M|s)(?![\p{L}\p{M}]))/gu,'u'):normalized;
    return Array.from(scriptText).some(char=>/\p{L}/u.test(char)&&!/\p{Script=Latin}/u.test(char));
  });
  if(unresolved)return 'Conciliar el texto de alergias no reconocido antes de considerar vancomicina; no implica alergia cruzada.';
  return '';
}

// Review signal only. A written brand, abbreviation or stem is not proof of cross-reactivity.
const betaHidden='[\\p{Cf}\\p{Default_Ignorable_Code_Point}]';
const betaSpelling=(word:string)=>Array.from(word).join(betaHidden+'*');
const betaClassWithHidden=new RegExp(
  '(?<!\\p{L})(?:'+betaSpelling('beta')+'|β)[\\p{Cf}\\p{Default_Ignorable_Code_Point}\\s\\p{Pd}]*'+betaSpelling('lact'),'u');
const betaNonDrugWords=['cefalea','cefaleia','cefalalgia','cephalgia','cefalorraquideo','cefalorraquidea'];
const separateBetaNonDrug=new RegExp(
  '(?<!\\p{L})(?:'+betaNonDrugWords.map(betaSpelling).join('|')+')'+'(?:'+betaHidden+'*s)?(?!\\p{L})','gu');
export function needsBetaLactamReview(literal:string){
  // Preserve the original detector. A mark can also divide two words or
  // interrupt a single name, including inside a second allergy record.
  const hidden=/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;
  if(!hidden.test(literal))return betaLactamSignal(literal);
  // Preserve a possible boundary before folding marks, including variation
  // selectors, combining grapheme joiners and Hangul fillers.
  const normalized=literal.replace(hidden,'\u200b').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  if(betaClassWithHidden.test(normalized))return true;
  // Keep known unrelated words from becoming synthetic cef/ceph signals
  // when a format mark between words is interpreted as part of a name.
  const withoutNonDrug=normalized.replace(separateBetaNonDrug,' ');
  if([withoutNonDrug,withoutNonDrug.replace(hidden,''),withoutNonDrug.replace(hidden,' ')].some(betaLactamSignal))return true;
  const terms=mixedBoundaryTerms(withoutNonDrug);
  return terms===null||terms.some(betaLactamSignal);
}
function betaLactamSignal(literal:string){
  const text=literal.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  if(/(?:^|[^\p{L}])(?:beta|β)[\s\p{Pd}]*lact/u.test(text))return true;
  // Preserve PNC as a single review signal even when the initials are separated.
  if(/(?:^|[^\p{L}])p[\p{Zs}.\u00b7\p{Pd}]*n[\p{Zs}.\u00b7\p{Pd}]*cr?(?!\p{L})/u.test(text))return true;
  // Exclude only whole non-drug words. Cefalexina, cefalotina and co-mentions still require review.
  const nonDrug=/^(?:cefaleas?|cefaleias?|cefalalgias?|cephalgias?|cefalorraquide[oa]s?)$/u;
  return text.split(/[^\p{L}]+/u).some(word=>word&&(
    classesOf(word).includes('penicillins')||
    /^(?:augmentine?$|clamoxyl$|zinnat$|penicil|ampicil|amoxicil|noridem|carbapen|[a-z]+penem|meropen|aztreonam|piperacil|cloxacil)/u.test(word)||
    /^(?:cef|ceph)[a-z]/u.test(word)&&!nonDrug.test(word)
  ));
}

const ampPrecautions='mononucleosis infecciosa, infección por citomegalovirus o leucemia linfática';
const ampAdministration='Inyección IV lenta en al menos 5–10 min o perfusión de 20–30 min. Confirmar preparación y compatibilidad con farmacia. Evitar Noridem en caso de '+ampPrecautions+' por mayor frecuencia de reacciones cutáneas (ficha 91126 §4.4).';
export function noridem(facts:EpisodePlanFacts,s:Selection):{issue:string;line?:Regimen['line']}{
  const cl=numeric(facts.values.crcl);
  const grams=(v?:string)=>v&&/^\d{1,2}(?:[.,]\d{1,3})?$/u.test(v)?Math.round(numeric(v)*1000):NaN;
  const base=grams(s.ampBase);
  const count=s.ampCount;
  const daily=cl>30?base:grams(s.ampDaily);
  if(!Number.isFinite(cl)||cl<10)return {issue:'ClCr ausente o incompatible con esta distribución. Conciliar con farmacia.'};
  // S-2, owner decision 2: extend the ceiling to the entire 20–30 band in simulation.
  // Even two thirds of the lowest usual adult daily amount exceed that ceiling.
  if(cl>=20&&cl<=30)return {issue:'ClCr de 20 a 30 mL/min. Pauta de Noridem retenida. Dos tercios de la pauta habitual superan el límite de 1 g cada 8 h aprobado para la simulación. Conciliar con farmacia.'};
  if(!(base>=8000&&base<=16000)||(count!=='3'&&count!=='4'))
    return {issue:'Transcribir la pauta habitual de Noridem dentro del rango adulto y el número de dosis.'};
  // Compare manual entries in mg. Never propose a rounded dose or interval.
  const incompatible=cl>30?!!s.ampDaily:daily*3!==base;
  if(incompatible||cl<20&&(count!=='3'||daily>3000))
    return {issue:'Ajuste renal incompatible o ambiguo. Retener y conciliar con farmacia.'};
  return {issue:'',line:{name:'Ampicilina Noridem',dose:(cl>30?s.ampBase:s.ampDaily)+' g/día',route:'IV',
    timing:count+' dosis al día'+(cl<20?' · cada 8 h':''),
    administration:ampAdministration,condition:'Cobertura adicional de Listeria · ClCr '+facts.values.crcl+' mL/min · '+
      (cl>30?'sin ajuste':'un tercio de '+s.ampBase+' g/día')+'. No reducir por mejoría clínica.'}};
}
export const additionalCoverage:Regimen[]=[
  {id:'listeria',branches:bacterial,label:'Cobertura adicional de Listeria',source:'97cbd2d339f072',extra:'cns-infection',
    check:'He confirmado riesgo de Listeria según OMS B.2.2, ausencia de hipersensibilidad conocida o sospechada a betalactámicos y de ictericia o insuficiencia hepática previas por ampicilina, ClCr, pauta transcrita y ausencia de conflicto con los límites de insuficiencia renal grave. He revisado la advertencia de evitar Noridem en caso de '+ampPrecautions+'. No seleccionada por edad.',
    detail:'Referencia de ficha, no sumar a la propuesta individual · Ampicilina Noridem · meningitis por Listeria en adultos · 8–16 g/día IV en 3–4 dosis. ClCr >30 mL/min sin ajuste, 20–30 dos tercios, <20 un tercio. En insuficiencia renal grave no superar 1 g cada 8 h. Con ClCr de 20 a 30 mL/min, la propuesta individual de Noridem queda retenida. En simulación se aplica también el límite de 1 g cada 8 h a todo este tramo. Dos tercios de la pauta habitual lo superan. La ficha no define la gravedad por ese intervalo. Si ClCr <10, intervalo de 12–15 h. Conciliar con farmacia ante cualquier conflicto. No reducir por mejoría clínica en meningitis (ficha 91126 §4.2). Conciliar el ajuste renal por separado. '+ampAdministration},
  {id:'resistance',branches:bacterial,label:'Cobertura adicional de neumococo resistente',source:'cns-infection',
    check:'He confirmado alta resistencia neumocócica local a penicilina o cefalosporinas de tercera generación y revisado alergias, función renal y protocolo.',
    detail:'Valorar vancomicina IV añadida a la cobertura de base con infecciosas. Verificar exposición, monitorización y ajuste renal según protocolo. Sin pauta automática.'},
];

const bronchodilator:Regimen={
  branches:['hyper-ecg','hyper-severe'],id:'adjunct-salbutamol',label:'Salbutamol nebulizado · complemento en hiperpotasemia grave',
  source:'5e0466216940b1',detail:'Nunca como monoterapia. Vigilar frecuencia, ritmo, tolerancia y potasio. Si no hay respuesta, reevaluar sin demorar la eliminación ni la diálisis indicada.',
  check:'He confirmado K ≥6,5 mmol/L, tratamiento principal con insulina y glucosa, presentación, nebulizador y monitorización. He descartado cardiopatía isquémica y contraindicaciones.',
  line:{name:'Salbutamol',dose:'10–20 mg',route:'Nebulizada',timing:'Solo como complemento. Sin repetición automática.',
    administration:'Confirmar dosis concreta y presentación con el protocolo local antes del uso.',condition:'Hiperpotasemia grave. Excluida cardiopatía isquémica en esta simulación.'},
};
const dexamethasone:Regimen={
  branches:bacterial,id:'adjunct-dexamethasone',label:'Dexametasona · adyuvante inicial en adulto',source:'0311653bed27e8',extra:'a834fa234876c2',
  check:'He confirmado sospecha bacteriana fuera de brote, indicación y momento de la primera dosis. He excluido infección fúngica invasiva, malaria cerebral y otras contraindicaciones.',
  detail:'Solo simulación adulta. Excluir neonatos de hasta 28 días. Revisar LCR y microbiología. Suspender si se descarta etiología bacteriana. Si se identifica agente, continuar solo para neumococo o Haemophilus influenzae tipo b. Si no se identifica, consultar con infecciosas.',
  line:{name:'Dexametasona',dose:'10 mg',route:'IV',timing:'Cada 6 horas hasta 4 días salvo retirada precoz.',
    administration:'Antes o con la primera dosis de antibiótico, sin retrasarlo. No iniciar tardíamente desde esta propuesta.',condition:'Revisar indicación con LCR y microbiología.'},
};
export function adjunctFor(branch:string,s?:Selection){
  if(bronchodilator.branches.includes(branch)){
    if(!s)return bronchodilator;
    const primary=branch==='hyper-severe'?s.option==='shift':
      ['gluconate','chloride'].includes(s.option??'')&&s.regimen==='shift-'+s.option&&s.reviewedRegimen===s.regimen;
    if(primary&&s.confirmed===true)return bronchodilator;
  }
  if(bacterial.includes(branch)&&(!s||s.option==='steroid'&&s.confirmed===true))return dexamethasone;
  return undefined;
}
