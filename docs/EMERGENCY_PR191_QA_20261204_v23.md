# Emergency · Continuidad de auditoría v23 · 04/12/2026

Rama fix/idioma-pr191. Solo simulación. No habilitar para asistencia ni sustituir el paquete firmado PR191 contador 16.

## Evidencia
De los 182 registros sin enlace se han documentado 182. EMERGENCY_EVIDENCIA_320_v23.csv distingue 302 cotejos externos parciales, cinco discrepancias clínicas, diez referencias internas por comprobar y tres bloqueos de traumatismo craneal de Horta. Se requiere el protocolo vigente con fecha y versión. Los 320 registros requieren revisión humana. Una URL no acredita toda la pauta. Revisar especialmente octreótido, plazos de revisión antibiótica, fenitoína, salbutamol pediátrico y líquidos en quemaduras pediátricas de presentación tardía.

## Idiomas
40 correcciones. En translation-review/alertas-v23.csv quedan 1964 combinaciones de bloque e idioma, correspondientes a 576 bloques originales. El indicador 123 señala diferencias numéricas, ≤ señala diferencias de signos y pueden coincidir. Contrastar los textos completos antes de cambiar cifras, unidades o comparadores. La ausencia de alerta no equivale a traducción validada. Las 129 guías siguen en revisión.

## Pruebas
131 guías por 14 idiomas. El lector de auditoría produjo 1834 PDF y 4835 páginas con 25186 bloques sin incidencias técnicas detectadas. El comparador produjo 1834 PDF y 7162 páginas. Referencias verificadas en 80 módulos en español y portugués, con comprobación de impresión de referencias plegadas en tres módulos por idioma. TypeScript correcto. 2207 pruebas superadas, tres omitidas y una pendiente.

## Continuar
Usar docs/build_evidence_v16.py --v23 para generar la matriz. En docs/translation-review ejecutar build_workbench.py con la caché local E191fuentes del perfil de usuario. Con los servicios locales 5191 y 5192 activos, ejecutar verify-evidence.cjs y verify-inline.cjs con directorio de salida y --all, seguido de check-inline.py sobre esa salida. Para el comparador usar print_workbench.cjs, check_workbench.py y summarize_workbench.py con su directorio independiente. Se necesitan Edge, Playwright y PDFium. La caché y los PDF locales no se incluyen en Git. Revisar los límites de cada cita y cada traducción antes de habilitar su uso.
