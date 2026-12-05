# MED-EAP-FENOTIPO-NITRATO-20261205 · v1 — Aceptación médica del propietario

| Campo | Registro |
| --- | --- |
| Identificador | `MED-EAP-FENOTIPO-NITRATO-20261205` · `v1` |
| Respuesta | **SÍ — APROBADO SOLO EN EL ALCANCE PROPUESTO** |
| Fecha de la decisión | 2026-12-05, mensaje del médico propietario a las **18:20:21 UTC** |
| Responsable de la aprobación | Médico propietario de Emergency |
| Texto literal de la respuesta | «SÍ. Apruebo MED-EAP-FENOTIPO-NITRATO-20261205 v1: suprimir la propuesta automática de nitroglicerina en el perfil «EAP hipertensivo» cuando la presión y la evaluación hemodinámica sean incompatibles; exigir conciliación antes de validar y conservar otras indicaciones expertas. Registra mi decisión en Emergency y continúa con la siguiente revisión clínica.» |
| Ámbito | Plan inicial del adulto, perfil seleccionado «EAP hipertensivo», propuesta automática de nitrato IV |
| Identidad del candidato consignado en el expediente de origen | `cfecf1d2ce671bff081c8442e4f39486eb3b743d`. No se presupone integración de ese SHA en esta rama de registro. |
| Referencias del expediente original | [NICE CG187, §1.3 (nitratos IV)](https://www.nice.org.uk/guidance/cg187/chapter/recommendations); [ESC/ACVC/HFA–EUSEM 2026 (vasodilatadores)](https://doi.org/10.1093/eurheartj/ehag744). La aprobación no constituye una nueva auditoría de fuentes. |
| Ficha de propuesta exacta | [DECISIONES_CLINICAS_PARA_REVISION.md](https://docs.google.com/document/d/1xKfNxo-sP5MT3tx4WLbpc_LrgUZL0Cf3/edit), apartado MED-EAP-FENOTIPO-NITRATO-20261205 |
| Estado | **DECISIÓN_REGISTRADA · IMPLEMENTACIÓN_Y_QA_PENDIENTES** |
| Seguridad del proyecto | `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false` |

## Conducta exacta aprobada

Cuando el perfil se seleccione manualmente como **«EAP hipertensivo»** y la **presión arterial junto con la valoración hemodinámica real no sean compatibles con esa indicación**, el plan no propondrá automáticamente **nitroglicerina IV** ni permitirá dar por conciliada esta discordancia simplemente por haber seleccionado la etiqueta de fenotipo. El médico debe reevaluar el contexto antes de validar el plan. Deben permanecer disponibles otras medidas urgentes y las **otras indicaciones expertas** de nitratos, con sus salvaguardas propias. No interpretar PAS de 100 mmHg como contraindicación universal del fármaco para todas las circunstancias.

La decisión afecta exclusivamente a la generación y revisión del plan candidato EAP hipertensivo; **no** aprueba automáticamente otras dosis, perfusiones, ajustes de PA, protocolos de choque ni el conjunto de 18 planes.

La semántica de extracción es transversal: si PA y evaluación hemodinámica provienen de una nota libre estructurada, reutilizar esos datos sin obligar a rellenar otro formulario; discrepancias o datos ausentes no se convierten en un resultado normal.

## Regresiones sintéticas mínimas para implementar después

| Caso | Expectativa |
| --- | --- |
| Fenotipo elegido «EAP hipertensivo», PAS **100 mmHg** | Sin nitrato automático; mostrar discordancia con fenotipo, reevaluación y conciliación requerida antes de validar |
| Perfil hipertensivo con presión compatible e indicación verificada | Mantener solo la opción candidata respaldada por guías y producto, sin perder alertas |
| Hipotensión con hipoperfusión | Respetar exclusiones de vasodilatación y activar evaluación hemodinámica/choque |
| PA desconocida, obsoleta o contradictoria | No suponer normotensión/hipertensión; solicitar aclaración clínica focal antes de acción que lo necesite |
| Datos explícitos extraídos de nota libre | Misma guarda, sin formulario general duplicado |
| Modificación o restauración de PA después de revisar | Invalidar revisión del episodio y recalcular los estados pertinentes, conservando el texto de origen |

## Límites y siguiente trabajo

Este commit documenta **una decisión clínica aprobada**, no un cambio terapéutico implementado. La corrección del componente se hará en rama aislada después de cotejar el candidato exacto, con QA por SHA y pruebas negativas. No repetir este voto. No cambiar ramas protegidas, no fusionar, desplegar ni promover `GREEN` por este registro.
