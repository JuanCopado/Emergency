# Emergency · Continuidad v24 · 04/12/2026

Rama fix/idioma-pr191. Solo auditoría. No iniciar reevaluación clínica.

## Idiomas y PDF
Se editaron 146 combinaciones de texto e idioma en corrections-v24.json. Las alertas bajaron de 1964 a 1878. Se corrigieron tablas, comparadores partidos y numerales. Se revisaron además cinco estados de revisión en 13 idiomas. El contador no detecta todas las inversiones de sentido. Revisar también los textos sin alertas. La lista de trabajo está en translation-review/alertas-v24.csv. Las 129 guías continúan pendientes de revisión integral.

El lector de auditoría cubre 131 guías en 14 idiomas. Se comprobaron 25186 bloques en 1834 PDF de 4840 páginas y los desplegables a 390 px. Se regeneraron los documentos afectados y se revisó el conjunto. El comparador registró 7162 páginas sin errores técnicos detectados. Los seis párrafos conflictivos en cinco guías tienen avisos localizados visibles al imprimir aun con el desplegable cerrado. La versión oficial sigue intacta.

## Evidencia
La guía escocesa de estado epiléptico respalda la carga del proyecto para adultos. La ficha británica difiere y la duración mínima del proyecto es una decisión local. El centro antitóxico de Canadá Atlántico admite las dos vías de octreótido intermitente en adultos y prefiere la subcutánea. La revisión previa describe otro esquema. Ambas comparaciones requieren selección clínica local. Persisten tres discrepancias sobre reevaluación antibiótica, quemaduras pediátricas de presentación tardía y salbutamol en menores de seis años. Horta queda pendiente. Los 320 enunciados mantienen su estado de revisión clínica pendiente.

## Reproducción
Seguir las instrucciones v23 sustituyendo el parámetro del generador de evidencia por --v24. Verificar las dos vistas con verify-evidence.cjs y verify-inline.cjs --all con directorio de salida antes de la opción. Ejecutar check-inline.py sobre la salida. TypeScript y las 320 referencias en español y portugués superaron las comprobaciones. La caché local y los PDF no se incluyen en Git.
