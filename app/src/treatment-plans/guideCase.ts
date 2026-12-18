import {vancomycinReviewIssue,trandateIssue,needsBetaLactamReview,noridem,additionalCoverage,isModerate,moderateCheck,adjunctFor,regimens,prophylaxis,preparationSafety} from './guideRegimens';
import {checkPeripheralKcl,checkKclReview} from './kclReview';
import {choiceIssue,guideChoices,isVaricealFocus,type Selection} from './guideInterventions';
import {checkGuideSample,compareSample,type Sample} from './guidePotassium';
import {actionChecks} from './actionReview';
import type {EpisodePlanFacts} from './episodePlanFacts';
import type {PlanSnapshot} from './planDocument';
import type {PlanAction} from './planAction';
import {guideReference,type GuideKey} from './guideReference';
import {evaluateSncB,sncBAllergyNote,sncBAllergyHistoryKey,type SncBSelection} from './sncB';

type Option = {id:string;label:string;checks:string[]};
type Branch = Option & {
  initial:string;
  steps:[title:string,detail:string,source?:string,betaLactamReview?:string,vancomycinBase?:string][];
  monitor:string;
  destination:string;
  warning:string;
  primary?:string;
};
type Answers = Record<string,'yes'|'no'|undefined>;

export const ulcerTiming='Organizar endoscopia dentro de las primeras 24 h desde la presentación tras reanimación adecuada. Si persisten inestabilidad o hemorragia incontrolada, coordinar de inmediato con digestivo, anestesia, radiología intervencionista y cirugía.';
export const ulcerPrep='Si hay sangrado grave o activo con sangre retenida probable, valorar eritromicina IV antes de la endoscopia. Si no está disponible, la metoclopramida IV solo es una alternativa condicional en pacientes seleccionados. Revisar QT, interacciones y riesgos extrapiramidales y serotoninérgicos. No retrasar la endoscopia.';
export const pleuralSafety='Confirmar lado, punto de acceso, dispositivo y rescate antes de intervenir. Evitar el paquete neurovascular del borde inferior de la costilla. El sitio depende de la técnica, el contexto y el protocolo local.';
// UKKA July 2026, 18.1–18.3 and 19.6. Conditional guidance, never an inferred dialysis status.
const renalEscalation='En pacientes en hemodiálisis con potasio sérico ≥ 6,5 mmol/L, coordinar diálisis urgente. Si no está disponible de inmediato, iniciar tratamiento médico para reducir el potasio sin esperar. Ante hiperpotasemia con riesgo vital desde el inicio o refractaria al tratamiento inicial, nefrología o cuidados críticos deben decidir urgentemente la indicación, el momento y la modalidad de terapia renal sustitutiva.';
const glucoseMonitoring='Tras insulina y glucosa controlar glucemia basal y a los 30, 60, 90, 120, 180, 240, 300 y 360 minutos. Ampliar según riesgo.';
const potassiumReview='He revisado el potasio actual, la validez de la muestra, el ECG, el magnesio, las pérdidas y la función renal.';
const potassiumUrgency='Valorar ABCDE, perfusión, síntomas, pérdidas y diuresis. ECG inmediato y monitorización continua. No retrasar la atención urgente para repetir una muestra.';
const pressureReview='He confirmado la medición de presión y evaluado la afectación neurológica, cardiaca, aórtica, renal y retiniana.';
const infectionReview='He revisado inmunidad, alergias, función renal y resistencias locales para la cobertura empírica.';
const infectionInitial='Evaluar vía aérea, perfusión, convulsiones y aislamiento. Obtener hemocultivos sin retrasar el tratamiento. Diferenciar infección bacteriana, encefalitis, absceso y causas vasculares o metabólicas.';
const infectionDestination='Ingreso hospitalario. Coordinar con infecciosas y activar cuidados críticos ante deterioro de conciencia, crisis o shock.';
const meningitisDestination=infectionDestination+' En meningitis aguda de cualquier causa, evaluar secuelas neurológicas y auditivas. El control auditivo no sustituye la revisión general de secuelas. Organizar evaluación audiológica formal antes del alta. Si no es posible, programarla dentro de las 4 semanas siguientes al alta y entregar la cita con lugar y hora antes de salir del centro. Si el cribado formal previo al alta fue normal, repetir la evaluación audiológica formal. Ante hipoacusia, derivar con urgencia a rehabilitación auditiva o a valoración de implante coclear. Organizar el seguimiento sin retrasar la evaluación ni el tratamiento agudo (OMS 2025, sección C, incluida C.4).';
const csfCulture='OMS 2025 A.2.3 · realizar cultivo del LCR y antibiograma de los aislamientos para dirigir el tratamiento. Las pruebas moleculares no los sustituyen.';
const bacterialBase='Iniciar antibióticos empíricos sin demora según el protocolo aplicable. Valorar dexametasona antes o junto a la primera dosis si está indicada. Revisar alergias a betalactámicos. Ante una reacción previa potencialmente mortal a un betalactámico, evitar esta clase y consultar de inmediato la alternativa del protocolo. La mayoría de las alergias no graves a penicilina permiten usar cefalosporinas. En meningitis bacteriana comunitaria, si procede tras revisar alergias, iniciar ceftriaxona o cefotaxima IV. Si existe cualquier factor de riesgo de Listeria (edad >60 años, embarazo, tratamiento inmunosupresor, trasplante de órgano, neoplasia, infección por VIH avanzada, diabetes mellitus, enfermedad renal terminal, cirrosis hepática o trastorno por consumo de alcohol) y solo si el paciente puede recibir betalactámicos, añadir ampicilina o amoxicilina IV a la pauta empírica inicial, porque las cefalosporinas de tercera generación no cubren Listeria (OMS 2025, B.2.2: recomendación fuerte, certeza muy baja). Dosis según el protocolo aplicable; la aplicación no la selecciona. Si coexiste una reacción previa potencialmente mortal a un betalactámico, obtener del protocolo o de infecciosas la alternativa activa frente a Listeria, sin inferirla. Conciliar las diferencias entre grupos de riesgo de las guías.';
const bacterialStep=bacterialBase+' Valorar añadir vancomicina IV si hay alta resistencia neumocócica local a penicilina o cefalosporinas de tercera generación.';
const bleedInitial='Valorar protección de la vía aérea ante hematemesis activa o alteración de conciencia. Revisar perfusión, pérdidas, antitrombóticos y comorbilidad. Obtener accesos venosos, hemograma seriado y pruebas de compatibilidad. La hematoquecia con shock puede tener origen alto. Activar soporte de hemorragia mayor si procede.';
const tamponadeInitial='Activar cardiología y cirugía cardiaca. Valorar perfusión y realizar ecografía cardiaca inmediata sin interrumpir la reanimación. Correlacionar distribución del derrame, colapso derecho y congestión venosa. Excluir otras causas de shock. La PA conservada no lo descarta. Si hay inestabilidad, drenar sin esperar la puntuación (ESC 2025 §11.8.3). En el triaje, valorar pericardiocentesis inmediata con >6 puntos en al menos 2 categorías (Fig. 12), si el acceso es seguro y no hay indicación quirúrgica.';
const tamponadeMonitor='Tras el drenaje, reevaluar presión, perfusión, conciencia y ecografía. Si persiste shock, buscar reacumulación, coágulos, sangrado o disfunción ventricular.';
const pleuralContext='He excluido parada traumática. Si existe, activar el circuito de parada traumática, sin utilizar esta propuesta unilateral.';
const pleuralDrain=['Drenaje definitivo previsto','Coordinar drenaje pleural definitivo por personal competente. Prever fijación con sutura y control de permeabilidad y acodamientos. Tras colocarlo, comprobar posición mediante radiografía en las horas siguientes, sin retrasar la descompresión urgente. Registrar respuesta, complicaciones y destino por separado.','b8157262f7b2f1'] satisfies [string,string,string];
const pleuralCheck='La sospecha de neumotórax a tensión se acompaña de inestabilidad hemodinámica o compromiso respiratorio grave.';
const pleuralInitial='Activar reanimación, corregir hipoxemia y obtener acceso vascular. Si se requiere soporte circulatorio, reevaluarlo como puente. Ni los líquidos ni los vasopresores deben retrasar la descompresión. No esperar radiografía ni trasladar a TC al paciente inestable.';
const pleuralMonitor='Reevaluar de inmediato presión, oxigenación, trabajo respiratorio y entrada bilateral de aire. Comprobar acceso pleural y respuesta con imagen si está disponible sin demora. Ante fracaso, buscar embolia pulmonar masiva, taponamiento, hemorragia o hiperinsuflación dinámica.';
const pleuralDestination='Organizar drenaje pleural definitivo, confirmar respuesta y coordinar vigilancia con el equipo especialista y críticos.';

const shockInitial='Tratar el shock como una emergencia de perfusión. Aplicar ABCDE, pedir apoyo sénior o de reanimación y monitorizar ECG, presión, SpO2 y temperatura. Obtener acceso IV/IO, glucemia capilar, gasometría con lactato, hemograma, electrolitos y función renal. Tomar cultivos si la infección es plausible y pruebas cruzadas si puede haber sangrado. No esperar a la hipotensión ni a un umbral de lactato si la hipoperfusión es evidente.';
const shockPhenotype='He clasificado el fenotipo de trabajo por historia y exploración, con ecografía dirigida como complemento si está disponible. Un valor normal o una ecografía limitada negativa no descartan el shock.';
const shockCause='Busco en paralelo hemorragia, infección o foco, isquemia o arritmia, fármaco o tóxico, causa relacionada con el embarazo y crisis endocrina.';
const shockRoute='Derivar a la guía o plan de la causa: sepsis-shock, cardiogenic-shock, trauma-major-hemorrhage, anaphylaxis, pulmonary-embolism, cardiac-tamponade-pericardial-emergency, tension-pneumothorax, adrenal-crisis u obstetric-emergencies.';
const shockMonitor='Reevaluar conciencia, relleno capilar, temperatura cutánea, presión de pulso, diuresis y tendencia del lactato. Decidir más líquido con reevaluación dinámica y no con una presión o un lactato estáticos por sí solos. Si persiste la hipoperfusión, escalar de inmediato a un tratamiento dirigido a la causa y al control del foco.';
const shockDestination='Solicitar apoyo sénior o de reanimación y coordinar con el equipo de la causa identificada.';
const shockBlind='No iniciar a ciegas el tratamiento de sepsis ni el cardiogénico ante una fisiología indiferenciada. Los criterios de la campaña de sepsis se aplican a la fisiología séptica, no a todo shock indiferenciado.';
const csInitial='Reconocer el shock por hipoperfusión con un problema primario de bomba. La hipotensión puede faltar al inicio. Registrar el estadio SCAI y seguir conciencia, perfusión periférica, diuresis, lactato, estado ácido-base y necesidad de vasoactivos, no una sola cifra de presión. Activar pronto la vía de shock y cardiología con ECG, troponina seriada, gasometría y lactato, hemograma, electrolitos, función renal y hepática y ecocardiografía urgente. Usar la ecografía dirigida para ver fenotipo ventricular, congestión y posible lesión mecánica. Si el fenotipo o la respuesta siguen inciertos, obtener ecocardiografía experta y hemodinámica invasiva.';
const csPump='He confirmado hipoperfusión con sospecha de fallo primario de bomba.';
const csObstructive='He descartado una causa obstructiva (TEP, taponamiento o neumotórax a tensión), cuyo tratamiento definitivo es distinto, o la he derivado a su guía.';
const csMonitor='Reevaluar al menos cada 5–15 minutos durante la escalada. Revisar presión media y de pulso, ritmo, oxigenación y ventilación, relleno capilar y gradiente térmico, diuresis, trayectoria del lactato y complicaciones de fármacos o dispositivos. Una respuesta transitoria de la presión no es resolución.';
const csDestination='Trasladar a cuidados intensivos cardiológicos o a un centro con capacidad de shock. Escalar a un equipo multidisciplinar de shock o centro avanzado si empeora un shock SCAI C–E.';
const csReflex='No usar adrenalina, dopamina, doble inotrópico ni soporte circulatorio mecánico temporal de forma refleja. La indicación de un dispositivo depende de la causa, el momento, el fenotipo ventricular, el riesgo hemorrágico y vascular y la estrategia de recuperación o destino.';
const csOxygen='Oxígeno solo ante hipoxemia. Elegir con cautela el soporte ventilatorio, porque la inducción y la presión positiva pueden precipitar el colapso.';

// Selected branches of the canonical adult modules. Never infer a drug, device,
// dose or diagnosis from the presenting text. Checks gate the simulated document,
// not time-critical care. Dose-bearing lines require a separately verified profile.
const branches:Record<GuideKey,Branch[]>={
  'potassium-emergencies':[
    {
      id:'hyper-ecg',label:'Hiperpotasemia con toxicidad eléctrica',primary:'42e6cd67a52a73',
      checks:[potassiumReview,'He confirmado toxicidad electrocardiográfica por hiperpotasemia y el contexto de reanimación.',
        'He verificado la sal de calcio y su presentación para este contexto, el acceso y las medidas de redistribución.'],
      initial:potassiumUrgency,
      steps:[['Protección miocárdica','Priorizar calcio IV según la ficha y el contexto de reanimación verificados. Si hay parada, seguir el circuito de RCP específico y no extrapolar la velocidad de periparada. Reevaluar el ECG tras administrarlo.'],
        ['Redistribución','Fuera de parada, aplicar el protocolo hospitalario de insulina soluble y glucosa IV en hiperpotasemia grave y valorarlo si es moderada. Comprobar glucemia basal y vigilar hipoglucemia. La redistribución es temporal y no elimina potasio.','b7f77d8a0d0075'],
        ['Eliminación','En hemodiálisis con hiperpotasemia grave y toxicidad eléctrica, no omitir el calcio IV aunque la diálisis esté disponible de inmediato. '+renalEscalation,'potassium-emergencies']],
      monitor:'Controlar ECG y potasio seriado por riesgo de rebote. En hiperpotasemia moderada o grave tratada, repetir potasio al menos a las 1, 2, 4, 6 y 24 horas. '+glucoseMonitoring,
      destination:'Mantener monitorización y solicitar apoyo urgente de críticos y nefrología si persiste la toxicidad.',
      warning:'El calcio estabiliza el miocardio, pero no reduce el potasio. No intercambiar sales ni volúmenes.',
    },
    {
      id:'hyper-severe',label:'Hiperpotasemia grave sin toxicidad eléctrica',primary:'b7f77d8a0d0075',
      checks:[potassiumReview,'He confirmado hiperpotasemia grave sin toxicidad eléctrica actual.',
        'He verificado glucemia basal, presentación de insulina y glucosa, acceso y vigilancia posterior de hipoglucemia.'],
      initial:potassiumUrgency,
      steps:[['Redistribución','Aplicar el protocolo hospitalario de insulina soluble y glucosa IV con vigilancia de hipoglucemia.'],
        ['Eliminación',renalEscalation+' Los captores no sustituyen una diálisis indicada.','potassium-emergencies']],
      monitor:glucoseMonitoring+' Potasio a las 1, 2, 4, 6 y 24 horas. Vigilar rebote y cambios en el ECG.',
      destination:'Coordinar con nefrología y críticos si persiste gravedad o aparece toxicidad eléctrica.',
      warning:'Un ECG inicialmente normal no descarta gravedad. Si cambia el ECG, reevaluar de inmediato la protección miocárdica.',
    },
    {
      id:'hypo-oral',label:'Hipopotasemia con vía oral segura',primary:'c4aa9b6e4cdf51',
      checks:[potassiumReview,'He confirmado hipopotasemia sin criterios de reposición urgente IV y tolerancia oral.'],
      initial:'Comprobar muestra, ECG, glucosa y función renal. Identificar síntomas, pérdidas activas digestivas o renales, redistribución y posible déficit de magnesio.',
      steps:[['Reposición oral','Priorizar la reposición oral según el producto y protocolo verificados. Abordar las pérdidas persistentes.']],
      monitor:'Reevaluar síntomas, potasio, magnesio y función renal antes de repetir. Determinar causa y revisar diuréticos y pérdidas digestivas.',
      destination:'Plantear seguimiento ambulatorio solo con estabilidad, tolerancia oral, causa abordada y control analítico acordado. Escalar si aparecen síntomas graves o cambios eléctricos.',
      warning:'No asumir que la tolerancia oral descarta una alteración grave.',
    },
    {
      id:'hypo-iv',label:'Hipopotasemia con indicación de reposición IV',primary:'c4aa9b6e4cdf51',
      checks:[potassiumReview,'He confirmado la indicación de reposición IV, vía, concentración final, bomba y monitorización disponibles.'],
      initial:potassiumUrgency,
      steps:[['Reposición controlada','Usar solución preparada cuando esté disponible. Verificar cantidad en mmol y concentración final con el protocolo local.']],
      monitor:'Monitorizar ECG y repetir potasio, magnesio y función renal antes de reajustar. Si empeora el ECG o aparece arritmia, detener de inmediato la perfusión de potasio, mantener ECG continuo, solicitar K+ urgente y activar críticos. Si se sospecha hiperpotasemia, escalar a su circuito urgente.',
      destination:'Mantener vigilancia hospitalaria durante la reposición IV y escalar ante arritmia o deterioro.',
      warning:'Nunca administrar potasio en bolo IV ni expresar la cantidad solo en mililitros.',
    },
  ],
  'hypertensive-emergencies':[
    {
      id:'organ-injury',label:'Con daño agudo de órgano diana',
      checks:[pressureReview,'He comprobado la presentación y la ficha de la jurisdicción aplicable, el objetivo, la titulación, el límite y los criterios de suspensión del agente previsto.',
        'He confirmado daño agudo y revisado el objetivo, las contraindicaciones y el circuito específico del órgano afectado.'],
      initial:'Activar el circuito del órgano afectado y monitorizar de forma continua. No trasladar pautas de DailyMed a España ni utilizar Elgadil 60241 en este circuito español. Documentar PA, perfusión, ECG, función renal y signos neurológicos. Diferenciar ictus, síndrome aórtico, edema pulmonar, isquemia coronaria y causas tóxicas.',
      steps:[['Verificación previa a la perfusión','Solo si se plantea una perfusión. Cotejar fármaco, contraindicaciones, concentración final y cálculo de la perfusión con la pauta y el protocolo local. Confirmar el objetivo del síndrome y los límites de titulación antes de iniciar.'],
        ['Exclusiones si se contempla labetalol IV','Comprobar asma o antecedente obstructivo, incluida EPOC, broncoespasmo, bloqueo AV de segundo o tercer grado, bradicardia grave, shock cardiogénico e hipotensión grave prolongada. Si concurren, descartar labetalol y revisar otra alternativa. En España comprobar además la exclusión tras infarto con vasoconstricción periférica sugestiva de bajo gasto. No intercambiar bolos ni límites entre países.','4907177b90618c'],
        ['Contraste de jurisdicción','Si se consulta la ficha estadounidense de labetalol IV, excluir también insuficiencia cardiaca manifiesta. Aplicar únicamente la ficha del producto previsto. Esta ficha estadounidense no es la presentación española.','f4975407476d07'],
        ['Reducción dirigida','Si el equipo confirma un antihipertensivo IV, titularlo según el objetivo y el ritmo propios del síndrome.']],
      monitor:'Reevaluar presión, estado neurológico y perfusión en cada ajuste. Ante hipoperfusión, hipotensión, bradicardia, bloqueo o broncoespasmo, interrumpir la titulación y reevaluar el agente y el objetivo.',
      destination:'Continuar en una unidad monitorizada con apoyo del equipo responsable del órgano afectado.',
      warning:'No extrapolar un objetivo general a cuadros aórticos, ictus, edema pulmonar o síndrome coronario.',
    },
    {
      id:'no-injury',label:'Elevación sin daño agudo demostrado',
      checks:[pressureReview,'La evaluación clínica descarta daño agudo de órgano y criterios de emergencia hipertensiva.'],
      initial:'Repetir la medición en condiciones adecuadas y comprobar síntomas y dolor.',
      steps:[['Factores reversibles','Revisar precipitantes, adherencia y tratamiento habitual.']],
      monitor:'Repetir presión y exploración. Reclasificar si aparecen síntomas o signos de lesión aguda.',
      destination:'Acordar seguimiento tras la reevaluación clínica. La cifra aislada no decide el alta.',
      warning:'Evitar reducciones IV bruscas por una cifra aislada.',
    },
  ],
  'cns-infection':[
    {
      id:'bacterial-lp',label:'Meningitis bacteriana con punción inmediata segura',
      checks:[infectionReview,'He confirmado sospecha bacteriana y que la punción lumbar es segura y no demora el antibiótico.'],
      initial:infectionInitial,
      steps:[['Muestras','Obtener líquido cefalorraquídeo si continúa siendo seguro y no retrasa el tratamiento.'],['Cobertura bacteriana',bacterialStep,undefined,undefined,bacterialBase]],
      monitor:'Vigilar conciencia, crisis y perfusión. Revisar celularidad, glucosa, proteínas, Gram, cultivo y pruebas moleculares del LCR. Ajustar cobertura al resultado. '+csfCulture,
      destination:meningitisDestination,warning:'Si la punción deja de ser segura, diferirla sin retrasar los antimicrobianos.',
    },
    {
      id:'bacterial-defer',label:'Meningitis bacteriana con punción diferida',
      checks:[infectionReview,'He confirmado sospecha bacteriana y que la punción es insegura o demoraría el tratamiento.'],
      initial:infectionInitial,steps:[['Cobertura bacteriana',bacterialStep,undefined,undefined,bacterialBase]],
      monitor:'Reevaluar conciencia, crisis y perfusión tras estabilizar. Revisar por qué se difirió la punción y realizarla en cuanto sea segura, aunque se haya iniciado el antibiótico. Revisar cultivos y pruebas moleculares para adaptar la cobertura. '+csfCulture,
      destination:meningitisDestination,warning:'No esperar a la TC ni a la punción para tratar. Valorar indicaciones específicas de neuroimagen.',
    },
    {
      id:'hsv',label:'Sospecha de encefalitis herpética',primary:'c4a25c83a19d11',
      checks:['He confirmado sospecha de encefalitis y evaluado la posible necesidad de cobertura bacteriana simultánea.',
        'He comprobado alergias, función renal, ajuste, hidratación y compatibilidad del aciclovir IV.',
        'He revisado el aclaramiento de creatinina del adulto, el estado de diálisis y el horario aplicable antes de individualizar el antiviral.'],
      initial:infectionInitial,
      steps:[['Cobertura antiviral','Iniciar aciclovir IV empírico sin esperar la confirmación etiológica.'],
        ['Seguridad renal','Referencia española de seguridad. Verificar ficha local, ajuste por función renal e hidratación adecuada durante la perfusión.','df183fdac2172b'],
        ['Conciliación del antiviral','Para la ficha española 81361 cotejar la columna de encefalitis y el aclaramiento de creatinina del adulto en ml/min. No usar la tabla pediátrica. En hemodiálisis, coordinar la administración tras la sesión. Si el aclaramiento cambia o el intervalo es ambiguo, revisar la pauta con el equipo experto.','df183fdac2172b']],
      monitor:'Vigilar conciencia, crisis, función renal y diuresis. Revisar microbiología y la indicación de continuar el antiviral.',
      destination:infectionDestination,warning:'No confundir encefalitis con estado poscrítico o alteración metabólica. El antiviral no sustituye la cobertura antibacteriana cuando también se sospecha meningitis bacteriana.',
    },
  ],
  'upper-gi-bleeding':[
    {
      id:'peptic',label:'Probable hemorragia por úlcera péptica',
      checks:['He revisado estabilidad, antitrombóticos y posibles signos de hipertensión portal. El origen probable es ulceroso.'],
      initial:bleedInitial,
      steps:[['Control endoscópico',ulcerTiming+' Valorar IBP IV según protocolo sin retrasar la endoscopia.'],['Preparación selectiva',ulcerPrep],['Hemostasia y prevención','En Forrest Ia, Ib o IIa coordinar hemostasia mecánica o térmica. En IIb individualizar manejo del coágulo con equipo experto. Tras hemostasia de alto riesgo valorar IBP de alta dosis durante 72 h según protocolo. Sin pauta predeterminada.']],
      monitor:'Vigilar pérdidas, hemoglobina y perfusión. Ante recidiva ulcerosa, repetir endoscopia terapéutica. Investigar y tratar H. pylori. Si la prueba inicial es negativa, programar una nueva comprobación por posibles falsos negativos. Verificar erradicación tras el tratamiento. Revisar AINE y coordinar reintroducción de antitrombóticos.',
      destination:'Coordinar de inmediato con digestivo y anestesia si persiste inestabilidad. Valorar embolización si fracasa la segunda hemostasia y cirugía si no es viable o falla.',
      warning:'Usar Glasgow–Blatchford junto con juicio clínico. Solo valorar seguimiento ambulatorio con riesgo muy bajo, estabilidad, sin sangrado activo ni otra indicación de ingreso y seguimiento fiable. En shock no decidir la transfusión solo por la hemoglobina. No usar adrenalina como única técnica hemostática.',
    },
    {
      id:'variceal',label:'Sospecha de sangrado varicoso en cirrosis',primary:'d258c7d1edb367',
      checks:['He confirmado cirrosis y sospecha varicosa. He revisado alergias, resistencia local, antitrombóticos y contraindicaciones de los vasoactivos.'],
      initial:bleedInitial,
      steps:[['Vasoactivo','Iniciar tratamiento vasoactivo según protocolo de hemorragia varicosa. Sin selección automática ni orden farmacológica.','650cfc0529a898'],
        ['Duración y tolerancia','Baveno VII §6.5 recoge 2–5 días como referencia. Conciliar con hepatología la duración y los criterios de acortamiento del protocolo vigente según evolución y tolerancia.','d258c7d1edb367'],
        ['Profilaxis desde el ingreso','Iniciar profilaxis antibiótica desde el ingreso en cirrosis con hemorragia digestiva alta. Revisar alergias, profilaxis previa con quinolonas y resistencia local. Según Baveno VII §6.9, considerar ceftriaxona IV en cirrosis avanzada en centros con alta prevalencia de resistencia a quinolonas y en pacientes con profilaxis previa con quinolonas. Ajustarse a la epidemiología y política antimicrobiana locales, sin selección automática.','d258c7d1edb367',
          'Conciliar la alergia de inmediato antes de elegir el antibiótico. Revisar con el equipo la profilaxis desde el ingreso en cirrosis, las resistencias y las alternativas del protocolo local. Sin selección automática.'],
        ['Control del foco','Tras reanimación, organizar endoscopia dentro de las 12 h desde la presentación. Si persiste inestabilidad, actuar tan pronto como sea seguro. Valorar ligadura en varices esofágicas y técnica específica experta en gástricas.'],
        ['Derivación según anatomía','Confirmar el origen con endoscopia. Si se confirma GOV2 o IGV1, coordinar control endoscópico especializado y tratamiento vascular definitivo según anatomía. No extrapolar la ligadura esofágica. Sin clasificación automática del foco.','650cfc0529a898']],
      monitor:'Vigilar perfusión, pérdidas y hemoglobina. Reevaluar control endoscópico y riesgo de resangrado.',
      destination:'Ante hemorragia varicosa aguda, organizar vigilancia en cuidados intensivos o intermedios. Coordinar con hepatología y digestivo. Ante hemorragia no controlada, activar derivación urgente para TIPS de rescate. Valorar TIPS precoz si alto riesgo y coordinar profilaxis secundaria. La valoración precoz no debe retrasar el rescate si el sangrado sigue sin control.',
      warning:'Distinguir varices gástricas de esofágicas antes de elegir la técnica. No generalizar la ligadura.',
    },
  ],
  'cardiac-tamponade-pericardial-emergency':[
    {
      id:'percutaneous',label:'Taponamiento médico con acceso percutáneo seguro',
      checks:['He verificado ecógrafo, protección estéril, material de acceso, guía, catéter, monitorización ECG y equipo de reanimación.',
        'He comparado ventanas y confirmado un trayecto visible sin órganos interpuestos y disponibilidad de rescate quirúrgico.',
        'He confirmado compromiso hemodinámico y derrame accesible por imagen, con equipo experto disponible.',
        'He descartado indicaciones de drenaje quirúrgico, incluida sospecha de disección aórtica o rotura cardiaca.'],
      initial:tamponadeInitial,
      steps:[['Material y rescate previstos','Preparar campo y funda estériles, ecógrafo, material de acceso, guía, catéter y sistema de drenaje. Comprobar ECG continuo, equipo de reanimación y acceso a cirugía.','9525d2f8dec99e'],
        ['Drenaje guiado','Preparar pericardiocentesis con imagen en tiempo real, monitorización y técnica estéril. Seleccionar por imagen el trayecto seguro más corto. Aspirar gradualmente y verificar respuesta clínica y ecográfica. Valorar dejar un catéter. Orientar el estudio del líquido a la sospecha infecciosa, neoplásica o inflamatoria sin demorar la estabilización. Detener y escalar ante arritmia, lesión, sangrado o neumotórax.','9525d2f8dec99e'],
        ['Control del acceso','Si se pierde la visualización, el aspirado es inesperado o la guía ofrece resistencia, detener el avance, reevaluar por imagen y solicitar ayuda experta. Ante sospecha de lesión, activar rescate quirúrgico.','9525d2f8dec99e'],
        ['Control posterior previsto','Si se deja catéter, verificar posición por imagen, fijación, permeabilidad, débito y evolución ecográfica y hemodinámica. Documentar los hallazgos reales por separado. La preparación no acredita un drenaje realizado.','9525d2f8dec99e']],
      monitor:tamponadeMonitor,destination:'Ingreso en críticos. Escalar a cirugía ante aspiración fallida, sangrado, lesión o shock persistente.',
      warning:'Evitar reducir la precarga. Si la vía aérea requiere intervención, preparar drenaje y reanimación con el operador más experto. La sedación y la presión positiva pueden precipitar colapso.',
    },
    {
      id:'surgical',label:'Taponamiento de resolución quirúrgica',
      checks:['He confirmado compromiso hemodinámico y causa quirúrgica probable o acceso percutáneo inseguro o fallido.'],
      initial:tamponadeInitial,
      steps:[['Control quirúrgico','Coordinar cirugía urgente y soporte de perfusión como puente, sin retrasar el control de la causa. Identificar hemopericardio traumático, disección, rotura, coágulo, colección loculada o infección purulenta.']],
      monitor:tamponadeMonitor,destination:'Coordinar traslado inmediato al equipo quirúrgico y vigilancia posterior en críticos.',
      warning:'Ante sospecha de disección tipo A, evitar el vaciado pericárdico completo de rutina por riesgo de agravar la hemorragia.',
    },
  ],
  'tension-pneumothorax':[
    {
      id:'catheter',label:'Descompresión pleural con catéter',
      checks:[pleuralCheck,pleuralContext,'He verificado competencia del operador, equipo disponible y acceso a drenaje definitivo.','El equipo entrenado ha confirmado lado, sitio, dispositivo y rescate para descompresión con catéter según protocolo.'],
      initial:pleuralInitial+' '+pleuralSafety,
      steps:[['Descompresión inmediata','Preparar descompresión pleural urgente con catéter según protocolo. Confirmar acceso y respuesta clínica al intervenir. Si el acceso falla, evitar intentos ciegos repetidos y escalar al equipo de rescate.'],pleuralDrain],
      monitor:pleuralMonitor+' Descartar obstrucción o mala posición del dispositivo. Si falla, activar de inmediato el rescate por equipo capacitado, incluida toracostomía si procede.',destination:pleuralDestination,
      warning:'La mejoría inicial no excluye recurrencia. El catéter de descompresión no sustituye al drenaje definitivo.',
    },
    {
      id:'open',label:'Toracostomía abierta',
      checks:[pleuralCheck,pleuralContext,'He verificado competencia del operador, equipo disponible y acceso a drenaje definitivo.','El contexto y el protocolo permiten toracostomía abierta. El equipo experto ha confirmado lado, sitio, material y rescate.'],
      initial:pleuralInitial+' '+pleuralSafety,
      steps:[['Descompresión inmediata','Preparar toracostomía abierta urgente por personal entrenado según protocolo. Confirmar acceso y respuesta clínica al intervenir. Si el acceso falla, evitar intentos ciegos repetidos y escalar al equipo de rescate.'],pleuralDrain],
      monitor:pleuralMonitor+' Si fracasa la toracostomía, reevaluar permeabilidad y acceso con el equipo experto y coordinar drenaje definitivo urgente.',destination:pleuralDestination,
      warning:'Una ecografía limitada no excluye el cuadro. No retrasar el control de la causa por medidas de soporte.',
    },
  ],
  'undifferentiated-shock':[
    {
      id:'hypovolemic',label:'Fenotipo hipovolémico o hemorrágico',
      checks:[shockPhenotype+' Fenotipo de trabajo: hipovolémico o hemorrágico.',shockCause,
        'He valorado si hay hemorragia. Si la hay, sigue la vía de hemoderivados y control del foco y no cristaloide repetido.'],
      initial:shockInitial,
      steps:[['Hemorragia: hemoderivados y control del foco','Si hay hemorragia, activar la vía de hemoderivados y de control del foco. No repetir cristaloide como tratamiento de la hemorragia. En el contexto traumático, seguir trauma-major-hemorrhage. En la gestación, seguir obstetric-emergencies.'],
        ['Líquido solo si procede','Dar líquido solo si es probable que responda y no hay congestión. Con fenotipo incierto, usar alícuotas pequeñas con reevaluación tras cada una.'],
        ['Derivación a la causa',shockRoute]],
      monitor:shockMonitor,destination:shockDestination,
      warning:'La hemorragia no se trata con cristaloide repetido. '+shockBlind,
    },
    {
      id:'distributive',label:'Fenotipo distributivo (séptico, anafiláctico, neurogénico o suprarrenal)',
      checks:[shockPhenotype+' Fenotipo de trabajo: distributivo.',shockCause,
        'He valorado el síndrome concreto (séptico, anafiláctico, neurogénico o suprarrenal). El shock neurogénico solo se considera tras abordar la hemorragia y otras causas.'],
      initial:shockInitial,
      steps:[['Vasopresor y control del foco concordantes','Ante shock distributivo persistente, iniciar pronto vasopresor y control del foco concordantes con el síndrome. No iniciar a ciegas el tratamiento de sepsis si la fisiología no está clasificada.'],
        ['Líquido solo si procede','Dar líquido solo si es probable que responda y no hay congestión, con reevaluación dinámica.'],
        ['Derivación a la causa','Infección plausible: sepsis-shock. Reacción alérgica: anaphylaxis. Sospecha endocrina: adrenal-crisis. Causa relacionada con el embarazo: obstetric-emergencies. Consultar el módulo de perfusiones de vasoactivos e inotrópicos para posición y seguridad. Sus pautas no se seleccionan aquí.']],
      monitor:shockMonitor,destination:shockDestination,
      warning:shockBlind,
    },
    {
      id:'cardiogenic',label:'Fenotipo cardiogénico',
      checks:[shockPhenotype+' Fenotipo de trabajo: cardiogénico, con fallo ventricular o congestión.',shockCause,
        'He descartado una causa obstructiva (TEP, taponamiento o neumotórax a tensión) antes de derivar al circuito cardiogénico.'],
      initial:shockInitial,
      steps:[['Sin volumen automático','Ante congestión, no dar líquido. Con fallo ventricular, sin bolos grandes automáticos: derivar a cardiogenic-shock, que valora una prueba de volumen pequeña solo si es plausible una hipovolemia verdadera o un ventrículo derecho dependiente de precarga. No iniciar a ciegas tratamiento de sepsis. No aplicar pautas cardiogénicas sin confirmar el fenotipo.'],
        ['Derivación a la causa','Derivar a cardiogenic-shock para estadio SCAI, causa, presión y bajo gasto. El infarto agudo y las lesiones mecánicas se tratan en esa guía.']],
      monitor:shockMonitor,destination:shockDestination,
      warning:shockBlind,
    },
    {
      id:'obstructive',label:'Fenotipo obstructivo (TEP masivo, taponamiento, neumotórax a tensión)',
      checks:[shockPhenotype+' Fenotipo de trabajo: obstructivo.',shockCause,
        'He identificado la sospecha obstructiva concreta (TEP masivo, taponamiento o neumotórax a tensión) y la derivo a su guía. No la trato como shock cardiogénico.'],
      initial:shockInitial,
      steps:[['Derivación a la causa obstructiva','Tratar la causa obstructiva con su guía propia: pulmonary-embolism, cardiac-tamponade-pericardial-emergency o tension-pneumothorax. Su tratamiento definitivo difiere del shock cardiogénico. Esta propuesta no selecciona líquido ni vasoactivos para ellas.']],
      monitor:shockMonitor,destination:shockDestination,
      warning:'Un valor normal o una ecografía limitada negativa no descartan el shock. '+shockBlind,
    },
    {
      id:'mixed',label:'Fenotipo mixto o aún sin clasificar',
      checks:[shockPhenotype+' Fenotipo de trabajo: mixto o sin clasificar.',shockCause],
      initial:shockInitial,
      steps:[['Líquido solo con probable respuesta','Dar líquido solo si es probable que responda y no hay congestión. Con fenotipo incierto, usar alícuotas pequeñas con reevaluación dinámica (por ejemplo, elevación pasiva de las piernas con cambio del volumen sistólico, si es factible).'],
        ['Búsqueda dirigida de la causa','Usar ecografía cardiaca, pulmonar, venosa y abdominal dirigida solo como complemento de la historia, la exploración y la imagen formal. Identificar fallo ventricular, congestión, derrame pericárdico, neumotórax, líquido libre y foco probable.'],
        ['Derivación a la causa',shockRoute]],
      monitor:shockMonitor,destination:shockDestination,
      warning:shockBlind+' Considerar shock neurogénico solo tras abordar la hemorragia y otras causas.',
    },
  ],
  'cardiogenic-shock':[
    {
      id:'cs-hypotension',label:'Shock cardiogénico con hipotensión que compromete la perfusión',
      checks:[csPump+' Hay hipotensión que amenaza la perfusión.',csObstructive],
      initial:csInitial,
      steps:[['Tratar la causa','Activar la reperfusión en el infarto agudo, corregir la arritmia inestable y buscar tratamiento estructural o cardiotorácico urgente ante rotura del músculo papilar, septal o de pared libre o catástrofe valvular.'],
        ['Primero la presión','Con hipotensión que amenaza la perfusión, la noradrenalina es un primer inopresor razonable mientras se trata la causa. Titular a un objetivo individualizado de presión y perfusión, con registro de ritmo, perfusión de las extremidades, diuresis y lactato. Esta propuesta no fija dosis, concentración ni velocidad. Consultar el módulo de perfusiones de vasoactivos e inotrópicos como fuente única, sujeto a producto y protocolo local; la calculadora de perfusiones solo es una herramienta de cálculo.','bfd0b6b2c71ce2'],
        ['Oxígeno, ventilación y volumen',csOxygen+' Sin bolos grandes automáticos. Si es plausible una hipovolemia verdadera o un shock derecho dependiente de precarga, solo una prueba de volumen pequeña con reevaluación inmediata de pulmón, congestión venosa y perfusión. Detener si empeora la congestión o no mejora la perfusión.','c7afbb59e77492'],
        ['Escalada sin automatismos',csReflex]],
      monitor:csMonitor,destination:csDestination,
      warning:'La presión adecuada no excluye el shock. No añadir un inotrópico para corregir una hipotensión sin haber tratado antes la presión.',
    },
    {
      id:'cs-low-output',label:'Bajo gasto con presión adecuada o ya corregida',
      checks:[csPump+' Persiste la hipoperfusión por bajo gasto, aunque la presión sea adecuada.',csObstructive,
        'He corregido o descartado una presión inadecuada, una arritmia, una precarga insuficiente y una causa reversible antes de plantear un inotrópico.'],
      initial:csInitial,
      steps:[['Antes de un inotrópico','Corregir presión, ritmo, precarga y causa reversible. Valorar la perfusión y no una cifra aislada de presión. Sin bolos grandes automáticos.'],
        ['Inotrópico selectivo','Añadir un inotrópico solo ante hipoperfusión persistente por bajo gasto, tras corregir presión, ritmo, precarga y causa reversible. Titular según perfusión y gasto cardiaco. Detener o reducir ante taquiarritmia, isquemia o hipotensión que empeora. La milrinona no sustituye por defecto a otro inotrópico en hipotensión o insuficiencia renal. Esta propuesta no fija dosis, concentración ni velocidad.','214315df20135c'],
        ['Escalada sin automatismos',csReflex]],
      monitor:csMonitor,destination:csDestination,
      warning:'No usar un inotrópico antes de corregir presión, ritmo, precarga y causa reversible. '+csOxygen,
    },
    {
      id:'cs-reperfusion',label:'Infarto agudo de miocardio como causa del shock',
      checks:[csPump+' La causa probable es un infarto agudo de miocardio.'],
      initial:csInitial,
      steps:[['Reperfusión','Tratar la causa de inmediato. Activar la reperfusión del infarto agudo con el equipo de cardiología y la vía de shock.'],
        ['Soporte mientras se trata la causa','Aplicar la rama de presión o de bajo gasto que corresponda. '+csReflex],
        ['Complicaciones mecánicas','Si hay sospecha de lesión mecánica, obtener ecocardiografía experta y tratamiento estructural o cardiotorácico urgente.']],
      monitor:csMonitor,destination:csDestination,
      warning:'Reperfundir no sustituye la reevaluación del estadio SCAI. '+csReflex,
    },
    {
      id:'cs-mechanical',label:'Arritmia inestable o lesión mecánica y valvular',
      checks:[csPump+' La causa probable es una arritmia inestable o una lesión mecánica o valvular.',csObstructive],
      initial:csInitial,
      steps:[['Arritmia inestable','Corregir la arritmia inestable. Consultar adult-arrhythmias para el circuito de arritmias.'],
        ['Lesión estructural','Buscar tratamiento estructural o cardiotorácico urgente ante rotura del músculo papilar, septal o de pared libre o catástrofe valvular. Obtener ecocardiografía experta y hemodinámica invasiva si el fenotipo o la respuesta siguen inciertos.'],
        ['Escalada sin automatismos',csReflex]],
      monitor:csMonitor,destination:csDestination,
      warning:csReflex,
    },
    {
      id:'cs-obstructive',label:'Sospecha obstructiva · no es fallo primario de bomba',
      checks:['He identificado una sospecha de causa obstructiva (TEP, taponamiento o neumotórax a tensión) y la derivo a su guía. Esta rama no propone tratamiento cardiogénico.'],
      initial:csInitial,
      steps:[['Derivación a la causa obstructiva','Tratar la causa obstructiva con su guía propia: pulmonary-embolism, cardiac-tamponade-pericardial-emergency o tension-pneumothorax. Su tratamiento definitivo difiere del shock cardiogénico. Esta propuesta no selecciona vasoactivo ni inotrópico para estas causas.']],
      monitor:csMonitor,destination:csDestination,
      warning:'No tratar un shock obstructivo como cardiogénico. '+csReflex,
    },
  ],
};

const pregnancyReferral='Si hay gestación o una causa relacionada con el embarazo, seguir la guía obstétrica obstetric-emergencies.';
const pregnancyMinorReminder='Si puede haber gestación, confirmar con test de embarazo y, si es positivo, seguir también la guía obstétrica.';
const scope='He confirmado que se trata de un adulto no gestante y he revisado alergias, medicación e interacciones del episodio.';
// Explicit textual exclusions and obstetric-history phrases are removed from the normalized free text.
// Any remaining risk term (including postpartum/puerperium) or an uncertainty phrase always counts as
// gestation; uncertainty phrases are never cancelled by a negation. "Retraso menstrual" and "amenorrea"
// are neither risk nor uncertainty terms. Age and sex are never used to infer gestation. Detection is
// limited to free text (history and reviewed literals) and does not replace clinical assessment;
// ambiguous or inconclusive text always refers to both guides (pediatric-shock and obstetric-emergencies).
const pregnancyRiskText=/\b(?:embarazada|gestante|primigesta|multigesta|gestacion|embarazo|pregnant|pregnancy|gestation|gravida|gravidez|gestacao|puerperio|puerpera|posparto|postparto|post-parto|pos-parto|postpartum)\b/u;
const pregnancyExclusionText=/\b(?:no (?:gestante|embarazada|gravida|embarazo|gestacion)|sin (?:embarazo|gestacion)|embarazo descartado|gestacion descartada|not pregnant|no pregnancy|pregnancy (?:excluded|ruled out)|sem gravidez|nao gravida|niega (?:embarazo|gestacion)|test de embarazo negativo|prueba de embarazo negativa|embarazo negativo|descarta(?:do)? embarazo|negative pregnancy test|denies pregnancy|teste de gravidez negativo|nega gravidez)\b/gu;
// Afirmaciones de incertidumbre: cuentan siempre como riesgo y no pueden ser eliminadas por una negación.
const pregnancyUncertainText=/\b(?:no (?:se )?(?:ha )?(?:descartado|descarta|excluido|excluye)\b[^.;\n]{0,40}\b(?:embarazo|gestacion)|sospecha de embarazo|posible embarazo|probable embarazo|embarazo no confirmado)\b/u;
// Antecedentes obstétricos: embarazo previo no equivale a gestación actual y solo se eliminan como frase.
const pregnancyHistoryText=/\b(?:embarazo ectopico hace|embarazos previos|gestaciones previas|gesta previa|aborto previo|embarazo previo|antecedente de embarazo|historia de embarazo)\b/gu;
function pregnancyStated(episode:EpisodePlanFacts){
  const text=[episode.caseText,...(episode.reviewLiterals??[]).map(item=>item.text)].join('\n')
    .normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(pregnancyUncertainText.test(text))return true;
  const rest=text.replace(pregnancyExclusionText,' ').replace(pregnancyHistoryText,' ');
  return pregnancyRiskText.test(rest);
}

/** Browse without satisfying checks or creating episode actions. */
export function guideAlternatives(key:GuideKey):readonly Readonly<Branch>[] {
  return branches[key];
}

export function guideBranches(key:GuideKey):readonly Option[]{
  return branches[key].map(({id,label,checks})=>({id,label,checks:[scope,...checks]}));
}

// Only reasons explicitly recorded by the reviewer belong in the episode.
// Keep labels separate from the therapeutic instructions of the options.
export const contraindicated='Contraindicación presente';
export const reviewReasons=['No corresponde al contexto actual','Precaución o contraindicación revisada',
  'Pendiente de información adicional','Se prioriza otra alternativa','Recurso no disponible',contraindicated] as const;

export function otherAlternatives(key:GuideKey,branchId:string,option?:string,focus?:string){
  return [
    ...branches[key].filter(b=>b.id!==branchId).map(b=>({id:b.id,label:b.label})),
    ...guideChoices(branchId).filter(c=>c.id!==option&&c.id!==focus).map(c=>({id:c.id,label:c.label})),
  ];
}

export const pendingScope:Record<GuideKey,string>={
  'potassium-emergencies':'Sin cálculo de reposición IV total. La transcripción manual no autoriza ajuste renal ni rescate automático.',
  'hypertensive-emergencies':'Sin titulación automática. Verificar objetivo, exposición acumulada y tolerancia antes de cada ajuste.',
  'cns-infection':'Cobertura adicional según OMS B.2.2. Sin selección automática por edad. IMP12-SNC-01 · selección manual aprobada en simulación. Vancomicina solo como primera dosis manual en simulación si se confirma por separado. Sin mantenimiento. Cobertura adicional, ajustes y duración requieren conciliación con el protocolo.',
  'upper-gi-bleeding':'Sin pauta predeterminada de IBP ni vasoactivo. IMP12-HDA-01 e IMP12-HDA-02 · selección manual aprobada en simulación y conciliación por producto. IBP intermitente solo de consulta.',
  'cardiac-tamponade-pericardial-emergency':'La propuesta no valida la técnica, el volumen de drenaje ni el soporte definitivo.',
  'tension-pneumothorax':'Técnica y material previstos sujetos a comprobación. No acredita descompresión ni drenaje realizados.',
  'undifferentiated-shock':'Clasificación de fenotipo y derivación a la guía de la causa. Sin líquido, vasopresor ni tratamiento de sepsis o cardiogénico seleccionados de forma automática. Sin pautas de hemoderivados ni de perfusión. No acredita reanimación realizada.',
  'cardiogenic-shock':'Sin pauta individual de vasopresor ni de inotrópico. Dosis, rango de inicio, preparación, concentración y fórmula de bomba: fuente única en vasoactive-inotrope-infusions, cuyas pautas siguen pendientes de revisión clínica y sujetas a producto y protocolo local. La calculadora de perfusiones solo es una herramienta de cálculo. Esta guía no lleva cifras de fármaco. No usar adrenalina, dopamina, doble inotrópico ni soporte circulatorio mecánico temporal de forma refleja. No acredita reperfusión ni soporte realizados.',
};

// Detect explicit conflicts only. Free text cannot establish anatomical suitability.
export function pleuralOptions(branch:string){
  const sites=branch==='catheter'?['Intercostal lateral','Intercostal anterior']:branch==='open'?['Intercostal lateral']:[];
  const devices=branch==='catheter'?['Catéter de descompresión']:branch==='open'?['Equipo de toracostomía abierta y tubo de drenaje']:[];
  return {sites,devices};
}

export function pleuralKey(branch:string,{side,site,device}:Selection){
  const {sites,devices}=pleuralOptions(branch);
  if(!['derecho','izquierdo'].includes(side??'')||!sites.includes(site??'')||!devices.includes(device??''))return '';
  return [branch,side,site,device].join('|');
}

export function pleuralIssue(branch:string,s:Selection){
  const key=pleuralKey(branch,s);
  if(!key)return 'Completar lado, sitio anatómico y dispositivo previstos según la técnica.';
  return s.pleuralConfirmation===key?'':'Confirmar explícitamente lado, sitio y material con el protocolo local.';
}

export function buildGuideCase(key:GuideKey,branchId:string,answers:Answers,episode:EpisodePlanFacts,sample?:Sample,selection:Selection&SncBSelection={}):PlanSnapshot{
  const {hold,exclude,blocks,missing}=actionChecks();
  const branch=branches[key].find(b=>b.id===branchId);
  const id=key+'-'+branchId;
  const age=episode.values.age;
  if(!branch)hold('*','Seleccionar una rama clínica de esta guía.');
  if(!age||!/^\d+(?:\.\d+)?$/u.test(age)||Number(age)>120)hold('*','Registrar una edad válida en años en la historia.');
  else if(Number(age)<18){
    if(key==='undifferentiated-shock'||key==='cardiogenic-shock'){
      const pediatric=key==='undifferentiated-shock'?'Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock. Neonatos y quemados requieren sus vías específicas.':'Fuera del alcance de adulto. En niños, cargar la guía pediatric-shock.';
      if(pregnancyStated(episode))
        exclude(id,'Menor gestante: fuera del alcance de adulto. Cargar la guía pediatric-shock y la guía obstétrica obstetric-emergencies. '+pregnancyMinorReminder,'NO INDICADO');
      else exclude(id,pediatric+' '+pregnancyMinorReminder,'NO INDICADO');
    }
    else exclude(id,'Fuera del alcance de adulto.','NO INDICADO');
  }
  if(episode.blocking||episode.conflicts.length||episode.needsReview.length)
    hold('*','Resolver los bloqueos, discrepancias y datos pendientes de revisión en la historia.');
  if(!branch)return {missing,blocks,actions:[],initial:[],lines:[],monitoring:[],destination:[],warnings:[],sourceIds:[]};
  const match=key==='potassium-emergencies'&&sample?checkGuideSample(branchId,sample):undefined;
  if(match?.reason)hold('*',match.reason);
  if(key==='potassium-emergencies'&&sample){
    const history=episode.reviewLiterals?.length?episode.reviewLiterals:[{text:episode.caseText,document:'Historia'}];
    const observations=compareSample(history,sample);
    if(observations.some(o=>o.discrepancy))
      hold('*','Conciliar el potasio de la historia y la transcripción. Confirmar valor y unidad en la fuente antes de vincular.');
    if(observations.length&&(!sample.origin||!sample.date||!sample.time))
      hold('*','Confirmar origen, fecha y hora de la muestra antes de cotejar la cifra de la historia.');
  }
  const doc=guideReference(key);
  const source=branch.primary??key;
  const choice=guideChoices(branchId).find(c=>c.id===selection.option);
  const focus=branchId==='variceal'&&selection.focus?
    guideChoices(branchId).find(c=>isVaricealFocus(c.id)&&c.id===selection.focus):undefined;
  if(selection.option&&isVaricealFocus(selection.option)){
    hold('*','El control del foco requiere su propia selección y confirmación de localización.');
  }
  if(selection.focus&&!focus){
    hold('*','El control del foco debe corresponder a una única localización varicosa.');
  }
  for(const selected of [choice,focus]){
    if(selected&&Object.hasOwn(selection.considered??{},selected.id))
      hold('*','Una alternativa descartada no puede incluirse en la propuesta. Revisar el motivo.');
  }
  if(branchId==='variceal'&&guideChoices(branchId).filter(c=>!isVaricealFocus(c.id))
    .every(c=>selection.considered?.[c.id]===contraindicated)){
    hold('*','Todos los vasoactivos de esta rama constan como contraindicados. Requiere revisión especializada.');
  }
  const renal=choice?.id==='pump'?checkKclReview(selection):undefined;
  const product=renal?.product;
  // A product contraindication excludes that option only. The branch awaits a safe alternative.
  if(renal?.excluded)exclude(id+'-option',renal.issue,'CONTRAINDICADO');
  else if(renal?.issue)hold('*',renal.issue);
  const profile=regimens(branchId,selection).find(p=>p.id===selection.regimen);
  if(selection.regimen&&!profile||selection.reviewedRegimen&&selection.reviewedRegimen!==profile?.id)
    hold('*','Revisar la modalidad. No corresponde a esta rama, producto o alternativa.');
  const peripheral=profile?.product?checkPeripheralKcl(selection):undefined;
  if(peripheral?.issue)hold('*',peripheral.issue);
  if(profile){
    if(selection.reviewedRegimen!==profile.id||profile.option&&(!choice||selection.confirmed!==true||choiceIssue(choice,sample)||renal?.issue))
      hold('*','Confirmar por separado los criterios y las exclusiones de la modalidad seleccionada.');
    if(profile.eligible&&!profile.eligible(episode,sample))
      hold('*','Valor ausente o incompatible con la modalidad. Verificar edad, peso actual, aclaramiento de creatinina o muestra según corresponda.');
    if(profile.id==='gp-pharm'&&(focus?.id!=='esophageal'||selection.focusConfirmed!==true))
      hold('*','Confirmar por separado el foco esofágico para esta presentación.');
  }
  if(key==='tension-pneumothorax'&&(profile||selection.side||selection.site||selection.device||selection.pleuralConfirmation)){
    const issue=pleuralIssue(branchId,selection);
    if(issue)hold('procedure',issue);
  }
  if(selection.prophylaxis&&branchId!=='variceal')hold('*','Profilaxis fuera de la rama varicosa.');
  const contextual=profile?.id.startsWith('shift-')&&isModerate(sample);
  if(contextual&&selection.moderate!==true)hold('*','Confirmar por separado la indicación contextual de redistribución en hiperpotasemia moderada.');
  if(profile?.trandate){
    const issue=trandateIssue(selection,episode.allergies);
    if(issue)hold('*',issue);
  }
  if(profile?.id==='aorta-labetalol'&&/\b(?:esmolol|brevibloc)(?=\b|\d)/iu.test(episode.meds.normalize('NFKC')))
    hold('*','Conciliar esmolol antes de proponer Trandate. No combinar.');
  const reconcileBetaLactam=needsBetaLactamReview(episode.allergies);
  if((selection.listeria||profile?.id==='normon-meningitis'||selection.prophylaxis===true)&&reconcileBetaLactam)
    hold('*','Conciliar alergia a betalactámicos con infecciosas antes de proponer esta cobertura.');
  const amp=selection.listeria?noridem(episode,selection):undefined;
  if(amp?.issue)hold('*',amp.issue);
  const vancomycinIssue=vancomycinReviewIssue(episode.allergies);
  const bacterialSnc=key==='cns-infection'&&(branchId==='bacterial-lp'||branchId==='bacterial-defer');
  const individualSnc=bacterialSnc&&selection.vanRequest===true;
  const severeDeclared=key==='cns-infection'&&selection.vanSevereAllergy==='yes';
  const severe=bacterialSnc&&severeDeclared;
  if(severe&&selection.resistance&&!individualSnc)hold('*',sncBAllergyNote);
  if(selection.resistance&&vancomycinIssue&&!individualSnc)hold('*',vancomycinIssue);
  const snc=individualSnc?evaluateSncB(episode,selection,vancomycinIssue,
    selection.resistance===true&&profile?.id==='normon-meningitis'&&selection.reviewedRegimen===profile.id):undefined;
  const extra=additionalCoverage.filter(p=>p.id==='listeria'?selection.listeria===true:selection.resistance===true&&!individualSnc);
  if(extra.length&&profile?.id!=='normon-meningitis')hold('*','La cobertura adicional exige confirmar la pauta de base compatible. Revisar alergias y riesgo.');
  const adjunct=selection.adjunct?adjunctFor(branchId,selection):undefined;
  if(selection.adjunct&&(!adjunct||selection.adjunct!==adjunct.id||!choice||choiceIssue(choice,sample)||
    key==='potassium-emergencies'&&!(Number(sample?.value.replace(',','.'))>=6.5)))
    hold('*','El adyuvante requiere la fase principal y sus criterios confirmados.');
  const selectedProfiles=[...extra,...(adjunct?[adjunct]:[]),...(profile?[profile]:[]),...(selection.prophylaxis===true&&branchId==='variceal'?[prophylaxis]:[])];
  const citation=choice?.source??source;
  const safety=branchId==='percutaneous'||branchId==='catheter'||branchId==='open'?preparationSafety[branchId]:undefined;
  const steps:Branch['steps']=[...branch.steps];
  if(safety&&profile?.id!==safety.regimen)steps.push([safety.title,safety.detail,safety.source]);
  const sourceIds=[...new Set([source,...steps.map(step=>step[2]??source),citation,
    ...selectedProfiles.flatMap(p=>p.extra?[p.source,p.extra]:[p.source]),...(product?.source?[product.source]:[]),
    ...(snc?.line?.sources??[])])];
  if(sourceIds.some(s=>!doc.sources.some(ref=>ref.id===s&&ref.url.startsWith('https://'))))
    hold('*','Falta una fuente verificable para esta rama.');
  for(const check of [scope,...branch.checks]){
    const answer=answers[check];
    if(answer==='no')exclude(id,'Criterio no cumplido. '+check+(check===scope&&(key==='undifferentiated-shock'||key==='cardiogenic-shock')?' '+pregnancyReferral:''),'NO INDICADO');
    else if(answer!=='yes')hold('*','Pendiente de confirmar. '+check);
  }
  if(missing.length){
    const excluded=blocks.some(b=>b.exclusion&&b.targets.includes(id));
    const status=excluded?'NO INDICADO':'PENDIENTE DE DATOS';
    return {missing,blocks,actions:[{id,title:branch.label,status,source,detail:excluded?'Rama excluida.':'Rama pendiente de revisión.'}],
      initial:[],lines:[],monitoring:[],destination:[],warnings:[],sourceIds};
  }
  const actions:PlanAction[]=steps.map(([title,detail,ref,betaLactamReview,vancomycinBase],i)=>({
    id:id+'-'+i,title,status:'CONDICIONAL',source:ref??source,
    detail:vancomycinBase&&(vancomycinIssue||severe||individualSnc)?vancomycinBase+(vancomycinIssue?' '+vancomycinIssue:''):
      reconcileBetaLactam&&betaLactamReview?betaLactamReview:detail,
  }));
  const lines:Array<PlanSnapshot['lines'][number]>=[];
  for(const issue of snc?.issues??[])hold('guide-snc-b-first-dose',issue);
  if(severeDeclared){
    const historyKey=sncBAllergyHistoryKey(episode.allergies,vancomycinIssue);
    if(!historyKey||selection.vanAllergyHistory!==historyKey)
      hold('guide-snc-b-first-dose','Conciliar la alergia grave declarada con la historia actual y confirmar su reacción y gravedad antes de cerrar o exportar. La base se conserva para revisión.');
    if(severe)actions.push({id:id+'-snc-b-allergy-note',title:'Valoración especializada · meningitis comunitaria',
      status:'CONDICIONAL',detail:sncBAllergyNote,source:'cns-infection'});
  }
  const initial=match?.receipt?[match.receipt,branch.initial]:[branch.initial];
  initial.push('Criterios de selección confirmados por el revisor en simulación · '+branch.checks.join(' '));
  if(selection.option&&!choice)hold('option','Revisar la alternativa. No corresponde a esta rama.');
  if(choice){
    const issue=choiceIssue(choice,sample);
    if(issue)hold('option',issue);
    if(selection.confirmed!==true)hold('option','Confirmar indicación y exclusiones de la alternativa elegida.');
    if(!issue&&selection.confirmed===true){
      actions.push({id:id+'-option',title:'Propuesta parcial · '+choice.label,
        status:'CONDICIONAL',source:product?.source||citation,detail:(product?product.name+' · Revisión simulada de esta presentación · función renal conservada sin ajuste, diuresis garantizada y monitorizada, sin oliguria postoperatoria. '+(product.id==='es-60354'?'Demás contraindicaciones de Braun descartadas en simulación. ':'')+product.warning+'\n':'')+choice.detail+'\nCriterio confirmado en simulación · '+choice.confirm});
      if(choice.line)lines.push({...choice.line,id:'guide-'+choice.id,sources:[citation]});
    }
  }
  for(const p of selectedProfiles){
    const line=p.id==='listeria'?amp?.line:p.line;
    // Without a treatment line the action itself carries the second canonical citation.
    const refs=p.extra?[p.source,p.extra]:[p.source];
    actions.push({id:id+'-profile-'+p.id,title:'Propuesta parcial · '+p.label,status:'CONDICIONAL',
      source:p.source,...(!line&&p.extra?{extraSource:p.extra}:{}),detail:p.detail+(p===profile&&contextual?'\n'+moderateCheck:'')+(p.product?'\n'+peripheral?.detail:'')+'\nCriterio confirmado en simulación · '+p.check});
    if(line)lines.push({...line,id:'guide-profile-'+p.id,sources:refs});
  }
  // Only project the additional dose alongside the reviewed base line.
  if(snc?.line){
    if(lines.some(line=>line.id==='guide-profile-normon-meningitis'))lines.push(snc.line);
    else hold('*','Falta la cobertura antibiótica de base.');
  }
  if(focus){
    if(selection.focusConfirmed!==true)hold('focus','Confirmar localización y viabilidad del control del foco.');
    else actions.push({id:id+'-focus',title:'Propuesta parcial · '+focus.label,status:'CONDICIONAL',
      source,detail:focus.detail+'\nCriterio confirmado en simulación · '+focus.confirm});
  }
  if(key==='tension-pneumothorax'){
    const {side,site,device}=selection;
    if(!side&&!site&&!device)initial.push('Solo preparación y rescate. Lado, sitio y dispositivo sin documentar. No consta procedimiento realizado.');
    else initial.push('Propuesta técnica pendiente de ejecución · lado '+side+' · sitio previsto '+site!.trim()+' · material previsto '+device!.trim()+'. Concordancia confirmada en simulación. Confirmar de nuevo antes de intervenir.');
  }
  const alternatives=otherAlternatives(key,branchId,selection.option,selection.focus);
  const considered:string[]=[];
  for(const [other,reason] of Object.entries(selection.considered??{})){
    const alternative=alternatives.find(a=>a.id===other);
    if(!alternative||!reviewReasons.some(r=>r===reason)){
      hold('precaution','Revisar la alternativa considerada y su motivo.');
      continue;
    }
    considered.push(alternative.label+' — '+reason);
  }
  const scopeNote=lines.length?'':' Sin líneas farmacológicas individualizadas. Las menciones de fármacos no constituyen órdenes.';

  const warnings=[branch.warning,'Alcance parcial · '+pendingScope[key]+scopeNote];
  if(branchId==='hypo-iv'&&!product)warnings.push('Sin presentación de KCl seleccionada. La revisión de la rama no confirma producto, dosis ni velocidad.');
  if(product&&!peripheral)warnings.push('Presentación revisada sin pauta periférica individualizada. Los límites de la ficha no son una prescripción.');
  if(branchId==='organ-injury'&&!profile)warnings.push('Sin perfil antihipertensivo individualizado. La elección del objetivo no confirma un fármaco ni su titulación.');
  if(branchId==='variceal'){
    if(!profile)warnings.push('Sin vasoactivo individualizado. La profilaxis no sustituye la selección del vasoactivo.');
    if(!focus||selection.focusConfirmed!==true)warnings.push('Sin técnica de control del foco seleccionada y confirmada. Revisar localización y viabilidad por separado.');
  }
  if(key==='undifferentiated-shock'&&!choice)warnings.push('Sin tratamiento de la causa seleccionado. Derivar a la guía o plan de la causa. No iniciar a ciegas el tratamiento de sepsis ni el cardiogénico.');
  if(branchId==='cs-hypotension')warnings.push('Sin vasopresor individualizado. La referencia de noradrenalina no confirma producto, concentración, dosis ni velocidad.');
  if(branchId==='cs-low-output')warnings.push('Sin inotrópico individualizado. La referencia no confirma producto, concentración, dosis ni velocidad.');
  if(considered.length)warnings.push('Alternativas valoradas y NO seleccionadas por el revisor. Sin indicación de uso.\n'+considered.join('\n'));
  return {missing,blocks,actions,initial,lines,monitoring:[branch.monitor],
    destination:[branch.destination],warnings,sourceIds};
}
