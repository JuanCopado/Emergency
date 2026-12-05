# MED-SEPSIS-PAS-20261205 · v1 — Aceptación médica del propietario

| Campo | Registro |
| --- | --- |
| Identificador y versión | `MED-SEPSIS-PAS-20261205` · `v1` |
| Decisión | **SÍ — APROBADO_EXCLUSIVAMENTE_EN_EL_ALCANCE_PROPUESTO** |
| Fecha de aceptación | 2026-12-05, mensaje explícito del propietario a las 18:18:40 UTC |
| Aprobador | Médico propietario de Emergency (único aprobador clínico) |
| Texto literal de la decisión | «SÍ. Apruebo MED-SEPSIS-PAS-20261205 v1: PAS ≤90 mmHg incompatible con validación ordinaria del perfil manual 'sepsis sin choque' hasta reevaluación de perfusión; sin asignar automáticamente choque séptico y manteniendo el tratamiento urgente. Registra la decisión en Emergency y continúa con la siguiente revisión clínica.» |
| Módulo/perfil afectado | Plan candidato de sepsis del adulto; variante manual `sepsis sin choque` |
| Candidato de referencia consignado por el expediente | `cfecf1d2ce671bff081c8442e4f39486eb3b743d`; no se afirma que este SHA esté integrado en esta rama |
| Fuentes indicadas por el expediente | [Surviving Sepsis Campaign 2026, resucitación hemodinámica](https://www.survivingsepsis.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026) y [NICE NG253, estratificación del riesgo](https://www.nice.org.uk/guidance/ng253). La aceptación registra la propuesta del expediente y no afirma auditoría bibliográfica nueva. |
| Fuente del dictamen y formulación | [DECISIONES_CLINICAS_PARA_REVISION.md](https://docs.google.com/document/d/1xKfNxo-sP5MT3tx4WLbpc_LrgUZL0Cf3/edit) |
| Estado de implementación | **DECISIÓN_REGISTRADA · IMPLEMENTACIÓN_Y_QA_PENDIENTES** |
| Autorización asistencial | `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false` |

## Regla exacta aceptada

Cuando un usuario seleccione manualmente `sepsis sin choque` y exista una **PAS documentada ≤90 mmHg**, bloquear **la validación ordinaria de ese perfil específico** hasta valorar perfusión, necesidad de soporte y concordancia con la clasificación. Mostrar alerta y **escalada urgente**; no deducir automáticamente el diagnóstico de choque séptico a partir de una única cifra. Conservar accesibles las actuaciones iniciales, tratamiento urgente y reevaluación.

La regla debe funcionar tanto en los planes predefinidos como cuando los datos se obtengan de una nota clínica libre estructurada; no exigir formularios repetidos ni completar valores ausentes por inferencia.

## Casos sintéticos mínimos

| Caso | Resultado requerido |
| --- | --- |
| `sepsis sin choque`, PAS = **75 mmHg** | No validar ordinariamente el perfil; mostrar valoración de perfusión/escalada, sin bloquear tratamiento urgente ni asignar automáticamente choque |
| `sepsis sin choque`, PAS = **90 mmHg** | Misma guarda (umbral inclusivo) |
| `sepsis sin choque`, PAS = **120 mmHg** | No activar esta alerta concreta; conservar los demás controles |
| `sepsis con choque`, PAS = **90 mmHg** | Mantener ruta de choque y sus verificaciones; no redirigir automáticamente al perfil sin choque |
| PAS ausente, contradictoria o desactualizada | Mostrar incertidumbre y requerir aclaración si condiciona la revisión; no suponer valor normal |
| Nota libre sintética con PAS explícita de 75 mmHg y perfil sin choque | La guarda debe activarse desde el mismo dato estructurado, sin otra entrada obligatoria |

## Límites de la aprobación

La aprobación **no** modifica otras dosis, antibióticos, líquidos, vasopresores, criterios completos de choque séptico, guías externas ni otras variantes. No da por aprobados los 18 planes para uso asistencial ni autoriza cambios en `main`, fusión, despliegue o promoción automática de estados. Las aceptaciones previas conservan su ámbito.

**Trabajo posterior:** implementar la guarda en rama aislada basada en el candidato exacto disponible, verificar los casos y presentar recibo con SHA, pruebas y estado de la CI; no solicitar nuevamente esta decisión médica.
