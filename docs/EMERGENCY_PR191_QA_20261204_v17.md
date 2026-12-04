# Emergency · continuidad de revisión v17 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Conservar el paquete firmado PR191 contador 16. Solo simulación con casos ficticios. No listo para reevaluación integral.

## Evidencia
El inventario EMERGENCY_EVIDENCIA_320_v17.csv conserva 320 enunciados y sus ubicaciones. Hay 94 con alcance documental explícito y 226 sin cotejo directo. Se han incorporado 14 de reversión de anticoagulantes, 8 de traumatismo intracraneal, 8 de hematología y oncología pediátricas y 1 de hipertensión pediátrica. Las citas solo respaldan el alcance descrito. Todos siguen pendientes de revisión clínica. Para tres avisos de Horta falta el protocolo institucional vigente con fecha y versión (dc7021bdc58aec, c54bfcb7c5dcce, b5bed6533e9c65). No extrapolar un protocolo de otro hospital.
Regenerar con python docs/build_evidence_v16.py --v17. Conservar identificadores y contrastar población, vía, dosis, límites e intervalos con cada fuente antes de ampliar el alcance.

## Aplicación
Reversión de anticoagulantes incorpora consulta rápida en español, portugués y francés. Comprobar en /guides/anticoagulation-reversal y revisar los enlaces de farmacología aguda en español y portugués. Se comprobaron tres impresiones y la vista móvil. La suite registró 2207 pruebas superadas, tres omitidas y una por hacer. TypeScript pasó tras ampliar las referencias.

## Traducción e impresión
El banco separado de docs/translation-review contiene 131 guías en 14 idiomas. Se corrigieron 40 traducciones de siete fragmentos en escalas y toxicología. Se reimprimieron 28 comparativas y se comprobó la extracción de marcadores árabes en orden visual. El lote local C:/Users/HISTTON/E191fuentes/pdfbatch4 contiene 1834 PDF de comparación, 7171 páginas y 25186 bloques. Sin incidencias técnicas detectadas en los controles de marcadores, páginas breves y ancho móvil. Los PDF comparativos incluyen la fuente original y no son exportaciones clínicas finales. Los resultados se conservan en audit-matrix.csv y audit-summary.json.
Quedan 3741 bloques señalados para revisión, incluidos posibles falsos positivos. Revisar cifras, signos, negaciones, dosis y omisiones frente al original. Hay 129 guías sin integración multilingüe completa. Revisar las pautas, el texto íntegro, los desplegables y la impresión de cada una en la aplicación antes de solicitar reevaluación. Reservar la aprobación clínica al responsable médico.
