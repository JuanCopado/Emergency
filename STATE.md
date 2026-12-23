# STATE · estado vivo · 22/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Tronco de trabajo: `work/c49-ev01-evidencia-0c66629b`. `main` congelada en `4f37263f`. Ninguna fusión equivale a aprobación clínica.
Registro de evidencia: 131 módulos, 128 GREEN / 3 YELLOW (`clinical-image-interpretation`, `headache-sah`, `clinical-note-diagnostic-support`) / 0 RED; el estado GREEN es de referencia, no asistencial.

## IMP-12 · canon por lotes
- **En el tronco:** 2A, 2B, 2C, 2D, 2E (#296), 2F (#290, #297), 2H (#291), 2K (#294), 2L oxigenoterapia (#295), 2N (#292), 2O compresión medular y cola de caballo (#298 y segunda tanda), 2P fallo hepático, abstinencia alcohólica y alteración de conciencia, primera tanda (#303).
- **2I vasoactivos y antihipertensivos IV, 2J arritmias, parada y dispositivos:** canon fusionado (#312, `f8a5738f`); auditado en imagen y corregido (`clinical/qa/IMP12_2IJ_AUDITORIA_20261222.md`); las 16 correcciones, confirmadas en lectura independiente (4 rehechas y releídas); D1–D7 en PR aparte, sin fusionar (`clinical/qa/IMP12_2I_D1D7_20261222.md`).
- **2P (fallo hepático), 2Q y 2R, segunda tanda:** incorporada con esta entrega, tras auditoría. Siguen fuera las filas de un solo lector y las de hiperpotasemia (Lote 1, cerrado).
- **2G síndrome aórtico agudo y aneurisma aórtico abdominal:** canon incorporado con esta entrega, tras auditoría y relectura del delta. **2Q sodio, calcio y magnesio, 2R ácido-base:** primera tanda incorporada con esta entrega, tras auditoría y segunda lectura. **2M hemoptisis amenazante y reversión de anticoagulantes:** incorporado con esta entrega, tras dos auditorías y segunda lectura. **2T toxicología, tanda 1, y 2V hemorragia digestiva baja e isquemia mesentérica, primera tanda:** incorporadas con esta entrega, tras auditoría y segunda lectura. **2V, segunda tanda (ACG 2023, ASGE 2026, ESVS 2025), y 2S tormenta tiroidea y coma mixedematoso:** incorporadas con esta entrega, tras auditoría y segunda lectura. **2E, vía aérea difícil (DAS 2025):** incorporada con esta entrega, tras auditoría y segunda lectura. **2U quemaduras, calor, hipotermia y ahogamiento:** incorporada con esta entrega, tras auditoría y segunda lectura. **2W neutropenia febril, lisis tumoral, leucostasis y antibióticos empíricos:** incorporada con esta entrega, tras auditoría y segunda lectura. **2T toxicología, tanda 2:** incorporada con esta entrega, tras auditoría y segunda lectura. **2X trombosis venosa, primera tanda (NICE, UKKA y fichas):** incorporada con esta entrega, tras auditoría y segunda lectura; faltan CHEST, ESVS y ASH, y `non-coronary-chest-pain`. **2Y fracaso renal agudo y rabdomiólisis (KDIGO, NICE y AAST):** incorporada con esta entrega, tras auditoría y segunda lectura; falta ENMC 2025. **3A–4F:** sin empezar.

## Seguridad numérica
- #289 (NUM-01 alternativa D, NUM-02), borrador: producto auditado FAVORABLE CON SALVEDADES. Aviso de peso 1–180 kg y límite decimal exacto resueltos en `f3bc6f3a`. Abierto: peso con espacios o guion y unidad explícita por campo (propuesta en #302).
- Antibióticos pediátricos, en borrador: ceftriaxona neonatal, ceftriaxona en pielonefritis y vancomicina en meningitis exigen contexto antes de calcular (`clinical/scripts/pediatric_antibiotic_guards.py`). Límites aceptados por el propietario el 23/12/2026 (`clinical/qa/PEDIATRIC_ANTIBIOTIC_GUARDS_20261223.md`); PR #338 sin fusionar.

## Infraestructura
- #299: `parse5` 8.1.1. #300: `real-test-coverage` con límite de 45 min. #311: límite de precarga por archivo de la app sin conexión, 6 MiB.
- Avisos medios y bajos de dependencias (`semver`, `terser`, `minimatch`): sin actualizar.

## Abierto
- `pancreatitis`: PA-01 a PA-10 aceptadas por el propietario y registro renovado (22/12/2026; próxima revisión 22/03/2027). Traducida a los 13 idiomas restantes como borrador sin revisión médica (`clinical/qa/PANCREATITIS_TRADUCCIONES_20261222.md`). Perfil terapéutico v4 aceptado por el propietario como referencia de adulto; v5 cambia solo la reevaluación en colangitis: 24 h, solo Grado I, y CPRE en 24 h en pancreatitis biliar; sin activar (22/12/2026; `clinical/qa/PANCREATITIS_PROFILE_V5_20261222.md`). v6 añade el estrato de necrosis pancreática infectada (NEC-01 a NEC-08 aceptadas; sin activar) (`clinical/qa/PANCREATITIS_PROFILE_V6_20261222.md`). v7 desbloquea NEC-04 con la ficha de ciprofloxacino IV comprobada en ES, PT y US (NEC-09 y NEC-10 aceptadas; sin activar) (`clinical/qa/PANCREATITIS_PROFILE_V7_20261222.md`). v8 añade vancomicina o linezolid en alergia grave a betalactámicos (NEC-11 a NEC-14 aceptadas; sin activar) (`clinical/qa/PANCREATITIS_PROFILE_V8_20261222.md`).
- Ventanas de revisión: 120 días en cinco marcos o referencias estables; las demás no cambian (`clinical/qa/REVIEW_WINDOW_POLICY_20261222.json`).
- Antes del 19/01/2027: revisar la evidencia de `blood-gas-image`, `ct-mri-screenshot`, `ecg-image` y `ophthalmology-image`, prorrogados, o bajarlos a amarillo.
- Vía de ceftriaxona en endocarditis: decidida (IV por defecto; IM solo cita literal no ejecutable, #209/7966670678). Consulta a ESC/OUP rectificada el 22/12/2026, sin respuesta.
- R5-1, R5-2 y G05 siguen abiertos según el histórico; estado no recomprobado en este corte.

Decisiones del propietario: issue #209. Cambios: `clinical/CHANGELOG.md`. Histórico: `docs/coordination/STATE_HISTORICO_20261222.md`.
