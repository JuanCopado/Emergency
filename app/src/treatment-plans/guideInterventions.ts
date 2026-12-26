import type {ClinicalDecimal} from '../lib/clinicalNumber';
import {cardiovascularChoices} from './cardiovascularGuides';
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
export type Selection={numericEntries?:Record<string,ClinicalDecimal>;trandateAirway?:string;trandateCardiac?:string;moderate?:boolean;listeria?:boolean;ampBase?:string;ampDaily?:string;ampCount?:string;resistance?:boolean;kDiluent?:string;kVolume?:string;kAmount?:string;kConcentration?:string;kRate?:string;kDaily?:string;adjunct?:string;regimen?:string;reviewedRegimen?:string;prophylaxis?:boolean;kclProduct?:string;kclRenal?:string;kclDiuresis?:string;kclReviewedProduct?:string;braunReview?:string;focus?:string;focusConfirmed?:boolean;option?:string;confirmed?:boolean;pleuralConfirmation?:string;side?:string;site?:string;device?:string;considered?:Record<string,string>};

const bridge:Choice={
  id:'volume',label:'Expansión limitada como puente',source:'9525d2f8dec99e',
  confirm:'He confirmado hipotensión con hipovolemia, sin congestión pulmonar, mientras se prepara el drenaje.',
  detail:'Reevaluar perfusión y congestión tras cada aporte. Evitar sobrecarga, diuréticos y nitratos. El soporte no sustituye ni retrasa el drenaje.',
  line:{name:'Cristaloide isotónico',dose:'250 mL',route:'IV',timing:'Un aporte como puente, sin repetición automática.',
    administration:'Verificar la solución isotónica y el acceso. Reevaluar de inmediato PA, perfusión y congestión.',
    condition:'Solo en hipotensión con hipovolemia sin congestión. Interrumpir ante deterioro. La cifra es un ejemplo local sin respaldo de guía localizado (decisión del propietario 2026-12-19).'},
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
  'sah-ct-negative-lp':[
    {id:'sah-lp-conditional',label:'Punción lumbar condicional tras TC negativa >6 h',source:'6171c0c204afde',
      confirm:'He confirmado TC sin contraste negativa con >6 horas desde el inicio o déficit neurológico nuevo y he valorado el momento permitido (al menos 12 horas desde el inicio) y el riesgo residual.',
      detail:'Punción lumbar condicional · NICE NG228 1.1.12–1.1.13: si la TC negativa se realizó >6 horas tras el inicio, considerar punción lumbar, permitiendo al menos 12 horas (≥12 h) desde el inicio antes de realizarla. ACEP 2019 (nivel C, citado vía AHA/ASA 2023 §4): si persiste riesgo residual significativo tras una TC negativa, puede plantearse punción lumbar o CTA según experiencia local y decisión compartida; no equiparar CTA con punción lumbar bajo criterios AHA clase 1.'},
    {id:'sah-cta-shared',label:'CTA condicional tras TC negativa si persiste riesgo residual',source:'6171c0c204afde',
      confirm:'He valorado riesgo residual significativo, experiencia local y decisión compartida; sé que CTA no equivale a punción lumbar bajo criterios AHA clase 1.',
      detail:'CTA condicional · ACEP 2019 (nivel C, citado vía AHA/ASA 2023 §4): si persiste riesgo residual significativo tras una TC negativa, puede plantearse punción lumbar o CTA según experiencia local y decisión compartida; explicar el distinto balance de falsos positivos/aneurismas incidentales y del procedimiento. No equiparar CTA con punción lumbar bajo criterios AHA clase 1.'},
  ],
  'sah-ct-negative-under6h':[
    {id:'sah-local-ct-pathway',label:'Vía local de descarte con TC moderna antes de 6 h',
      confirm:'He confirmado paciente neurológicamente íntegro, TC dentro de las 6 horas, estudio moderno técnicamente adecuado interpretado por lector experimentado o neurorradiólogo y ausencia de déficit neurológico nuevo.',
      detail:'En un paciente neurológicamente íntegro explorado dentro de las 6 horas, una TC sin contraste moderna, técnicamente adecuada e interpretada por un lector experimentado puede completar la vía de descarte según la guía local; no generalizar a estudios tardíos, de mala calidad o clínicamente discordantes.'},
  ],
  'sah-acute-hydrocephalus':[
    {id:'sah-external-ventricular-drain',label:'Drenaje ventricular externo por neurocirugía',
      confirm:'He confirmado HSA aneurismática con hidrocefalia aguda sintomática y he avisado con urgencia a neurocirugía, que decide la técnica.',
      detail:'En HSA aneurismática con hidrocefalia aguda sintomática, realizar derivación urgente de LCR mediante drenaje ventricular externo, drenaje lumbar o ambos (AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR). ESO/EANS/ESMINT 2026 PICO 7, por consenso de expertos: drenaje ventricular externo si la hidrocefalia es obstructiva (13/13). No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa.'},
    {id:'sah-lumbar-drainage-communicating',label:'Drenaje lumbar o punciones lumbares repetidas · solo si la hidrocefalia es comunicante',
      confirm:'He confirmado en la imagen hidrocefalia comunicante, sin edema cerebral importante ni hematoma con efecto masa, y he avisado con urgencia a neurocirugía, que decide la técnica.',
      detail:'ESO/EANS/ESMINT 2026 PICO 7, por consenso de expertos (11/13): drenaje lumbar o punciones lumbares repetidas como primera opción si la hidrocefalia es comunicante. No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa (ESO/EANS/ESMINT 2026 PICO 7, texto de apoyo: contraindicado con hidrocefalia obstructiva o edema cerebral importante, y riesgo de herniación mortal si hay efecto masa importante).'},
  ],
  'sah-space-occupying-hematoma':[
    {id:'sah-emergency-hematoma-evacuation',label:'Evacuación urgente del hematoma por neurocirugía',
      confirm:'He confirmado HSA aneurismática con hematoma con efecto masa y disminución de la conciencia o estado malo o que empeora; neurocirugía ha valorado si el paciente es recuperable y decide la intervención.',
      detail:'En un paciente recuperable con disminución de la conciencia por un hematoma intraparenquimatoso grande, realizar evacuación urgente del hematoma para reducir la mortalidad (AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R). ESO/EANS/ESMINT 2026, por consenso de expertos (11/13), sugiere pinzado inmediato del aneurisma y evacuación del hematoma cuando el estado malo o que empeora se debe a un hematoma intracerebral o subdural con efecto masa.'},
  ],
  'sah-confirmed-nimodipine':[
    {id:'sah-nimodipine-enteral',label:'Nimodipino enteral u oral preferido',
      confirm:'He confirmado HSA aneurismática y he revisado la vía enteral u oral, la función hepática y que el nimodipino no retrasa la imagen ni el cierre del aneurisma.',
      detail:'Las guías prefieren la vía enteral u oral para reducir la isquemia cerebral tardía: AHA/ASA 2023 §8.3 rec 1: nimodipino enteral precoz (COR 1, LOE A); ESO/EANS/ESMINT 2026: nimodipino oral (recomendación fuerte, evidencia de alta certeza); NICE NG228 1.2.1: considerar nimodipino enteral. No usar como tratamiento genérico de cefalea ni hipertensión y no retrasar imagen ni cierre.'},
    {id:'sah-nimodipine-iv-specialist',label:'Nimodipino IV solo en contexto especializado si el enteral no es adecuado',
      confirm:'He confirmado HSA aneurismática, que el tratamiento enteral no es adecuado y que existe contexto especializado; he revisado el bloque regulatorio por jurisdicción y no hay velocidad de perfusión intravenosa de nimodipino definida en el núcleo internacional.',
      detail:'NICE NG228 1.2.2: usar nimodipino IV solo en un contexto especializado cuando el tratamiento enteral no sea adecuado. Nunca inyectar ni administrar por vía parenteral el contenido de cápsulas de nimodipino ni de solución oral (se han notificado muertes). No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional; consultar adaptadores nacionales verificados y la disponibilidad por jurisdicción en el bloque regulatorio.'},
  ],
  'sah-bp-before-securing':[
    {id:'sah-consensus-lowering',label:'Descenso cauteloso de presión por consenso de expertos ESO 2026',
      confirm:'He confirmado HSA aneurismática antes del cierre y PAS persistentemente >160–180 mm Hg tras analgesia; sé que es consenso de expertos (11/13) de certeza muy baja y no una recomendación basada en evidencia, no conciliado con AHA como objetivo único.',
      detail:'ESO/EANS/ESMINT 2026 PICO 1b, por consenso de expertos (11/13): si la PAS permanece persistentemente >160–180 mm Hg tras analgesia, nimodipino oral y cateterismo urinario cuando sea necesario; un descenso cauteloso hacia PAS ~160 mm Hg puede considerarse mediante perfusión continua de acción corta (p. ej., labetalol, evitando diuréticos) con reducción de MAP ≤10% en 2 horas. Solo consenso, no conciliado con AHA como un único objetivo.'},
  ],
  'sah-euvolemia-seizures':[
    {id:'sah-eeg-continuous',label:'Monitorización EEG continua · solo con alguna de las siete condiciones de AHA/ASA §8.5 rec 1',
      confirm:'He confirmado HSA aneurismática y al menos una de las siete condiciones de AHA/ASA 2023 §8.5 rec 1; he valorado la monitorización EEG continua como razonable.',
      detail:'AHA/ASA 2023 §8.5 rec 1 (COR 2a, LOE B-NR): la monitorización con EEG continuo para detectar crisis es razonable en pacientes con HSA aneurismática y al menos uno de: exploración neurológica fluctuante, estado mental deprimido, aneurisma roto de la arteria cerebral media, HSA de alto grado, hemorragia intracerebral, hidrocefalia o infarto cortical; no se extiende a la HSA de bajo grado con exploración neurológica normal y estable (decisión clínica del proyecto, Dr. Juan Copado Ceballos, 17/12/2026). ESO/EANS/ESMINT 2026 no contiene recomendación PICO sobre profilaxis anticrisis.'},
    {id:'sah-prophylaxis-high-risk',label:'Profilaxis anticrisis solo con rasgos de alto riesgo',
      confirm:'He confirmado HSA aneurismática, rasgos de alto riesgo y que la profilaxis anticrisis solo puede ser razonable en ese contexto; he evitado fenitoína.',
      detail:'AHA/ASA 2023 §8.5 rec 2 (COR 2b, LOE B-NR): la profilaxis anticrisis puede ser razonable solo con rasgos de alto riesgo. La profilaxis rutinaria sin rasgos de alto riesgo no es beneficiosa (§8.5 rec 3: COR 3: No Benefit, LOE B-R). La fenitoína para prevención de crisis debe evitarse (§8.5 rec 4: COR 3: Harm, LOE B-NR).'},
  ],
  'sah-transfer-high-volume':[
    {id:'sah-transfer-high-volume-referral',label:'Traslado precoz a centro de alto volumen con unidad neurocrítica',
      confirm:'He confirmado HSA aneurismática en hospital de bajo volumen o sin unidad neurocrítica y he revisado recursos de traslado y centro receptor.',
      detail:'Trasladar precozmente desde hospitales de bajo volumen a un centro de alto volumen (AHA/ASA 2023 §5: COR 1, LOE B-NR), con manejo en unidad neurocrítica dedicada (AHA/ASA 2023 §5: COR 1, LOE B-NR; NICE NG228 1.1.16: discusión urgente de traslado a un centro neuroquirúrgico especialista).'},
  ],
  'trauma-bleeding-control':[
    {id:'trauma-massive-protocol',label:'Activación del protocolo local de hemorragia masiva',
      confirm:'He confirmado sangrado crítico o sospecha fuerte y he activado pronto el protocolo local de hemorragia masiva.',
      detail:'Activar pronto el protocolo local de hemorragia masiva cuando exista sangrado crítico o sospecha fuerte; controlar de inmediato el sangrado externo y perseguir la hemostasia definitiva operativa o intervencionista sin demora.'},
  ],
  'trauma-fluid-targets':[
    {id:'trauma-restrictive-target',label:'Estrategia restrictiva con objetivos de presión según lesión cerebral',
      confirm:'He confirmado ausencia de lesión cerebral o TCE grave (GCS ≤8), he fijado el objetivo de presión correspondiente y he revisado perfusión y respuesta a líquidos.',
      detail:'En trauma sin lesión cerebral, estrategia restrictiva de reposición de volumen/hipotensión permisiva con PAS 80–90 mm Hg (PAM 50–60 mm Hg) hasta controlar el sangrado mayor (Grado 1B, Rec 13); en TCE grave (GCS ≤8), mantener PAM ≥80 mm Hg (Grado 1C, Rec 13). Iniciar con 0.9% cloruro sódico o cristaloide balanceado; evitar soluciones hipotónicas como lactato de Ringer en trauma craneal grave y restringir coloides.'},
  ],
  'trauma-blood-components':[
    {id:'trauma-fibrinogen',label:'Repleción de fibrinógeno si Clauss ≤1.5 g/L o déficit funcional por VEM',
      confirm:'He confirmado hemorragia mayor con hipofibrinogenemia (Clauss ≤1.5 g/L o déficit funcional por VEM) y he revisado la repetición guiada por VEM/laboratorio.',
      detail:'Fibrinógeno · Tratar hemorragia mayor con hipofibrinogenemia cuando el fibrinógeno de Clauss sea ≤1.5 g/L o el VEM muestre déficit funcional de fibrinógeno: concentrado de fibrinógeno inicial 3–4 g (o crioprecipitado equivalente), con repetición guiada por VEM/laboratorio. El marco histórico/local DGS 25–50 mg por kg / 2–4 g no es el único objetivo actual.'},
    {id:'trauma-calcium',label:'Cloruro cálcico preferido; no sustituir volúmenes iguales de gluconato',
      confirm:'He revisado calcio ionizado y riesgo de hipocalcemia; sé que la guía europea prefiere cloruro cálcico y que no se sustituyen volúmenes iguales de cloruro cálcico y gluconato cálcico.',
      detail:'Calcio ionizado · Monitorizar calcio ionizado durante trauma mayor/transfusión masiva y mantenerlo en el rango normal (aproximadamente 1.1–1.3 mmol/L). Corregir la hipocalcemia pronto; la guía europea prefiere cloruro cálcico. Recordar que 10 mL de cloruro cálcico al 10% contiene sustancialmente más calcio elemental que 10 mL de gluconato cálcico al 10%; no sustituir volúmenes iguales.'},
  ],
  'trauma-txa':[
    {id:'trauma-txa-guideline',label:'Ácido tranexámico · pauta de guía en trauma (off-label)',source:'305cc1d7d8cd28',
      confirm:'He confirmado trauma con hemorragia o riesgo de hemorragia significativa dentro de las 3 horas, he revisado contraindicaciones y sé que el uso en trauma es off-label; no espero ROTEM/TEG.',
      detail:'Pauta de guía (Guía europea de trauma 2023): ácido tranexámico 1 g IV en 10 min seguido de 1 g IV en 8 h, lo antes posible y dentro de las 3 horas del traumatismo. No esperar ROTEM/TEG. Uso en trauma off-label respecto a la ficha nacional; pauta de ficha distinta (CIMA 53939 §4.2): fibrinólisis local 0.5–1 g IV 2–3 veces al día; fibrinólisis general 1 g IV cada 6–8 h (aprox. 15 mg por kg) en inyección IV lenta (máximo 1 mL/min, §4.4). No usar el texto DGS inconsistente (1 mg por kg y hora o 1 g cada 8 h) como régimen CRASH-2 estándar.'},
  ],
  'trauma-reversal':[
    {id:'trauma-vka-pcc',label:'VKA: PCC precoz más fitomenadiona (vitamina K1) 5–10 mg IV',
      confirm:'He confirmado hemorragia traumática en tratamiento con antagonistas de vitamina K y he revisado la reversión emergente con PCC precoz más fitomenadiona (vitamina K1).',
      detail:'La Guía europea de trauma 2023 recomienda reversión emergente con concentrado de complejo protrombínico (PCC) precoz más fitomenadiona (vitamina K1) 5–10 mg IV (Grado 1A, Rec 33).'},
    {id:'trauma-andexanet-conditional',label:'Andexanet alfa · opción condicionada por disponibilidad, sin preferencia sobre PCC',
      confirm:'He confirmado hemorragia mortal o no controlada con apixabán o rivaroxabán, disponibilidad del producto y ausencia de cirugía urgente; he revisado edoxabán/enoxaparina excluidos y la advertencia de riesgo trombótico mayor; no lo propongo con preferencia sobre PCC.',
      detail:'Aunque la Guía europea de trauma 2023 (Rec 34, Grado 2C, pre-ANNEXA-I) sugería andexanet alfa para hemorragia mortal o no controlada con apixabán o rivaroxabán, andexanet alfa es solo una opción condicionada por disponibilidad con advertencia de riesgo trombótico mayor y sin preferencia sobre PCC (ruta anticoagulation-reversal). EMA Ondexxya: indicado solo en adultos con apixabán o rivaroxabán que requieren reversión por hemorragia mortal o no controlada (§4.1); advierte eventos trombóticos arteriales y venosos a menudo <72 h (§4.4), no es adecuado antes de cirugía urgente y no se recomienda para edoxabán o enoxaparina.'},
  ],
  'trauma-rfvii-rescue':[
    {id:'trauma-rfvii-rescue-conditional',label:'rFVIIa de rescate off-label solo tras medidas y control definitivo',
      confirm:'He confirmado hemorragia mayor y coagulopatía traumática persistentes pese a control definitivo, hemoderivados/fibrinógeno, antifibrinolítico y corrección de hipotermia, hipocalcemia y acidosis grave; no es hemorragia intracraneal traumática aislada; he revisado riesgo trombótico y decisión especializada.',
      detail:'No usar rFVIIa recombinante activado como primera línea. Considerar rescate off-label solo si persisten hemorragia mayor y coagulopatía traumática pese al control definitivo de la hemorragia, hemoderivados/fibrinógeno, terapia antifibrinolítica y corrección de hipotermia, hipocalcemia y acidosis grave. No está apoyado para hemorragia intracraneal traumática aislada.'},
  ],
  'unstable-tachy-arrhythmia':[
    {id:'arrhythmia-synchronized-cardioversion',label:'Cardioversión sincronizada como tratamiento preferido',confirm:'He confirmado taquiarritmia inestable con pulso (o post-ROSC) y que el paciente no está en parada cardiaca.',detail:'En taquiarritmia inestable con pulso (o inmediatamente post-ROSC; Resuscitation Council UK 2025, Peri-arrest arrhythmias: Tachyarrhythmias, ungraded), la cardioversión sincronizada es el tratamiento preferido. Sedar o anestesiar al paciente consciente si es factible sin retrasar el tratamiento, reconociendo que la sedación puede empeorar la hemodinámica. Sincronizar con la onda R. La afirmación previa sobre choques no sincronizados en TV inestable cuando no se logra sincronizar no está verificada en el texto abierto de Resuscitation Council UK 2025 y no se presenta como recomendación ni paso operativo. Si el paciente queda sin pulso, cambiar inmediatamente a adult-cardiac-arrest.'}],
  'cardioversion-and-energy':[
    {id:'arrhythmia-energy-af',label:'Energía de cardioversión · fibrilación auricular',confirm:'He confirmado fibrilación auricular que requiere cardioversión eléctrica y he revisado ambas fuentes con su procedencia.',detail:'Resuscitation Council UK 2025 (Peri-arrest arrhythmias: Tachyarrhythmias, ungraded) describe un choque sincronizado inicial a la salida máxima del desfibrilador como estrategia razonable; ACC/AHA/ACCP/HRS 2023 AF (Sec. 8.2.2, Rec. 4, COR 2a, LOE B-R) cita como referencia complementaria una energía inicial bifásica alta razonable para la cardioversión electiva de FA. Se muestran ambas fuentes con su procedencia, sin elegir una y sin cifras en esta guía; consultar el módulo canónico para las energías exactas.'},
    {id:'arrhythmia-energy-flutter-svt',label:'Energía de cardioversión · aleteo auricular y TSV paroxística',confirm:'He confirmado aleteo auricular o TSV paroxística que requieren cardioversión.',detail:'Energía inicial con escalado sucesivo para aleteo auricular y TSV paroxística según ERC/RCUK 2025. Consultar el módulo canónico para las cifras exactas.'},
    {id:'arrhythmia-energy-vt',label:'Energía de cardioversión · taquicardia ventricular con pulso',confirm:'He confirmado taquicardia ventricular con pulso que requiere cardioversión.',detail:'Energía inicial con escalado sucesivo para taquicardia ventricular con pulso según ERC/RCUK 2025. Consultar el módulo canónico para las cifras exactas.'},
    {id:'arrhythmia-drug-post-cardioversion',label:'Fármaco tras cardioversión fallida y control de frecuencia en FA',confirm:'He confirmado fracaso de cardioversión con inestabilidad persistente o valoración de control agudo de frecuencia en FA.',detail:'Si la cardioversión falla y persiste la inestabilidad, considerar procainamida o amiodarona IV según disponibilidad local y protocolo, y reintentar la cardioversión; la amiodarona puede seguirse de perfusión posterior según el canon (consultar el módulo canónico para las cifras y usar medication-selection-safety y vasoactive-inotrope-infusions sin inventar velocidades de perfusión). Para control agudo de frecuencia en FA, considerar digoxina o amiodarona solo como opción secundaria (Resuscitation Council UK 2025, ungraded; prohibidas en FA preexcitada) y magnesio IV como adyuvante (ACC/AHA/ACCP/HRS 2023 AF, Sec. 7.2.1, COR 2a, LOE A); verapamilo y diltiazem están contraindicados (daño) en FA con FEVI reducida o disfunción sistólica ventricular izquierda moderada-grave (ACC/AHA/ACCP/HRS 2023 AF, Sec. 7.2.1, COR 3: Harm, LOE B-NR).'}],
  'stable-tachycardia-and-wpw':[
    {id:'arrhythmia-stable-vagal-adenosine',label:'TSV regular de QRS estrecho estable · maniobras vagales y adenosina',confirm:'He confirmado taquicardia regular de QRS estrecho estable (no FA preexcitada) y ausencia de indicación de cardioversión inmediata.',detail:'Solo en taquicardia regular de QRS estrecho estable: usar maniobras vagales y luego adenosina según protocolo cuando proceda. No administrar adenosina de forma refleja en taquicardia irregular de complejo ancho; evitar bloqueadores del nodo AV en FA preexcitada. La taquicardia ventricular monomórfica estable con cardiopatía estructural o sustrato incierto precisa revisión experta y ERC/RCUK 2025 recomienda cardioversión eléctrica.'},
    {id:'arrhythmia-wpw-unstable',label:'FA preexcitada (WPW) inestable · cardioversión eléctrica inmediata',confirm:'He confirmado fibrilación auricular preexcitada con inestabilidad hemodinámica.',detail:'En pacientes hemodinámicamente inestables con FA preexcitada, realizar cardioversión eléctrica inmediata (ACC/AHA/ACCP/HRS 2023 AF, Sec. 10.6, Rec. 1, COR 1, LOE B-NR). Nunca administrar adenosina ni bloqueadores del nodo AV (COR 3: Harm, LOE B-NR).'},
    {id:'arrhythmia-wpw-stable',label:'FA preexcitada (WPW) estable · ibutilida IV o procainamida IV',confirm:'He confirmado fibrilación auricular preexcitada hemodinámicamente estable.',detail:'En pacientes hemodinámicamente estables con FA preexcitada, se recomienda ibutilida IV o procainamida IV como opción farmacológica (ACC/AHA/ACCP/HRS 2023 AF, Sec. 10.6, COR 1, LOE C-LD; no se indican dosis en esta guía, tablas de dosificación no verificadas). Los bloqueadores del nodo AV — verapamilo, diltiazem, amiodarona, digoxina, adenosina y betabloqueadores — están contraindicados (daño) por riesgo de fibrilación ventricular o deterioro hemodinámico (ACC/AHA/ACCP/HRS 2023 AF, Sec. 10.6, COR 3: Harm, LOE B-NR).'}],
  'bradycardia-and-pacing':[
    {id:'arrhythmia-brady-atropine',label:'Atropina, fármacos puente y remisión al plan de bradicardia',confirm:'He confirmado bradicardia con signos adversos, he excluido bloqueo AV de alto grado con QRS ancho y trasplante cardíaco para atropina, y he revisado el plan de bradicardia existente.',detail:'Remitir al plan de bradicardia existente (bradicardia) sin duplicarlo. En bradicardia con signos adversos, usar atropina IV según protocolo; no dar atropina en bloqueo AV de alto grado con QRS ancho porque es ineficaz y puede empeorar el bloqueo, ni en receptores de trasplante cardíaco. Si la atropina es ineficaz, considerar isoprenalina o adrenalina mientras se organiza el marcapasos (para perfusiones continuas, usar producto/concentración verificados en medication-selection-safety y vasoactive-inotrope-infusions sin inventar velocidades de perfusión). En trasplante cardíaco usar aminofilina IV lenta, y considerarla en lesión medular (Resuscitation Council UK 2025, ungraded). Ante toxicidad por betabloqueadores o calcioantagonistas, considerar glucagón y usar la vía de toxicología.'},
    {id:'arrhythmia-pacing',label:'Marcapasos transvenoso o transcutáneo',confirm:'He confirmado bradicardia sintomática inestable refractaria al tratamiento farmacológico.',detail:'Establecer marcapasos transvenoso precoz; el marcapasos transcutáneo es puente o alternativa cuando el transvenoso no está disponible de inmediato. Si ninguno está disponible de inmediato y la atropina falla, puede intentarse el marcapasos por percusión precordial (fist pacing) como puente extremo mientras se espera el equipo de marcapasos, y buscar ondas P en aparente asistolia (Resuscitation Council UK 2025, Peri-arrest arrhythmias: Bradycardia, ungraded). No retrasar el marcapasos por dosis farmacológicas repetidas e ineficaces en un paciente que deteriora. Remitir al plan de bradicardia existente; estas referencias no certifican preparaciones locales de bomba ni capacidad de marcapasos.'}],
  'pregnancy-special-disposition':[
    {id:'arrhythmia-pregnancy-cardioversion',label:'Cardioversión eléctrica sincronizada en embarazo',confirm:'He confirmado embarazo y arritmia que requiere cardioversión eléctrica.',detail:'La cardioversión eléctrica sincronizada es segura para la madre y el feto y se recomienda con sedación apropiada y monitorización fetal durante y después del procedimiento (ACC/AHA/ACCP/HRS 2023 AF, Sec. 10.13, COR 1, LOE B-NR). Los DOAC están contraindicados en embarazo y lactancia, y la amiodarona debe evitarse salvo que la arritmia ponga en peligro la vida por toxicidad fetal.'},
    {id:'arrhythmia-special-rhythms',label:'Ritmos especiales · torsades, long-QT, toxicológicos, dispositivos',confirm:'He confirmado torsades/long-QT, ritmo toxicológico o ritmo relacionado con dispositivo.',detail:'Para torsades/long-QT, ritmos toxicológicos o ritmos relacionados con dispositivos, usar la vía de circunstancias especiales correspondiente y verificar los detalles farmacológicos y eléctricos contra el protocolo ERC o local actual.'}],
  'arrhythmias-pending-decision':[
    {id:'arrhythmias-decisions-review',label:'Escenarios con guías múltiples o estado de decisiones',confirm:'He revisado el apartado de decisiones clínicas registrado para esta guía.',detail:'En arritmias del adulto se muestran los tres escenarios decididos (decisión del propietario 2026-12-18) con sus guías, ámbito y grado sin umbral único ni cifras de dosis, junto con el aviso visible de la ficha técnica de adenosina, sección 4.4 (ver «Aviso visible de ficha técnica · Adenosina en trasplante cardíaco»).'}],
  'recognition-and-triggers':[
    {id:'adrenal-cortisol-acth',label:'Toma de cortisol sérico y ACTH plasmática',confirm:'He confirmado sospecha de crisis suprarrenal y que la toma no retrasa el tratamiento.',detail:'Extraer cortisol sérico y ACTH plasmática emparejadas si es inmediatamente factible, pero nunca retrasar el tratamiento por la toma o los resultados (Society for Endocrinology 2016, Investigaciones, sin calificar; Endocrine Society 2016, Rec. 1.3; ESE/Endocrine Society 2024, Rationale R 3.2, buena práctica clínica; NICE NG243 2024, 1.6–1.7).'}],
  'hydrocortisone-treatment':[
    {id:'adrenal-hydrocortisone',label:'Hidrocortisona IV o IM inmediata y mantenimiento',confirm:'He confirmado crisis suprarrenal del adulto y disponibilidad de acceso venoso o intramuscular.',detail:'Administrar hidrocortisona IV o IM de inmediato, seguida de mantenimiento mediante perfusión continua IV o dosis intermitentes IV o IM varias veces al día (Society for Endocrinology 2016; Endocrine Society 2016; ESE/Endocrine Society 2024; NICE NG243 2024). La perfusión continua IV está estrictamente condicionada a la ficha técnica del producto disponible (ver «Bloques regulatorios · fichas técnicas de hidrocortisona y estabilidad tras reconstitución/dilución»): seguir la ficha para dilución e intervalo de recambio de la bolsa y nunca asumir estabilidad de un día completo a temperatura ambiente, comprobando además la equivalencia entre sal e hidrocortisona base activa y los límites de conservación por jurisdicción. No se conserva dilución genérica ni cálculo de velocidad de bomba; las cifras exactas constan en el módulo canónico.'}],
  'fluids-and-monitoring':[
    {id:'adrenal-isotonic-saline',label:'Líquidos IV · cloruro sódico al 0,9 % (isotónico) IV',confirm:'He confirmado adulto en crisis suprarrenal y he valorado si existe riesgo de sobrecarga de líquidos para ajustar alícuotas y vigilancia.',detail:'En adultos sin riesgo de sobrecarga de líquidos, iniciar cloruro sódico al 0,9 % (isotónico) IV conforme a las dos fuentes del canon, mostradas sin elegir y sin cifras: NICE NG243 2024 (Rec. 1.7.3, recomendación fuerte) y la variante de Society for Endocrinology 2016 (Management of adrenal crisis, sin calificar). Continuar cloruro sódico al 0,9 % (isotónico) IV guiado por parámetros hemodinámicos y electrolitos hasta estabilidad hemodinámica (NICE NG243 2024, Rec. 1.7.6); en cardiopatía, enfermedad renal o adultos mayores, usar alícuotas más pequeñas reevaluadas con vigilancia estrecha de sobrecarga de líquidos. Las cifras exactas están en el módulo canónico.'}],
  'alternatives-disposition-pregnancy':[
    {id:'adrenal-alt-glucocorticoid',label:'Glucocorticoide alternativo si falta hidrocortisona',confirm:'He confirmado que la hidrocortisona no está disponible y he consultado con endocrinología/farmacia.',detail:'El régimen intermitente de hidrocortisona es una alternativa cuando no hay bomba de perfusión. Si la hidrocortisona no está disponible, obtener con urgencia un glucocorticoide parenteral alternativo verificado por endocrinología/farmacia; no sustituir miligramo por miligramo ni asumir efecto mineralocorticoide equivalente. Endocrine Society 2016 (Rec. 4.2) sugiere prednisolona y señala que la dexametasona es la menos preferida y solo debe administrarse si no hay otro glucocorticoide disponible; ESE/Endocrine Society 2024 (Rationale R 3.2, buena práctica clínica) menciona metilprednisolona o dexametasona en algunos centros sin estudios comparativos directos. Sin dosis parenterales alternativas indicadas aquí.'},
    {id:'adrenal-fludrocortisone',label:'Fludrocortisona · mineralocorticoide',confirm:'He revisado el tipo de insuficiencia suprarrenal y la fase aguda de la crisis.',detail:'No administrar fludrocortisona en insuficiencia suprarrenal inducida por glucocorticoides ni secundaria/terciaria (ESE/Endocrine Society 2024, R 2.12, recomendación fuerte en contra), y no añadirla durante la fase aguda de la crisis mientras la hidrocortisona diaria sea igual o superior al umbral del canon (Society for Endocrinology 2016, sin calificar). En insuficiencia suprarrenal primaria, iniciar fludrocortisona oral una vez que la hidrocortisona diaria caiga por debajo del umbral del canon; consultar las cifras iniciales de ambas fuentes (Endocrine Society 2016, Rec. 3.7 y Society for Endocrinology 2016, sin calificar) en el módulo canónico.'},
    {id:'adrenal-stepdown-pregnancy',label:'Paso a terapia oral, embarazo, trabajo de parto y destino',confirm:'He confirmado estabilidad hemodinámica, tolerancia oral y estado de embarazo o parto.',detail:'Una vez estable hemodinámicamente y capaz de tomar y absorber medicación por vía oral, ofrecer hidrocortisona oral o prednisolona oral en dosis divididas hasta resolver la causa subyacente y lograr estabilidad clínica (NICE NG243 2024, Rec. 1.7.7); ESE/Endocrine Society 2024 (Tabla 8, buena práctica clínica) coincide en hidrocortisona oral aumentada o prednisona oral en dosis divididas en transición postoperatoria y aconseja individualizar la duración con endocrinología en crisis confirmada. Embarazo: la hidrocortisona es el glucocorticoide de elección (inactivada en la placenta; Endocrine Society 2016, Rec. 3.16 sugiere hidrocortisona sobre cortisona, prednisolona o prednisona) y se recomienda en contra de la dexametasona (no inactivada en la placenta). En trabajo de parto activo o parto vaginal, hidrocortisona en dosis de estrés en bolo IV seguida de perfusión continua IV o dosis intermitentes IV (ESE/Endocrine Society 2024, Tabla 8; Endocrine Society 2016, Rec. 3.17 recomienda dosis de estrés como en cirugía mayor; cifras en el módulo canónico). Ingresar, derivar a endocrinología durante el ingreso (NICE NG243 2024, Rec. 1.7.9), reducir la pauta tras la recuperación con endocrinología y proporcionar educación de días de enfermedad, kit de inyección IM de emergencia de hidrocortisona y tarjeta de alerta médica o de emergencia de esteroides.'}],
  'adrenal-pending-decision':[
    {id:'adrenal-decisions-review',label:'Sin puntos pendientes de decisión clínica',confirm:'He revisado el apartado de decisiones clínicas registrado para esta guía.',detail:'Sin puntos pendientes de decisión clínica en este cuadro.'}],
  };

export const isVaricealFocus=(id:string)=>id==='esophageal'||id==='gastric';

export const guideChoices=(branch:string):readonly Choice[]=>Object.hasOwn(cardiovascularChoices,branch)?cardiovascularChoices[branch]!:Object.hasOwn(options,branch)?options[branch]!:[];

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
