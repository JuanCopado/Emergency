# C44 · A01 residual y P2 de orden JSON · corrección y auditoría final repetida

10/12/2026 · REAUDITORÍA FOCAL PASS · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Alcance y base

Se corrigen las brechas de la auditoría CODEX_C44_AUDITORIA_FINAL_SHA.md, sin borrar ese informe ni sus evidencias. Esta entrega limita sus conclusiones de A01 abierto y del P2 de orden JSON a los SHA anteriores: F2 6b90fabe, F3 cdf7306a, F4 7733b047. Se mantienen las tres ramas aisladas y la historia común aa386765. Sin merge ni despliegue.

No se autoriza cálculo a partir de datos extraídos. Los recibos de conciliación siguen siendo evidencia de revisión, no permiso farmacológico. No se sobrescriben campos del borrador ni se promueven candidatos automáticamente. Las referencias consultables y los originales se conservan.

## Código auditado

| Rama | Commit de código corregido |
|---|---|
| codex/c44-f2 | 56c2e94ff9e3917e1fb30ca7ee0dbd1a5ef700f5 |
| codex/c44-f3 | 0640133e003a995de0b563e71b3526da4c328048 |
| codex/c44-f4 | adef080f6985b8b39833f47b30d669dba07e2bfb |

Los commits posteriores solo registran documentación/evidencias de la entrega. El manifiesto externo identifica los SHA finales publicados y la comprobación repetida sobre ellos. Los motores de dosis y clinical-note-privacy-policy.json no tienen cambios frente a la base. labelled_identifier permanece intacto.

## A01 residual · corrección en las tres ramas

La política central episodeCalculationHold.ts cubre ahora FR→respRate, GCS y sexo, además de los campos anteriores y las dependencias gasométricas identificadas. extractedCalculationKeys reutiliza el extractor demográfico canónico sobre el texto efectivo y el original, con independencia de kind=text/paste; también conserva las claves de hechos originales y vuelve a extraer las claves introducidas por un override. Esto solo genera retenciones, nunca valores clínicos autorizados.

F4 incorpora además las observaciones de su proyección estructurada al inventario de retención, aunque un candidato no se muestre por existir ya un campo o por ambigüedad. Por tanto, la supresión visual de un candidato no puede convertirse en permiso para usar el valor local de ese campo.

No hay descarte silencioso de una clave extraída sin política: se produce unmapped y se vacían las entradas del contexto, incluidos valores locales futuros y flags de revisión, preservando el texto del caso. La resolución de aliases exige propiedades propias; constructor/__proto__/toString no eluden ese tratamiento. El panel informa del bloqueo. No se interpreta un dato desconocido ni se fabrica un valor.

La frontera real sigue retirando los valores retenidos de episode.values y vuelve a sanitizar el contexto después de mezclar el estado local. Ningún recibo retira estas retenciones en esta entrega. Los campos originales del formulario permanecen sin modificar. Para autorizar posteriormente cálculo con datos extraídos haría falta una decisión y un contrato distintos; no se implementa tal activación.

## Contraejemplos A01, antes/después

| Caso | Antes auditado | Después verificado |
|---|---|---|
| FR 26 rpm; GCS 15; valores locales iguales | holds=[]; la evaluación devolvía ESTADO_1_RECOMENDACION_VNI, incluso con revisión general false | holds contiene respRate/gcs; ambos inputs vacíos; resultado PENDIENTE_DE_DATOS tanto con revisión general true como false; runtimeAllowed=false |
| Documento text «Sexo masculino de 52 años» | Candidato age=52 pendiente pero edad local 52 aceptada | Edad/sexo retenidos en text y paste, incluidas variantes léxicas ensayadas y campos existentes; contexto sin edad/sexo ni peso dependiente |
| «Varón. Disuria.» y sexo local woman | Selección de rama de mujer y línea de fosfomicina | Sexo local retenido; no se genera esa línea del perfil femenino |
| Override que introduce edad/sexo | Posible dependencia del etiquetado original | Retención basada también en el texto efectivo y el extractor canónico, sin cambiar el borrador |
| Hecho extraído no registrado, o futura clave | El inventario podía descartarlo sin bloquear | Fail closed: unmapped, valores locales y futuras entradas retenidos; se mantiene el texto para revisión |

Una pauta fija puede permanecer visible como referencia científica: no equivale a que un dato extraído haya entrado en una fórmula ni a una pauta aplicable al caso. En el ejemplo de migraña se comprueba edad vacía y bloqueo de aplicabilidad; no se alteran ni ocultan las dosis canónicas para hacer pasar un test.

Regresión compartida: app/src/treatment-plans/c44ResidualGate.test.ts. Se conservan las regresiones previas de peso/PA, incertidumbre, contradicciones, recibos obsoletos, cambio de episodio, overrides y procedencia.

## P2 · orden JSON, F2

Las referencias utilizadas para context_digest y _plan_digest se canonicalizan por ID antes de firmar/verificar. El contenido completo sigue ligado al digest. El orden de recorrido para presentar las citas no cambia: la canonicalización de seguridad es independiente de la presentación.

Antes: nota revisada con cita GINA en initial_actions y paracetamol en disposition; ordenar exclusivamente las claves JSON invalidaba el recibo con THERAPY_REVIEW_INVALID, pese a igualdad del JSON canónico. Después: la nota original y la reordenada conservan el gate permitido. Las nuevas pruebas comprueban también el binding de referencias del contexto en subárboles ordenados de otra forma.

Los negativos se mantienen: un cambio clínico real, una referencia desconocida o una modificación del catálogo del plan bloquean la salida. No se elimina la revisión obligatoria ni se aceptan cuerpos bibliográficos del cliente. Regresiones: clinical/tests/test_c44_audit_regressions.py, incluidos los dos tests nuevos de orden de claves.

## Pruebas finales observadas

| Rama | Pruebas focales | Compilación |
|---|---|---|
| F2 | 115 Python PASS; 93 frontend PASS en 10 ficheros | TypeScript PASS |
| F3 | 72 frontend PASS en 12 ficheros | TypeScript PASS |
| F4 | 86 frontend PASS en 15 ficheros | TypeScript PASS |

Los recuentos son por rama e incluyen pruebas compartidas; no son casos únicos acumulables. Logs versionados en evidence/c44/*-residual-fix-*.txt. Se ensayan el estado local persistido, tipos de documento, supresión por campos existentes, overrides, campos no registrados y negativos de revisión/fuente, además de las regresiones clínicas sintéticas anteriores.

## Auditoría final repetida

Se inspeccionaron los diffs y consumidores después de corregir, sin cambiar fórmulas ni políticas clínicas. Los scripts de la auditoría final anterior se conservaron; sus copias de verificación exigen ahora el resultado corregido y registran el SHA real del checkout.

- VERIFY_CONSTANTS.mjs: FR/GCS retenidos en F2/F3/F4; VNI pendiente con flags generales tanto true como false.
- VERIFY_DEMOGRAPHICS.mjs: edad/sexo candidatos conservados para revisión, sin reutilización de edad/sexo locales ni selección del perfil femenino incompatible.
- VERIFY_UNMAPPED.mjs: un hecho sin política retiene las entradas actuales y futuras, también frente a nombres heredados del prototipo de objetos.
- VERIFY_REFERENCE_ORDER.py: JSON canónico idéntico, revisión permitida antes y después del reorder; findings=[] en ambos.
- REAUDIT_GATE_AND_EVIDENCE.mjs: los casos anteriores de peso/PA, duda, corrección y procedencia siguen pasando en las tres ramas.
- Replays de informe/paciente y puente del serializador TypeScript real al backend: continúan pasando, con revisión obligatoria y referencias resueltas para JSON/PDF/DOCX según su contrato.

Los resultados anteriores defectuosos se guardan como *_BEFORE y los corregidos como *_AFTER en C44_RESIDUAL_CORREGIDO. Esta es una reauditoría técnica focal, no una auditoría externa certificada, CI global, prueba en navegador nativo o validación asistencial prospectiva. No se declaran resueltas expresiones lingüísticas que el extractor no reconoce. Work C43 externo sigue pendiente de localización; los commits/tests disponibles se preservan.

Dictamen del alcance: A01 residual y P2 de orden JSON corregidos en los contraejemplos auditados; sin nuevos bloqueantes identificados en esta revisión focal. Ningún dato reconocido y retenido por estas rutas se habilita para cálculos en la entrega. No se obtiene GO clínico por el PASS técnico.

## Depósito

El informe está en las tres ramas y en el directorio del proyecto. C44_RESIDUAL_CORREGIDO contiene scripts, antes/después, logs, patches, manifiesto de SHA finales, checksums y bundle Git verificable con prerrequisito aa386765. Se conservan C44_AUDITORIA_FINAL_SHA y las entregas previas como historial.

Revisión obligatoria · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Sin habilitar cálculos con datos extraídos, fusionar ni desplegar.
