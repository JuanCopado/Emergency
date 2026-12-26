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

Codex CLI, solo lectura, 26/12/2026, sobre `f9a1eea6` y las cinco imágenes de página. Detectó los 6 errores puestos a propósito en la copia de control. **Resultado: FAVORABLE CON OBSERVACIONES.** Sin dosis. 4E-EM01, todas las frases coincidentes. Cinco correcciones de fidelidad, comprobadas por Claude en imagen y aplicadas:

| N.º | Línea | Corrección |
|---|---|---|
| C1 | 4E-PT01 | La transmisión escrita es «nos termos do Despacho n.º 2784/2013»; se añade la referencia |
| C2 | 4E-PT01 | «terapêutica de ambulatório» es terapia, no solo medicación |
| C3 | 4E-PT01 | «ativas» califica a las intervenciones, no a los focos |
| C4 | 4E-PT01 | «MCDT agendados» son medios complementarios de diagnóstico y terapéutica, no solo pruebas |
| C5 | 4E-EM01 | El país no está impreso en la página; la cabecera lo dice |

Reauditoría (Codex, `b97654f6`): control 5 de 5; **FAVORABLE CON OBSERVACIONES**, con C1 a C5 conformes y 4E-EM01 sin discrepancias. Una corrección más, aplicada sin nueva pasada de auditoría:

| N.º | Línea | Corrección |
|---|---|---|
| C6 | 4E-PT01 | «capacitação do cuidador» es capacitación, no capacidad; se traduce «caregiver training» y se conserva el término portugués |

Límites conocidos, señalados por el auditor y no aplicados: la línea no recoge el punto 5 a) de la norma (en transiciones no contempladas por el Despacho, la información debe corresponder al Anexo I) ni «estratégias de tratamento» de la descripción general de «Avaliação»; «Portugal only» y la ausencia de menciones a software no se pueden comprobar para las páginas no leídas.

Sin fusión hasta sí expreso del propietario.
