# Principios de IA en urgencias y traspaso ISBAR · lote 4E, primera tanda · 26/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `final-human-review-gate` y `clinical-note-diagnostic-support`. Decisiones de alcance 4E-D1 (SÍ), D2 (NO), D3 (SÍ) y D4 (SÍ) del propietario (25/12/2026, #209/8081125817). PR en borrador por indicación del propietario («continuamos», 26/12/2026, 15:58, Bogotá, #209/8103121772). **+2 líneas; ninguna línea existente cambia; no hay dosis.** Borrador: no es validación clínica.

## Qué se añade

| Línea | Contenido | Por qué |
|---|---|---|
| 4E-EM01 | *Statement of Principles* de organizaciones de medicina de urgencias, aprobado en julio de 2026: autoridad del médico, gobernanza dirigida por médicos, formación previa al despliegue, validación independiente, vigilancia en uso real y responsabilidad compartida | El canon ya aplicaba estas reglas sin fuente externa |
| 4E-PT01 | DGS, Norma 001/2017 (solo Portugal): técnica ISBAR, identificación de los responsables, transmisión escrita u oral sin interrupciones, y contenidos del Anexo I en antecedentes, evaluación y recomendaciones | Estructura y contenidos mínimos de un traspaso; incluye anotar la ausencia de alergias y las directivas anticipadas |

## Lo que las fuentes no dicen, y así consta en el texto

- El *Statement* es una declaración de principios: no imprime cifras de rendimiento ni valida ningún producto. La página leída no nombra a las organizaciones firmantes ni la versión; la línea no las afirma.
- La norma de la DGS no menciona software ni notas generadas por IA y no valida una nota generada.
- No se copian el instrumento de auditoría ni el índice de conformidad de la norma (pp. 2 y 3): son de la institución.
- Los apartados I (identificación) y S (situación) del Anexo I no se copian en esta tanda.

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control | SHA-256 (inicio) |
|---|---|---|---|---|
| `4E_EM_AI_v2_2026.pdf` | 1 | 12 de 12 | 6 de 6 | `6a99e1ff5cc5aa51` |
| `4E_DGS_001_2017.pdf` | 1, 2, 3, 8 | 15 de 15 | 6 de 6 | `93c2aab0ffe62795` |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son datos alterados a propósito que debía copiar tal como estaban. Resultado en #209/8102098276.

**A comprobar por el auditor:** la traducción al inglés de los contenidos del Anexo I es de Claude. Las notas entre corchetes son de Claude, rotuladas «not printed».

**Cambio respecto al texto propuesto:** en la nota de 4E-PT01, «still needs the review of both approvals in this section» pasa a «still needs human review against the original record before use», porque la sección no describe dos aprobaciones.

## Límites

- Páginas 4 a 7 de la norma, sin leer. Sustitución o actualización de la Norma 001/2017, no confirmada.
- `4E_FDA_CDS_2026.pdf` (27 páginas): segunda tanda, sin leer.
- Sin traducciones. Registro de evidencia sin cambios.
- Licencia del *Statement* para software, sin aclarar.

## Auditoría

Pendiente. La hará un agente que no haya leído las fuentes en esta tanda. Sin fusión hasta auditoría y sí expreso del propietario.
