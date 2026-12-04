# Emergency PR191 · Revisión del 4 de diciembre de 2026 · v11

Rama fix/idioma-pr191. Simulación exclusivamente. No se solicita la aprobación del conjunto ni se modifica la versión firmada.

## Alcance clínico y lingüístico

131 módulos, 14 idiomas, 1834 combinaciones. Los 131 originales coinciden con las huellas de la revisión anterior. El análisis de los 393 borradores aislados en español, portugués y francés detectó posibles diferencias en unidades, números o signos en 162 borradores de 93 guías. No son 162 errores confirmados. El análisis por recuentos admite falsos positivos y no detecta inversiones de sentido ni cambios de posición. Los demás borradores tampoco están validados. Ejecutar python docs/translation-review/audit_translations.py para reproducir clinical-language-audit.json desde el repositorio.

## Ictus isquémico

En el lector de desarrollo se tradujeron el preámbulo y los cuatro apartados del módulo a 13 idiomas. Se conserva la fuente inglesa en su idioma. No se han añadido dosis, ventanas terapéuticas ni decisiones de elegibilidad. La guía AHA/ASA de 2026, apartado sobre trombólisis de déficits incapacitantes, respalda que una puntuación NIHSS baja por sí sola no los excluye. Esta comprobación no constituye una revisión exhaustiva de todas las indicaciones ni de los protocolos nacionales.

https://professional.heart.org/en/science-news/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-stroke/top-things-to-know

Abrir http://127.0.0.1:5191/guides/acute-ischemic-stroke?reviewLang=fr en el perfil de simulación descrito en v10. Cerrar el desplegable e imprimir. El texto debe conservarse. Se generaron 14 PDF. La extracción automática de texto difiere en árabe, hindi y japonés. Se inspeccionaron muestras renderizadas, sin certificar la fidelidad tipográfica ni la revisión por hablantes clínicos. 14 pruebas específicas superadas. El cambio de contenido se limita al entorno de desarrollo.

## Pendientes

Revisar con el responsable clínico y revisores lingüísticos las traducciones del ictus. Completar los otros 130 módulos, sus referencias, anexos, biblioteca y controles auxiliares por idioma. Las guías con secciones españolas en el original requieren cotejo específico también en inglés. No promover los borradores automáticos. Registrar la decisión explícita del Dr. Juan Copado Ceballos por alcance y versión antes de marcar una aceptación médica.
