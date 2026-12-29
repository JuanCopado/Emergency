14/12/2026 Bogotá · [Medicación pediátrica ambulatoria](qa/PED_AMB_20261214.md) · [PED-AMB-20261214](qa/PEDIATRIC_OUTPATIENT_OWNER_ACCEPTANCE_2026-12-14.json). El propietario respondió «SI» a las 39 modificaciones de 87f6aeb1. Se mantienen la aceptación previa del 14/11, las variantes y los bloqueos. Esta decisión excluye cambios posteriores y el uso asistencial. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

14/12/2026 Bogotá · [IMP-12 PR267 · O1 y F1](qa/IMP12_REFERENCIAS_P21.md). Braun ES 60354 §4.3 y trazabilidad de potassium-emergencies (UKKA 2026 §§18.1–18.3, 19.6), cns-infection (OMS 2025 A.1, A.2.4, B.2.1) y upper-gi-bleeding (Baveno VII §6.20). Borradores pendientes de revisión. Sin cambio de vigencia, dosis ni autorización. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

14/12/2026 Bogotá · IMP-12 PR267 · cns-infection. Conciliación de [B.2.2](qa/C50_DECISION_CNS_LISTERIA_BETALACTAM_20261214.json) y [C.4](qa/C50_DECISION_CNS_HEARING_20261214.json) con R4. Sin automatizar por edad ni modificar vigencia o dosis. ES/PT pendientes de revisión. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

14/12/2026 Bogotá · [IMP-12 R4](qa/IMP12_REFERENCIAS_P21.md) · cns-infection, OMS 2025 B.2.2 y C.4. Canon EN, borradores ES/PT y seguimiento audiológico en las dos ramas de meningitis. Sin selección automática, cambios de vigencia ni liberación clínica.

14/12/2026 Bogotá · [Índice de las seis guías · IMP-12](qa/IMP12_REFERENCIAS_P21.md). Cotejo R1–R4 de taponamiento y SNC. Propuestas parciales de adulto, revisión manual y bloqueo al vencer las fuentes. Sin cambio de vigencias ni aceptaciones. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

13/12/2026 Bogotá · [Índice IMP-12](qa/IMP12_REFERENCIAS_P21.md) · Los seis cuadros reutilizan módulos y procedimientos existentes. Sin nuevas altas ni cambios de admisión. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## T05/gasometría y T06 · integración técnica · 19/11/2026

Se incorporan las rutas de revisión local de gasometrías y laboratorio T06 a la aplicación común, con sus implementaciones recuperadas y procesos separados. T05 conserva revisión visual, trazabilidad de FiO₂ y extracción protegida solo en Windows; T06 conserva R6/B1/Q4 para escenarios TLS sintéticos solo en Linux. JSON ambiguo y pérdida numérica a cero se rechazan en la frontera T05. No se modifican fórmulas, recomendaciones, aceptaciones ni estados/fechas clínicas. `CLINICALLY_PENDING`. Uso: `../docs/LOCAL_REVIEW.md`; procedencia y alcance: `qa/T05_T06_INTEGRATION_20261119.md`. Los apartados siguientes conservan antecedentes históricos.

## Contratos revisados habilitados · 16/11/2026 · ACUTE-RELEASE

La instrucción expresa del propietario reconoce su validación previa y autoriza incorporar lo ya revisado. En la rama `codex/v144-reviewed-contracts-enable-20261116`, basada en `062d890b4fc92369b83c87664bb4bb0205ccb33f`, los **19 bloqueos permanentes de GMA-P2-004 se sustituyen por 6 contratos capaces de cálculo y 13 de apoyo de decisión**. Se conservan los 46 IDs; los controles vigentes dependen del caso y del producto, sin hospital obligatorio. La aceptación se registra en `references/acute-contract-owner-acceptance-2026-11-16.json`; no debe volver a solicitarse ni confundirse con una firma farmacéutica independiente.

Se incorporan fenitoína, estatus refractario, anafilaxia y 15 rutas de reversión con fuentes primarias y diferencias materiales explícitas. Se armonizan la valoración de riesgos de adrenalina IM, el límite de administración de protamina y la frontera de 8 h de enoxaparina. GMA-P2-001 se corrige en el motor TypeScript para impedir resultados no finitos o nulos por aritmética extrema. Los informes anteriores que conservaban 19 bloqueos describen su corte histórico y quedan superados en este alcance. La tabla y las etiquetas de cuatro módulos se sincronizan con su GREEN ya aceptado y registrado el14/11 (perfusiones vasoactivas, sedación UCI, medicación ambulatoria pediátrica y marco POCUS); no es una nueva promoción. Estados generales de evidencia y `CLINICALLY_PENDING` conservados; no se cierran otros P1/P2 ni se acredita despliegue.

Detalle por contrato y comprobaciones observadas: `qa/REVIEWED_ACUTE_CONTRACT_RELEASE_2026-11-16.md` y su registro JSON. La publicación efectiva se comunica en el hilo común del proyecto; no se presume sincronización del PC ni de otras ramas.

## Coherencia de guías internacionales · 16/11/2026 · INT-02A

Aplicar `references/international-guideline-policy.md`: núcleo clínico común basado en guías de amplio reconocimiento internacional, seleccionadas por calidad, vigencia, consenso y aplicabilidad. Europa, UK y las Américas sirven para contrastar diferencias materiales; incorporar solo las justificadas en el núcleo o en una variante puntual del mismo módulo. La consulta del núcleo no exige país ni hospital y no se divide en protocolos locales completos.

Esta entrega establece la política y un directorio inicial de fuentes, con difusión a colaboradores y revisiones programadas. La adaptación clínica por recomendación/contexto sigue requiriendo evidencia y revisión; no se declara completada para los 131 módulos. Dosis, fórmulas, estados y fechas de evidencia, 19 contratos bloqueados y CLINICALLY_PENDING se conservan. Alcance y comprobaciones: `../docs/REGIONAL_GUIDELINE_COORDINATION_2026-11-16.md`.

## Alcance internacional vigente · 16/11/2026

Por instrucción del propietario, Emergency se define como proyecto internacional y ampliable. Aplicar `../docs/INTERNATIONAL_SCOPE.md` y `references/international-context.md`: núcleo común, jurisdicción, organización/recursos y contexto del caso separados; idioma no selecciona país. Portugal/Azores/Horta conservan su evidencia como perfiles de aplicación, sin limitar el producto.

La hoja de ruta `../docs/INTERNATIONAL_ROADMAP.md` distingue capacidades existentes y ampliaciones propuestas. Esta entrega cambia alcance, coordinación y presentación; no modifica dosis, fórmulas, estados de evidencia ni los 19 bloqueos. CLINICALLY_PENDING se conserva. Ver `../docs/COORDINATION_INTERNATIONAL_2026-11-16.md` para comprobaciones y límites.

Los cortes anteriores, incluidos títulos antiguos como «estado actual» o «autoritativo», describen su fecha y ámbito. Las aprobaciones y requisitos locales conservan ese contexto; no se extrapolan a todas las jurisdicciones. El estado de la línea de trabajo se obtiene de `../STATE.md` y del commit inspeccionado.

## Ceftriaxona sepsis <16 — conciliación focal · 16/11/2026

Actualizadas las dos entradas `sepsis-community-ceftriaxone` a NICE NG254,
>=28 días y <16 años. Incorporados controles de contexto y salvedades
farmacéuticas; >=50 kg requiere selección de pauta adulta por indicación.
Conservados los 19 bloqueos de farmacología aguda, los estados de evidencia
y CLINICALLY_PENDING. Corrección candidata del componente GMA-C-P1-001;
sin cierre global de P1 ni validación clínica prospectiva.
Fuentes y alcance: `references/ceftriaxone-sepsis-under16-safety.md`.
Ejecuciones focales y límites: `qa/CEFTRIAXONE_UNDER16_RECONCILIATION_2026-11-16.md`.

## Imágenes/vídeos — primer lote docente y protocoloV2 ·14/11/2026

Incorporados5archivos (3imágenes,2vídeos),4casos de fuente;2radiografías son del mismo caso. Licencias/atribución ySHA-256por archivo. TCcon flechas corregida desde clasificación candidataPOCUS. Solo docencia/desarrollo;sin referencia independiente nueva,métricas diagnósticas,entrenamiento ni envío a proveedor. Proveedor visual no configurado aquí;vídeo nativo no validado. Validadoroffline nuevo y6regresiones PASS;716Python y7/7controles globales PASS. Prueba de exportación pediátrica conciliada con estado canónico;313archivos protegidos intactos. Registro117GREEN/14YELLOW,19bloqueos yCLINICALLY_PENDING conservados. Detalles:`qa/IMAGE_MEDIA_FIRST_INTAKE_2026-11-14.json` y `qa/IMAGE_VALIDATION_ROADMAP_2026-11-14.md`.

## POCUS — marco general GREEN ·14/11/2026

Aceptación explícita del propietario y contraste focal ACEP2023. GREEN del marco general; interpretación de imágenes/vídeos permaneceYELLOW y orientativa con confirmación humana. Banco de casos de hidronefrosis, litiasis biliar, ascitis,TVP y neumotórax documentado como futuro trabajo;sin aprendizaje automático implementado. Registro117GREEN/14YELLOW/0RED;19contratos bloqueados y CLINICALLY_PENDING global conservados. Detalle:`qa/POCUS_FRAMEWORK_OWNER_ACCEPTANCE_2026-11-14.json`.

## Medicación ambulatoria pediátrica — GREEN ·14/11/2026

Propietario confirma revisión completa y conformidad tras presentar el alcance de89pautas, revisión clínica/farmacéutica y productos. GREEN por aceptación local declarada; sin nuevas firmas independientes ni modificación de dosis. Concentración exacta y restantes gates conservados. Regresiones18/18 PASS. Registro116GREEN/15YELLOW/0RED;19contratos bloqueados y CLINICALLY_PENDING global conservados. Detalle:`qa/PEDIATRIC_OUTPATIENT_OWNER_ACCEPTANCE_2026-11-14.json`.

## Perfusiones UCI — siete puntos cerrados ·14/11/2026

Dos módulos GREEN de conciliación documental y aceptación local explícita. Índice17productos, matriz11parejas y procedimiento de residual incorporados. Sin declarar estabilidad o compatibilidad no demostrada; parejas sin respaldo aplicable por luces separadas. Registro **115GREEN/16YELLOW/0RED**;19contratos bloqueados y CLINICALLY_PENDING global conservados. Detalle:`qa/INFUSION_SEVEN_POINT_CLOSURE_2026-11-14.md`.

## Sodio — GREEN de referencia y preparación local reconfirmada ·14/11/2026

Revisado el algoritmo adulto de hipo/hipernatremia, corrección, monitorización y
rescate. Incorporada evidencia adulta2026;ESE/ERA recuperada sigue siendo borrador.
Propietario reconfirma NaCl3% preparado por enfermería con receta ya aportada,
glucosa5%,SF0.9%,SF0.45% y agua destilada si precisa; para elaborar una mezcla IV
el agua debe ser estéril para preparaciones inyectables y nunca se infunde sola.
**GREEN del marco clínico**, con procedencia local declarada y controles activos
de producto/protocolo/monitorización;sin inventar certificación independiente.
Registro **113GREEN/18YELLOW/0RED**,131 módulos. QA PASS:710 Python,434 frontend,
4 guías y7 controles;6 nuevas regresiones.313 archivos protegidos y19 contratos
bloqueados conservados. CLINICALLY_PENDING global. Navegador:NO EJECUTADO.
Detalle: `qa/SODIUM_CLINICAL_REFERENCE_CLOSURE_2026-11-14.md`.

## Nueve módulos seleccionados —14/11/2026

Analizados los9: **2 GREEN** de referencia (ácido-base y urgencias ortopédicas),
**7 YELLOW** conservados por pendientes documentados. Registro **112GREEN/19YELLOW/0RED**.
Selector:4 destinosGREEN,8 pruebas DOM previas; nuevo navegador BLOCKED por
socket EPERM antes de ejecutar casos (0/8), sin simular PASS. Conciliadas notas
antiguas de escalas:135 implementadas/wrappers/alias y45 fórmulas. Inventariadas
89 pautas pediátricas y17 fichas de perfusión, sin nueva certificación completa.
Regresiones PASS:704 Python,434 frontend,4 guías y7 controles;6 nuevas pruebas.
313 archivos protegidos/19 contratos bloqueados conservados. CLINICALLY_PENDING.
Detalle: `qa/NINE_SELECTED_MODULES_REVIEW_2026-11-14.md`.

## Diez módulos pediátricos y adultos —14/11/2026

Revisados y GREEN los diez solicitados: abdomen quirúrgico, trauma mayor,
hipertensión, cuerpos extraños, ahogamiento e hematología-oncología pediátricos;
hemorragia digestiva alta, lesión renal aguda, dermatología grave y dispositivos.
Registro **110 GREEN /21 YELLOW /0 RED**,131 módulos. Incorporados Baveno VIII2026,
RCH inhalación septiembre2026 y HRS2026; KDIGO2026 sigue identificado como borrador.
GREEN de evidencia, sin nueva firma especialista/farmacéutica ni validación
prospectiva. **CLINICALLY_PENDING** global. QA PASS:698 Python,434 frontend,
4 guías y7 controles;10 nuevas regresiones.313 archivos protegidos y19 contratos
bloqueados conservados. Navegador:NO EJECUTADO.
Detalle: `qa/NEXT_TEN_PEDIATRIC_ADULT_REVIEW_2026-11-14.md`.

## TCE y ocho módulos pediátricos —14/11/2026

Actualizados TCE adulto/pediátrico con biomarcadores por ensayo, CBI-M2025 y su
evaluación de octubre2026, más comparación con el consenso portugués de julio2026.
Revisados y GREEN los ocho módulos pediátricos solicitados; TCE pediátrico también
GREEN de referencia. Registro **100 GREEN /31 YELLOW /0 RED**,131 módulos.
GREEN acredita revisión bibliográfica reciente; no firma independiente,
validación prospectiva ni habilitación local de un circuito de biomarcadores.
QA PASS: **688 Python,434 frontend,4 guías y7 controles**;10 nuevas regresiones.
313 archivos protegidos sin cambios,46 contratos/19 bloqueados conservados.
Estado global **CLINICALLY_PENDING**. Navegador: NO EJECUTADO.
Detalle: `qa/TBI_AND_EIGHT_PEDIATRIC_REVIEW_2026-11-14.md`.

## Decisiones locales de Empressin y recambio —14/11/2026

Propietario selecciona Empressin1UI/mL (40UI/40mL), con tabla propia.
Uso inmediato y recambio obligatorio local≤24h para los preparados no propofol,
respetando cualquier límite más corto. Lipuro1%diluido6h y sin diluir1%/2%12h
desde apertura, sin almacenamiento diferido ni reinicio del reloj por trasvase.
Se separan estas decisiones de la estabilidad fisicoquímica del producto.
Registro91GREEN/40YELLOW/0RED y19contratos bloqueados conservados;
CLINICALLY_PENDING. QA PASS:678 Python,434 frontend,4/4 guías y7/7 controles;5 nuevas pruebas de concentración/relojes;19contratos bloqueados conservados.
Detalle: `qa/LOCAL_INFUSION_DECISIONS_2026-11-14.md`.

## Diecisiete fichas de perfusión —14/11/2026

Registradas las17 propuestas y contrastadas con fuentes por producto.
Comparado también Protocolo_Perfusiones_UCI.md: concreta las17 recetas y
clasifica milrinona/ketamina; corregidos conflictos de concentración y recambio.
Rui Susano y Miguel S,14/11/2026: revisión declarada por el propietario.
Corregidas equivalencias, Empressin0,8UI/mL, plazos no universales, productos
revocados/orales usados como referencia y límites de extrapolación entre marcas.
Los dos módulos siguen YELLOW; global91GREEN/40YELLOW/0RED,19 contratos
bloqueados y CLINICALLY_PENDING conservados. QA PASS:673 Python,434 frontend,4/4 guías y7/7 controles;9 nuevas regresiones de producto/unidades.
Detalle: `qa/INFUSION_PRODUCT_RECONCILIATION_2026-11-14.md`.

## Shock, perfusiones y soporte pediátrico —14/11/2026

Revisados los diez seleccionados:8 GREEN de referencia y2 YELLOW (perfusiones
vasoactivas y sedoanalgesia UCI, preparación por producto incompleta).
Registro **91 GREEN /40 YELLOW /0 RED**. Corregidos oxígeno/SABA GINA2026,
adrenalina con RCP, límite de carga TXA, fuente de RSI y seguridad de soluciones.
Distinción ERC/SSC y recursos; no se promueven catálogos completos ni CAD
pediátrica por revisar un marco. QA PASS:664 Python,434 frontend,4/4 guías,7/7 checks;14 nuevas regresiones de seguridad y cálculo. 19 contratos bloqueados conservados. Contratos y operativa local
conservados; CLINICALLY_PENDING global. Navegador: NO EJECUTADO.
Detalle: `qa/TEN_SHOCK_INFUSION_PEDIATRIC_SUPPORT_REVIEW_2026-11-14.md`.
Quinto bloque: `qa/FIFTH_TEN_YELLOW_REVIEW_2026-11-14.md`.

## Diez referencias de síncope, pediatría y reanimación —14/11/2026

Diez módulos revisados en el flujo solicitado por el propietario. Referencias
GREEN: **83 GREEN / 48 YELLOW / 0 RED**. Corregidas excepción pediátrica de
choques apilados y distinción de dosis de adrenalina pre-parada/parada. Conciliados
CPS2026, crup por gravedad, alta de bronquiolitis y diferencia DGS/NICE, fluidos
por edad/contexto, secuencia HSE y variantes ERC/RCUK. Recursos RCUK febrero2026V6.
QA PASS:650 Python,434 frontend,4/4 guías y7/7 checks.129 archivos protegidos y19
contratos bloqueados conservados. GREEN del contenido no acredita productos,
equipos, EEG/PICU, traslado ni firma especialista/farmacéutica local; no valida
el calculador genérico para la excepción adulta de descargas apiladas.
CLINICALLY_PENDING global. Navegador nuevo: NO EJECUTADO. Detalle:
`qa/TEN_SYNCOPE_PEDIATRIC_RESUSCITATION_REVIEW_2026-11-14.md`.
Cuarto bloque10 GREEN: `qa/FOURTH_TEN_YELLOW_REVIEW_2026-11-14.md`.

## Psiquiatría, radiografía, dolor torácico, alta y oftalmología — 14/11/2026

Cinco marcos revisados y GREEN en el flujo solicitado por el propietario.
Conciliados causas orgánicas/desescalada/medicación/destino, fractura oculta,
causas torácicas graves, observación/resultados pendientes y alarmas oculares.
Registro **73 GREEN / 58 YELLOW / 0 RED**. Radiografía: GREEN solo del marco
bibliográfico/seguridad, sin nuevos casos ni exactitud diagnóstica validada;
`clinical-image-interpretation` permanece YELLOW. Sin nuevas dosis o recetas.
128 archivos protegidos idénticos a HEAD y19 contratos bloqueados conservados.
QA PASS:638 Python,434 frontend,4/4 guías y7/7 checks. CLINICALLY_PENDING global.
Navegador nuevo: NO EJECUTADO. Detalle:
`qa/PSYCHIATRY_IMAGING_CHEST_DISPOSITION_EYE_REVIEW_2026-11-14.md`.
Tercer bloque:5 GREEN/5 YELLOW; `qa/THIRD_TEN_YELLOW_REVIEW_2026-11-14.md`.

## Ocho marcos generales — GREEN, 14/11/2026

Revisados endocrino, ORL, ambiental, geriatría y hemato-oncología; después,
electrolitos, infecciosas y procedimientos, según solicitud del propietario.
Actualizados evaluación inicial, alarmas, derivación, seguridad y seguimiento.
Registro **68 GREEN / 63 YELLOW / 0 RED**. GREEN del marco no promueve subprotocolos,
las196 fichas de procedimientos ni imágenes; sodio/ácido-base siguen YELLOW.
Sin nuevas dosis o recetas ni cambios de motores/contratos.128 archivos protegidos
comparados con HEAD permanecen idénticos.19 contratos bloqueados conservados.
QA PASS:632 Python,434 frontend,4/4 guías y7/7 checks. CLINICALLY_PENDING global.
Navegador nuevo: NO EJECUTADO. Detalle: `qa/EIGHT_UMBRELLA_REVIEW_2026-11-14.md`.
Segundo bloque:8 GREEN/2 YELLOW; detalle `qa/SECOND_TEN_YELLOW_REVIEW_2026-11-14.md`.

## Abdomen agudo y dolor musculoesquelético — GREEN, 14/11/2026

Dos referencias adultas revisadas y GREEN por solicitud explícita del propietario.
Conciliados alarmas, imagen por sospecha, activación quirúrgica, analgesia en su
población y alta segura. Sin nuevas dosis, productos o motores de cálculo.
Registro **60 GREEN / 71 YELLOW / 0 RED**; quedan4 amarillos en el bloque actual.
QA PASS:624 Python,434 frontend,4/4 guías y7/7 checks.19 contratos bloqueados
intactos; CLINICALLY_PENDING global. Navegador nuevo: NO EJECUTADO.
Detalle: `qa/ABDOMEN_MUSCULOSKELETAL_REVIEW_2026-11-14.md`.

## Hemoptisis, insuficiencia respiratoria y hepática — GREEN, 13/11/2026

Propietario acepta los tres circuitos y solicita GREEN. Contraste SCII/CIRSE,
incorporación ATS2026 en soporte respiratorio y ACG2023/AASLD en NAC/trasplante.
Se aclaran protección pulmonar y tratamiento del origen arterial pulmonar;
no se añaden dosis ni preparaciones. Registro **51 GREEN / 80 YELLOW / 0 RED**.
Las19 ramas automáticas bloqueadas se conservan; CLINICALLY_PENDING global.
QA focal PASS:419 Python,4/4 generación y auditoría de131 módulos sin errores.
Detalle: `qa/HEMOPTYSIS_RESPIRATORY_LIVER_OWNER_ACCEPTANCE_2026-11-13.md`.

## Reversión de anticoagulación — algoritmo y circuito aceptados, 13/11/2026

Actualizado el módulo tras contraste del texto aportado con fuentes primarias.
PCC de cuatro factores no activado por denominación genérica; Farmacia verifica
el producto dispensado. Cualquier médico activa con Farmacia de guardia, según
confirmación del propietario. Sin inventar nombre comercial o preparación PCC.
Registro **48 GREEN / 83 YELLOW / 0 RED**. Segundo bloque de diez:10 GREEN.
Las19 ramas automáticas bloqueadas se conservan; CLINICALLY_PENDING global.
QA PASS:606 Python,434 frontend,7/7 comprobaciones y4/4 generación.
Detalle: `qa/REVERSAL_GENERIC_PCC_OWNER_ACCEPTANCE_2026-11-13.md`.

## Estatus epiléptico — aceptación local y conciliación, 13/11/2026

El propietario confirma todos los puntos solicitados: fármacos/preparaciones,
acceso/circuito EEG y escalada Neurología/UCI. Módulo GREEN. Conciliado el
contrato adulto IM de midazolam con la fuente AES adoptada: dosis inicial fija
10 mg para >40 kg, sin repetición automática ni extensión a otros pesos/pediatría.
Registro **47 GREEN / 84 YELLOW / 0 RED**; contratos bloqueados conservados.
CLINICALLY_PENDING global. Cierre técnico PASS:606 Python,434 frontend,
7/7 checks y4/4 generación. Resuelta la discordancia previa status-midazolam.
Detalle: `qa/STATUS_OWNER_ACCEPTANCE_AND_MIDAZOLAM_FIX_2026-11-13.json`.

## Urgencias obstétricas — circuito aceptado, GREEN · 13/11/2026

El propietario acepta el circuito y solicita GREEN. Se conserva la pauta
previamente contrastada; sin cambios de dosis, productos o contratos ni nuevas
firmas atribuidas. Registro **46 GREEN / 85 YELLOW / 0 RED**.
CLINICALLY_PENDING global; discordancia técnica previa status-midazolam abierta.
Detalle: `qa/OBSTETRIC_OWNER_CIRCUIT_GREEN_2026-11-13.json`.

## Toxicología y trauma/hemorragia masiva — GREEN, 13/11/2026

Toxicología: completado el contraste del alcance infrecuente almacenado mediante
17 referencias de producto y OMS; disponibilidad de todos los antídotos declarada
por el propietario. Se precisan edad/dosis de BAT, quelantes y productos no
intercambiables. Trauma: núcleo concordante con la última edición europea
localizada (sexta2023); propietario confirma protocolo de activación y solicita
GREEN si actualizado. Sin inventar marcas, paquetes, recursos o firmas.
Registro **45 GREEN / 86 YELLOW / 0 RED**. Contratos bloqueados intactos;
CLINICALLY_PENDING global y discordancia técnica previa status-midazolam abierta.
Detalles: `qa/TOXICOLOGY_RARE_PRODUCTS_REVIEW_2026-11-13.md` y
`qa/TRAUMA_OWNER_PROTOCOL_GREEN_2026-11-13.json`.

## Anafilaxia aceptada y antibióticos: alcance conciliado — 13/11/2026

Anafilaxia GREEN por aceptación explícita del propietario de la perfusión y
observación/alta propuestas. Antibióticos empíricos GREEN para el marco general
revisado, sin certificar un formulario o pauta local. No se espera al antibiograma
actual para iniciar tratamiento urgente; cultivos previos y resistencias locales
sí pueden orientar la elección inicial. Registro **43 GREEN / 88 YELLOW / 0 RED**.
Contratos bloqueados intactos; QA global pendiente por la discordancia previa
status-midazolam. CLINICALLY_PENDING global.
Detalle: `qa/ANAPHYLAXIS_ANTIBIOTICS_ACCEPTANCE_2026-11-13.json`.

## Segundo bloque de diez revisiones vencidas — 13/11/2026

Revisados diez módulos: **3 GREEN / 7 YELLOW**; nueve revisiones bibliográficas
completadas en su alcance y una revisión focal de toxicología, aún incompleta
para tóxicos/antídotos infrecuentes. Registro **41 GREEN / 90 YELLOW / 0 RED**.
La fecha previa de comprobación global de toxicología se conserva. Corregidos
midazolam IM, alcance del límite labetalol, fichas de azul de metileno y otras
referencias antidóticas; alerta FDA andexanet diferenciada de autorización EMA.
Contratos y simulador intactos; CLINICALLY_PENDING global.
Detalle: `qa/NEXT_TEN_OVERDUE_REVIEW_2026-11-13.md`.

## Hemorragia digestiva baja — GREEN, 13/11/2026

El propietario declara validada y conciliada la reversión/reintroducción de
anticoagulantes y solicita GREEN. Se mantienen las diferencias VKA/DOAC y
los límites de certeza documentados; no se añade una pauta nueva.
Registro **38 GREEN / 93 YELLOW / 0 RED**; CLINICALLY_PENDING global.
Detalle: `qa/LGIB_OWNER_CONCORDANCE_GREEN_2026-11-13.json`.

## Isquemia mesentérica y embolia pulmonar — GREEN, 13/11/2026

IMA: pauta de referencia conciliada por etiología con ESVS/WSES/CIRSE; sin
inventar nomograma HNF, dosis de bomba o revisión vascular nominal. PE: el
propietario confirma concordancia local con la guía2026 incorporada y solicita
GREEN. Registro **37 GREEN / 94 YELLOW / 0 RED**. Contratos y simulador intactos;
CLINICALLY_PENDING global. Detalle: `qa/MESENTERIC_REFERENCE_RECONCILIATION_2026-11-13.md`
y `qa/PE_OWNER_CONCORDANCE_GREEN_2026-11-13.json`.

## Tormenta tiroidea y coma mixedematoso — GREEN, 13/11/2026

Tras revisión primaria2026 y confirmaciones del propietario, ambos módulos
pasan a GREEN por instrucción explícita: «pasa a verde lo que vayamos haciendo».
Registro: **35 GREEN / 96 YELLOW / 0 RED**. La vía IV de coma mixedematoso queda
revisada; no se introduce carga enteral aguda ni equivalencia IV/enteral.
Sin cambios de dosis/contratos; el proyecto sigue CLINICALLY_PENDING.
Detalle: `qa/THYROID_MODULES_OWNER_ACCEPTED_GREEN_2026-11-13.json`.

## Coma mixedematoso: ambas vías disponibles — 13/11/2026

El propietario confirma disponibilidad local de levotiroxina IV y enteral.
Disponibilidad registrada; no se vuelve a solicitar. El pendiente se limita a
liberación del algoritmo completo y pauta enteral aguda exacta si se adopta.
Sin cambio de dosis, equivalencias, contratos ni nuevas firmas atribuidas.
Detalle: `qa/MYXEDEMA_OWNER_LOCAL_AVAILABILITY_2026-11-13.md`.

## Tormenta tiroidea: medicamentos hospitalarios confirmados — 13/11/2026

El propietario declara validados los medicamentos para uso hospitalario.
Confirmación registrada; no se vuelve a pedir ese mismo punto. El pendiente
YELLOW se limita a liberación clínica/institucional del algoritmo completo.
Sin cambios de dosis, preparación, contratos ni nuevas firmas atribuidas.
Detalle: `qa/THYROID_STORM_OWNER_MEDICATION_VALIDATION_2026-11-13.md`.

## Selector arritmias/parada — revisión operativa, 13/11/2026

Añadida navegación manual a cuatro circuitos existentes en ambas vistas.
Corregida excepción pediátrica de RCP con pulso: FC<60 y mala perfusión pese
a soporte respiratorio adecuado. Ocho casos DOM PASS; sin promoción GREEN.
Pendientes: navegador real y validación operativa del equipo/local. Los cuatro
circuitos destino siguen YELLOW; sus dosis/energías no se cambian.
Detalle: `qa/RESUSCITATION_ROUTER_OPERATIONAL_REVIEW_2026-11-13.md`.

## Primer bloque de diez revisiones vencidas — 13/11/2026

Revisados los primeros diez módulos vencidos en orden del registro: 4 pasan a
GREEN y 6 conservan YELLOW con bibliografía actualizada y pendiente clínico/local
explícito. Registro: **33 GREEN / 98 YELLOW / 0 RED**. Diez comprobaciones
bibliográficas fechadas hoy; no se han declarado nuevas firmas profesionales.
Actualizados marcos PE2026, IC2026 y valvulopatías2025; precisados reinicio
anticoagulante en HDB y objetivo SBP en HTA. CLINICALLY_PENDING.
Detalle: `qa/FIRST_TEN_OVERDUE_REVIEW_2026-11-13.md`.

## Conciliación de seis módulos — 13/11/2026

Aorta, potasio, sedación, CAD/EHH, asma y EPOC: contraste completado y texto
conciliado con las fuentes documentadas. Seis recuperan GREEN bibliográfico;
registro **29 GREEN / 102 YELLOW / 0 RED**. Cambios de objetivos, tiempos y dosis
inhaladas limitados a las guías; contratos canónicos y simulador local intactos.
CLINICALLY_PENDING; sin nueva firma clínica/farmacéutica ni publicación remota.
Detalle: `qa/SIX_EVIDENCE_RECONCILIATIONS_2026-11-13.md`.

## Revisión focal de evidencia — 13/11/2026

Revisados los 27 módulos reclasificados por antigüedad: **21 recuperan GREEN**,
6 conservan YELLOW por discrepancia o revisión de actualización incompleta.
Registro actual: **23 GREEN / 108 YELLOW / 0 RED**. Las seis revisiones incompletas
conservan su última fecha de comprobación satisfactoria; no se renueva por calendario.
No cambian recomendaciones, dosis, contratos ni ventanas. CLINICALLY_PENDING.
Detalle y límites por fuente: `qa/EVIDENCE_RENEWAL_2026-11-13.md` y JSON asociado.

## Insulina UCI local y QA técnico — 13/11/2026

Sustituido motor RCCC por protocolo local seleccionado: ajuste/reinicio IV,
transición SC y conversión de bolo prescrito; sin dosis inicial inferida.
Reducción de 1 o 2 UI/h según elección explícita. Preparación 100 UI/100 mL finales.
50 pruebas nuevas, 426 frontend, 603 Python y QA global 7/7 PASS; lint/typecheck/build PASS.
Navegador real BLOQUEADO por entorno. CLINICALLY_PENDING, sin habilitar contratos.
27 GREEN vencidos reclasificados YELLOW por política, sin renovar fechas: 2 GREEN /
129 YELLOW; 116 avisos de revisión vencida conservados. No equivale a renovación
bibliográfica ni aprobación clínica. Detalle: `qa/INSULIN_UCI_LOCAL_IMPLEMENTATION_2026-11-13.md`.

## v1.44 conciliación de producto y protocolo — 17/10/2026

Revisión documental de seis grupos: 19 contratos permanentemente bloqueados,
18 perfiles de producto y 11 referencias de preparación separados en un dossier
no ejecutable. Ningún producto/protocolo local aprobado ni firma humana aportada:
0 PROFESSIONALLY_RECONCILED; gates y recomendaciones canónicas intactos.
Ver `qa/V1.44_MEDICATION_PRODUCT_PROTOCOL_RECONCILIATION.md` y el JSON asociado.
QA nueva y límites en `qa/product-reconciliation-v144/QA_RESULTS.json`;
los tests de futuros perfiles locales no implementados no se declaran PASS.
v1.44 ABIERTA / CLINICALLY_PENDING; no funcionalmente cerrable.

## v1.44 farmacología integrada — 16/10/2026

Seis grupos implementados con alcance explícito y revisión clínica pendiente.
58 escenarios / 46 contratos PASS: 39 calculables con cuatro formatos y 19
bloqueos verificados. 578 Python, Clinical QA 7/7, 376 frontend,
lint/typecheck/build y generadores deterministas PASS. Pediatría: 1061/1061,
89 regímenes y 89 JSON; exportación focal de cuatro formatos PASS.
Ver `qa/V1.44_ACUTE_FINAL_REVIEW.md` y matriz individual. v1.44 ABIERTA /
CLINICALLY_PENDING, ningún YELLOW promovido. Los límites de producto, protocolo
local y validación clínica impiden cierre funcional/clínico global.

# MODULES — índice verificado

Reconciliación 15/10/2026: trabajo pediátrico recuperado en commits separados; 1061/1061 escenarios de navegador, 89/89 regímenes y 89 exports JSON PASS; exportación focal JSON/PDF/DOCX/impresión PASS. Clinical QA 7/7, 568 Python, 370 frontend, lint/typecheck/build PASS. Inventario completo, ejecuciones interrumpidas conservadas, exclusiones locales sin borrados y procedencia en `qa/V1.44_WORKTREE_RECONCILIATION.md`. Seis flujos farmacológicos sin iniciar. v1.44 ABIERTA / CLINICALLY_PENDING; sin promoción de evidencia.

Actualización técnica 14/10/2026: pediatría ambulatoria 89/89 regímenes, 1061 escenarios de navegador y 89 exports JSON PASS. Registro: `qa/V1.44_PEDIATRIC_BROWSER_COMPLETION.md`. Evidencia YELLOW; v1.44 ABIERTA / CLINICALLY_PENDING, con seis flujos farmacológicos pendientes.

Estado v1.42 auditado el 10/10/2026: 131 IDs únicos, 29 GREEN / 102 YELLOW / 0 RED; todos tienen sección y registro. Inventario derivado en `qa/V1.42_INVENTORY.json`; límites y cierre técnico en `qa/V1.42_FINAL_AUDIT.md`.
El estado green/yellow corresponde al registro de evidencia, no a una declaración de validación clínica.

| ID | Archivo de módulos | Evidencia |
|---|---|---|
| `clinical-image-interpretation` | `modules/clinical-images.md` | yellow |
| `musculoskeletal-xray` | `modules/image-modalities.md` | green |
| `chest-xray` | `modules/image-modalities.md` | green |
| `pocus-image` | `modules/image-modalities.md` | green |
| `ecg-image` | `modules/image-modalities.md` | green |
| `blood-gas-image` | `modules/image-modalities.md` | green |
| `skin-wound-image` | `modules/image-modalities.md` | green |
| `ct-mri-screenshot` | `modules/image-modalities.md` | green |
| `ophthalmology-image` | `modules/image-modalities.md` | green |
| `other-clinical-image` | `modules/image-modalities.md` | green |
| `acute-ischemic-stroke` | `modules/neurologic.md` | green |
| `spontaneous-intracerebral-hemorrhage` | `modules/neurologic.md` | green |
| `acute-coronary-syndrome` | `modules/cardiovascular.md` | green |
| `pulmonary-embolism` | `modules/cardiovascular.md` | green |
| `sepsis-shock` | `modules/infection-respiratory.md` | green |
| `airway-rsi` | `modules/procedures-pharmacology.md` | green |
| `pediatric-airway-rsi` | `modules/procedures-pharmacology.md` | green |
| `arrhythmias-cardiac-arrest` | `modules/cardiovascular.md` | green |
| `adult-arrhythmias` | `modules/cardiovascular.md` | green |
| `adult-cardiac-arrest` | `modules/cardiovascular.md` | green |
| `undifferentiated-shock` | `modules/cardiovascular.md` | green |
| `electrolytes` | `modules/renal-metabolic.md` | green |
| `sodium-emergencies` | `modules/renal-metabolic.md` | green |
| `potassium-emergencies` | `modules/renal-metabolic.md` | green |
| `calcium-magnesium-emergencies` | `modules/renal-metabolic.md` | green |
| `sedoanalgesia` | `modules/procedures-pharmacology.md` | green |
| `icu-sedation-analgesia-infusions` | `modules/procedures-pharmacology.md` | green |
| `empiric-antibiotics` | `modules/procedures-pharmacology.md` | green |
| `anaphylaxis` | `modules/infection-respiratory.md` | green |
| `toxicology` | `modules/renal-metabolic.md` | green |
| `pediatric-emergencies` | `modules/special-populations.md` | green |
| `pediatric-procedural-sedation` | `modules/special-populations.md` | green |
| `pediatric-acute-respiratory-support` | `modules/special-populations.md` | green |
| `pediatric-cns-infection` | `modules/special-populations.md` | green |
| `pediatric-dka` | `modules/special-populations.md` | green |
| `pediatric-sepsis` | `modules/special-populations.md` | green |
| `pediatric-hematology-oncology-emergencies` | `modules/special-populations.md` | green |
| `pediatric-drowning-hypothermia` | `modules/special-populations.md` | green |
| `pediatric-foreign-body-emergencies` | `modules/special-populations.md` | green |
| `pediatric-hypertensive-emergency` | `modules/special-populations.md` | green |
| `pediatric-major-trauma` | `modules/special-populations.md` | green |
| `pediatric-head-injury` | `modules/special-populations.md` | green |
| `pediatric-abdominal-surgical-emergencies` | `modules/special-populations.md` | green |
| `pediatric-adrenal-crisis` | `modules/special-populations.md` | green |
| `pediatric-burns` | `modules/special-populations.md` | green |
| `pediatric-toxicology` | `modules/special-populations.md` | green |
| `pediatric-acute-asthma` | `modules/special-populations.md` | green |
| `pediatric-emergency-medications` | `modules/special-populations.md` | green |
| `pediatric-outpatient-medications` | `modules/special-populations.md` | green |
| `pediatric-iv-fluid-therapy` | `modules/special-populations.md` | green |
| `pediatric-electrolyte-emergencies` | `modules/special-populations.md` | green |
| `pediatric-blood-transfusion-major-hemorrhage` | `modules/special-populations.md` | green |
| `febrile-infant-0-90-days` | `modules/special-populations.md` | green |
| `pediatric-fever-3-months-5-years` | `modules/special-populations.md` | green |
| `bronchiolitis` | `modules/special-populations.md` | green |
| `croup` | `modules/special-populations.md` | green |
| `pediatric-dehydration-shock` | `modules/special-populations.md` | green |
| `pediatric-shock` | `modules/special-populations.md` | green |
| `pediatric-arrhythmias` | `modules/special-populations.md` | green |
| `pediatric-cardiac-arrest` | `modules/special-populations.md` | green |
| `pediatric-status-epilepticus` | `modules/special-populations.md` | green |
| `trauma-major-hemorrhage` | `modules/trauma-surgical.md` | green |
| `major-burns` | `modules/trauma-surgical.md` | green |
| `smoke-inhalation-toxic-injury` | `modules/trauma-surgical.md` | green |
| `obstetric-emergencies` | `modules/special-populations.md` | green |
| `hypertensive-emergencies` | `modules/cardiovascular.md` | green |
| `iv-antihypertensive-selection` | `modules/cardiovascular.md` | green |
| `acute-respiratory-failure` | `modules/infection-respiratory.md` | green |
| `acute-severe-asthma` | `modules/infection-respiratory.md` | green |
| `copd-exacerbation` | `modules/infection-respiratory.md` | green |
| `life-threatening-hemoptysis` | `modules/infection-respiratory.md` | green |
| `oxygen-therapy-emergency` | `modules/infection-respiratory.md` | green |
| `high-flow-nasal-oxygen` | `modules/infection-respiratory.md` | green |
| `noninvasive-ventilation` | `modules/infection-respiratory.md` | green |
| `tension-pneumothorax` | `modules/infection-respiratory.md` | green |
| `observation-discharge` | `modules/disposition-crosscutting.md` | green |
| `status-epilepticus` | `modules/neurologic.md` | green |
| `altered-consciousness` | `modules/neurologic.md` | green |
| `headache-sah` | `modules/neurologic.md` | green |
| `cns-infection` | `modules/neurologic.md` | green |
| `traumatic-intracranial-mass-effect` | `modules/neurologic.md` | green |
| `acute-spinal-cord-compression` | `modules/neurologic.md` | green |
| `cauda-equina-conus-emergency` | `modules/neurologic.md` | green |
| `guillain-barre-and-myasthenic-crisis` | `modules/neurologic.md` | yellow |
| `upper-gi-bleeding` | `modules/trauma-surgical.md` | green |
| `lower-gi-bleeding` | `modules/trauma-surgical.md` | green |
| `acute-mesenteric-ischemia` | `modules/trauma-surgical.md` | green |
| `acute-abdomen` | `modules/trauma-surgical.md` | green |
| `abdominal-aortic-aneurysm` | `modules/trauma-surgical.md` | green |
| `urologic-emergencies` | `modules/renal-metabolic.md` | green |
| `endocrine-metabolic` | `modules/renal-metabolic.md` | green |
| `adrenal-crisis` | `modules/renal-metabolic.md` | green |
| `thyroid-storm` | `modules/renal-metabolic.md` | green |
| `myxedema-coma` | `modules/renal-metabolic.md` | green |
| `diabetic-ketoacidosis-hhs` | `modules/renal-metabolic.md` | green |
| `acid-base-emergencies` | `modules/renal-metabolic.md` | green |
| `aki-nephrology` | `modules/renal-metabolic.md` | green |
| `rhabdomyolysis` | `modules/renal-metabolic.md` | green |
| `acute-liver-failure` | `modules/renal-metabolic.md` | green |
| `pancreatitis` | `modules/trauma-surgical.md` | green |
| `hematology-oncology` | `modules/disposition-crosscutting.md` | green |
| `anticoagulation-reversal` | `modules/procedures-pharmacology.md` | green |
| `medication-selection-safety` | `modules/procedures-pharmacology.md` | green |
| `ophthalmology-emergencies` | `modules/disposition-crosscutting.md` | green |
| `ent-emergencies` | `modules/disposition-crosscutting.md` | green |
| `dermatology-severe` | `modules/infection-respiratory.md` | green |
| `soft-tissue-infections` | `modules/infection-respiratory.md` | green |
| `orthopedic-emergencies` | `modules/trauma-surgical.md` | green |
| `acute-musculoskeletal-pain` | `modules/trauma-surgical.md` | green |
| `emergency-procedures` | `modules/emergency-procedures-visual.md` + `modules/procedures/` | green |
| `geriatric-emergencies` | `modules/special-populations.md` | green |
| `delirium` | `modules/special-populations.md` | green |
| `syncope-falls-frailty` | `modules/special-populations.md` | green |
| `psychiatric-emergencies` | `modules/special-populations.md` | green |
| `suicide-risk` | `modules/special-populations.md` | green |
| `alcohol-withdrawal` | `modules/renal-metabolic.md` | green |
| `environmental-emergencies` | `modules/disposition-crosscutting.md` | green |
| `emergency-infectious-diseases` | `modules/infection-respiratory.md` | green |
| `non-coronary-chest-pain` | `modules/cardiovascular.md` | green |
| `acute-heart-failure` | `modules/cardiovascular.md` | green |
| `cardiogenic-shock` | `modules/cardiovascular.md` | green |
| `vasoactive-inotrope-infusions` | `modules/cardiovascular.md` | green |
| `acute-aortic-syndrome` | `modules/cardiovascular.md` | green |
| `cardiac-tamponade-pericardial-emergency` | `modules/cardiovascular.md` | green |
| `critical-valvular-disease` | `modules/cardiovascular.md` | green |
| `infective-endocarditis` | `modules/cardiovascular.md` | green |
| `dvt` | `modules/cardiovascular.md` | green |
| `device-complications` | `modules/cardiovascular.md` | green |
| `acute-limb-ischemia` | `modules/cardiovascular.md` | yellow |
| `ecg-pocus-integration` | `modules/disposition-crosscutting.md` | green |
| `pocus` | `modules/disposition-crosscutting.md` | green |
| `clinical-scores-calculators` | `modules/clinical-scores-calculators.md` | green |

| `clinical-note-diagnostic-support` | `modules/documentation-governance.md` | yellow |
| `final-human-review-gate` | `modules/documentation-governance.md` | green |

## Referencia interactiva de insulinoterapia — 13/11/2026

`/insulin-uci` se asocia al ámbito existente `endocrine-metabolic` exclusivamente
como laboratorio sintético no prescriptivo. No añade ID, no modifica fórmulas
canónicas ni promueve evidencia. Véase `qa/INSULIN_UCI_RCCC_2026-11-13.md`.

03/12/2026 · Perfil local de revisión de 135 escalas y 45 fórmulas, activado por EMERGENCY_SCORE_REVIEW. Sin cambios de aritmética ni aprobaciones. [Índice, evidencia y límites](../docs/EMERGENCY_PR191_QA_20261203_v7.md). CLINICALLY_PENDING.
