# Emergency · Texto final, destinos y exportación · 02/12/2026

Continuación implementada por ChatGPT con dos agentes internos de implementación/verificación y un revisor interno independiente. Base: PR183 `f634d98b22e8fad1f1830bf12e64361af747977f`, cuyos cuatro workflows terminaron en success. El commit nuevo y su CI se identifican en el recibo de entrega; la CI de la base no acredita automáticamente esta continuación.

## Resultado funcional

El texto final revisado dispone de un recorrido explícito hasta la nota y sus exportaciones:

- **Pruebas:** sustituye la aportación propia del espacio de texto como informe literal en `complementary_tests.other`, con tipo `clinical_note_text` y fuente `texto-final-revisado:tests`. El encabezado genérico no permite inferir laboratorio, radiología u otro subtipo. Los informes aceptados, cálculos y documentos de otras fuentes se conservan.
- **Evolución:** sustituye su aportación propia en `timeline`, con fuente `texto-final-revisado:evolution`. Se conserva el texto y se deja la hora vacía si no existe una hora estructurada; no se inventan tiempo, estado ni mejoría.
- **Plan con pauta estructurada:** la aplicación señala que falta elegir un destino. El médico abre Plan, elige una sección, compara el contenido y confirma su sustitución literal. La revisión terapéutica anterior y la revisión global se invalidan mediante los controles existentes. Deben realizarse de nuevo antes de exportar.
- **Deshacer:** recupera valores y metadatos originales de la contribución propia cuando siguen intactos; respeta correcciones y borrados posteriores. El traslado terapéutico tiene su propio deshacer y no recupera autorizaciones anteriores.
- **Cambio de destino del Plan:** exige resolver el traslado anterior. Así no deja copias del mismo texto en dos secciones ni pierde el único recibo de deshacer. El destino previo permanece visible aunque cambie el texto fuente.

La transferencia se vincula a la identidad y fuentes/generación del plan, el texto fuente, la sección elegida y el contenido aplicado. Si alguno deja de coincidir, vuelve a ser pendiente. La repetición de una acción idéntica no sustituye el recibo anterior.

## Experiencia de uso implementada

Antes de aplicar, una lista visible identifica los apartados que cambiarán. Cada uno permite comparar literalmente contenido actual y texto final. El resumen explica que Pruebas/Evolución conservan entradas de otras fuentes. El editor precede a la acción principal; copiar y descargar quedan en un grupo separado. Los resultados de aplicación/deshacer se muestran junto al documento final.

Los avisos también permanecen en Exportar. Se distingue entre Plan pendiente de traslado, trasladado pendiente de revisión y traslado vigente con revisión terapéutica actual. «Revisar Plan» enfoca el selector o Deshacer, según corresponda.

La integración de documentos tampoco anuncia un Plan aplicado si existe una pauta estructurada que lo impide. Los otros campos siguen aplicándose y el Plan se cuenta y muestra como pendiente.

Los mensajes nuevos tienen recursos para los 14 idiomas de interfaz, con la política previa de fallback del resto de Texto libre. La revisión humana de traducciones está pendiente.

## Evidencia concreta

- Pruebas unitarias y de interacción cubren sustitución, conservación de fuentes ajenas, metadatos al deshacer, edición/borrado posterior, privacidad, invalidación terapéutica, cambio de documento y de destino.
- La regresión Plan A→B falló antes de corregirla: el texto terminaba en dos secciones y se perdía el recibo anterior. La suite independiente termina con **5/5 PASS** tras la corrección.
- Una prueba recorre **App en JSDOM**, aplica dos versiones de Pruebas/Evolución, conserva un informe aceptado independiente, realiza las confirmaciones y captura el payload real que `buildNote` envía a `exportClinicalNote`. Se simulan únicamente el transporte HTTP y la descarga del navegador.
- Ese payload se consume sin reconstruir Pruebas/Evolución por los generadores canónicos. Se generan y leen PDF, DOCX y JSON. El caso adicional de Plan se ejecuta sobre una copia, mediante las funciones reales de generación/revisión terapéutica del backend y confirmaciones sintéticas.
- Se conservan **30 archivos reales: 10 PDF, 10 DOCX y 10 JSON**. Son 24 de contrato en es-ES/pt-PT/en/zh y 6 del payload capturado de App, con y sin el Plan trasladado/revisado. Se comprueban texto Unicode, cifras, unidades, fuentes propias y ajenas, ausencia de contenido sustituido y rechazo de recibos obsoletos. Se normaliza solo el espacio de maquetación al leer PDF/DOCX; los campos JSON se cotejan exactamente.
- La batería conjunta final termina en **1.924 PASS / 0 FAIL / 1 omitida** (149 archivos de pruebas pasan, uno omitido). `npm run build`, incluido TypeScript, pasa; `npm run lint` termina con cero errores y 12 avisos en archivos ajenos al incremento. Las tres pruebas Python de exportación pasan y Ruff no emite hallazgos. La CI del commit nuevo consta en el recibo. Los grupos focales se solapan con la suite y no deben sumarse.

Reproducción de la evidencia focal:

```sh
cd app
EMERGENCY_FINAL_TEXT_EVIDENCE_DIR=/ruta/temporal/sintetica npx vitest run src/test/final-text-export-payload.test.tsx
cd ..
EMERGENCY_CLI_ROOT=/ruta/temporal python clinical/qa/final_text_export_fidelity.py --captured-payload /ruta/temporal/sintetica/APP_PAYLOAD.json --output-dir /ruta/temporal/exportaciones
python -m unittest discover -s clinical/tests -p test_final_text_export_fidelity.py
```

## Alcance y límites de cierre

El mapeo de Pruebas/Evolución y la resolución explícita del Plan están implementados y verificados con datos sintéticos. Esto no acredita fidelidad universal ni extracción automática de todo informe: el texto sin destino permanece visible y requiere clasificación, los encabezados vacíos no borran contenido y un Plan heterogéneo requiere que el médico elija la sección y revise su contenido.

La inspección visual en navegador real de esta continuación, la evaluación en JUAN-C ARM64, la integración de un diseño visual global y la auditoría Antigravity siguen pendientes. Las pruebas JSDOM y la lectura de documentos reales tienen esos alcances distintos. No se ha instalado un nuevo paquete ni emitido firma de editor.

Se conservan `CLINICALLY_PENDING`, `NO_GO_CLINICAL_RELEASE` y `runtime_allowed=false`. No se cambian dosis, fórmulas, fuentes clínicas, controles de identidad/OCR, ramas protegidas ni el instalador histórico. Esta entrega no es una autorización clínica ni una fusión en la rama de Claude.

## Continuación operativa

Las [órdenes de continuidad](ORDENES_CONTINUIDAD.md) concretan la revisión, la prueba física y la implementación visual sobre este candidato. Sus destinatarios deben registrar recepción y resultados; el depósito de los archivos no demuestra que hayan ejecutado las tareas.
