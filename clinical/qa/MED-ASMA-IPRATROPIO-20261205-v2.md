# MED-ASMA-IPRATROPIO-20261205 · v2 — decisión médica del propietario

| Campo | Registro |
| --- | --- |
| Identificador / versión | `MED-ASMA-IPRATROPIO-20261205` · **v2** |
| Decisión | **SÍ — APROBADO SOLO EN EL ALCANCE PROPUESTO** |
| Fecha y hora del mensaje | **2026-12-05 · 18:24:56 UTC** |
| Aprobación | Médico propietario de Emergency |
| Texto literal | «SÍ. Apruebo MED-ASMA-IPRATROPIO-20261205 v2: diferenciar asma moderada y grave en urgencias, proponiendo ipratropio junto a SABA como parte del tratamiento inicial recomendado por GINA 2026, bajo revisión médica y disponibilidad; mantener atención primaria con su indicación condicionada. Registra la decisión en Emergency.» |
| Contexto de origen | [Expediente #207](https://github.com/JuanCopado/Emergency/issues/207#issuecomment-7443089857): propuesta clínica v2 que distingue la atención primaria del servicio de urgencias. La formulación anterior v1 quedó sin aceptación y queda preservada como antecedente, no como regla aprobada. |
| Candidato de plan de adulto del que parte el hallazgo | `c7577d15649c3c09f5776e3004986c5b15d7b6c3`, rama aislada de 18 planes. No se atribuye esa implementación a esta rama de registro. |
| Documentación de referencia del expediente | [GINA 2026 Summary Guide, figura 9, p. 36](https://ginasthma.org/wp-content/uploads/2026/07/GINA-Summary-Guide-2026-WEB-WMS.pdf#page=36) (atención primaria); [GINA 2026 Strategy Report, Box 9-6 (unidad de atención aguda)](https://ginasthma.org/wp-content/uploads/2026/05/GINA-2026-Strategy-Report-WMS.pdf#page=187). Las fuentes se identifican por los localizadores de la propuesta v2: este registro no constituye nueva auditoría bibliográfica. |
| Estado técnico | **ACEPTACIÓN MÉDICA REGISTRADA; IMPLEMENTACIÓN Y QA PENDIENTES** |
| Seguridad de liberación | `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false` |

## Regla exacta aprobada

**Servicio de urgencias / unidad de atención aguda.** Para el plan inicial de una exacerbación **moderada o grave** de asma en el perfil adecuado, presentar **ipratropio junto al agonista beta-2 de acción corta (SABA)** como parte del tratamiento inicial recomendado por GINA 2026. Requiere revisión médica individual y disponibilidad real de presentación/producto. La inclusión en el plan **no equivale a administración**. Conservar las indicaciones, contraindicaciones y precauciones del producto y el algoritmo de gravedad, tratamiento y escalada.

**Atención primaria.** Conservar la adición **condicionada** de ipratropio según necesidad y disponibilidad; no extender a este contexto de modo automático el circuito de atención aguda.

**Sin demora del tratamiento urgente.** La falta de disponibilidad o una exclusión individual de ipratropio no debe retrasar SABA, el tratamiento antiinflamatorio u otras medidas y escalada que correspondan. No añadir ipratropio a todas las patologías respiratorias ni prolongarlo rutinariamente después de la fase inicial.

La regla aplica también si el episodio se construye desde texto clínico libre autoestructurado: identificar fuente y contexto, no duplicar formularios ni inventar que el fármaco está disponible, administrado o contraindicado.

## Comprobaciones exigidas tras la implementación

| Caso sintético | Resultado esperado |
| --- | --- |
| Exacerbación moderada en urgencias; producto disponible y paciente apto | Mostrar opción de ipratropio con SABA para tratamiento inicial; requiere revisión |
| Exacerbación grave en urgencias | Incluir recomendación inicial con prioridad del tratamiento y escalada; sin demora por selección de fármaco |
| Asma moderada en atención primaria | Mantener adición condicionada a necesidad y disponibilidad |
| Producto no disponible o contraindicación individual | No presentar administración posible ni bloquear tratamientos urgentes restantes; conservar motivo |
| Gravedad o entorno asistencial desconocidos/contradictorios | No elegir rama silenciosamente; pedir aclaración focal cuando afecte a selección |
| Cambio/restauración de gravedad, contexto o producto después de revisar | Invalidar revisión de la versión previa y recalcular las opciones |
| Nota libre desestructurada con gravedad y entorno explícitos | Aplicar la misma regla sin entrada repetida en formulario |

## Gobernanza

Esta aprobación **no** autoriza una dosis o preparación nueva, ni la administración automática de fármacos, ni el uso asistencial de los 18 planes. No volver a pedir esta decisión v2: preparar implementación y pruebas con los archivos de producto/fuentes exactos sobre una rama aislada, con SHA y CI del candidato realmente modificado. Sin merge ni despliegue, sin cambios en `main`, sin promoción automática de estados clínicos.
