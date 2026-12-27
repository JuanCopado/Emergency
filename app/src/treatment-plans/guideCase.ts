import {parseDecimal} from '../lib/format';
import {episodeNumber} from './episodeNumeric';
import {cardiovascularBranches,isCardiovascularGuide} from './cardiovascularGuides';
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
export type Branch = Option & {
  initial:string;
  steps:[title:string,detail:string,source?:string,betaLactamReview?:string,vancomycinBase?:string][];
  episodeSteps?:Branch['steps'];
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
const pregnancyReferral='Si hay gestación o una causa relacionada con el embarazo, seguir la guía obstétrica obstetric-emergencies.';
const scope='He confirmado que se trata de un adulto no gestante y he revisado alergias, medicación e interacciones del episodio.';
const adultScope='He confirmado que se trata de un adulto y he revisado alergias, medicación e interacciones del episodio.';
// H-3 (2026-12-19): en adult-arrhythmias y adrenal-crisis el criterio de alcance es neutro en todas las ramas.
const branchChecks=(key:GuideKey,branch:Pick<Option,'id'|'checks'>)=>[
  key==='adult-arrhythmias'||key==='adrenal-crisis'||isCardiovascularGuide(key)?adultScope:scope,
  ...branch.checks];

const branches:Record<GuideKey,Branch[]>={
  ...cardiovascularBranches,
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
  'headache-sah':[
    {
      id:'sah-ct-negative-lp',label:'Cefalea aguda grave · TC sin contraste negativa tras más de 6 horas desde el inicio',
      checks:['He documentado el tiempo desde el inicio de los síntomas y la realización de la TC sin contraste.','Hay más de 6 horas desde el inicio o existe un déficit neurológico nuevo, y la TC sin contraste es negativa.',
        'He revisado inicio en trueno, meningismo, esfuerzo, embarazo o posparto, inmunosupresión, cáncer y anticoagulación para valorar el riesgo residual.'],
      initial:'Identificar inicio en trueno, déficit neurológico, meningismo, inicio con esfuerzo, estado de embarazo o posparto, inmunosupresión, cáncer y anticoagulación. Usar una vía validada de HSA y documentar el tiempo desde el inicio hasta la TC. En cefalea aguda grave con TC sin contraste negativa y >6 horas desde el inicio o déficit neurológico nuevo, plantear punción lumbar.',
      steps:[['Vía diagnóstica','Tras TC sin contraste: con >6 horas desde el inicio o déficit neurológico nuevo, realizar TC sin contraste y, si la TC es negativa, realizar punción lumbar (AHA/ASA 2023 §4 rec 2, COR 1, LOE B-NR). No generalizar esta vía a estudios tardíos, de mala calidad o clínicamente discordantes.'],
        ['Punción lumbar condicional','NICE NG228 1.1.12–1.1.13: si la TC negativa se realizó >6 horas tras el inicio, considerar punción lumbar, permitiendo al menos 12 horas (≥12 h) desde el inicio antes de realizarla. ACEP 2019 (nivel C, citado vía AHA/ASA 2023 §4): si persiste riesgo residual significativo tras una TC negativa, puede plantearse punción lumbar o CTA según experiencia local y decisión compartida; no equiparar CTA con punción lumbar bajo criterios AHA clase 1.', '6171c0c204afde'],
        ['Diagnóstico alternativo y escalada','También considerar disección, trombosis venosa, emergencia hipertensiva, meningitis, glaucoma y apoplejía hipofisaria. Escalar exploración anormal, sospecha persistente de alto riesgo o deterioro clínico.']],
      monitor:'Reevaluar exploración neurológica, cefalea, presión, estado de conciencia y signos de deterioro; escalar ante cualquier empeoramiento.',
      destination:'Reevaluar y escalar a exploración anormal, sospecha persistente de alto riesgo o deterioro clínico; si se confirma HSA, derivar a centro de alto volumen con unidad neurocrítica dedicada.',
      warning:'No generalizar la vía de descarte con TC a estudios tardíos, de mala calidad o clínicamente discordantes. No convertir la regla Ottawa SAH (AHA COR 2b; ACEP nivel B) ni el «considerar» de NICE NG228 en indicaciones obligatorias. El nimodipino no es tratamiento genérico de cefalea indiferenciada ni de hipertensión y no debe retrasar la imagen diagnóstica ni la vía de cierre del aneurisma. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-ct-negative-under6h',label:'Cefalea aguda grave · TC sin contraste negativa antes de 6 horas',
      checks:['He documentado el tiempo desde el inicio y la TC se realizó dentro de las 6 horas.','No hay déficit neurológico nuevo y la exploración neurológica es normal.',
        'La TC sin contraste es moderna, técnicamente adecuada e interpretada por un lector experimentado o neurorradiólogo; no es un estudio tardío, de mala calidad o clínicamente discordante.',
        'He revisado inicio en trueno, meningismo, esfuerzo, embarazo o posparto, inmunosupresión, cáncer y anticoagulación para valorar el riesgo residual.'],
      initial:'En un paciente neurológicamente íntegro explorado dentro de las 6 horas, una TC sin contraste moderna, técnicamente adecuada e interpretada por un lector experimentado puede completar la vía de descarte según la guía local; no generalizar a estudios tardíos, de mala calidad o clínicamente discordantes.',
      steps:[['Descarte con TC moderna','En un paciente neurológicamente íntegro explorado dentro de las 6 horas, una TC sin contraste moderna, técnicamente adecuada e interpretada por un lector experimentado puede completar la vía de descarte según la guía local.'],
        ['Riesgo residual y decisión compartida','ACEP 2019 (nivel C, citado vía AHA/ASA 2023 §4): si persiste riesgo residual significativo tras una TC negativa, puede plantearse punción lumbar o CTA según experiencia local y decisión compartida; no equiparar CTA con punción lumbar bajo criterios AHA clase 1.'],
        ['Regla Ottawa SAH','En cefalea aguda grave, la regla Ottawa SAH puede considerarse bajo AHA/ASA 2023 §4 rec 4 (COR 2b, LOE B-NR) y ACEP 2019 (nivel B), mientras NICE NG228 (2022) señala alta sensibilidad y baja especificidad sin recomendar la exclusión basada en reglas.'],
        ['Diagnóstico alternativo y escalada','También considerar disección, trombosis venosa, emergencia hipertensiva, meningitis, glaucoma y apoplejía hipofisaria. Escalar exploración anormal, sospecha persistente de alto riesgo o deterioro clínico.']],
      monitor:'Reevaluar exploración neurológica, cefalea, presión, estado de conciencia y signos de deterioro; escalar ante cualquier empeoramiento.',
      destination:'Reevaluar y escalar a exploración anormal, sospecha persistente de alto riesgo o deterioro clínico; si se confirma HSA, derivar a centro de alto volumen con unidad neurocrítica dedicada.',
      warning:'No generalizar la vía de descarte con TC a estudios tardíos, de mala calidad o clínicamente discordantes. No convertir la regla Ottawa SAH (AHA COR 2b; ACEP nivel B) ni el «considerar» de NICE NG228 en indicaciones obligatorias. El nimodipino no es tratamiento genérico de cefalea indiferenciada ni de hipertensión y no debe retrasar la imagen diagnóstica ni la vía de cierre del aneurisma. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-acute-hydrocephalus',label:'HSA aneurismática confirmada · hidrocefalia aguda sintomática · neurocirugía urgente',
      checks:['HSA aneurismática confirmada con hidrocefalia aguda sintomática.',
        'He revisado en la imagen si la hidrocefalia es obstructiva o comunicante y si hay edema cerebral importante o un hematoma con efecto masa, antes de cualquier drenaje o punción lumbar.'],
      initial:'Avisar con urgencia a neurocirugía. En HSA aneurismática con hidrocefalia aguda sintomática, realizar derivación urgente de LCR mediante drenaje ventricular externo, drenaje lumbar o ambos (AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR). No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa.',
      steps:[['Derivación urgente de LCR','En HSA aneurismática con hidrocefalia aguda sintomática, realizar derivación urgente de LCR mediante drenaje ventricular externo, drenaje lumbar o ambos (AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR).'],
        ['Elección del drenaje según el tipo de hidrocefalia','ESO/EANS/ESMINT 2026 PICO 7: no emite recomendación basada en evidencia (certeza muy baja). Por consenso de expertos sugiere: drenar LCR cuando la hidrocefalia radiológica coexiste con disminución del nivel de conciencia (13/13); drenaje ventricular externo si es obstructiva (13/13); drenaje lumbar o punciones lumbares repetidas como primera opción si es comunicante (11/13); no drenar si la conciencia es normal (12/13).'],
        ['Seguridad de la vía lumbar','No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa (ESO/EANS/ESMINT 2026 PICO 7, texto de apoyo: contraindicado con hidrocefalia obstructiva o edema cerebral importante, y riesgo de herniación mortal si hay efecto masa importante).']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Neurocirugía urgente. Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen. Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas. Reversión urgente de anticoagulación por la ruta anticoagulation-reversal.',
      warning:'No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa. No convertir los consensos de expertos ni las recomendaciones condicionales en reglas obligatorias. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-space-occupying-hematoma',label:'HSA aneurismática confirmada · hematoma con efecto masa · neurocirugía urgente',
      checks:['HSA aneurismática confirmada con un hematoma intraparenquimatoso grande, o intracerebral o subdural con efecto masa, y disminución de la conciencia o estado malo o que empeora.'],
      initial:'Avisar con urgencia a neurocirugía, que valora si el paciente es recuperable y decide la intervención. En un paciente recuperable con disminución de la conciencia por un hematoma intraparenquimatoso grande, realizar evacuación urgente del hematoma para reducir la mortalidad (AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R).',
      steps:[['Evacuación urgente del hematoma','En un paciente recuperable con disminución de la conciencia por un hematoma intraparenquimatoso grande, realizar evacuación urgente del hematoma para reducir la mortalidad (AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R).'],
        ['Pinzado inmediato y evacuación por consenso','ESO/EANS/ESMINT 2026, por consenso de expertos (11/13), sugiere pinzado inmediato del aneurisma y evacuación del hematoma cuando el estado malo o que empeora se debe a un hematoma intracerebral o subdural con efecto masa.'],
        ['Reversión de anticoagulación','Realizar reversión urgente de anticoagulación con agentes apropiados (AHA/ASA 2023 §6 rec 2: COR 1, LOE C-EO); seguir la ruta anticoagulation-reversal.'],
        ['Seguridad de la vía lumbar','No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa (ESO/EANS/ESMINT 2026 PICO 7, texto de apoyo: contraindicado con hidrocefalia obstructiva o edema cerebral importante, y riesgo de herniación mortal si hay efecto masa importante).']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Neurocirugía urgente. Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen. Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas. Reversión urgente de anticoagulación por la ruta anticoagulation-reversal.',
      warning:'No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa. No convertir los consensos de expertos ni las recomendaciones condicionales en reglas obligatorias. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-confirmed-nimodipine',label:'HSA aneurismática confirmada · nimodipino y cierre temprano',
      checks:['HSA aneurismática confirmada; el nimodipino se plantea para reducir la isquemia cerebral tardía y no como tratamiento genérico de cefalea o hipertensión.','He revisado alergias, medicación, función hepática y vía enteral; no hay contraindicación para la vía oral o enteral.',
        'He confirmado que el nimodipino no retrasa la imagen diagnóstica, la reversión de anticoagulación ni la vía de cierre del aneurisma.'],
      initial:'Tras HSA aneurismática confirmada, usar nimodipino para reducir la isquemia cerebral tardía; preferir la vía enteral u oral y no retrasar la imagen diagnóstica ni la vía de cierre del aneurisma. Nunca inyectar ni administrar por vía parenteral el contenido de cápsulas de nimodipino ni de solución oral de nimodipino (se han notificado muertes).',
      steps:[['Nimodipino enteral u oral preferido','Las guías prefieren la vía enteral u oral: AHA/ASA 2023 §8.3 rec 1: nimodipino enteral precoz (COR 1, LOE A) con datos insuficientes para recomendar uso IV o intraarterial; ESO/EANS/ESMINT 2026: nimodipino oral (recomendación fuerte, evidencia de alta certeza); NICE NG228 1.2.1: considerar nimodipino enteral; NICE NG228 1.2.2: usar nimodipino IV solo en un contexto especializado cuando el tratamiento enteral no sea adecuado.'],
        ['Nimodipino junto con otros antihipertensivos','El nimodipino suma efecto hipotensor con otros antihipertensivos. En España, la ficha de los comprimidos pide evitar betabloqueantes (como labetalol) y otros antagonistas del calcio (como nicardipino), salvo que sean imprescindibles y con vigilancia estrecha. Si aparece hipotensión, revisar primero el antihipertensivo.'],
        ['Nunca desde cápsulas o solución oral por vía parenteral','Nunca inyectar ni administrar por vía parenteral el contenido de cápsulas de nimodipino ni de solución oral de nimodipino (se han notificado muertes).'],
        ['No retrasar imagen ni cierre','El nimodipino no es tratamiento genérico de cefalea indiferenciada ni de hipertensión y no debe retrasar la imagen diagnóstica ni la vía de cierre del aneurisma. Asegurar el aneurisma roto lo antes posible, preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas (decisión clínica del proyecto, Dr. Juan Copado Ceballos, 17/12/2026): AHA/ASA 2023 §7 rec 1 (COR 1, LOE B-NR); ESO/EANS/ESMINT 2026 sin recomendación basada en evidencia (certeza muy baja), consenso de expertos 13/13 para reparación dentro de <24 h por el equipo más experimentado; NICE NG228 1.2.8: lo antes posible, mayor riesgo de resangrado dentro de las 24 horas.'],
        ['Reversión de anticoagulación','Realizar reversión urgente de anticoagulación con agentes apropiados (AHA/ASA 2023 §6 rec 2: COR 1, LOE C-EO); seguir la ruta anticoagulation-reversal.'],
        ['Sin antifibrinolítico rutinario','No usar terapia antifibrinolítica rutinaria (AHA/ASA 2023 §6 rec 3: COR 3: No Benefit, LOE A; ESO/EANS/ESMINT 2026 PICO 1a: recomendación fuerte en contra del tratamiento antifibrinolítico preoclusión rutinario, evidencia de calidad moderada; la ficha estadounidense de ácido tranexámico IV Cyklokapron §4 contraindica hemorragia subaracnoidea).']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen (AHA/ASA 2023 §5: COR 1, LOE B-NR; NICE NG228 1.1.16: discusión urgente de traslado a un centro neuroquirúrgico especialista). Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas.',
      warning:'El nimodipino no es tratamiento genérico de cefalea indiferenciada ni de hipertensión y no debe retrasar la imagen diagnóstica ni la vía de cierre del aneurisma. No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional (restringida a adaptadores nacionales verificados). Nunca inyectar ni administrar por vía parenteral el contenido de cápsulas o solución oral (se han notificado muertes). No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-bp-before-securing',label:'HSA aneurismática confirmada · presión antes de asegurar el aneurisma',
      checks:['HSA aneurismática confirmada y aneurisma aún no asegurado.','He valorado monitorización frecuente y control con fármacos de acción corta para evitar hipotensión grave, hipertensión y variabilidad; no hay objetivo numérico basado en evidencia como regla.',
        'He revisado que el consenso de expertos ESO/EANS/ESMINT 2026 no emite recomendación basada en evidencia y no está conciliado con AHA como un único objetivo.'],
      initial:'HSA aneurismática confirmada antes del cierre: realizar monitorización frecuente de presión y controlar la presión con fármacos de acción corta para evitar hipotensión grave, hipertensión y variabilidad (AHA/ASA 2023 §6 rec 1: COR 1, LOE C-EO), sin objetivo numérico de presión basado en evidencia como regla (texto de apoyo: evitar MAP <65 mm Hg).',
      steps:[['Control de presión sin objetivo único','AHA/ASA 2023 §6 rec 1: monitorización frecuente de presión y control con fármacos de acción corta para evitar hipotensión grave, hipertensión y variabilidad (COR 1, LOE C-EO), sin objetivo numérico de presión basado en evidencia como regla; el texto de apoyo señala evitar MAP <65 mm Hg.'],
        ['Consenso de expertos ESO/EANS/ESMINT 2026 PICO 1b','No emite recomendación basada en evidencia sobre el descenso de presión antes de la oclusión (certeza muy baja). Por consenso de expertos (11/13): si la PAS permanece persistentemente >160–180 mm Hg tras analgesia, nimodipino oral y cateterismo urinario cuando sea necesario; un descenso cauteloso hacia PAS ~160 mm Hg puede considerarse mediante perfusión continua de acción corta (p. ej., labetalol, evitando diuréticos) con reducción de MAP ≤10% en 2 horas (solo consenso, no conciliado con AHA como un único objetivo).'],
        ['Nimodipino junto con otros antihipertensivos','El nimodipino suma efecto hipotensor con otros antihipertensivos. En España, la ficha de los comprimidos pide evitar betabloqueantes (como labetalol) y otros antagonistas del calcio (como nicardipino), salvo que sean imprescindibles y con vigilancia estrecha. Si aparece hipotensión, revisar primero el antihipertensivo.'],
        ['No retrasar el cierre','Asegurar el aneurisma roto lo antes posible, preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas; el control de presión no sustituye el cierre del aneurisma ni la reversión de anticoagulación.'],
        ['Reversión y sin antifibrinolítico','Realizar reversión urgente de anticoagulación con agentes apropiados (AHA/ASA 2023 §6 rec 2: COR 1, LOE C-EO; ruta anticoagulation-reversal). No usar terapia antifibrinolítica rutinaria (AHA/ASA 2023 §6 rec 3: COR 3: No Benefit, LOE A; ESO/EANS/ESMINT 2026 PICO 1a: recomendación fuerte en contra del tratamiento antifibrinolítico preoclusión rutinario, evidencia de calidad moderada; Cyklokapron §4 contraindica hemorragia subaracnoidea).']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen. Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas. Reversión urgente de anticoagulación por la ruta anticoagulation-reversal.',
      warning:'No convertir los consensos de expertos ni las recomendaciones condicionales en reglas obligatorias. El control de presión no sustituye el cierre del aneurisma. No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional (restringida a adaptadores nacionales verificados). No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-euvolemia-seizures',label:'HSA aneurismática confirmada · euvolemia, hemodinámica y crisis',
      checks:['HSA aneurismática confirmada; he revisado volumen, presión y riesgo de crisis.','He valorado si hay crisis clínicas o indicación de monitorización EEG continua; la profilaxis anticrisis solo se plantea con rasgos de alto riesgo.',
        'He evitado fenitoína para prevención de crisis y he revisado la duración del tratamiento anticrisis si hubo crisis.'],
      initial:'Mantener la euvolemia es razonable (AHA/ASA 2023 §8.3 rec 2: COR 2a, LOE B-NR) y debe evitarse el aumento hemodinámico profiláctico (AHA/ASA 2023 §8.3: COR 3: Harm, LOE B-R).',
      steps:[['Euvolemia y evitar aumento hemodinámico profiláctico','Mantener la euvolemia es razonable; evitar el aumento hemodinámico profiláctico (AHA/ASA 2023 §8.3: COR 3: Harm, LOE B-R).'],
        ['Crisis: monitorización y profilaxis condicional','AHA/ASA 2023 §8.5 (ESO/EANS/ESMINT 2026 no contiene recomendación PICO sobre profilaxis anticrisis): la monitorización con EEG continuo para detectar crisis es razonable en pacientes con HSA aneurismática y al menos uno de: exploración neurológica fluctuante, estado mental deprimido, aneurisma roto de la arteria cerebral media, HSA de alto grado, hemorragia intracerebral, hidrocefalia o infarto cortical (§8.5 rec 1: COR 2a, LOE B-NR); no se extiende a la HSA de bajo grado con exploración neurológica normal y estable (decisión clínica del proyecto, Dr. Juan Copado Ceballos, 17/12/2026); en pacientes sin crisis, la profilaxis anticrisis puede ser razonable solo con rasgos de alto riesgo (§8.5 rec 2: COR 2b, LOE B-NR); la profilaxis rutinaria sin rasgos de alto riesgo no es beneficiosa (§8.5 rec 3: COR 3: No Benefit, LOE B-R); la fenitoína para prevención de crisis se asocia a daño excesivo y debe evitarse (§8.5 rec 4: COR 3: Harm, LOE B-NR).'],
        ['Duración si crisis','En pacientes que presentan crisis, el tratamiento anticrisis durante ≤7 días es razonable (§8.5 rec 5: COR 2a, LOE B-NR), mientras que continuar >7 días sin epilepsia previa no es eficaz (§8.5 rec 6: COR 3: No Benefit, LOE B-NR).'],
        ['Cierre y traslado','Asegurar el aneurisma roto lo antes posible, preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas, y trasladar a un centro de alto volumen con unidad neurocrítica dedicada.']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen. Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas.',
      warning:'No convertir los consensos de expertos ni las recomendaciones condicionales en reglas obligatorias. La fenitoína para prevención de crisis debe evitarse. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
    {
      id:'sah-transfer-high-volume',label:'HSA aneurismática confirmada · traslado a centro de alto volumen y operador experimentado',
      checks:['HSA aneurismática confirmada en hospital de bajo volumen o sin unidad neurocrítica dedicada.','He revisado recursos de traslado y centro receptor con neurocirugía o neurointervención.'],
      initial:'Trasladar precozmente desde hospitales de bajo volumen a un centro de alto volumen con unidad neurocrítica dedicada (AHA/ASA 2023 §5: COR 1, LOE B-NR).',
      steps:[['Traslado precoz','Trasladar precozmente desde hospitales de bajo volumen a un centro de alto volumen (AHA/ASA 2023 §5: COR 1, LOE B-NR), con manejo en unidad neurocrítica dedicada (AHA/ASA 2023 §5: COR 1, LOE B-NR; NICE NG228 1.1.16: discusión urgente de traslado a un centro neuroquirúrgico especialista).'],
        ['Volumen y operador','ESO/EANS/ESMINT 2026 Topic 9: PICO 9a no emite recomendación basada en evidencia (evidencia de muy baja calidad) y, por consenso de expertos (12/13), aconseja ingreso o traslado a centros que tratan ≥70 pacientes con HSA/año, o ≥35 pacientes con HSA/año en zonas remotas (umbral por centro); PICO 9b, por consenso de expertos (12/13), aconseja reparación del aneurisma por neurocirujanos o neurointervencionistas que tratan >30 pacientes con aneurismas rotos y no rotos/año cada uno (umbral por operador).'],
        ['Cierre temprano y reversión','Asegurar el aneurisma roto lo antes posible, preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas. Realizar reversión urgente de anticoagulación (AHA/ASA 2023 §6 rec 2: COR 1, LOE C-EO; ruta anticoagulation-reversal). No usar terapia antifibrinolítica rutinaria.']],
      monitor:'Reevaluar presión, estado neurológico, perfusión, volumen, crisis y signos de isquemia cerebral tardía. Mantener la euvolemia es razonable y debe evitarse el aumento hemodinámico profiláctico. Repetir la exploración neurológica y escalar ante cualquier deterioro.',
      destination:'Unidad neurocrítica dedicada en centro de alto volumen con equipo de neurocirugía o neurointervención experimentado; traslado precoz desde hospitales de bajo volumen. Cierre del aneurisma lo antes posible, preferiblemente dentro de las 24 horas desde el inicio verificado de los síntomas. Reversión urgente de anticoagulación por la ruta anticoagulation-reversal.',
      warning:'No convertir los consensos de expertos ni las recomendaciones condicionales en reglas obligatorias. No usar terapia antifibrinolítica rutinaria.',
      primary:'headache-sah',
    },
  ],
  'trauma-major-hemorrhage':[
    {
      id:'trauma-bleeding-control',label:'Hemorragia mayor traumática · control inmediato y hemostasia definitiva',
      checks:['Hemorragia traumática mayor en adulto con sangrado crítico o sospecha fuerte; he activado pronto el protocolo local de hemorragia masiva.','He controlado de inmediato el sangrado externo y he revisado la necesidad de compresión local o torniquete auxiliar prequirúrgico.',
        'Hay un plan para hemostasia definitiva operativa o intervencionista sin demora y estabilización pélvica cuando está indicada.'],
      initial:'Activar pronto el protocolo local de hemorragia masiva cuando exista sangrado crítico o sospecha fuerte; controlar de inmediato el sangrado externo y perseguir la hemostasia definitiva operativa o intervencionista sin demora.',
      steps:[['Control externo','Aplicar compresión local para limitar el sangrado potencialmente mortal (Grado 1B, Rec 2) y torniquete auxiliar prequirúrgico ante hemorragia de extremidad potencialmente mortal (Grado 1B, Rec 2) (Guía europea de trauma 2023, 6.ª ed.).'],
        ['Buscar focos y controlar','Identificar focos en tórax, abdomen, pelvis, retroperitoneo y huesos largos mediante exploración, POCUS e imagen según estabilidad hemodinámica; una FAST negativa no excluye hemorragia. Aplicar estabilización pélvica y control operativo o intervencionista urgente cuando esté indicado.'],
        ['No retrasar por monitorización','No esperar ROTEM/TEG para el control de hemorragia inmediatamente indicado ni para dar ácido tranexámico.']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión y exploración seriada; buscar sangrado oculto en tórax, abdomen, pelvis y extremidades.',
      destination:'Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. Integrar la transfusión con el protocolo local del banco de sangre y la ruta anticoagulation-reversal para reversión específica del agente. En Portugal/Azores/Horta, el protocolo local define contenidos del paquete, tiempos de respuesta del banco, productos y recursos de traslado, sin inferir composición específica, disponibilidad de ROTEM/TEG ni firma independiente del banco. No retrasar hemostasia ni ácido tranexámico por esperar VEM.',
      warning:'No retrasar la hemostasia definitiva por medidas de soporte. No fijar como requisito universal el paquete antiguo DGS 4 CE + 4 PFC + 1 CPP. No esperar ROTEM/TEG para el control de hemorragia inmediatamente indicado ni para dar ácido tranexámico.',
      primary:'trauma-major-hemorrhage',
    },
    {
      id:'trauma-fluid-targets',label:'Hemorragia mayor traumática · objetivos de presión, fluidos y hemoglobina',
      checks:['Hemorragia mayor traumática en adulto con necesidad de reposición de volumen o transfusión.','He valorado si existe lesión cerebral grave (GCS ≤8) para elegir el objetivo de presión.',
        'He revisado perfusión, respuesta a líquidos y necesidad de noradrenalina o dobutamina según el caso.'],
      initial:'En trauma sin lesión cerebral, estrategia restrictiva de reposición de volumen/hipotensión permisiva con PAS 80–90 mm Hg (PAM 50–60 mm Hg) hasta controlar el sangrado mayor (Grado 1B, Rec 13); en TCE grave (GCS ≤8), mantener PAM ≥80 mm Hg (Grado 1C, Rec 13).',
      steps:[['Líquidos iniciales y hemoglobina','Iniciar con 0.9% cloruro sódico o cristaloide balanceado (Grado 1B, Rec 15); evitar soluciones hipotónicas como lactato de Ringer en trauma craneal grave (Grado 1B, Rec 15) y restringir coloides (Grado 1C, Rec 15). Si se precisa transfusión de eritrocitos, objetivo de hemoglobina 70–90 g/L (Grado 1C, Rec 16).'],
        ['Vasopresor o inotrópico si no se alcanza el objetivo','Si la restricción de líquidos no logra la presión arterial objetivo, administrar noradrenalina además de líquidos (Grado 1C, Rec 14) y perfundir dobutamina si existe disfunción miocárdica (Grado 1C, Rec 14).'],
        ['Control del foco y reevaluación','El soporte hemodinámico no sustituye el control definitivo del sangrado. Reevaluar perfusión, presión, hemoglobina, calcio ionizado, temperatura y acidosis.']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión y exploración seriada; buscar sangrado oculto en tórax, abdomen, pelvis y extremidades.',
      destination:'Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. Integrar la transfusión con el protocolo local del banco de sangre y la ruta anticoagulation-reversal para reversión específica del agente. No retrasar hemostasia ni ácido tranexámico por esperar VEM.',
      warning:'No usar lactato de Ringer en trauma craneal grave. Restringir coloides. La restricción de volumen no debe retrasar la hemostasia definitiva ni el ácido tranexámico.',
      primary:'trauma-major-hemorrhage',
    },
    {
      id:'trauma-blood-components',label:'Hemorragia mayor traumática · hemoderivados, fibrinógeno, plaquetas y calcio',
      checks:['Hemorragia mayor traumática activa con necesidad de hemoderivados o control de coagulopatía.','He revisado el protocolo local del banco de sangre y la monitorización hemostática; no asumo un paquete fijo universal.',
        'He valorado fibrinógeno, plaquetas y calcio ionizado según el caso.'],
      initial:'No fijar como requisito universal el paquete antiguo DGS 4 CE + 4 PFC + 1 CPP: concentrado de fibrinógeno/crioprecipitado con pRBC o FFP con pRBC en relación FFP:pRBC de al menos 1:2 más relación alta plaquetas:pRBC; paquete exacto según banco de sangre local.',
      steps:[['Paquete y proporción','La Guía europea de trauma 2023 (6.ª ed.) apoya (a) concentrado de fibrinógeno/crioprecipitado con pRBC o (b) FFP con pRBC a una relación FFP:pRBC de al menos 1:2, más una relación alta plaquetas:pRBC. El paquete exacto depende del protocolo local del banco de sangre.'],
        ['Fibrinógeno','Tratar hemorragia mayor con hipofibrinogenemia cuando el fibrinógeno de Clauss sea ≤1.5 g/L o el VEM muestre déficit funcional de fibrinógeno: concentrado de fibrinógeno inicial 3–4 g (o crioprecipitado equivalente), con repetición guiada por VEM/laboratorio. El marco histórico/local DGS 25–50 mg por kg / 2–4 g no es el único objetivo actual.'],
        ['Plaquetas','La Guía europea de trauma 2023 sugiere (Grado 2C, Rec 30) mantener un recuento plaquetario >50 x 10^9/L en trauma con hemorragia mayor activa y >100 x 10^9/L en hemorragia activa con TCE/afectación del SNC, según protocolo local/neurotrauma y hallazgos viscoelásticos/de laboratorio. Evitar transfusión plaquetaria rutinaria en pacientes con antiagregantes y hemorragia activa (Grado 1C, Rec 36).'],
        ['Calcio ionizado','Monitorizar calcio ionizado durante trauma mayor/transfusión masiva y mantenerlo en el rango normal (aproximadamente 1.1–1.3 mmol/L). Corregir la hipocalcemia pronto; la guía europea prefiere cloruro cálcico. Recordar que 10 mL de cloruro cálcico al 10% contiene sustancialmente más calcio elemental que 10 mL de gluconato cálcico al 10%; no sustituir volúmenes iguales.'],
        ['Temperatura, ácido-base y monitorización','Prevenir/tratar activamente la hipotermia y monitorizar pH/déficit de base/lactato. Calentar hemoderivados y fluidos. Minimizar cristaloide excesivo porque la dilución, la acidosis hiperclorémica y la hipotermia empeoran la coagulopatía.']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión y exploración seriada; buscar sangrado oculto en tórax, abdomen, pelvis y extremidades.',
      destination:'Integrar la transfusión con el protocolo local del banco de sangre y la ruta anticoagulation-reversal para reversión específica del agente. Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. En Portugal/Azores/Horta, el protocolo local define contenidos del paquete, tiempos de respuesta del banco, productos y recursos de traslado, sin inferir composición específica, disponibilidad de ROTEM/TEG ni firma independiente del banco.',
      warning:'No fijar como requisito universal el paquete antiguo DGS 4 CE + 4 PFC + 1 CPP. No intercambiar volúmenes iguales de cloruro cálcico y gluconato cálcico. No esperar ROTEM/TEG para hemostasia inmediatamente indicada.',
      primary:'trauma-major-hemorrhage',
    },
    {
      id:'trauma-txa',label:'Hemorragia mayor traumática · ácido tranexámico',
      checks:['Trauma con hemorragia o riesgo de hemorragia significativa; el ácido tranexámico se plantea dentro de las 3 horas del traumatismo.','He revisado las contraindicaciones de la ficha (CIMA 53939 §4.3; Cyklokapron §4) y sé que el uso en trauma es off-label.',
        'He confirmado que no se espera ROTEM/TEG para administrar ácido tranexámico.'],
      initial:'Ácido tranexámico en trauma con sangrado o riesgo de sangrado significativo, lo antes posible y dentro de las 3 horas del traumatismo: pauta de guía 1 g IV en 10 min seguido de 1 g IV en 8 h, sin esperar ROTEM/TEG; el uso en trauma es off-label respecto a la ficha nacional y la pauta de ficha (CIMA 53939 §4.2) es distinta.',
      steps:[['Pauta de guía','Pauta de guía: 1 g IV en 10 min seguido de 1 g IV en 8 h, lo antes posible y dentro de las 3 horas del traumatismo. No sustituir por el texto DGS inconsistente que implica 1 mg por kg y hora o 1 g cada 8 h como régimen estándar CRASH-2. No esperar ROTEM/TEG.', '305cc1d7d8cd28'],
        ['Ficha del producto · off-label en trauma','La ficha española Amchafibrin 500 mg inyectable (AEMPS/CIMA 53939 §4.1) enumera hemorragias por fibrinólisis local o general sin traumatismo; la ficha estadounidense de ácido tranexámico IV Cyklokapron §1 cubre solo hemofilia/extracción dental. Uso en trauma off-label. Pautas de ficha (CIMA 53939 §4.2), distintas de la pauta de guía: fibrinólisis local 0.5–1 g IV 2–3 veces al día; fibrinólisis general 1 g IV cada 6–8 h (aprox. 15 mg por kg) en inyección IV lenta (máximo 1 mL/min, CIMA 53939 §4.4; vía IV exclusivamente, con ajuste renal según creatinina sérica).'],
        ['Contraindicaciones','CIMA 53939 §4.3: trombosis aguda, coagulación intravascular diseminada (excepto cuando predomina activación fibrinolítica acompañada de hemorragia grave), antecedente de convulsiones, y administración intratecal, epidural, intraventricular o intracerebral (la ficha estadounidense Cyklokapron §4 contraindica hemorragia subaracnoidea, administración neuraxial y coagulación intravascular activa).']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión, hemorragia, coagulopatía, convulsiones y eventos trombóticos según ficha.',
      destination:'Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. Integrar la transfusión con el protocolo local del banco de sangre y la ruta anticoagulation-reversal para reversión específica del agente. No retrasar hemostasia ni ácido tranexámico por esperar VEM.',
      warning:'No esperar ROTEM/TEG para dar ácido tranexámico. No intercambiar la pauta de guía de ácido tranexámico con la pauta de ficha ni usar el texto DGS inconsistente (1 mg por kg y hora o 1 g cada 8 h) como régimen CRASH-2 estándar. El uso en trauma es off-label respecto a la ficha nacional.',
      primary:'trauma-major-hemorrhage',
    },
    {
      id:'trauma-reversal',label:'Hemorragia mayor traumática · reversión de anticoagulación',
      checks:['Hemorragia mayor traumática con anticoagulación conocida o sospechada.','He identificado el agente anticoagulante y la vía específica de reversión.',
        'He revisado riesgo trombótico, cirugía urgente y disponibilidad del agente.'],
      initial:'Revertir anticoagulación por la ruta anticoagulation-reversal. Para VKA en trauma con sangrado, reversión emergente con PCC precoz más fitomenadiona (vitamina K1) 5–10 mg IV (Grado 1A, Rec 33).',
      steps:[['VKA','Pacientes con traumatismo hemorrágico en vitamina K antagonistas (VKA): la Guía europea de trauma 2023 recomienda reversión emergente con concentrado de complejo protrombínico (PCC) precoz más fitomenadiona (vitamina K1) 5–10 mg IV (Grado 1A, Rec 33).'],
        ['DOAC y ruta específica','Para sangrado relacionado con VKA/DOAC, el PCC debe seguir la vía específica del agente y no el algoritmo histórico general DGS ROTEM/PCC. Para inhibidores directos del factor Xa y andexanet alfa, ver la opción condicionada de esta rama y la advertencia de riesgo trombótico mayor; sin preferencia sobre PCC.'],
        ['Andexanet alfa condicionado','Aunque la Guía europea de trauma 2023 (Rec 34, Grado 2C, pre-ANNEXA-I) sugería andexanet alfa para hemorragia mortal o no controlada con apixabán o rivaroxabán, tratar andexanet alfa solo como opción condicionada por disponibilidad, con advertencia de riesgo trombótico mayor y sin preferencia sobre PCC (ruta anticoagulation-reversal). EMA Ondexxya: indicado solo en adultos con apixabán o rivaroxabán que requieren reversión por hemorragia mortal o no controlada (§4.1); advierte eventos trombóticos arteriales y venosos a menudo <72 h (§4.4), no es adecuado antes de cirugía urgente y no se recomienda para edoxabán o enoxaparina.']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión, exploración seriada y eventos trombóticos.',
      destination:'Reversión específica del agente por la ruta anticoagulation-reversal. Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. Integrar la transfusión con el protocolo local del banco de sangre. No retrasar hemostasia ni ácido tranexámico por esperar VEM.',
      warning:'No administrar andexanet alfa con preferencia sobre PCC: solo opción condicionada por disponibilidad y con advertencia de riesgo trombótico mayor. No usar el algoritmo histórico general DGS ROTEM/PCC para VKA/DOAC. Andexanet alfa no es adecuado antes de cirugía urgente y no está recomendado para edoxabán o enoxaparina.',
      primary:'trauma-major-hemorrhage',
    },
    {
      id:'trauma-rfvii-rescue',label:'Hemorragia mayor traumática · rFVIIa de rescate off-label',
      checks:['Hemorragia mayor y coagulopatía traumática persistentes pese a control definitivo de la hemorragia, hemoderivados/fibrinógeno, terapia antifibrinolítica y corrección de hipotermia, hipocalcemia y acidosis grave.','No es hemorragia intracraneal traumática aislada.',
        'He revisado riesgo trombótico y decisión especializada; rFVIIa no es primera línea.'],
      initial:'rFVIIa no es primera línea; considerar rescate off-label solo si persiste hemorragia mayor y coagulopatía traumática tras control definitivo, hemoderivados/fibrinógeno, antifibrinolítico y corrección de hipotermia, hipocalcemia y acidosis grave; no apoyado en hemorragia intracraneal traumática aislada.',
      steps:[['Rescate off-label condicionado','No usar rFVIIa recombinante activado como primera línea. Considerar rescate off-label solo si persisten hemorragia mayor y coagulopatía traumática pese al control definitivo de la hemorragia, hemoderivados/fibrinógeno, terapia antifibrinolítica y corrección de hipotermia, hipocalcemia y acidosis grave.'],
        ['No en hemorragia intracraneal aislada','No está apoyado para hemorragia intracraneal traumática aislada. Reevaluar con el equipo experto y no retrasar el control definitivo del sangrado ni la corrección de hipotermia, hipocalcemia o acidosis.']],
      monitor:'Monitorización precoz y repetida de hemostasia con PT/INR, fibrinógeno de Clauss y recuento plaquetario y/o método viscoelástico validado (ROTEM/TEG). Vigilar calcio ionizado, hemoglobina, temperatura, pH/déficit de base/lactato, perfusión, exploración seriada y eventos trombóticos.',
      destination:'Control definitivo operativo o intervencionista y estabilización pélvica cuando esté indicado. Integrar la transfusión con el protocolo local del banco de sangre y la ruta anticoagulation-reversal para reversión específica del agente.',
      warning:'No usar rFVIIa como primera línea ni en hemorragia intracraneal traumática aislada.',
      primary:'trauma-major-hemorrhage',
    },
  ],
  'adult-arrhythmias':[
    {
      id:'unstable-tachy-arrhythmia',label:'Taquiarritmia inestable con pulso (o tras ROSC)',
      checks:['Arritmia con pulso que provoca choque con hipotensión o mala perfusión, síncope, isquemia miocárdica o insuficiencia cardíaca/edema pulmonar, o arritmia inmediatamente post-ROSC.','He confirmado que el paciente es un adulto y no está en parada cardiaca.'],
      initial:'Confirmar pulso, compromiso de la vía aérea/respiración/circulación y características que pongan en peligro la vida (choque con hipotensión o mala perfusión, síncope, isquemia miocárdica o insuficiencia cardíaca/edema pulmonar), así como arritmia inmediatamente post-ROSC (Resuscitation Council UK 2025, Peri-arrest arrhythmias, ungraded); conectar monitor/desfibrilador, obtener acceso venoso y ECG de 12 derivaciones si esto no retrasa el tratamiento. Corregir hipoxia, isquemia, alteraciones electrolíticas o de temperatura y causas toxicológicas.',
      steps:[['Cardioversión sincronizada','Priorizar la descarga eléctrica sincronizada con la onda R ante inestabilidad con pulso o tras recuperar la circulación espontánea. Valorar sedación o anestesia en el paciente despierto sin demorar el choque y vigilando posible empeoramiento hemodinámico. El canon recoge una afirmación previa sobre choques no sincronizados si no se logra sincronizar en una TV inestable; no está verificada en el texto abierto de Resuscitation Council UK 2025 y aquí no se presenta ni como recomendación ni como contraindicación. Ante pérdida de pulso, pasar de inmediato a adult-cardiac-arrest. Ver la opción para fuente y detalle.']],
      monitor:'Verificar la forma de onda y la salida máxima real del desfibrilador y la sincronización tras cada intento; la sedación y la preparación IV no deben retrasar el rescate.',
      destination:'Tras la conversión, documentar ritmo, causa, riesgo de recurrencia y destino; solicitar valoración de cardiología ante arritmia nueva, recurrente, de complejo ancho o asociada a cardiopatía estructural.',
      warning:'Evitar la adenosina refleja ante taquicardia irregular de QRS ancho y no usar fármacos frenadores del nodo AV si la FA es preexcitada. Para cualquier perfusión continua (isoprenalina, adrenalina o amiodarona), usar producto y concentración verificados, preparación compatible y vía monitorizada en medication-selection-safety y vasoactive-inotrope-infusions; no inventar velocidades de perfusión a partir del nombre de un fármaco.',
      primary:'adult-arrhythmias',
    },
    {
      id:'cardioversion-and-energy',label:'Cardioversión, energía según el ritmo y control agudo de frecuencia en FA',
      checks:['Se confirma arritmia con pulso que requiere cardioversión eléctrica o valoración de control agudo de frecuencia en FA.','Se dispone de monitor/desfibrilador sin retrasar la intervención urgente.'],
      initial:'Priorizar la descarga eléctrica sincronizada en la taquiarritmia inestable con pulso y en la FA con inestabilidad atribuible a la arritmia, incluso con FEVI muy reducida (decisión del propietario 2026-12-18). Las referencias de energía por ritmo y la valoración de fármacos tras fallo de descarga o para control agudo de frecuencia en FA figuran en las opciones, sin cifras ni selección automática. Seguridad: verapamilo y diltiazem (calcioantagonistas no dihidropiridínicos) están contraindicados por daño si la FEVI está reducida o existe disfunción sistólica izquierda moderada-grave (consultar umbral en el módulo canónico); no emplear amiodarona ni digoxina si la FA es preexcitada.',
      steps:[['Energía de cardioversión · fibrilación auricular','Elegir la energía inicial de descarga sincronizada para FA revisando las dos referencias de guía (salida máxima del desfibrilador o energía bifásica inicial alta en cardioversión electiva), presentadas sin selección única ni cifras; comprobar las energías concretas en el módulo canónico. Ver la opción para fuentes y grado.'],['Energía de cardioversión · aleteo auricular y TSV paroxística','En aleteo auricular o TSV paroxística, partir de la descarga inicial y aumentar progresivamente si falla; comprobar las energías en el módulo canónico, sin selección automática. Ver la opción para fuente.'],['Energía de cardioversión · taquicardia ventricular con pulso','En taquicardia ventricular con pulso, aplicar descarga inicial y escalar de forma progresiva si persiste; comprobar las energías en el módulo canónico, sin selección automática. Ver la opción para fuente.'],['Fármaco tras cardioversión fallida y control de frecuencia en FA','Ante inestabilidad refractaria a la descarga eléctrica, valorar apoyo farmacológico IV (procainamida o amiodarona según disponibilidad y protocolo) antes de un nuevo intento, remitiendo cualquier perfusión a medication-selection-safety y vasoactive-inotrope-infusions sin deducir velocidades de bomba. Para frenar la frecuencia aguda en FA, digoxina o amiodarona quedan solo en segundo plano (nunca en FA preexcitada) y el magnesio IV como apoyo complementario. Contraindicación (daño): evitar verapamilo y diltiazem si la FEVI está reducida o hay disfunción sistólica izquierda moderada-grave. Sin selección automática de fármaco; ver la opción para fuentes y grado.']],
      monitor:'Comprobar la forma de onda, la salida máxima real del equipo y la sincronización después de cada descarga; si la inestabilidad persiste tras el fármaco, reintentar conforme al protocolo local.',
      destination:'Tras la conversión, documentar ritmo, causa, riesgo de recurrencia y destino; solicitar valoración de cardiología ante arritmia nueva, recurrente, de complejo ancho o asociada a cardiopatía estructural.',
      warning:'Contraindicación (daño): no emplear verapamilo ni diltiazem para frenar una FA aguda cuando la FEVI esté reducida o exista disfunción sistólica izquierda moderada-grave; tampoco administrar amiodarona ni digoxina si hay preexcitación. Las dos guías difieren en la energía inicial de descarga en FA y se muestran sin elección única ni cifras. Choques no sincronizados en TV inestable cuando no se logra sincronizar: afirmación previa no verificada en el texto abierto de Resuscitation Council UK 2025; no se presenta ni como recomendación ni como contraindicación. Cualquier perfusión continua exige seguir medication-selection-safety y vasoactive-inotrope-infusions sin calcular velocidades a partir del nombre del fármaco.',
      primary:'adult-arrhythmias',
    },
    {
      id:'stable-tachycardia-and-wpw',label:'Taquicardia estable y fibrilación auricular preexcitada (WPW)',
      checks:['Taquicardia regular de QRS estrecho estable, TV monomórfica estable, o fibrilación auricular preexcitada (WPW) estable o inestable.','Se ha distinguido la TSV regular de QRS estrecho de la FA preexcitada (WPW) y se ha evaluado la estabilidad hemodinámica.'],
      initial:'Diferenciar la TSV regular de QRS estrecho estable (maniobras vagales y valoración de adenosina), la TV monomorfa estable (valoración experta y preferencia por descarga eléctrica si hay cardiopatía estructural o sustrato incierto) y la FA preexcitada (WPW). Seguridad: no dar adenosina refleja en taquicardia irregular de QRS ancho; en FA preexcitada están contraindicados por daño todos los frenadores del nodo AV (adenosina, amiodarona, betabloqueadores, digoxina, diltiazem y verapamilo) dado el riesgo de fibrilación ventricular o empeoramiento hemodinámico. Esta rama no selecciona tratamiento automáticamente; ver cada opción para fuentes y grado.',
      steps:[['FA preexcitada (WPW) inestable','Ante compromiso hemodinámico en FA preexcitada, realizar cardioversión inmediata. Contraindicación (daño): prohibidos la adenosina y cualquier fármaco frenador del nodo AV. Ver la opción para fuente y grado.'],['FA preexcitada (WPW) estable','Si la FA preexcitada cursa con estabilidad hemodinámica, plantear tratamiento farmacológico con ibutilida o procainamida IV (sin cifras ni selección automática en esta guía). Contraindicación (daño): prohibidos todos los frenadores del nodo AV (adenosina, amiodarona, betabloqueadores, digoxina, diltiazem y verapamilo) dado el riesgo de fibrilación ventricular o empeoramiento hemodinámico. Ver la opción para fuente y grado.']],
      monitor:'Reconfirmar si el ritmo es taquicardia sinusal compensatoria, TSV regular, FA/aleteo o TV antes de aplicar la rama correspondiente; tras la conversión, documentar ritmo, causa, riesgo de recurrencia y destino.',
      destination:'Solicitar evaluación experta si existe TV monomorfa estable con cardiopatía estructural o sustrato dudoso (con preferencia por cardioversión según la guía europea), y consulta de cardiología ante cualquier arritmia nueva, recurrente, de QRS ancho o con cardiopatía estructural.',
      warning:'Contraindicación (daño): ante FA preexcitada (WPW), prohibidos todos los frenadores del nodo AV (adenosina, amiodarona, betabloqueadores, digoxina, diltiazem y verapamilo) dado el riesgo de fibrilación ventricular o empeoramiento hemodinámico. Evitar igualmente la adenosina refleja en taquicardia irregular de QRS ancho.',
      primary:'adult-arrhythmias',
    },
    {
      id:'bradycardia-and-pacing',label:'Bradicardia con signos adversos y marcapasos',
      checks:['Bradicardia con signos adversos (choque con hipotensión o mala perfusión, síncope, isquemia miocárdica o insuficiencia cardíaca/edema pulmonar) o bradicardia refractaria al tratamiento farmacológico.','Se ha revisado la remisión al plan de bradicardia existente y las posibles causas reversibles o toxicológicas.'],
      initial:'Seguir el circuito propio de bradicardia (bradicardia) sin duplicar su desarrollo; las cifras constan en cardiovascular.md. Con signos adversos se valora atropina IV y, si fracasa, fármacos puente hacia el marcapasos (perfusiones solo con producto y concentración verificados en medication-selection-safety y vasoactive-inotrope-infusions, sin deducir velocidades de perfusión a partir del nombre del fármaco). Contraindicación y cautelas: no emplear atropina en bloqueo AV avanzado con QRS ancho (ineficaz y puede agravarlo) ni tras trasplante cardíaco (donde corresponde aminofilina IV lenta, también planteable en lesión medular); ante intoxicación por betabloqueadores o calcioantagonistas, valorar glucagón y activar la ruta de toxicología. Sin selección automática; ver las opciones para fuente y detalle.',
      steps:[['Marcapasos y remisión al plan de bradicardia','Indicar estimulación cardíaca precoz en la bradicardia sintomática inestable sin respuesta farmacológica (transvenosa de elección, transcutánea como puente o alternativa, y percusión precordial como recurso extremo de espera si falla la atropina y falta el equipo), revisando siempre posibles ondas P en aparente asistolia. No demorar la estimulación con dosis repetidas sin efecto si el paciente empeora. Remitir al circuito bradicardia; las guías citadas no acreditan bombas ni capacidad local de estimulación. Ver la opción para fuente y detalle.']],
      monitor:'Descartar ondas P ocultas ante aparente asistolia y no demorar la estimulación si el paciente empeora. Tras estabilizar o revertir el ritmo, registrar ritmo, etiología, riesgo de recidiva y destino.',
      destination:'Continuar en el circuito de bradicardia (bradicardia) y pedir valoración de cardiología si la arritmia es nueva, recurrente, de QRS ancho o con cardiopatía estructural; en intoxicación por betabloqueadores o calcioantagonistas, derivar por la ruta de toxicología.',
      warning:'No se incluyen cifras de AHA 2025 Part 9 Adult ALS (variantes de atropina o dopamina no verificadas en texto primario). Las guías europeas citadas no acreditan diluciones locales en bomba ni disponibilidad local de estimulación; nunca deducir velocidades de perfusión a partir del nombre de un medicamento.',
      primary:'adult-arrhythmias',
    },
    {
      id:'pregnancy-special-disposition',label:'Embarazo, ritmos especiales y destino',
      checks:['Embarazo o arritmia especial (torsades/long-QT, ritmo toxicológico o relacionado con dispositivo).','Se ha confirmado el estado de gestación y el tipo de arritmia.'],
      initial:'Adaptar el manejo en gestación y en arritmias de circunstancias especiales sin selección automática de tratamiento. En gestación puede realizarse descarga eléctrica sincronizada con sedación adecuada y control fetal; los anticoagulantes orales directos (DOAC) están contraindicados durante gestación y lactancia, y debe evitarse la amiodarona por toxicidad fetal salvo amenaza vital. Los cuadros de QT largo/torsades, origen tóxico o vinculados a dispositivos requieren su circuito específico y contraste con el protocolo vigente. Ver cada opción para fuente y grado.',
      steps:[['Embarazo y arritmia','En gestantes, la descarga eléctrica sincronizada con sedación adecuada y control fetal resulta segura para madre y feto. Contraindicaciones y cautelas: no emplear DOAC durante la gestación ni la lactancia, y evitar amiodarona por toxicidad fetal salvo arritmia con riesgo vital. Ver la opción para fuente y grado.'],['Ritmos especiales','En torsades de pointes o QT prolongado, arritmias de causa tóxica o asociadas a dispositivos cardíacos, derivar al circuito específico de circunstancias especiales y comprobar fármacos y parámetros eléctricos en el protocolo local o europeo vigente. Ver la opción para detalle.'],['Después de la conversión','Tras la conversión, documentar ritmo, causa, riesgo de recurrencia y destino; solicitar valoración de cardiología ante arritmia nueva, recurrente, de complejo ancho o asociada a cardiopatía estructural. Reconfirmar si el ritmo es taquicardia sinusal compensatoria, TSV regular, FA/aleteo o TV antes de aplicar la rama correspondiente. Evaluar el inicio/duración de la FA y el riesgo tromboembólico alrededor de la cardioversión sin retrasar el tratamiento inmediatamente necesario de la inestabilidad que pone en peligro la vida.']],
      monitor:'Monitorización fetal durante y después de la cardioversión en embarazo. Tras la conversión, documentar ritmo, causa, riesgo de recurrencia y destino.',
      destination:'Documentar el destino tras la conversión y solicitar valoración de cardiología ante arritmia nueva, recurrente, de complejo ancho o asociada a cardiopatía estructural.',
      warning:'No administrar DOAC durante la gestación ni la lactancia y evitar amiodarona por toxicidad fetal salvo riesgo vital. Valorar el tiempo de evolución de la FA y el riesgo tromboembólico nunca debe demorar la atención inmediata de la inestabilidad con amenaza vital.',
      primary:'adult-arrhythmias',
    },
    {
      id:'arrhythmias-pending-decision',label:'Dos guías, sin umbral único (decisión del propietario 2026-12-18)',
      checks:['He revisado las guías y fuentes con su ámbito y grado y el aviso visible de ficha técnica de adenosina (Adenocor, CIMA 60375).'],
      initial:'Se recogen los tres supuestos ya resueltos en el canon mediante presentación comparada de las guías aplicables según región, sin fijar un umbral común ni cifras posológicas:',
      steps:[['FA · cardioversión sin anticoagulación previa','Europa, guía ESC/EACTS 2024 de FA (sección 7.2.1, Tabla 15): cardioversión precoz no recomendada sin anticoagulación adecuada o ecocardiografía transesofágica si la FA dura más de 24 h o si cabe esperar cardioversión espontánea (Clase III, Nivel C); anticoagulación oral terapéutica al menos 3 semanas antes de cardioversión programada o ecocardiografía transesofágica para excluir trombo (Clase I, Nivel B); anticoagulación oral al menos 4 semanas tras cardioversión en todos y a largo plazo si hay factores de riesgo tromboembólico (Clase I, Nivel B; opcional solo sin factores de riesgo y con ritmo sinusal restaurado en menos de 24 h); estrategia de espera para conversión espontánea dentro de las 48 h en pacientes sin compromiso hemodinámico (Clase IIa, Nivel B); cardioversión eléctrica recomendada ante inestabilidad hemodinámica aguda o en empeoramiento (Clase I, Nivel C). Estados Unidos, guía ACC/AHA/ACCP/HRS 2023 de FA (sección 8.2.1; verificación por un solo lector): con FA de 48 h o más, 3 semanas de anticoagulación terapéutica ininterrumpida o imagen para excluir trombo antes de cardioversión electiva (COR 1, LOE B-R); con duración referida inferior a 48 h, puede considerarse imagen previa en riesgo tromboembólico elevado, CHA2DS2-VASc 2 o más o equivalente (COR 2b, LOE C-LD); con bajo riesgo (CHA2DS2-VASc 0–1) y duración inferior a 12 h, el beneficio de imagen o anticoagulación pericardioversión es incierto (COR 2b, LOE C-LD). En la franja de 24 a 48 h sin anticoagulación previa ni imagen transesofágica, Europa (ESC 2024) clasifica la cardioversión precoz como no recomendada (Clase III, Nivel C), mientras que Estados Unidos (ACC/AHA 2023) sitúa el umbral en 48 h con estratificación de riesgo. Decisión del propietario 2026-12-18: se muestran ambas con su ámbito; el proyecto no fija un umbral único.'],['TV monomorfa sostenida hemodinámicamente tolerada','Europa, guía ESC 2022 de arritmias ventriculares (Tabla 9): con cardiopatía estructural conocida o sospechada, considerar procainamida IV (Clase IIa, Nivel B); sin diagnóstico establecido, considerar amiodarona IV (Clase IIb, Nivel B); sin cardiopatía estructural significativa, considerar flecainida, ajmalina o sotalol (Clase IIb, Nivel C); verapamilo IV no recomendado en taquicardia de complejo QRS ancho de mecanismo desconocido (Clase III, Nivel B). El texto narrativo advierte que no debe usarse procainamida IV en insuficiencia cardíaca grave, infarto agudo de miocardio ni enfermedad renal terminal, y señala que no está disponible en muchos países europeos. Estados Unidos, AHA 2025 adult advanced life support (verificación por un solo lector): amiodarona, procainamida o sotalol al mismo nivel (COR 2b, LOE B-R). Se muestran ambas guías con su ámbito sin elegir entre ellas. No abierto en primario: ERC 2025 adult advanced life support (acceso cerrado). Disponibilidad de procainamida: en España consta comercializado clorhidrato de procainamida inyectable de uso hospitalario (vías intramuscular e intravenosa) sin problema de suministro señalado según la ficha técnica del producto disponible (ver «Dos guías, sin umbral único (decisión del propietario 2026-12-18)»), pero el texto de dicha ficha no ha sido leído (indicaciones, posología y contraindicaciones no verificadas); en Portugal sigue sin verificar (Infomed no consultado). Sin cifras de dosis.'],['Adenosina en receptores de trasplante cardíaco','Europa, guía ESC 2019 de TSV (sección 10.1.1.2, texto narrativo sin clase ni nivel): el riesgo percibido de bradicardia en receptores de trasplante cardíaco ortotópico denervado motivó una contraindicación relativa, pero evidencia más reciente apoya el uso de adenosina en este grupo sin precauciones particulares (estudio prospectivo en receptores pediátricos y adultos jóvenes, Flyer et al., Circulation 2017). Aviso de ficha técnica de adenosina, sección 4.4 (ver «Aviso visible de ficha técnica · Adenosina en trasplante cardíaco»): se ha observado aumento de la sensibilidad cardíaca a la adenosina en receptores de trasplante cardíaco reciente (menos de un año), y los casos de bradicardia grave incluyeron pacientes recién trasplantados; la ficha no aporta cifra de reducción de dosis para este grupo. Estados Unidos, AHA 2025 adult advanced life support (verificación por un solo lector): advierte un efecto profundo en receptores de trasplante cardíaco y menciona una dosis inicial reducida; no se escribe ninguna cifra aquí porque solo cuenta con verificación por un solo lector y no ha sido confirmada en texto primario por una segunda lectura. No abierto en primario: guía ACC/AHA/HRS 2015 de TSV (acceso cerrado). Decisión del propietario 2026-12-18: se muestran las tres fuentes y la advertencia de ficha técnica como aviso visible; sin cifra de dosis hasta verificación en primario.']],
      monitor:'Verificar ámbito geográfico, disponibilidad local del fármaco y ficha técnica oficial aplicable antes de aplicar estas referencias.',
      destination:'Individualizar según ámbito, guías mostradas y protocolo local; el proyecto no fija un umbral ni una elección única.',
      warning:'Aviso visible de ficha técnica de adenosina, sección 4.4 (ver «Aviso visible de ficha técnica · Adenosina en trasplante cardíaco»): existe mayor sensibilidad cardíaca a la adenosina en receptores de trasplante cardíaco reciente (menos de un año), con casos de bradicardia grave en pacientes recién trasplantados; la ficha no indica una cifra de reducción de dosis. Sin cifras posológicas en esta guía.',
      primary:'adult-arrhythmias',
    },
  ],
  'adrenal-crisis':[
    {
      id:'recognition-and-triggers',label:'Reconocimiento y desencadenantes',
      checks:['Shock o hipotensión inexplicables, vómitos, debilidad, hipoglucemia, hiponatremia o hiperpigmentación.','Se conoce enfermedad suprarrenal/hipofisaria, interrupción brusca de glucocorticoides, exposición actual o reciente a glucocorticoides por cualquier vía, o inicio de inductores potentes de CYP3A4.'],
      initial:'Sospechar crisis suprarrenal con shock o hipotensión inexplicables, vómitos, debilidad, hipoglucemia, hiponatremia o hiperpigmentación (insuficiencia suprarrenal primaria; Endocrine Society 2016, Rec. 1.1; NICE NG243 2024, Rec. 1.6.1–1.6.2; vómitos y debilidad: Society for Endocrinology 2016), especialmente con enfermedad suprarrenal/hipofisaria conocida, interrupción brusca de glucocorticoides, exposición actual o reciente a glucocorticoides por cualquier vía (incluida inhalada, tópica o intraarticular; Society for Endocrinology 2016, sin calificar; ESE/Endocrine Society 2024, R 3.2, buena práctica clínica) o inicio de inductores potentes de CYP3A4 (p. ej. rifampicina, carbamazepina, fenitoína, fenobarbital, mitotano; ESE/Endocrine Society 2024, Tabla 9, buena práctica clínica). La hiperkalemia puede estar ausente en insuficiencia suprarrenal secundaria.',
      steps:[['Muestra y nunca retrasar','Si puede obtenerse al instante, recoger muestra conjunta de cortisol en suero y ACTH en plasma; en ningún caso demorar el inicio terapéutico esperando la extracción ni el resultado de laboratorio. Ver la opción para fuentes y grado.']],
      monitor:'Monitorizar presión arterial, frecuencia cardíaca, electrolitos (incluidos sodio y potasio), glucemia, diuresis y perfusión de forma frecuente.',
      destination:'Ingreso hospitalario con consulta a endocrinología durante la estancia para ajustar la retirada progresiva tras la recuperación.',
      warning:'No retrasar el tratamiento de la crisis suprarrenal sospechada para confirmación de laboratorio. La hiperkalemia puede estar ausente en insuficiencia suprarrenal secundaria.',
      primary:'adrenal-crisis',
    },
    {
      id:'hydrocortisone-treatment',label:'Tratamiento con hidrocortisona en el adulto',
      checks:['Crisis suprarrenal del adulto confirmada o muy sospechada.','Se dispone de acceso venoso o intramuscular para glucocorticoide parenteral.'],
      initial:'Iniciar de inmediato hidrocortisona por vía parenteral (IV o IM) y continuar después con pauta de mantenimiento en infusión IV continua o inyecciones repartidas a lo largo del día. Seguridad de preparación: toda infusión continua depende estrictamente de las condiciones de dilución y recambio indicadas según la ficha técnica del producto disponible (ver «Bloques regulatorios · fichas técnicas de hidrocortisona y estabilidad tras reconstitución/dilución»), sin dar por sentada la estabilidad durante todo el día a temperatura ambiente ni aplicar diluciones o velocidades de bomba genéricas.',
      steps:[['Hidrocortisona inmediata y mantenimiento','Aplicar sin demora la primera dosis parenteral (IV o IM) de hidrocortisona y mantener la cobertura diaria mediante infusión IV continua o tomas IV/IM periódicas; comprobar las pautas numéricas en renal-metabolic.md. Ver la opción para fuentes y grado.'],['Aviso jurisdiccional y estabilidad de productos de hidrocortisona','Comprobar siempre el contenido real de hidrocortisona base y los tiempos de estabilidad tras reconstitución y dilución según la ficha técnica del producto disponible (ver «Bloques regulatorios · fichas técnicas de hidrocortisona y estabilidad tras reconstitución/dilución»). Advertencias clave: en la presentación española de fosfato sódico la cantidad de base activa no coincide con la cifra de la sal y su estabilidad reconstituida solo figura refrigerada (sin estabilidad declarada a temperatura ambiente para infusión continua); tampoco debe extrapolarse la estabilidad limitada de otras presentaciones ni entre jurisdicciones. Las fichas técnicas portuguesas (Infomed/INFARMED) siguen sin verificar y no pueden deducirse de fichas españolas ni estadounidenses.']],
      monitor:'Monitorizar presión arterial, frecuencia cardíaca, electrolitos, glucemia, diuresis y perfusión de forma frecuente.',
      destination:'Ingreso hospitalario con consulta a endocrinología durante la estancia para ajustar la retirada progresiva tras la recuperación.',
      warning:'Si no se dispone de hidrocortisona, nunca hacer equivalencias directas miligramo a miligramo ni presuponer idéntica actividad mineralocorticoide; gestionar de urgencia otro glucocorticoide parenteral validado por endocrinología o farmacia.',
      primary:'adrenal-crisis',
    },
    {
      id:'fluids-and-monitoring',label:'Líquidos, hipoglucemia y monitorización',
      checks:['Adulto en crisis suprarrenal que requiere reposición de líquidos IV, control de glucemia/electrolitos y búsqueda del precipitante.','Se ha valorado si existe riesgo de sobrecarga de líquidos (cardiopatía, enfermedad renal o edad avanzada) para ajustar con alícuotas más pequeñas y vigilancia estrecha.'],
      initial:'Reponer volumen con solución salina isotónica IV siguiendo las dos referencias de aporte inicial recogidas en el canon (sin selección única ni cifras aquí) y ajustar la continuación según respuesta hemodinámica y electrólitos. Precaución: ante cardiopatía, enfermedad renal o edad avanzada, administrar aportes menores con reevaluación frecuente para prevenir sobrecarga hídrica. Ver la opción para fuentes y grado.',
      steps:[['Líquidos IV · volumen inicial (dos fuentes)','Administrar solución salina isotónica IV en fase inicial sin imponer una única guía (consultar los volúmenes y tiempos de ambas fuentes en el módulo canónico) y mantener la reposición guiada por hemodinámica e iones hasta estabilizar. Precaución: en pacientes con cardiopatía, enfermedad renal o edad avanzada, fraccionar en aportes reducidos y vigilar estrechamente signos de sobrecarga hídrica. Ver la opción para fuentes y grado.'],['Hipoglucemia y precipitante','Tratar la hipoglucemia rápidamente, mantener monitorización frecuente de presión arterial, frecuencia cardíaca, electrolitos (incluidos sodio y potasio), glucemia, diuresis y perfusión (NICE NG243 2024, Rec. 1.7.4; las guías revisadas no establecen un límite específico de velocidad de corrección del sodio para la crisis suprarrenal), e identificar y tratar el precipitante (NICE NG243 2024, Rec. 1.7.8).']],
      monitor:'Monitorización frecuente de presión arterial, frecuencia cardíaca, electrolitos (sodio y potasio), glucemia, diuresis y perfusión.',
      destination:'Ingreso hospitalario con consulta a endocrinología durante la estancia para ajustar la retirada progresiva tras la recuperación.',
      warning:'Precaución por sobrecarga hídrica (no excluye la rama): en pacientes mayores o con enfermedad cardíaca o renal, emplear aportes pequeños con reevaluación seriada y control estrecho de signos de congestión.',
      primary:'adrenal-crisis',
    },
    {
      id:'alternatives-disposition-pregnancy',label:'Alternativas sin hidrocortisona, fludrocortisona, paso a oral, embarazo, parto y destino',
      checks:['Crisis suprarrenal del adulto con hidrocortisona no disponible, en fase de paso a vía oral, en valoración de fludrocortisona o en embarazo/trabajo de parto.','Se ha revisado la disponibilidad de productos, el tipo de insuficiencia suprarrenal y el estado de embarazo o parto.'],
      initial:'Reúne la actuación cuando falta bomba o hidrocortisona, el criterio sobre fludrocortisona, la transición oral, la gestación/parto y el alta hospitalaria. Si no hay bomba, recurrir a dosis intermitentes de hidrocortisona; si falta el fármaco, gestionar de urgencia una alternativa parenteral validada por endocrinología o farmacia, sin conversiones miligramo a miligramo ni suposición de efecto mineralocorticoide equivalente y reservando la dexametasona como último recurso. Ver las opciones para fuentes y grado.',
      steps:[['Alternativa si falta hidrocortisona','Ante ausencia de bomba, emplear la pauta intermitente de hidrocortisona. Si no hay hidrocortisona disponible, solicitar de inmediato otro glucocorticoide parenteral validado por endocrinología o farmacia, sin equiparar miligramo a miligramo ni presumir actividad mineralocorticoide igual; la prednisolona figura como alternativa y la dexametasona es la opción menos deseable (solo si no existe otra), sin cifras posológicas aquí. Ver la opción para fuentes y grado.'],['Fludrocortisona','Contraindicada en la insuficiencia suprarrenal inducida por glucocorticoides y en la secundaria o terciaria; tampoco debe añadirse en la fase aguda mientras la pauta diaria de hidrocortisona iguale o supere el umbral del canon. En la forma primaria, valorar su inicio por vía oral al descender por debajo de ese umbral (cifras en el módulo canónico, sin selección automática). Ver la opción para fuente y grado.'],['Paso a vía oral, embarazo, trabajo de parto y destino','Al lograr estabilidad hemodinámica y tolerancia digestiva, pasar a glucocorticoide oral fraccionado (hidrocortisona, prednisolona o prednisona según guía; cifras en el módulo canónico) hasta resolver el desencadenante, individualizando la duración con endocrinología. En gestación se elige hidrocortisona y se desaconseja la dexametasona porque atraviesa la placenta sin inactivarse; durante el parto activo o vaginal se requiere cobertura parenteral de estrés con hidrocortisona. Planificar ingreso, interconsulta endocrinológica, retirada guiada, educación para días de enfermedad, equipo de emergencia IM y tarjeta de alerta, sin selección automática. Ver la opción para fuentes y grado.']],
      monitor:'Monitorizar presión arterial, frecuencia cardíaca, electrolitos (sodio y potasio), glucemia, diuresis, perfusión y signos de sobrecarga de líquidos.',
      destination:'Ingreso hospitalario con consulta a endocrinología durante la estancia para pautar la retirada progresiva tras la recuperación, y entrega de educación para días de enfermedad, equipo de hidrocortisona IM de urgencia y tarjeta de alerta médica o de esteroides.',
      warning:'Reservar la dexametasona como último recurso si no existe ningún otro glucocorticoide disponible y evitarla en gestación por atravesar la placenta sin inactivarse. Nunca convertir glucocorticoides miligramo a miligramo ni presuponer idéntica potencia mineralocorticoide.',
      primary:'adrenal-crisis',
    },
    {
      id:'adrenal-pending-decision',label:'Sin puntos pendientes de decisión clínica',
      checks:['He confirmado que no hay puntos pendientes de decisión clínica en este cuadro.'],
      initial:'Sin puntos pendientes de decisión clínica en este cuadro.',
      steps:[['Sin puntos pendientes','Sin puntos pendientes de decisión clínica en este cuadro.']],
      monitor:'Sin puntos pendientes de decisión clínica en este cuadro.',
      destination:'Sin puntos pendientes de decisión clínica en este cuadro.',
      warning:'Sin puntos pendientes de decisión clínica en este cuadro.',
      primary:'adrenal-crisis',
    },
  ],
};

const pregnancyMinorReminder='Si puede haber gestación, confirmar con test de embarazo y, si es positivo, seguir también la guía obstétrica.';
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
  return branches[key].map(({id,label,checks})=>({id,label,checks:branchChecks(key,{id,checks})}));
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
  'acute-coronary-syndrome':'Sin dosis, preparaciones ni elección automática de estrategia o fuente. Cifras solo en cardiovascular.md. No acredita diagnóstico, reperfusión ni tratamiento realizados. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.',
  'adult-cardiac-arrest':'Adultos, incluidas gestación y posparada; sin régimen pediátrico ni cifras terapéuticas. Cifras solo en cardiovascular.md. No acredita RCP, recuperación ni tratamiento realizados. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.',
  'potassium-emergencies':'Sin cálculo de reposición IV total. La transcripción manual no autoriza ajuste renal ni rescate automático.',
  'hypertensive-emergencies':'Sin titulación automática. Verificar objetivo, exposición acumulada y tolerancia antes de cada ajuste.',
  'cns-infection':'Cobertura adicional según OMS B.2.2. Sin selección automática por edad. IMP12-SNC-01 · selección manual aprobada en simulación. Vancomicina solo como primera dosis manual en simulación si se confirma por separado. Sin mantenimiento. Cobertura adicional, ajustes y duración requieren conciliación con el protocolo.',
  'upper-gi-bleeding':'Sin pauta predeterminada de IBP ni vasoactivo. IMP12-HDA-01 e IMP12-HDA-02 · selección manual aprobada en simulación y conciliación por producto. IBP intermitente solo de consulta.',
  'cardiac-tamponade-pericardial-emergency':'La propuesta no valida la técnica, el volumen de drenaje ni el soporte definitivo.',
  'tension-pneumothorax':'Técnica y material previstos sujetos a comprobación. No acredita descompresión ni drenaje realizados.',
  'undifferentiated-shock':'Clasificación de fenotipo y derivación a la guía de la causa. Sin líquido, vasopresor ni tratamiento de sepsis o cardiogénico seleccionados de forma automática. Sin pautas de hemoderivados ni de perfusión. No acredita reanimación realizada.',
  'cardiogenic-shock':'Sin pauta individual de vasopresor ni de inotrópico. Dosis, rango de inicio, preparación, concentración y fórmula de bomba: fuente única en vasoactive-inotrope-infusions, cuyas pautas siguen pendientes de revisión clínica y sujetas a producto y protocolo local. La calculadora de perfusiones solo es una herramienta de cálculo. Esta guía no lleva cifras de fármaco. No usar adrenalina, dopamina, doble inotrópico ni soporte circulatorio mecánico temporal de forma refleja. No acredita reperfusión ni soporte realizados.',
  'headache-sah':'Sin pauta individual de nimodipino ni de otros fármacos, sin dosis calculada y sin velocidad de perfusión intravenosa de nimodipino en el núcleo internacional. La vía y el producto de nimodipino se consultan por jurisdicción en el bloque regulatorio; no administrar por vía parenteral el contenido de cápsulas o solución oral. Sin antifibrinolítico rutinario. Sin indicación individual de drenaje ni de cirugía, que decide neurocirugía. No acredita diagnóstico de HSA, cierre del aneurisma ni tratamiento realizado.',
  'trauma-major-hemorrhage':'Sin paquete fijo de hemoderivados ni pauta individual de componentes, volumen o velocidad. No fijar el paquete antiguo DGS 4 CE + 4 PFC + 1 CPP como requisito universal. La pauta de guía de ácido tranexámico y la pauta de ficha se muestran separadas, con aviso de off-label; no usar el texto DGS inconsistente como régimen estándar. Andexanet alfa solo como opción condicionada por disponibilidad, con advertencia trombótica y sin preferencia sobre PCC. No acredita hemostasia ni transfusión realizadas.',
  'adult-arrhythmias':'Sin dosis, concentraciones, energías de choque ni velocidades de perfusión en esta guía; todas las cifras remiten al módulo canónico cardiovascular.md. Sin anticoagulación, cardioversión ni marcapasos seleccionados automáticamente. Los escenarios de cardioversión en FA sin anticoagulación previa, TV monomorfa sostenida tolerada y adenosina en trasplante cardíaco se muestran con sus guías y fuentes sin umbral único ni dosis (decisión del propietario 2026-12-18). No acredita diagnóstico de arritmia ni tratamiento realizado.',
  'adrenal-crisis':'Sin dosis, concentraciones, volúmenes de líquido ni velocidades de perfusión en esta guía; todas las cifras remiten al módulo canónico renal-metabolic.md. Sin glucocorticoide, fludrocortisona ni destino seleccionados automáticamente. No acredita diagnóstico de crisis suprarrenal ni tratamiento realizado.',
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
  const age=episodeNumber(episode,'age');
  if(!branch)hold('*','Seleccionar una rama clínica de esta guía.');
  if(!Number.isFinite(age)||age>120)hold('*','Registrar una edad válida en años en la historia.');
  else if(age<18){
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
    key==='potassium-emergencies'&&!((parseDecimal(sample?.value??'')??NaN)>=6.5)))
    hold('*','El adyuvante requiere la fase principal y sus criterios confirmados.');
  const selectedProfiles=[...extra,...(adjunct?[adjunct]:[]),...(profile?[profile]:[]),...(selection.prophylaxis===true&&branchId==='variceal'?[prophylaxis]:[])];
  const citation=choice?.source??source;
  const safety=branchId==='percutaneous'||branchId==='catheter'||branchId==='open'?preparationSafety[branchId]:undefined;
  const steps:Branch['steps']=[...(branch.episodeSteps??branch.steps)];
  if(safety&&profile?.id!==safety.regimen)steps.push([safety.title,safety.detail,safety.source]);
  const sourceIds=[...new Set([source,...steps.map(step=>step[2]??source),citation,
    ...selectedProfiles.flatMap(p=>p.extra?[p.source,p.extra]:[p.source]),...(product?.source?[product.source]:[]),
    ...(snc?.line?.sources??[])])];
  if(sourceIds.some(s=>!doc.sources.some(ref=>ref.id===s&&ref.url.startsWith('https://'))))
    hold('*','Falta una fuente verificable para esta rama.');
  for(const check of branchChecks(key,branch)){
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
