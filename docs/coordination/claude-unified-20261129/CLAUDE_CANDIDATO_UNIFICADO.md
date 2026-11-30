# Candidato unificado · Claude Code · 29/11/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin fusión en ramas protegidas ni despliegue. No se modifican dosis, fórmulas, contratos ni reglas de seguridad. Conserva los cambios UI/UX de PR139 (`a0969e4`) y el concepto C de portada, sin nuevas maquetas.

## 1. Composición

Rama `claude/unified-candidate-20261129`, PR [#148](https://github.com/JuanCopado/Emergency/pull/148) (borrador). Todas las líneas parten del receptor `33a9c0e`.

| Orden | Línea | SHA | Resultado de la fusión |
|---|---|---|---|
| 1 | `feat/clinical-functional-integrated-20261129` (CENTRAL: backend e interfaz funcionales, 28 commits) | `de9ea8e` | base |
| 2 | PR146 `codex/gmfc-finalization-20261129` | `878d679` | limpia |
| 3 | PR147 `ccr-5eed0180-gmfc-continuidad` | `4afb56e` | 1 conflicto en `ClinicalNote.tsx`: se conservan `TestsCalculationPanel` y el enlace de entrada por documento |
| 4 | PR139 `claude/uiux-design-20261128` | `10fba6f` | conflictos en `Home.tsx` y `ClinicalNote.tsx`: concepto C + acceso «Tratamiento»; `tabLabel` y pestaña activa visible coexisten |

No se encontró una rama o commit con la etiqueta literal «CENTRAL70» en el repositorio remoto; se interpretó como la línea funcional integrada más reciente (`feat/clinical-functional-integrated-20261129`, 28 commits de backend e interfaz). **Pendiente de confirmar** si existe otra línea con esa etiqueta.

## 2. Correcciones necesarias para poder verificarlo

1. `tests-calculation-entry.test.tsx`: las 8 pruebas fallaban **ya en la rama funcional sin tocar** (comprobado en un árbol de trabajo aparte). Causas: el panel usa `useFormat` y la prueba no lo envolvía en `SettingsProvider`; etiqueta portuguesa esperada incorrecta; la confirmación se revoca al elegir un valor (diseño del panel) y la prueba no lo reflejaba. Se corrigen las pruebas, no el panel.
2. `therapeutic-flow-projections.json` fijaba el hash **CRLF** de `clinical/modules/cardiovascular.md` (`0d3ca9f…`), producido en un checkout Windows. En un checkout LF el guardián falla en cerrado («projection source changed», 15 errores, también en la rama funcional sin tocar). Se verificó que `0d3ca9f…` es exactamente el contenido normalizado con CRLF; se fija el hash LF (`bb4a7ff…`) y `.gitattributes` fuerza `eol=lf` para ese módulo, siguiendo el patrón ya existente para `corticosteroids.json`. **No cambia contenido clínico; requiere acuse de Codex.** Los documentos QA antiguos de CARDIO05 siguen citando el hash CRLF.
3. `check-pharmacology-v144.mjs` esperaba «10.000» (formato Intl es-ES) para 10000 ng/mL (angiotensina II); la aplicación muestra «10000» por la política de números canónicos (sin separadores de miles). La comprobación ahora usa el formato canónico y pasa completa en local. Esta comprobación no se ejecuta en CI.

## 3. Investigación de los dos fallos locales comunicados

| Fallo | Causa verificada | ¿Defecto de producto? |
|---|---|---|
| Farmacología | Expectativa de formato obsoleta en el script (ver 2.3) | No; corregido el script |
| Impresión (`guides:print-check`: «missing PDF text: Procedure and pharmacology modules») | El PDF impreso por Chromium contiene el texto correcto (`pdftotext` lo extrae íntegro). `pypdf` lo devuelve con caracteres de uso privado (`a` → U+E02C) por la tabla de fuentes incrustada de este entorno. Falla igual con `pypdf==6.21.4`, la versión fijada del proyecto. | No demostrado; es sensible al entorno (fuentes). No se modificó el script. Si falla también en CI, valorar `pdftotext` como segundo extractor. |

## 4. Verificación del candidato

- Frontend: 74 archivos / 1276 pruebas correctas; `tsc -b` y `eslint .` sin errores (8 avisos preexistentes).
- Backend: `test_therapeutic*` 65 pruebas correctas; `validate_modules` 131 módulos; `normalize_evidence_sources --check` correcto; `test_therapeutic_source_data` correcto.
- No ejecutado en local: suite Python completa (19 errores `test_blood_gas_*` por falta de modelo OCR y de fuente en el entorno, observados en una ejecución anterior; no se repitió); comprobaciones de Windows (T05).
- CI remota del último SHA: pendiente de observar.

## 5. Estado de las ocho prioridades

| # | Prioridad | Estado en el candidato |
|---|---|---|
| 1 | Conciliar PR139, PR146, PR147 y CENTRAL | Hecho (sección 1); CENTRAL por interpretación |
| 2 | FAST general por texto y voz | **Parcial.** Existe la entrada de texto del flujo terapéutico (`query` en `/api/clinical-note/therapy/flow`). No existe un FAST general (ruta `/api/fast/resolve`, enrutado a calculadoras, negación y alergia estructuradas, ambigüedad). **Voz: no iniciada** y bloqueada hasta decidir privacidad (sin servicios de voz externos, confirmación explícita de números). |
| 3 | TREATMENT por diagnóstico directo o posterior | Existe en la línea funcional (flujo con diagnóstico establecido o hipótesis, vista previa canónica, diferencias antes de aplicar). No se ha ampliado. |
| 4 | Alertas clínicas y de actualización de guías | Existen estados detectado / no evaluable / sin incidencias dentro de la cobertura, y estados de actualización de fuente (monitor no disponible, publicación detectada, cambio revisado, incorporado). No se han añadido alertas nuevas. |
| 5 | VALIDAR / EDITAR Y VALIDAR y salidas | Existe validación de la pauta (`/therapy/validate`) y exportación; PR146 añade informe de alta editable. La distinción VALIDAR frente a EDITAR Y VALIDAR con todas las salidas **no está completada**. |
| 6 | TESTS y DISCHARGE | TESTS: anion gap desde informe con candidatos revisados y enlace a entrada por documento (PR147). DISCHARGE: informe de alta editable (PR146) y pediatría ambulatoria. Ambos **parciales**. |
| 7 | Dos fallos locales | Investigados (sección 3). |
| 8 | Publicar para revisión de Gemini | Publicado (PR #148); ver sección 7. |

## 6. Paquete de contenido EAP/STEMI recibido (no integrado)

Recibidos `claude_ui_content_contract_eap_stemi_1.json`, `eap_stemi_scientific_profiles_v3.json` y `review_independent_runner_v2_pdf.py`.

- Los dos JSON declaran `DRAFT_NOT_ADMITTED_UI_PREVIEW_ONLY`, autorrevisión de contenido de Gemini y verificación pendiente en PDF íntegro (techo de furosemida, bolo reducido de HNF, topes SC de enoxaparina). **No se incorporaron sus pautas ni dosis a la aplicación**: no están admitidas por el propietario y la regla vigente prohíbe activar capacidades clínicas pendientes de validación.
- Las reglas de presentación del contrato (grupos mutuamente excluyentes como selección única, diferencia entre «no aplicable», «falta dato» y «cobertura pendiente», banner «No evaluable» sin «sin interacciones», alertas críticas duplicadas en el resumen, conservación de ediciones al invalidar, bloqueo de la promoción de perfusiones IV a tratamiento domiciliario) coinciden en nombres y semántica con los estados que ya implementa el panel del flujo terapéutico. No se ha hecho una auditoría línea a línea de esa correspondencia.
- Los módulos `acute-heart-failure` y `acute-coronary-syndrome` ya figuran en el registro canónico de proyecciones (la correspondencia con EAP e IAMCEST es una inferencia mía, no verificada); el contenido nuevo debería entrar por la vía de admisión de Codex y de la revisión clínica, no por la interfaz.

## 7. Revisión independiente (Gemini)

Ejecutor recibido: `review_independent_runner_v2_pdf.py` (solo lectura). Espera por defecto rutas que **no coinciden** con las reales del candidato:

| Clave del ejecutor | Ruta por defecto | Ruta real más cercana (por nombre) |
|---|---|---|
| `server_identity` | `/api/health` | **no existe**; el servidor no expone el SHA |
| `fast_resolve` | `/api/fast/resolve` | `/api/clinical-note/therapy/flow` (no equivalente) |
| `isoprenaline_calc` | `/api/therapy/isoprenaline/calculate` | `/api/clinical-note/therapy/flow` |
| `anion_gap_calc` | `/api/tests/anion-gap/calculate` | `/api/clinical-note/therapy/tests/prepare` y `/calculate` |
| `tests_apply_reviewed` | `/api/tests/apply-reviewed` | `/api/clinical-note/therapy/tests/calculate` |
| `therapy_validate` | `/api/therapy/validate` | `/api/clinical-note/therapy/validate` |
| `clinical_note_export` | `/api/clinical-note/export` | `/api/clinical-note/export` |

Se adjunta `endpoints.candidate.json` solo con la correspondencia por nombre. **Los esquemas de petición y respuesta no se han contrastado con el ejecutor**: es esperable `NO EJECUTADO` en identidad y fallos o `NO EJECUTADO` en FAST general hasta que Codex congele los contratos HTTP finales. No se afirma que el ejecutor pase.

Para el revisor: base `33a9c0e`, candidato PR #148, SHA del último commit en el propio PR. Reproducción en local en `CLAUDE_UIUX_INFORME.md`, sección 8.

## 8. Riesgos y decisiones pendientes

1. Acuse de Codex al cambio de hash `cardiovascular.md` (LF) y a `eol=lf`.
2. Confirmar si «CENTRAL70» es otra línea.
3. Decidir el alcance de FAST general y la política de voz (privacidad) antes de implementarlos.
4. Ruta de admisión del paquete EAP/STEMI (Codex + revisión clínica).
5. Los nombres de módulo en inglés («Chest Xray», etc.) siguen pendientes de revisión canónica.
6. `STATE.md` está fijado por hash en el MCP y no se modifica en esta rama.
