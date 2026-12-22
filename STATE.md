# STATE · estado vivo · 22/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Tronco de trabajo: `work/c49-ev01-evidencia-0c66629b`. `main` congelada en `4f37263f`. Ninguna fusión equivale a aprobación clínica.
Registro de evidencia: 131 módulos, 128 GREEN / 3 YELLOW (`clinical-image-interpretation`, `headache-sah`, `clinical-note-diagnostic-support`) / 0 RED; el estado GREEN es de referencia, no asistencial.

## IMP-12 · canon por lotes
- **En el tronco:** 2A, 2B, 2C, 2D, 2E (#296), 2F (#290, #297), 2H (#291), 2K (#294), 2L oxigenoterapia (#295), 2N (#292), 2O compresión medular y cola de caballo (#298).
- **2O, segunda tanda:** 70 filas con segunda lectura en imagen, sin incorporar.
- **2I, 2J:** canon escrito; integración en la sesión paralela (reparto #209/7935484775).
- **2P:** conciliado; decisiones #209/7939590486; segunda lectura en imagen en curso.
- **2Q, 2R:** solo lector 1. **2M y DAS 2025:** por conciliar. **2G, 2S–2W, 3A–4F:** sin empezar.

## Seguridad numérica
- #289 (NUM-01 alternativa D, NUM-02), borrador: producto auditado FAVORABLE CON SALVEDADES. Abierto: aviso y lectura del peso en texto libre (F1-a, F1-b) y unidad explícita por campo (F2).

## Infraestructura
- #299: `parse5` 8.1.1. #300: `real-test-coverage` con límite de 45 min.
- Avisos medios y bajos de dependencias (`semver`, `terser`, `minimatch`): sin actualizar.

## Abierto
- Antes del 19/01/2027: revisar la evidencia de los siete módulos prorrogados o bajarlos a amarillo.
- Vía de ceftriaxona en endocarditis (ESC 2023, IV frente a IV/IM): decisión del propietario.
- R5-1, R5-2 y G05 siguen abiertos según el histórico; estado no recomprobado en este corte.

Decisiones del propietario: issue #209. Cambios: `clinical/CHANGELOG.md`. Histórico: `docs/coordination/STATE_HISTORICO_20261222.md`.
