# Plan inicial conjunto de sepsis/shock y EAP · candidato v1

Decisión **MED-PLAN-SEPSIS-EAP-20261205**, ACCEPTED_CANDIDATE_LOCAL_EVALUATION. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

Se reutilizan los IDs canónicos `sepsis-shock` y `acute-heart-failure` y el visor `/treatment-plans`. No se cambian módulos clínicos, perfiles históricos, admisiones, motores Python, contratos aceptados o los89 regímenes pediátricos.

Registro factual, fechas, fuentes y localizadores: [acuteEvidence.json](../../app/src/treatment-plans/acuteEvidence.json). Se consultaron las fuentes primarias mediante herramienta web el5/12/2026. La descarga directa de una ficha por consola devolvió403; se usó la lectura web primaria disponible, sin eludir el bloqueo ni afirmar recuperación física del original.

## Sepsis

Se sustituye el campo de antibiótico libre por candidatos dosificados para NAC, ITU complicada, infección intraabdominal y foco no identificado, según riesgo microbiológico. Ceftriaxona/azitromicina, piperacilina-tazobactam o meropenem son alternativas condicionadas, no un conjunto simultáneo. SARM requiere selección explícita; carga de vancomicina por peso real, con velocidad mínima y mantenimiento posterior individual por AUC. No inventar un intervalo universal de mantenimiento.

SSC2026 aporta tiempo de antibiótico, fluidos condicionados a hipoperfusión/shock, peso revisado en obesidad, soporte vasoactivo, adyuvantes y control del foco. ClCr no se sustituye por eGFR indexado. Las perfusiones prolongadas UCSF son perfiles expresos con carga y mantenimiento de la misma fuente; alternativa corta SmPC requiere motivo. No mezclar dosis/intervalos de una tabla con tiempos de otra.

Límites: no elección automática para meningitis, endocarditis, neutropenia, infección necrosante, embarazo, terapia renal sustitutiva, lesión renal aguda, hepatopatía grave o resistencias no cubiertas. No fabricar duración definitiva al inicio: revisar foco, cultivos, control y respuesta.

## EAP y discrepancia de guías

Se resuelve la dependencia del visor mediante una **variante atribuida NICE CG187 / SmPC / BTS2017 / ACC2024**, no mediante un algoritmo denominado ESC2026. No está acreditada la licencia que ESC exige para incluir/transformar sus guías en software; su algoritmo no se copia ni activa. La evidencia histórica ESC permanece intacta. Esta elección no afirma equivalencia de todas las guías ni aprobación médica.

Sin diurético previo: inicio20/40 mg IV de la ficha. Con diurético previo: equivalente ORAL DIARIO de furosemida revisado, factor1/2/2,5 elegido, total diario IV calculado y fraccionado cada12 h. Fuente ACC2024; ejemplo ACC2020:80 mg orales/día ×2,5 →100 mg IV dos veces/día. No convertir automáticamente otros diuréticos. **1500 mg es máximo DIARIO de ficha, nunca dosis inicial deducida**. Falta de datos o exceso diario bloquean revisión.

Nitrato solo en circunstancias concretas, contraindicaciones y presión revisadas; pauta de IC de su ficha, no de cirugía/angina. Shock: no nitrato ni diurético automático sin congestión; soporte condicionado. Oxígeno según saturación y riesgo de hipercapnia, VNI según disnea grave/acidemia. No opiáceos o soporte vasoactivo rutinarios.

Producto noradrenalina80 microgramos/mL de BASE: adultos>50 kg y vía central; no confundir tartrato. La excepción SSC de inicio periférico es distinta y requiere protocolo/producto/vigilancia adecuados. Referencia UK no acredita disponibilidad en el país del usuario.

## Qué valida el botón

Revisión de UNA simulación: contexto, dosis, preparaciones, tratamientos elegidos/omitidos, vigilancia y fuentes. Cualquier edición invalida el registro, incluso restaurando el valor anterior. No autentica identidad médica ni promueve el módulo para asistencia. El propietario ha aceptado el contenido candidato y sus límites para evaluación local el5/12/2026; no equivale a liberación asistencial. Farmacia es consultiva.

**Pregunta SÍ/NO:** ¿Acepta estas propuestas iniciales dosificadas de sepsis/EAP, sus variantes expresamente atribuidas y sus límites como contenido candidato para continuar su evaluación, conservando CLINICALLY_PENDING/NO_GO_CLINICAL_RELEASE?

No repetir las aceptaciones previas de19 contratos,45 fórmulas o pautas pediátricas. Sin fusión ni despliegue autorizado por este documento.

## Respuesta explícita registrada

Sí, acepto las propuestas iniciales de sepsis y EAP y los límites descritos como contenido candidato. Continúa con la evaluación local, sin despliegue.

Recibo: [owner-acceptance-sepsis-eap-20261205.json](owner-acceptance-sepsis-eap-20261205.json). Fuente aceptada: `cfecf1d2ce671bff081c8442e4f39486eb3b743d`. La pregunta anterior queda como antecedente respondido SÍ; no se solicita de nuevo.
