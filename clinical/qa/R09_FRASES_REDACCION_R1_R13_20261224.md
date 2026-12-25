# Frases de 3C, 3E y 3F: trece correcciones de redacción y trazabilidad (R1 a R13) · 24/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Ninguna cifra, plazo, frecuencia, contraindicación ni fármaco cambia. No es validación clínica.

## Decisión

Propietario, 24/12/2026 a las 23:32 (hora de Bogotá); #209, comentario 8056056232. Respuesta literal: «1 si 2 si». La segunda pregunta era: «¿Preparo las trece correcciones R1 a R13 del canon en otra PR, en borrador y con su propia auditoría independiente, sin fusionarla?».

El texto de cada corrección es el «Texto propuesto» de la tabla R1 a R13 del acta `R09_SEGUNDA_COMPROBACION_FRASES_3C_3EF_20261224.md`, sin cambios.

## Qué cambia

Nueve líneas del canon, sobre el tronco `2def2269`. Los números S son los de aquella acta.

| Frase | Módulo | Archivo y línea | Correcciones |
|---|---|---|---|
| S01 | `delirium` | `special-populations.md`:207 | R6 |
| S03 | `delirium` | `special-populations.md`:211 | R1, R4 |
| S04 | `delirium` | `special-populations.md`:212 | R5, R12 |
| S05 | `delirium` | `special-populations.md`:213 | R10 |
| S06 | `psychiatric-emergencies` | `special-populations.md`:314 | R11 |
| S08 | `psychiatric-emergencies` | `special-populations.md`:316 | R8 |
| S12 | `psychiatric-emergencies` | `special-populations.md`:317 | R2, R3 |
| S10 | `suicide-risk` | `special-populations.md`:392 | R7 |
| S11 | `medication-selection-safety` | `procedures-pharmacology.md`:374 | R9, R13 |

Qué añade cada una:

- **Población o alcance de la fuente:** R4 (Beers: adultos mayores), R5 (Haldol UE: tratamiento agudo, en adultos), R6 (NICE CG103: hospital o residencia, cambios de horas o días, quién puede comunicarlos y documentarlos), R11 (ACEP 2017: adultos alerta en urgencias con síntomas psiquiátricos agudos, delirium excluido en esa pregunta, sin pediatría) y R2 (BAP/NAPICU: adultos, documento de salud mental no específico de urgencias, benzodiazepinas IM).
- **Rótulo de proyecto:** R1 separa de la cláusula de Beers la nota de que el criterio no retrasa la atención del peligro inmediato. R13 rotula como medida del proyecto la comprobación del vial.
- **Año y país de la fuente:** R8 (ACEP 2023, EE. UU.).
- **Aviso completo:** R3 devuelve al aviso europeo de vigilancia tras olanzapina IM la hipotensión postural y el tratamiento corrector.
- **Quién hace la valoración psicosocial:** R7 (un profesional de salud mental).
- **Identificadores de las líneas documentales:** R6 (remite el alcance y las exclusiones a 3E-DL01), R7, R8, R9, R10, R12 y R13.

Archivos derivados, regenerados con los guiones del repositorio:

- `app/src/data/generatedClinicalGuides.json`: los cuatro módulos de la tabla.
- `clinical/references/module-field-evidence-20261130.json`: una línea.
- Huellas de archivos (`emergency_mcp_readonly.py`, `source-pins.json`).

## Qué no cambia

- Ningún tiempo, umbral, dosis, contraindicación ni fármaco de las nueve frases.
- Las frases S02, S07 y S09.
- Las 128 líneas documentales de las series 3C-TX, 3E-DL, 3E-DF, 3F-PS, 3F-PF y 3F-SU, y 3D-GE06.
- Lo que sigue sin comprobar: las partes de cada frase que no citan fuente.
- Lo que sigue sin línea documental: PADIS 2025, ISMP 2024 y WHO Medication Without Harm.

## Comprobación técnica

- Guion de aplicación: cada texto antiguo aparecía una sola vez en su archivo. Cambian nueve líneas; ninguna se añade ni se quita.
- Las 131 guías generadas coinciden con el canon (`build-clinical-guides.mjs --check`).
- `validate_modules.py`: 131 módulos.

Es prueba técnica. La comprobación de las frases nuevas contra las líneas documentales la hace un auditor independiente y consta en #209.
