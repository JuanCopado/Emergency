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

## Hallazgos
- DEC-PT-RCM-01..04 constan como SÍ en el repo (commit `cdcc656`, autoría OpenCode); el encargo las daba por pendientes. Sin cambios; confirmar.
- Las 13 imágenes de OpenCode: binarios no adjuntos, auditoría de Gemini `BLOCKED_BINARIES_NOT_ATTACHED`; no se usa.
