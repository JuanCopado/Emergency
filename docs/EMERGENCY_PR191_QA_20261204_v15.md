# Emergency · continuidad v15 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Revisión de desarrollo, solo simulación. Conservar la versión oficial y el paquete firmado PR191 contador 16. Inicio del entorno documentado en v13.

## Antibioterapia empírica en adultos

Consultar /guides/empiric-antibiotics en español o portugués. Las ocho fichas contienen criterios de gravedad, contexto de la alternativa por alergia, comprobaciones de seguridad y fuentes. La alternativa sustituye al esquema correspondiente. No activar una prescripción automática ni asumir que una intolerancia equivale a anafilaxia. Confirmar resistencias, alergia concreta, peso, función renal y hepática, embarazo, disponibilidad y protocolo del centro. Las recomendaciones PRIOAM de Sevilla, NICE, CDC, DGN, WSES, IDSA y OMS tienen ámbitos diferentes. No se ha validado su aplicación en un hospital portugués o de Azores. Algunas alternativas requieren completar posología y ajustes con farmacia.

## Evidencia de campo

EMERGENCY_EVIDENCIA_320_v15.csv conserva el texto de cada alerta, su ubicación, un identificador estable y la referencia general del registro. El análisis de los 131 módulos recuperó los 308 avisos anteriores y otros 12 de las vistas específicas. La clasificación automática orienta la lectura, incluye intervalos y umbrales. Comprobar el campo completo antes de resolverlo.

Se contrastaron aspectos específicos de 38 enunciados en seis módulos. Parada adulta 2, anafilaxia 2, sepsis 3, crisis hiperglucémica adulta 10, cetoacidosis pediátrica 11 y fluidoterapia pediátrica 10. En cada caso la columna de alcance limita lo que respalda la fuente. Los otros 282 siguen sin cotejo específico. No se ha modificado el registro original ni se ha dado por aceptada ninguna afirmación. Una cita por tema no acredita todos los matices de un párrafo, una preparación local o el funcionamiento de una calculadora.

Regenerar desde la raíz con python docs/build_evidence_v15.py y python docs/build_common_review.py. Los enlaces de evidencia se muestran al desplegar las referencias por indicación en las vistas ES/PT. No cerrar una observación por la mera presencia de una URL. Los avisos sobre preparaciones locales precisan documentación del producto y del centro.

## Traducciones y pruebas

Cambios en 131 guías del banco de auditoría, en 315 bloques en español, 315 en portugués y 317 en francés, incluidas cabeceras repetidas. Se corrigieron dos traducciones incoherentes de escalas en francés. La aplicación incorpora textos de precauciones comunes donde corresponden. Las traducciones completas pendientes permanecen separadas del lector clínico. Solo dos guías tienen texto completo integrado en los 14 idiomas.

Regenerados y comprobados 393 PDF de comparación en ES/PT/FR. Total del banco de 14 idiomas, 1834 PDF, 7180 páginas y 3778 bloques señalados automáticamente. Las alertas incluyen coincidencias con el original y discrepancias de cifras o signos. No equivalen a 3778 errores clínicos confirmados. El banco no es apto para uso asistencial.

En Edge se comprobó la presencia de las alternativas en 18 PDF de antibioterapia (ocho focos y una vista completa por idioma), el despliegue de 38 enlaces por idioma en ES/PT y la anchura de la vista pediátrica en ES/PT/FR. TypeScript correcto. Vitest de la interfaz, 2207 pruebas superadas, 3 omitidas y 1 pendiente. Requiere revisión clínica, farmacéutica y lingüística. No autoriza el inicio de uso clínico.
