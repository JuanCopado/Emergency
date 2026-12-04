# Emergency · continuidad v14 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Mantener PR191 firmado contador 16 y las ramas oficiales sin cambios. Para arrancar la revisión usar el lanzador compuesto documentado en v13. Solo simulación.

## Qué reevaluar

- /guides/empiric-antibiotics en ES y PT. Ocho focos y diez escenarios. Elegir un foco filtra la impresión. Ver todos recupera las ocho fichas. El desplegable de auditoría original queda fuera de la impresión. No hay selección automática para pacientes.
- /guides/sepsis-shock y /acute-medications?guide=sepsis-shock. Comparar la consulta de antibióticos con la vista independiente. Revisar también las conexiones desde abdomen agudo, infecciones de piel y sistema nervioso central.
- En guías, biblioteca, calculadora y farmacología aguda buscar pielonefritis o neumonía. La consulta de protocolos españoles en portugués sigue identificando la institución de procedencia. No se ha validado un protocolo hospitalario portugués ni el antibiograma de Azores.
- Las tarjetas citan PRIOAM, WSES, OMS, CDC e IDSA. Faltan dosis específicas en meningitis, sepsis urinaria y sepsis sin foco, además de alternativas por alergias, ajustes y otros focos. La selección depende de las circunstancias clínicas y del centro. Mantener revisión clínica y farmacéutica.
- En parada pediátrica comprobar identificación de AHA y ERC/RCUK antes de comparar energías.

## Alcance de la comprobación transversal

EMERGENCY_AUDITORIA_131_ES_PT_v14.csv registra 131 rutas y sus títulos en dos idiomas. Edge a 390 px comprobó presencia de navegación contextual en las 262 vistas, sin desbordamiento horizontal de página. No se verificaron todos los botones ni cada afirmación clínica. Se comprobó en ambos idiomas la apertura de antibioterapia en farmacología aguda, la selección de un foco y el texto extraído del PDF general de cinco páginas.

El registro de 124 rutas de decisión contiene 308 avisos de dosis sin cita directa en 75 módulos. Siete módulos no tienen recuento en este registro. La ausencia de avisos no acredita validez. Prioridades por volumen de avisos iniciales: toxicología (19), fluidoterapia pediátrica (15), reversión de anticoagulantes (14), sedoanalgesia UCI (11), cetoacidosis pediátrica (11) y efecto de masa intracraneal traumático (11). Contrastar cada afirmación con su fuente primaria antes de cerrar el aviso. Conservar la separación entre banco de traducciones y aplicación descrita en v13.
Comprobación técnica de la interfaz con TypeScript y Vitest. 2207 pruebas superadas, 3 omitidas y 1 pendiente. La validación clínica sigue abierta.
