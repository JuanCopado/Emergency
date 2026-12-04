# Emergency · continuidad v20 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Solo auditoría con casos ficticios. La versión clínica oficial no se ha modificado.

## Evidencia clínica
120 de 320 enunciados con alcance documental explícito. Persisten 200 sin cotejo directo y todos requieren revisión clínica. Se añadieron seis referencias de infección neurológica pediátrica y siete de asma. Ejecutar python docs/build_evidence_v16.py --v20. El cotejo parcial no valida el enunciado completo. La referencia del RCH sobre el momento de decidir tratar no confirma el plazo de NICE desde la llegada. En asma, consultar GINA 2026 p. 225 antes de resolver la redacción abierta de salbutamol hasta los cinco años. Advertencia visible en español y portugués y siete enlaces comprobados en ambos. No se cambió el protocolo canónico. Los cuatro archivos PROTOCOLO TCE encontrados en Drive datan de 2015 y no acreditan la vigencia institucional en Horta. Siguen pendientes dc7021bdc58aec, c54bfcb7c5dcce y b5bed6533e9c65.

## Revisión lingüística
2119 bloques marcados de 25186. Se corrigieron títulos de ocho tipos de imagen y referencias cruzadas de nota clínica y escalas en 14 idiomas. Las 112 correspondencias de título se comprobaron por identificador. Revisar además los bloques sin alerta. Las cifras, las unidades y el sentido requieren validación humana. No usar las traducciones de auditoría para decisiones clínicas.

## Acceso y pruebas
Con el entorno de desarrollo en 127.0.0.1 puerto 5191 y el banco de docs/translation-review/workbench servido en 127.0.0.1 puerto 5192, abrir una guía y pulsar Auditoría lingüística. El enlace abre otra pestaña en el mismo idioma y módulo. El modo de idioma único oculta la columna fuente. La vista depende del segundo servicio. No forma parte de la compilación oficial.
Ejecutar node docs/translation-review/verify-links.cjs con playwright-core en NODE_PATH. Se verificó el acceso desde infección neurológica pediátrica en cada idioma, los 1834 textos desplegables en el banco de revisión y 14 impresiones con el desplegable cerrado. Los 1834 PDF comparativos suman 7163 páginas sin incidencias técnicas en los controles existentes. TypeScript sin errores y 2207 pruebas superadas, tres omitidas y una por hacer. Verificar las 129 guías aún pendientes de integración clínica completa, pautas y PDF finales antes de reevaluar.
