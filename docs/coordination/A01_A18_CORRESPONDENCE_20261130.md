# Correspondencia A01–A18 con la especificación original — 2026-11-30 (v2)

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.

## Fuente localizada
Especificación original: `GUIA_MAESTRA_V1_PROPUESTA.md` (Drive, propietario clínico; actualización del 29/11/2026, sección 10). Dice expresamente que los criterios **no se han ejecutado como pruebas de la aplicación**. La versión anterior de este documento (la especificación «no está en el repo») queda sustituida.

## Los 18 criterios originales
| ID | Criterio (original) | Evidencia reproducible en este repositorio |
|---|---|---|
| A01 | Diagnóstico directo cubierto → propuesta completa sin nota previa | No ejecutado como recorrido de aceptación; hay generador y panel de tratamiento, sin perfiles admitidos para los 11 nuevos |
| A02 | Diagnóstico posterior reutiliza datos confirmados | No ejecutado |
| A03 | Editar y validar: la salida incorpora las ediciones | No ejecutado como A03; existe contrato de revisión/exportación |
| A04 | Cambio de diagnóstico/dato/dosis invalida la revisión afectada | No ejecutado como A04 |
| A05 | Falta un dato imprescindible → se pide ese dato | Parcial: FAST pide solo el dato ausente (vitest, navegador ES/PT/EN/ZH) |
| A06 | FAST general: familias y combinaciones variadas | Parcial: 13 escalas + 32 fórmulas con motor canónico; no hay prueba con combinaciones no usadas en el desarrollo |
| A07 | Edad sin peso | Parcial: reglas FAST separan edad y peso; sin prueba explícita |
| A08 | Petición no reconocida o sin cobertura sin fármaco por defecto | Parcial: FAST no inventa respuesta; sin prueba específica del criterio |
| A09 | Alerta específica por familia de reglas | No: el registro de alertas es solo de revisión (0 reglas activas); taxonomía de 5 tipos añadida, sin evaluación |
| A10 | Datos insuficientes → «no evaluable» | Parcial: `check_state` devuelve `insufficient_data`, `safety_check_status` `not_evaluable`; sin conexión a la pantalla |
| A11 | Hipótesis alternativas y coexistentes sin sumar pautas | Parcial: `therapeutic_coexistence` (8 reglas, 2 activas); no se suman hipótesis |
| A12 | Nueva fuente: detección ≠ revisión ≠ incorporación | Parcial: ciclo de vida de guías existente; sin monitor automático |
| A13 | Resultado de prueba: origen, unidad, fecha | Parcial: TESTS conserva procedencia y unidad (21 fórmulas) |
| A14 | Preparar alta coherente con diagnóstico y tratamiento | No: ninguna plantilla de alta de los 11 perfiles existe en el registro de alta (3 plantillas) |
| A15 | Copia, impresión, exportación = versión revisada | No ejecutado |
| A16 | Respuesta tardía o cambio de episodio | No ejecutado como A16 |
| A17 | Servicio no disponible: conserva trabajo | No ejecutado como A17 |
| A18 | Voz, móvil e idiomas | Parcial: prueba de voz unitaria, navegador en 4 idiomas, comprobación 360 px |

## Lo que no equivale
`check-a-gaps-v144.mjs` (OpenCode) reconstruía A01, A02, A05, A15–A18 sin la especificación: sus recorridos (nota nueva sin revisar, analyze sin bloqueo, exportación sin revisión, etc.) **no son** esos criterios. Se renombran `CTR-01…18` como pruebas de regresión de contrato; siguen en CI con ese nombre.

## Acción
Una matriz A01–A18 con SHA, pasos, esperado/observado y evidencia requiere ejecutar los recorridos de aceptación reales (sección 10 de la guía); no está hecha.
