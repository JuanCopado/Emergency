# Emergency PR191 · Continuidad de la revisión lingüística v10

3 de diciembre de 2026 · DESKTOP-73N2OND · rama fix/idioma-pr191 · copia C:\Users\HISTTON\E191Idioma

## Estado

Revisión parcial para simulación con datos ficticios. No autoriza pruebas clínicas ni distribución. No se ha modificado la versión oficial ni el paquete firmado PR191 contador 16.

## Consulta

En app, establecer EMERGENCY_LOCAL_REVIEW=1, EMERGENCY_LOCAL_REVIEW_PORT=5191 y EMERGENCY_SCORE_REVIEW=1 y ejecutar node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5191 --strictPort con las dependencias instaladas. Abrir http://127.0.0.1:5191/guides/sodium-emergencies?reviewLang=fr y repetir con es y pt. El puerto corresponde al entorno de revisión.

Se añadieron títulos franceses para las 131 guías y 393 puntos orientativos. La consulta de sodio adulto incluye controles, seguridad y enlaces de cálculo en español, portugués y francés. Los enlaces conducen a calculadoras cuya traducción integral al francés sigue pendiente. Se muestran las energías iniciales en las ramas de desfibrilación. Contrastar la escalada de choques pediátricos con el protocolo local antes de validar, en especial la diferencia entre desde el quinto choque y después del quinto.

## Pruebas técnicas

TypeScript sin errores y 174 pruebas focalizadas superadas. Edge a 390 píxeles, 786 vistas entre guías y biblioteca. No se detectaron desbordamientos horizontales ni coincidencias con la lista limitada de frases inglesas en las fichas cerradas. Se generaron y analizaron 393 PDF de resúmenes, 649 páginas. Cada documento contiene el título esperado. Los tres de sodio contienen los valores buscados. Véase docs/translation-review/pdf-audit.json. La detección por palabras no garantiza ausencia de inglés ni fidelidad clínica o visual.

## Pendientes que impiden cerrar

Los textos íntegros desplegables conservan la fuente original. En francés se excluye el original de la impresión. En español y portugués se mantiene opcional. Los borradores automáticos de 1799 bloques por idioma están aislados en docs/translation-review. Contienen errores semánticos y restos de idioma. No publicarlos como guías. Revisar cada párrafo y su evidencia, corregir las traducciones y repetir las pruebas con los desplegables abiertos. El resumen francés orienta la lectura y no reproduce todas las ramas clínicas. Queda pendiente revisar las fichas de procedimientos, referencias nacionales, fármacos, escalas, fórmulas y calculadoras, así como el contenido de los idiomas restantes. No se han validado las 131 guías por un profesional ni actualizado todas las evidencias.

## Referencias de contraste

- https://www.endocrinology.org/media/xhrhxhxm/emergency-management-of-severe-and-moderately-severely-symptomatic-hyponatraemia-in-adult-patients-2022.pdf
- https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines
- https://www.resus.org.uk/sites/default/files/2026-02/RCUK%20Paediatric%20emergency%20algorithms%20and%20resources%20Feb%2026%20V6.pdf#page=6
