# Candidatos de clases farmacológicas — INACTIVOS

Estado: `draft-pending-clinical-review` · `runtime_allowed=false` · CLINICALLY_PENDING. Ninguna entrada de este documento está en `app/src/clinical-note/integration/drugClasses.ts` ni genera alertas. Requieren aprobación médica expresa (Dr. Juan Copado Ceballos) con fuente y revisión, antes de activarse.

## Principio (Antigravity, adenda PR180)
Familia farmacológica (agrupación ATC) y reactividad cruzada demostrada son afirmaciones distintas. La tabla activa solo afirma `family`; `crossReactivity` permanece `not-asserted`.

## Corrección de clasificación
| Fármaco | ATC (OMS) | Grupo | Corrección |
|---|---|---|---|
| Metamizol (dipirona) | N02BB02 | N02B otros analgésicos y antipiréticos; N02BB pirazolonas | No es AINE M01A. No debe agruparse con AINE por ATC; cualquier relación con AINE sería reactividad cruzada, que requiere fuente clínica propia |

Fuente ATC: clasificación ATC/DDD de la OMS (código recordado, **No verificado** en línea en esta sesión; comprobar en el índice ATC/DDD oficial antes de activar).

## Candidatos no activos
| Candidato | Tipo de relación | Pendiente |
|---|---|---|
| Pirazolonas (metamizol, propifenazona) | Familia ATC N02BB | fuente de reactividad cruzada con AINE, si se desea |
| AINE (M01A) | Familia ATC | reactividad cruzada AAS–AINE: fuente clínica y alcance (urticaria/asma inducida por AINE) |
| Cefalosporinas–penicilinas | Familia ATC distinta (J01D vs J01C) | reactividad cruzada depende de cadena lateral; no agrupar por clase |

## Decisión SÍ/NO para el médico
¿Se activa alguna de estas clases en la tabla cerrada? Por defecto NO. Si SÍ: indicar clase, fuente y tipo (`family` o `crossReactivity`).
