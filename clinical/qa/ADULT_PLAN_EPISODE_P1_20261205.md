# P1 · planes de episodio para simulación

Registro de la primera entrega. La [segunda entrega de revisión y transferencia](ADULT_PLAN_ACTION_REVIEW_P1_20261205.md) recoge el receptor y las comprobaciones posteriores.

Base de contenido `c7577d15649c3c09f5776e3004986c5b15d7b6c3`, árbol `33146192d2d62031bade5989fb17c4857db1b5c4`. El registro de aceptación `1d89b7ac3a5d6637c53f5bd9d97785e32b3b450f` autoriza el contenido candidato para evaluación local. La primera entrega aplica [las cuatro decisiones aprobadas](ADULT_PLAN_APPROVED_GUARDS_20261205.md).

El adaptador utiliza la extracción estructurada de nota existente y conserva literal y procedencia. La proyección del plan reconoce escalas y tiempos explícitos de ICTUS-01, junto con medidas de PA, SpO₂, glucemia y otros datos de episodio. Una discordancia impide la revisión ordinaria y deja accesibles cuidados urgentes. El cambio de episodio descarta la revisión previa. Solo se usan datos sintéticos.

| Plan | Refuerzo de evaluación y conducta |
| --- | --- |
| Ictus isquémico | Código ictus, neuroimagen y trombectomía, estudio/corrección de hiperglucemia, guarda de dosis IVT, PA según estrategia, cribado de deglución, sondaje no rutinario y unidad de ictus. |
| Sepsis | Conciliación hemodinámica con PAS ≤90, evaluación de perfusión, disfunción orgánica, foco e investigación de otros tipos de choque. |
| TEP | Probabilidad e imagen, repercusión VD y destino; guarda renal y de peso de fondaparinux y alternativas existentes. |
| EAP | Valoración cardiopulmonar y fenotipo; nitrato condicionado a perfusión y PA compatible. |
| Asma | Diferenciales y fracaso respiratorio; ipratropio según urgencias o atención primaria. |
| NAC grave | Imagen, gravedad, sepsis, microbiología y complicaciones si fracasa. |
| Bradicardia | ECG, causas reversibles, perfusión y preparación de escalada por marco. |
| EPOC agudizado | Gasometría dirigida y criterios para soporte/ingreso. |
| NAC no grave | Confirmación, oxigenación y condiciones de seguimiento ambulatorio. |
| Cistitis no complicada | Cultivo según presentación y revisión de infección alta. |
| Pielonefritis estable | Cultivo, obstrucción, evolución y necesidad de ingreso. |
| Cólico renal | Imagen según contexto y circuito urológico para complicaciones. |
| Lumbalgia | Imagen dependiente de banderas rojas y gravedad. |
| Migraña | Diagnóstico secundario y uso condicionado de neuroimagen. |
| Urticaria | Reevaluación de vía aérea y afectación sistémica. |
| Anafilaxia | Escalada, observación por riesgo y preparación del alta. |
| Hipoglucemia | Selección de vía, recontrol, causa y riesgo de recurrencia. |
| Gastroenteritis | Evaluación de deshidratación, estudio dirigido y fracaso oral. |

La dosis y las alternativas proceden de los modelos existentes. La corrección de glucosa del caso ICTUS-01 requiere protocolo, producto y datos verificados. Se conservan perfiles no cubiertos, controles de revisión y restricciones clínicas. Los estados por acción cubren las decisiones explícitas añadidas. El modelo conserva pendientes de conjunto para las pautas anteriores.

## Límites del candidato

La coordinación de solo lectura con Claude Code identificó el punto de entrada estructurado. El adaptador pertenece al plan y la rama no toca archivos de nota. La composición con el receptor de Claude Code para transferir el plan revisado a nota, alta y exportación sigue pendiente. Los recorridos de nota y exportación existentes solo acreditan su propia regresión. La detección de diagnósticos, interpretación completa de texto libre y las variantes que queden fuera de los perfiles revisados exigen trabajo de completitud y evaluación adicional. No se admiten datos clínicos reales en este candidato.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

La ruta de planes tiene una comprobación de identidad específica en producción. El arnés verifica el aviso de acceso exclusivo a simulación. La prueba de identidad fallaba también en la base por falta de un contrato para esta ruta.

El estado de esta entrega queda en CURRENT_STATE.md y el changelog clínico. Se restauró el STATE.md de la base tras comprobar que su resumen provisional activaba la guarda de identidad de fuentes del MCP. Los pins y el lector conservan su revisión y sus huellas.

La puerta de calidad clasificó la exportación del formateador compartido desde un componente React como aviso sobre el candidato. El formateador vive en un módulo sin componentes y conserva su comportamiento. Las propuestas visibles conservan la indicación provisional mientras esperan revisión.
