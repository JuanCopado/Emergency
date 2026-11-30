> Actualización posterior 30/11: seis adaptadores INTL-06 incorporados; el validador INTL-01–07 actual da cero hallazgos estructurales, pero los bloqueos clínicos de este documento y los [límites del cierre residual](../../clinical/qa/INTL06_RESIDUAL_RECEIPT_20261130.md) permanecen.

> Actualización 30/11: el candidato de consolidación PR152–154 conserva este corte histórico y usa el índice v6 de PR154 y los perfiles vigentes en `profile-candidates-v5/`. Seis hallazgos INTL-06 permanecen fuera de las 21 correcciones enumeradas. [Recibo](../../clinical/qa/PR152_154_CONSOLIDATION_20261130.md).

# Adjudicación individual de los 11 perfiles — 2026-11-30 (v2, cierre científico)

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Ningún perfil activado. Versiones más recientes en `clinical/references/profile-candidates-v5/` (byte a byte, hash verificado contra el manifiesto del paquete); datos en `profile-adjudication-prep-20261130-v5.json`. Los bloqueos se calculan desde el contenido de cada perfil (`profile_integration_readiness.assess_v5`), no se escriben a mano. Todo el paquete es autorrevisión de Gemini, no validación clínica independiente.

## Resuelto en las nuevas versiones
- Los 11 perfiles traen ya las dos capas INTL-03 (`international_clinical_core` con matriz de discrepancias y consulta multi-jurisdicción, y adaptadores nacionales).
- TEP: la categoría AHA/ACC ya no fusiona C y D.
- Matriz de alta de los 11 perfiles coherente con los perfiles (9 ambulatorios, 2 solo ingreso) y cierre de alertas/coexistencia con 29 reglas con fuentes y política de datos ausentes, todo en solo revisión.

## Decisiones confirmadas el 30/11 y perfiles v6
Las cuatro decisiones (opción A) constan confirmadas en el fichero aportado por el propietario (`closure-pack-20261130/owner_11_decisions_locked_7bb4924a_20261130_v2.json`); la sesión no vio el mensaje literal «si A las recomendadas». Quedan 11 decisiones bloqueadas y 0 abiertas. Los cuatro perfiles actualizados (asma v3, cólico/ITU v5, síncope v4, celulitis/absceso v4) las incorporan y vacían `pending_owner_medical_decisions`: las inconsistencias de campos quedan resueltas (`assess_v6`). Resolvedores deterministas con pruebas de frontera en `owner_decision_resolvers_20261130.py` (solo revisión): bradicardia <40 / 40–49,9 / 50, MgSO4 por país y concentración, tamsulosina 5 < tamaño ≤ 10 mm, antibiótico tras drenaje.

Lecturas abiertas que se conservan sin volver a preguntar: tamsulosina a exactamente 5,0 mm (EAU «>5 mm»; el caso RENAL-DEC-01 excluye ≤5 mm, por eso se excluye), límite superior de bradicardia (la ESC escribe 40–50; la decisión aprobada usa <50), doxiciclina en la opción A (el BMJ 2018 nombra TMP-SMX o clindamicina), «6 concentraciones» de MgSO4 en PT con solo cuatro listadas (10/20/25/50 %: otro valor es `not_evaluable`), y umbrales numéricos de tamaño y prevalencia local de CA-MRSA (sin umbral: `not_evaluable`).

## Bloqueos materiales que siguen (calculados, v6)
Todos: validación clínica independiente humana. Además:

| Perfil (versión) | Bloqueo |
|---|---|
| NAC v4 | Estabilidad: tres marcos y frontera `borderline`, no la regla única del repo (ATS 2025 Tabla 6: FC<100, FR<24); teléfono 112 fijo |
| Crup v3, EPOC v2, FA v3, asma v3, síncope v4 | Teléfono 112 fijo |
| IAMCEST v4 | Wellens agrupado con equivalentes de reperfusión |
| TEP v4 (fichero v4, declara v3) | Dosis olvidada de rivaroxabán ausente del alta; «C1–E1, Clase I B-R» no verificado; teléfono 112 fijo |
| EAP v3, cólico/ITU v5, celulitis/absceso v4 | Ninguno distinto de la validación humana |

La matriz de alta v1 sigue apuntando a las versiones anteriores de asma, cólico/ITU, síncope y celulitis/absceso: falta una matriz actualizada. Ninguna plantilla de alta de los perfiles existe en el registro de alta del repo (9 ambulatorios). El cierre de alertas v5 solo cambia CONF-15 (corte estratificado) y sigue en revisión.

## Contraste con INTL-01–07, alertas y decisiones (revisión 2026-11-30)
- INTL-01 a 05 y 07 se cumplen en los 11 perfiles (estructura). INTL-06: 21 adaptadores país sin `extrapolation_guard` ni estado de contrato (el indicador global es `false` en todos); lo corrige el autor.
- Campos de decisión inconsistentes en asma, cólico/ITU, síncope y celulitis/absceso: `new_material_decisions_required` vacío con decisión pendiente y `remaining_external_gates` sin mencionarla. Autoridad: el dossier de decisiones; los perfiles no se editan.
- Las 5 alertas adicionales no están respaldadas por el canon (los hechos de ficha técnica —benzalconio, levofloxacino, metoprolol, divisibilidad de prednisona— no aparecen en `clinical/modules`): siguen solo en revisión. Coexistencia: CONF-05 y CONF-07 ya activas en el repo; CONF-04 parcial (isoprenalina y bradicardia en el canon, falta la frase de conflicto con SCA) y CONF-08 con ancla fuera del repo. Nada se activa.
- Cotejo (previo a la confirmación) de las 4 decisiones con fuentes (`decision-source-check-20261130.json`): ESC 2018 respalda <40 lpm/pausas >3 s y 40–50 lpm (la fuente dice 50, no 49); BMJ 2018 respalda TMP-SMX o clindamicina, **no doxiciclina** (incluida en la opción A); MgSO4 1,2–2 g en 20 min verificado, GINA primario no verificado; EAU 5–10 mm y AUA 2026 ≤10 mm verificados (la opción A es más restrictiva que AUA).

## Hallazgos
- DEC-PT-RCM-01..04: registradas, confirmadas por el propietario en su último encargo; se conservan sin cambios.
- Las 13 imágenes de OpenCode: binarios no adjuntos, auditoría de Gemini `BLOCKED_BINARIES_NOT_ATTACHED`; no se usa.
