> Actualización posterior 30/11: seis adaptadores INTL-06 incorporados; el validador INTL-01–07 actual da cero hallazgos estructurales, pero los bloqueos clínicos de este documento y los [límites del cierre residual](../../clinical/qa/INTL06_RESIDUAL_RECEIPT_20261130.md) permanecen.

> Actualización 30/11: el candidato de consolidación PR152–154 conserva este corte histórico y usa el índice v6 de PR154 y los perfiles vigentes en `profile-candidates-v5/`. Seis hallazgos INTL-06 permanecen fuera de las 21 correcciones enumeradas. [Recibo](../../clinical/qa/PR152_154_CONSOLIDATION_20261130.md).

# Adjudicación individual de los 11 perfiles — 2026-11-30 (v2, cierre científico)

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Ningún perfil activado. Versiones más recientes en `clinical/references/profile-candidates-v5/` (byte a byte, hash verificado contra el manifiesto del paquete); datos en `profile-adjudication-prep-20261130-v5.json`. Los bloqueos se calculan desde el contenido de cada perfil (`profile_integration_readiness.assess_v5`), no se escriben a mano. Todo el paquete es autorrevisión de Gemini, no validación clínica independiente.

## Resuelto en las nuevas versiones
- Los 11 perfiles traen ya las dos capas INTL-03 (`international_clinical_core` con matriz de discrepancias y consulta multi-jurisdicción, y adaptadores nacionales).
- TEP: la categoría AHA/ACC ya no fusiona C y D.
- Matriz de alta de los 11 perfiles coherente con los perfiles (9 ambulatorios, 2 solo ingreso) y cierre de alertas/coexistencia con 29 reglas con fuentes y política de datos ausentes, todo en solo revisión.

## Bloqueos materiales que siguen (calculados)
Todos: validación clínica independiente humana. Además:

| Perfil (versión) | Bloqueo |
|---|---|
| NAC v4 | Estabilidad: tres marcos y frontera `borderline`, no la regla única del repo (ATS 2025 Tabla 6: FC<100, FR<24); teléfono 112 fijo |
| Crup v3, EPOC v2, FA v3 | Teléfono 112 fijo |
| Asma v2 | DEC-ASTHMA-MGSO4-OFFLABEL-01; teléfono 112 fijo |
| IAMCEST v4 | Wellens agrupado con equivalentes de reperfusión |
| EAP v3 | Ninguno distinto de la validación humana |
| Cólico/ITU v4 | DEC-RENAL-TAMSULOSIN-OFFLABEL-01 |
| TEP v4 (el fichero se llama v4 y declara v3) | Dosis olvidada de rivaroxabán ausente del alta; «C1–E1, Clase I B-R» no verificado; teléfono 112 fijo |
| Síncope v3 | DEC-SYNCOPE-BRADY-THRESHOLD-01; teléfono 112 fijo |
| Celulitis/absceso v3 | DEC-SSTI-ABSCESS-ABX-01 |

Ninguna plantilla de alta de los perfiles existe aún en el registro de alta del repo (9 ambulatorios); se mantiene como brecha: el texto candidato no se copia como líneas de alta sin evidencia canónica.

## Preguntas SÍ/NO (opción A del dossier; sin respuesta del propietario)
1. DEC-SSTI-ABSCESS-ABX-01: absceso simple tras drenaje, ¿incisión y drenaje obligatorios y antibiótico adyuvante condicional o por decisión compartida (TMP-SMX o doxiciclina antes que clindamicina; nunca cefalosporina), sin prescripción rutinaria automática?
2. DEC-ASTHMA-MGSO4-OFFLABEL-01: ¿incluir MgSO4 2 g IV en 20 min en asma grave o refractaria con aviso OFF-LABEL, validación de concentración ES/PT y bloqueo con ClCr < 30, BAV o miastenia?
3. DEC-RENAL-TAMSULOSIN-OFFLABEL-01: ¿tamsulosina 0,4 mg/24 h (máx. 4 semanas) solo en litiasis ureteral distal confirmada de 5–10 mm, con aviso OFF-LABEL, aviso en mujeres, IFIS y bloqueo con dutasterida?
4. DEC-SYNCOPE-BRADY-THRESHOLD-01: ¿FC < 40 lpm bloqueo duro con telemetría o ingreso; 40–49 lpm alerta y observación con exención motivada solo en deportista con síncope vasovagal inequívoco?

## Contraste con INTL-01–07, alertas y decisiones (revisión 2026-11-30)
- INTL-01 a 05 y 07 se cumplen en los 11 perfiles (estructura). INTL-06: 21 adaptadores país sin `extrapolation_guard` ni estado de contrato (el indicador global es `false` en todos); lo corrige el autor.
- Campos de decisión inconsistentes en asma, cólico/ITU, síncope y celulitis/absceso: `new_material_decisions_required` vacío con decisión pendiente y `remaining_external_gates` sin mencionarla. Autoridad: el dossier de decisiones; los perfiles no se editan.
- Las 5 alertas adicionales no están respaldadas por el canon (los hechos de ficha técnica —benzalconio, levofloxacino, metoprolol, divisibilidad de prednisona— no aparecen en `clinical/modules`): siguen solo en revisión. Coexistencia: CONF-05 y CONF-07 ya activas en el repo; CONF-04 parcial (isoprenalina y bradicardia en el canon, falta la frase de conflicto con SCA) y CONF-08 con ancla fuera del repo. Nada se activa.
- Cotejo de las 4 decisiones con fuentes (`decision-source-check-20261130.json`): ESC 2018 respalda <40 lpm/pausas >3 s y 40–50 lpm (la fuente dice 50, no 49); BMJ 2018 respalda TMP-SMX o clindamicina, **no doxiciclina** (incluida en la opción A); MgSO4 1,2–2 g en 20 min verificado, GINA primario no verificado; EAU 5–10 mm y AUA 2026 ≤10 mm verificados (la opción A es más restrictiva que AUA).

## Hallazgos
- DEC-PT-RCM-01..04: registradas, confirmadas por el propietario en su último encargo; se conservan sin cambios.
- Las 13 imágenes de OpenCode: binarios no adjuntos, auditoría de Gemini `BLOCKED_BINARIES_NOT_ATTACHED`; no se usa.
