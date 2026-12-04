# Emergency · revisión v16 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Continuidad de v15 para pruebas exclusivamente ficticias. No se autoriza uso clínico. El arranque de desarrollo sigue documentado en v13.

## Evidencia

Regenerar la matriz desde la raíz mediante python docs/build_evidence_v16.py. La versión v15 queda como histórico. De 320 enunciados, 63 tienen un aspecto contrastado y 257 siguen sin cotejo específico. La columna de alcance delimita qué parte se comprobó. No se han borrado las alertas originales ni modificado las aprobaciones médicas. Los nuevos contrastes corresponden a estado epiléptico pediátrico (8), alteraciones electrolíticas pediátricas (9) y toxicología (8). El lector muestra los enlaces en español y portugués.

Para el traumatismo craneal de Horta, contrastar dc7021bdc58aec, c54bfcb7c5dcce y b5bed6533e9c65 con la versión institucional vigente. El documento clinical/updates/v136-horta-tce-reconciliation-2026-10-02.md describe una fotografía sin fecha ni versión formal visibles. No se puede verificar vigencia a partir de esa transcripción.

## Revisión clínica prioritaria

Las fichas pediatric-status-epilepticus y pediatric-electrolyte-emergencies incluyen resúmenes específicos en ES/PT/FR. Mantener separados el protocolo HSE de convulsión prolongada y el protocolo RCH de hipoglucemia general. El HSE publica franjas solapadas a los tres meses para midazolam bucal. No se ha creado una elección automática. La guía de referencia es irlandesa y requiere conciliación con la ficha técnica y los protocolos de cada centro.

## Idiomas, desplegables e impresión

En el banco aislado de revisión se han localizado búsqueda, navegación, notas y mensajes de guardado en 14 idiomas. Se han comprobado los 131 elementos del selector en cada idioma, la vista móvil de 390 píxeles y un PDF por idioma con el desplegable cerrado, verificando que recupera su estado. En la aplicación se han generado seis PDF de las dos fichas pediátricas y se ha comprobado el texto de las cifras principales. Los PDF de auditoría no equivalen a traducciones aceptadas. Solo dos módulos cuentan con texto completo integrado en los 14 idiomas. Quedan 129 módulos por completar y 3778 bloques marcados en el último análisis automático del banco.

Vitest de interfaz, 2207 pruebas superadas, 3 omitidas y 1 pendiente. La ampliación final de enlaces de toxicología se comprobó además en Edge. No se ha efectuado una validación clínica prospectiva.
