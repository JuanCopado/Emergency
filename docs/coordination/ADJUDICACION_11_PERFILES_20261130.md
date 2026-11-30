# Adjudicación individual de los 11 perfiles — 2026-11-30

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Ningún perfil activado. Datos: `clinical/references/profile-adjudication-prep-20261130.json`; correcciones: `profile-corrections-20261130.json`; ficheros byte a byte en `profile-candidates-v4/`.

## Bloqueos materiales (Inferencia: impiden activar en ámbito ES/internacional)
Todos: validación clínica independiente humana. Además:

| Perfil (versión) | Bloqueo material adicional |
|---|---|
| NAC (v2) | Umbrales de estabilidad contradicen ATS 2025 Tabla 6 del repo (no se sobrescribe); capas INTL-03 |
| Crup (v2) | Contrato local de dexametasona oral pediátrica; INTL-03 |
| Asma (v1) | MgSO4 2 g IV fuera de ficha (DEC-ASTHMA-MGSO4-OFFLABEL-01); INTL-03 |
| EPOC (v1) | INTL-03 |
| IAMCEST (v3) | Wellens agrupado con reperfusión; ventana de inicio no declarada; estratos de enoxaparina adyacentes; INTL-03 |
| EAP (v2) | Torasemida IV y dinitrato de isosorbida IV sin FT IV en ES (fail-closed); INTL-03 |
| FA RVR (v1) | Diltiazem IV sin FT verificada; INTL-03 |
| Cólico/ITU (v3) | Tamsulosina fuera de ficha (DEC-RENAL-TAMSULOSIN-OFFLABEL-01); INTL-03 |
| TEP/TVP (v3) | Taxonomía AHA/ACC errónea; dosis olvidada de rivaroxabán ausente; teléfono 112 fijo (las tres, corregidas en overlay) |
| Síncope (v2) | Umbral de bradicardia 40 vs 50 lpm (DEC-SYNCOPE-BRADY-THRESHOLD-01); teléfono 112 fijo |
| Celulitis/absceso (v2) | Antibiótico tras drenaje contradictorio (DEC-SSTI-ABSCESS-ABX-01); CONF-16 sin umbral numérico |

No bloquean (condicionales): RCM PT de broncodilatadores/prednisona/MgSO4, PDF RCM de Gtn Pfizer, FT ES de cefalexina/cloxacilina/clindamicina y plazo numérico de conducción PT, salvo que se active PT o se vinculen `product_id` cerrados.

## Preguntas SÍ/NO propuestas al propietario (una por decisión)
1. DEC-SSTI-ABSCESS-ABX-01: tras drenaje de absceso simple, ¿Emergency NO recomienda antibiótico sistémico automático (IDSA 2014) y muestra la decisión compartida TMP-SMX/clindamicina (BMJ 2018) solo como consulta etiquetada?
2. DEC-ASTHMA-MGSO4-OFFLABEL-01: ¿se admite MgSO4 2 g IV (13,33 mL de ampolla ES 1,5 g/10 mL) en asma aguda grave pese a no figurar así en ficha?
3. DEC-RENAL-TAMSULOSIN-OFFLABEL-01: ¿se admite tamsulosina como terapia expulsiva en cólico nefrítico pese a CIMA 67217?
4. DEC-SYNCOPE-BRADY-THRESHOLD-01: ¿50 lpm como umbral que bloquea el alta, manteniendo <40 lpm despierto como criterio ESC de alto riesgo?

## Hallazgos
- 8 de 11 perfiles carecen de las capas INTL-03 aunque la auditoría de Gemini los declara conformes.
- DEC-PT-RCM-01..04 constan como SÍ del propietario en el repo (commit `cdcc656`, autoría OpenCode); el encargo las da por pendientes. Sin cambios; confirmar.
- Verificado hoy: dosis olvidada de rivaroxabán (EMA, literal) y categorías C/D/E de AHA/ACC. No verificado: subcategorías, A/B, parada dentro de E, equivalencia con ESC, apixabán olvidado, números de emergencia estándar.
