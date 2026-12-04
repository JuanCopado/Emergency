# Emergency · continuidad v22 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Solo auditoría local con casos ficticios. La compilación oficial y el paquete firmado permanecen separados.

## Lector integrado
En el entorno local de revisión del puerto 5191 abrir una guía y elegir Auditoría lingüística · PDF. Acceso directo en http://127.0.0.1:5191/guides/pediatric-burns?reviewLang=es&audit=1. El selector permite recorrer las 131 guías en el idioma activo. La vista integrada no requiere el puerto 5192. Se mantiene la comparación externa de v21 para cotejar originales y tomar notas. Los textos con o sin marcas son borradores sin validar y no deben utilizarse como prescripción. El lector incorpora los párrafos de cada pauta tal como figuran en el banco. Falta validar el sentido clínico, las traducciones y las pautas antes de pasar las 129 guías a la vista asistencial.

## Evidencia
138 de 320 enunciados con cotejo documental de alcance explícito. Quedan 182 sin cotejo. Se añadieron cinco de estado epiléptico. La dosis de carga de fenitoína del proyecto difiere de la ficha británica consultada. Se muestra un aviso en español y portugués. No se ha cambiado el cálculo local. Mantener los tres bloqueos institucionales de Horta y las discrepancias anteriores. Regenerar con python docs/build_evidence_v16.py --v22.

## Idiomas
45 correcciones de texto entre toxicología, reversión y quemaduras pediátricas en árabe. Quedan 2004 bloques con alertas automáticas. No deducir aprobación de un contador a cero. Se regeneraron 21 PDF comparativos. Lote de 1834 comparativas, 7163 páginas, sin incidencias en los controles técnicos actuales.

## Verificación
TypeScript sin errores y 17 pruebas específicas superadas. Ejecutar node docs/translation-review/verify-inline.cjs con una ruta absoluta de salida y playwright-core en NODE_PATH. La prueba recorre los textos desplegables de 131 guías en 14 idiomas a 390 píxeles y genera 14 PDF de muestra de quemaduras con el desplegable cerrado. No confundir las 14 muestras del lector con el lote de comparativas. Revisión clínica y lingüística integral pendiente.
