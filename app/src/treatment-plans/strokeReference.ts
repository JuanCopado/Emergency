import type {PlanAction} from './planAction';
import type {TreatmentLine} from './actionReview';

/**
 * Ictus isquémico del adulto · guía siempre visible (ICT-01 a ICT-12, 27/12/2026; clinical/qa/ICTUS_COTEJO_20261227.md).
 * Contenido de consulta sin datos del caso: no calcula, no selecciona y no desbloquea nada en la propuesta individual.
 */
type Line=TreatmentLine&{sources:string[]};

/* ---------- ICT-04 e ICT-05 · antihipertensivos IV: una sola redacción para el motor y para la referencia ---------- */
export const strokeBpDrugs=['nicardipine','labetalol','clevidipine'] as const;
export type StrokeBpDrug=typeof strokeBpDrugs[number];
export const strokeBpContraindications:Record<StrokeBpDrug,string>={
  nicardipine:'Ficha española: no usar en estenosis aórtica grave, hipertensión compensadora (derivación arteriovenosa o coartación aórtica), angina inestable ni en los 8 días posteriores a un infarto de miocardio.',
  labetalol:'Ficha española: no usar en asma u obstrucción bronquial, bloqueo auriculoventricular de 2.º o 3.er grado o enfermedad del seno sin marcapasos, disfunción del nódulo sinusal, bradicardia grave, shock cardiogénico, hipotensión grave prolongada, insuficiencia cardiaca no compensada, angina de Prinzmetal ni feocromocitoma sin tratar.',
  clevidipine:'Comprobar en la ficha del producto las contraindicaciones completas, incluidas las de la emulsión lipídica.',
};
const beyond='ENLS 6.0 da esta dosis para antes de la fibrinólisis; usarla en otra fase es una extensión aceptada por el propietario (ICT-04). Ni AHA/ASA 2026 ni ESO recomiendan un fármaco concreto.';
export const strokeBpLines:Record<StrokeBpDrug,Omit<Line,'name'|'condition'>>={
  nicardipine:{id:'nicardipine',dose:'Inicio5 mg/h',route:'Perfusión IV con bomba',timing:'Subir2.5 mg/h cada5–15 min según respuesta; máximo15 mg/h.',
    administration:'Monitorización estrecha; preparación exacta verificada, no convertir mL/h de una ampolla sin dilución. Evitar caída brusca y reevaluar neurología. Ficha española (CIMA 60975), más lenta: inicio 3–5 mg/h durante 15 min y subir 0.5–1 mg cada 15 min, máximo 15 mg/h; edad avanzada, insuficiencia renal o hepática: inicio 1–5 mg/h y ajustes de 0.5 mg/h a los 30 min. Por vía periférica, diluir a 0.1–0.2 mg/mL. La misma ficha pide precaución en el infarto cerebral agudo y desaconseja bajar la PA salvo que impida un tratamiento como la fibrinólisis o haya daño potencialmente mortal en otro órgano.',
    sources:['enlsStroke','nicardipineEs','stroke2026']},
  labetalol:{id:'labetalol',dose:'10–20 mg por dosis',route:'IV',timing:'Cada 10 min; se puede doblar la dosis (20, 40, 80 mg). Máximo total 300 mg. Después, perfusión de mantenimiento.',
    administration:'La ficha española (CIMA 89082) usa otra pauta: 50 mg en 1 min, repetibles cada 5 min, total no superior a 200 mg. Son pautas distintas: no combinar dosis, intervalos ni máximos. ENLS no indica la velocidad de la perfusión: usar el protocolo del centro.',
    sources:['enlsStroke','labetalolEs','stroke2026']},
  clevidipine:{id:'clevidipine',dose:'Inicio 1–2 mg/h',route:'Perfusión IV con bomba',timing:'Doblar cada 90 s hasta acercarse al objetivo; después, subidas menores. Máximo ENLS 32 mg/h.',
    administration:'Tres límites distintos, ninguno sustituye a otro: AHA/ACC 2025, 21 mg/h y 72 h; ficha española, 32 mg/h, con experiencia limitada por encima o más de 72 h; y la misma ficha, 1000 mL en 24 h. La ficha española (CIMA 76595) solo lo indica en el periodo perioperatorio.',
    sources:['enlsStroke','clevidipineEs','stroke2026']},
};
const bpNames:Record<StrokeBpDrug,string>={nicardipine:'Nicardipino',labetalol:'Labetalol',clevidipine:'Clevidipino'};
export function strokeBpLine(drug:StrokeBpDrug,phase:string,condition:string):Line{
  return {...strokeBpLines[drug],name:`${bpNames[drug]} · ${phase}`,condition};
}

/* ---------- ICT-06 a ICT-08 · complicaciones: mismo texto en la propuesta individual y en la referencia ---------- */
export const strokeMonitoringSchedule='PA y exploración neurológica cada 15 min durante la fibrinólisis y hasta 2 h, cada 30 min durante 6 h y cada hora hasta 24 h (AHA/ASA 2026, Tabla 7). Aumentar la frecuencia si PA >180/105 mmHg. Cefalea intensa, hipertensión aguda, náuseas, vómitos o empeoramiento: parar la alteplasa si sigue en curso y hacer TC craneal urgente. TC o RM a las 24 h antes de iniciar anticoagulantes o antiagregantes.';
export const strokeSichDetail='1) Parar alteplasa, o tenecteplasa si aún se está administrando. 2) TC craneal sin contraste urgente. 3) Hemograma, INR, TTPa, fibrinógeno y pruebas cruzadas. 4) Crioprecipitado 10 U en 10–30 min para mantener fibrinógeno ≥150 mg/dL. 5) Ácido tranexámico 1000 mg IV en 10 min, sobre todo si los hemoderivados están contraindicados o el crioprecipitado no llega a tiempo. 6) Hematología y neurocirugía; soporte de PA, presión intracraneal, temperatura y glucemia. AHA/ASA 2026, Tabla 5, sin grado. Discrepancia: la ficha de Metalyse busca fibrinógeno de 1 g/L y deja los antifibrinolíticos como última alternativa.';
export const strokeAngioedemaDetail='1) Asegurar la vía aérea: mayor riesgo de intubación si afecta a laringe, paladar, suelo de boca u orofaringe o progresa en 30 min. 2) Parar la alteplasa y suspender IECA. 3) Metilprednisolona 125 mg IV. 4) Si progresa, adrenalina 0.3 mg IM (0.3 mL de 1 mg/mL). 5) Icatibanto 30 mg SC en abdomen, repetible cada 6 h, máximo 3 dosis en 24 h. AHA/ASA 2026, Tabla 6 corregida, sin grado. ENLS prefiere adrenalina 0.5 mg IM si pesa >50 kg. AHA añade difenhidramina y ranitidina o famotidina IV: CIMA no muestra inyectables comercializados en España (27/12/2026) y no se propone un sustituto.';

/* ---------- ICT-01 · criterios de trombectomía ---------- */
export const strokeEvtCriteria='Carótida interna o M1: hasta 6 h, NIHSS ≥6, mRS previo 0–1 y ASPECTS 3–10 (COR 1); de 6 a 24 h, NIHSS ≥6, mRS 0–1 y ASPECTS ≥6 (COR 1). Si procede fibrinólisis, administrarla sin esperar respuesta ni retrasar la trombectomía (COR 1).';

/* ---------- ICT-09 · contraindicaciones: fichas y guías por separado ---------- */
export const strokeContraindications:readonly {title:string;items:readonly string[]}[]=[
  {title:'Fichas de Metalyse 25 mg (EMA) y Actilyse (CIMA 59494): contraindicado',items:[
    'Alergia al fármaco o a sus excipientes; con Metalyse, también a la gentamicina.',
    'Hemorragia intracraneal actual, previa o sospechada; síntomas de hemorragia subaracnoidea aunque la TC sea normal.',
    'Trastorno hemorrágico significativo actual o en los últimos 6 meses; diátesis hemorrágica conocida. Actilyse: también hemorragia grave manifiesta o reciente.',
    'Lesión previa del sistema nervioso central: neoplasia, aneurisma o cirugía intracraneal o espinal.',
    'Déficit leve o no incapacitante, o mejoría rápida antes de empezar.',
    'Ictus grave: NIHSS >25 o por imagen.',
    'Ictus en los 3 meses previos, o ictus previo con diabetes.',
    'PA >185/110 mmHg, o que no se puede bajar de ese límite con un tratamiento cuidadoso.',
    'Glucemia <50 mg/dL (2,8 mmol/L) o >400 mg/dL (22,2 mmol/L).',
    'Plaquetas <100 000/mm³; anticoagulación eficaz (INR >1,7); heparina en las 48 h previas con TTPa alto.',
    'Cirugía mayor o traumatismo importante: 2 meses previos con Metalyse, que añade biopsia de órgano parenquimatoso y traumatismo craneal reciente; 3 meses con Actilyse.',
    'Actilyse: parto en los 10 días previos o punción reciente de un vaso no compresible.',
    'Endocarditis bacteriana, pericarditis, pancreatitis aguda, hepatopatía grave, úlcera digestiva activa, varices esofágicas, aneurisma o malformación vascular conocidos y neoplasia con riesgo de hemorragia.',
    'Metalyse con peso ≤50 kg: no es contraindicación, pero la ficha pide valorar beneficio y riesgo; este plan no lo calcula.']},
  {title:'AHA/ASA 2026, Tabla 8: contraindicaciones absolutas',items:[
    'TC con hipodensidad extensa o con hemorragia.',
    'Traumatismo craneoencefálico moderado o grave o neurocirugía en los 14 días previos; lesión medular aguda en los 3 meses previos.',
    'Tumor intracraneal intraaxial; endocarditis infecciosa; disección del arco aórtico conocida o sospechada.',
    'Plaquetas <100 000/mm³, INR >1,7, TTPa >40 s o TP >15 s.',
    'Alteraciones de imagen relacionadas con amiloide o inmunoterapia antiamiloide.']},
  {title:'AHA/ASA 2026, Tabla 8: contraindicaciones relativas, individualizar',items:[
    'Discapacidad previa o fragilidad; anticoagulante oral directo en las 48 h previas; ictus en los 3 meses previos; hemorragia intracraneal previa.',
    'Traumatismo mayor no craneal en 14 días, cirugía mayor no neurológica en 10 días, hemorragia digestiva o urinaria en 21 días.',
    'Disección arterial intracraneal; malformación vascular intracraneal sin tratar.',
    'Infarto con elevación del ST en 3 meses, pericarditis aguda, trombo en aurícula o ventrículo izquierdos.',
    'Cáncer activo; embarazo y posparto; punción dural o de arteria no compresible en 7 días.',
    'Traumatismo craneoencefálico moderado o grave o neurocirugía entre 14 días y 3 meses antes.']},
  {title:'ESO 2021, alteplasa en <4,5 h: diferencias con las fichas',items:[
    'Recomienda alteplasa en el ictus clínicamente grave; ambas fichas la contraindican con NIHSS >25 y ENLS pide precaución. Este plan mantiene el bloqueo.',
    'Sugiere alteplasa con glucemia >400 mg/dL (débil); ambas fichas la contraindican y este plan mantiene el bloqueo.',
    'No fibrinólisis con INR >1,7, plaquetas <100 000/mm³ conocidas, cirugía mayor no compresible en 14 días o anticoagulante oral directo en 48 h sin pruebas específicas.',
    'Déficit no discapacitante: AHA/ASA 2026 tampoco encuentra beneficio (COR 3).']},
];

/** Guía de consulta. `source` y `extraSource` remiten a fourPlanEvidence.json; el grado va en el texto. Trombectomía estándar, vigilancia, hemorragia y angioedema ya salen de las ramas del motor. */
export const strokeGuide:PlanAction[]=[
  {id:'stroke-ref-evt-other',title:'Trombectomía · discapacidad previa y vasos más pequeños',status:'CONDICIONAL',source:'stroke2026',detail:'Carótida interna o M1 hasta 6 h, NIHSS ≥6 y ASPECTS ≥6: mRS previo 2 (COR 2a) o 3–4 (COR 2b). M2 proximal dominante hasta 6 h, NIHSS ≥6, mRS 0–1 y ASPECTS ≥6 (COR 2a). No recomendada en M2 proximal no dominante o codominante, cerebral media distal, anterior ni posterior (COR 3, sin beneficio).'},
  {id:'stroke-ref-large-core',title:'Trombectomía · núcleo grande y arteria basilar',status:'CONDICIONAL',source:'stroke2026',detail:'Selección por el equipo de ictus; no activa ninguna rama del plan. Carótida interna o M1, <80 años, NIHSS ≥6, mRS 0–1 y sin efecto de masa: ASPECTS 3–5 de 6 a 24 h (COR 1); ASPECTS 0–2 hasta 6 h (COR 2a). Basilar hasta 24 h, mRS 0–1 y PC-ASPECTS ≥6: NIHSS ≥10 (COR 1) o 6–9 (COR 2b).'},
  {id:'stroke-ref-extended',title:'Fibrinólisis · ictus del despertar y ventana extendida',status:'CONDICIONAL',source:'stroke2026',extraSource:'actilyseEs',detail:'Selección por el equipo de ictus con imagen avanzada; el plan no calcula dosis. Inicio desconocido, hasta 4,5 h desde que se detectan los síntomas y discordancia DWI-FLAIR (COR 2a). De 4,5 a 9 h, o hasta 9 h desde la mitad del sueño, con penumbra recuperable y sin opción de trombectomía (COR 2a). De 4,5 a 24 h, oclusión de gran vaso con penumbra y sin acceso a trombectomía (COR 2b). Fuera de ficha: Metalyse y Actilyse limitan la indicación a 4,5 h, y la de Actilyse describe después una relación beneficio/riesgo negativa.'},
  {id:'stroke-ref-bp-before',title:'Presión arterial · antes de la reperfusión',status:'CONDICIONAL',source:'stroke2026',extraSource:'esoBp2025',detail:'Antes de fibrinólisis: <185/110 mmHg (AHA COR 1; ESO, sugerencia débil). Antes de trombectomía sin fibrinólisis: ≤185/110 mmHg (AHA COR 2a).'},
  {id:'stroke-ref-bp-after',title:'Presión arterial · durante la reperfusión y 24 h después',status:'CONDICIONAL',source:'stroke2026',extraSource:'esoBp2025',detail:'Fibrinólisis: <180/105 mmHg (AHA COR 1; ESO, sugerencia débil). Trombectomía: ≤180/105 mmHg (AHA COR 2a; ESO, <180/105) y evitar caídas de la sistólica (ESO, fuerte). Tras trombectomía eficaz, no bajar la sistólica a <140 mmHg: perjudicial durante 72 h (AHA COR 3) y desaconsejado por ESO durante 24 h (fuerte); se mantiene el plazo de 72 h.'},
  {id:'stroke-ref-bp-none',title:'Presión arterial · sin reperfusión',status:'CONDICIONAL',source:'stroke2026',extraSource:'esoBp2025',detail:'<220/120 mmHg y sin otra urgencia: no tratar de rutina (AHA, primeras 48–72 h, COR 3, sin beneficio; ESO, primeras 24 h, débil). ≥220/120 mmHg: beneficio incierto; si se trata, reducción inicial del 15 % (AHA COR 2b) o <15 % de la sistólica en 24 h (ESO, consenso). ESO imprime 220/110 en la recomendación y 220/120 en el consenso; se usa 220/120, como AHA.'},
  ...strokeContraindications.map((group,index):PlanAction=>({id:'stroke-ref-contra-'+index,title:'Fibrinólisis · '+group.title,status:'CONDICIONAL',
    source:index===0?'metalyse25':index===3?'eso2021Ivt':'stroke2026',...(index===0?{extraSource:'actilyseEs'}:index===3?{extraSource:'enlsStroke'}:{}),detail:group.items.join(' ')})),
  {id:'stroke-ref-antiplatelet',title:'Antiagregación sin fibrinólisis · indicaciones',status:'CONDICIONAL',source:'stroke2026',extraSource:'canadianAntiplatelet',detail:'Origen no cardioembólico y hemorragia excluida. Aspirina en las primeras 48 h (COR 1). Aspirina más clopidogrel 21 días: NIHSS ≤3 o AIT de alto riesgo (ABCD2 ≥4) en ≤24 h (COR 1); con aterosclerosis presunta (estenosis ≥50 % o patrón de infarto de gran arteria), NIHSS 4–5 en ≤24 h, o NIHSS ≤5 o AIT con ABCD2 ≥4 a las 24–72 h (COR 2a). Ticagrelor más aspirina 30 días en ≤24 h, con NIHSS ≤5 o AIT de alto riesgo (ABCD2 ≥6 o estenosis sintomática ≥50 %), es una opción (COR 2b) que el plan no selecciona.'},
  {id:'stroke-ref-swelling',title:'Edema cerebral e infarto maligno',status:'CONDICIONAL',source:'stroke2026',detail:'Infarto grande: vigilancia estrecha los primeros días y traslado precoz a un centro con neurocirugía y críticos (COR 1). Infarto unilateral de cerebral media con deterioro en 48 h pese al tratamiento: craniectomía descompresiva si ≤60 años (COR 1); si >60 años puede considerarse para reducir la mortalidad (COR 2b). La disminución del nivel de conciencia es un criterio razonable para seleccionar (COR 2a). Tratamiento osmótico como puente a la cirugía (COR 2a), sin dosis en este plan. No usar corticoides, barbitúricos ni hipotermia (COR 3, daño) ni glibenclamida IV (COR 3, sin beneficio).'},
  {id:'stroke-ref-cerebellar',title:'Infarto cerebeloso',status:'CONDICIONAL',source:'stroke2026',detail:'Hidrocefalia obstructiva: ventriculostomía (COR 1). Deterioro por compresión del tronco o volumen ≥35 mL: craniectomía suboccipital descompresiva (COR 1). Avisar a neurocirugía de forma precoz.'},
  {id:'stroke-ref-support',title:'Soporte, prevención de trombosis y movilización',status:'CONDICIONAL',source:'stroke2026',detail:'Oxígeno solo si hay hipoxia, para SpO₂ >94 % (COR 1); no de rutina (COR 3, sin beneficio). Tratar la temperatura >37,5 °C y buscar su causa (COR 1). Con movilidad reducida: compresión neumática intermitente (COR 1); heparina subcutánea profiláctica razonable (COR 2a), nunca en las primeras 24 h tras fibrinólisis en este plan. No usar medias elásticas (COR 3, daño). No movilizar de forma intensa en las primeras 24 h (COR 3, daño).'},
];
const referencePhase='control de PA antes o después de la reperfusión';
/** Instantánea sin datos del caso para el documento de referencia (planDocument.ts). */
export const strokeReferenceLines:Line[]=strokeBpDrugs.map(drug=>strokeBpLine(drug,referencePhase,
  `Solo si la PA supera el límite de la fase. ${beyond} ${strokeBpContraindications[drug]}`));
export const strokeBpExtensionNote=beyond;
export const strokeReferenceSnapshot={lines:strokeReferenceLines,actions:strokeGuide,blocks:[],missing:[],initial:[],monitoring:[],destination:[],warnings:[],
  sourceIds:[...new Set(strokeGuide.flatMap(a=>a.extraSource?[a.source,a.extraSource]:[a.source]))]};
