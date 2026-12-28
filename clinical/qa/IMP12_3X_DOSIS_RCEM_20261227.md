# IMP-12 3X, segunda tanda — dosis de adultos y reversores (RCEM 2022) · 27/12/2026

**Borrador. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.** No es aprobación clínica.

## Cambio
- `clinical/modules/procedures-pharmacology.md`, sección `sedoanalgesia`:
  - La línea de regímenes de adultos atribuida a «RCEM 2022» se sustituye por copia literal de la tabla *Adult: Pharmacological Agents for Procedural Sedation* (PDF p. 33): ketamina IV, propofol IV, midazolam IV y las dos filas de fentanilo IV, con dosis inicial y repetición *Adult*, el máximo por dosis de midazolam y los valores *Elderly* impresos.
  - La frase «Reduce substantially in older, frail, shocked or opioid-exposed patients» se separa de la atribución al RCEM y queda marcada como advertencia propia del proyecto, no impresa en la tabla, pendiente de fuente y de revisión clínica. Su contenido no cambia.
  - Línea nueva `3X-RC03`: flumazenil y naloxona de adultos (PDF p. 32), copia literal.
- Fuera de esta tanda: tabla pediátrica (p. 34), ketamina IM, ketamina subdisociativa, ketofol, tiempos de inicio y de efecto máximo.

## Decisiones del propietario (issue #209)
- 8132519637: partir el lote 3X; dosis en tanda aparte, copia literal y revisión propia.
- 8138545001: «Si a todo» a las cinco decisiones sobre la línea.
- 8138626741: «Si» a los dos textos para auditoría y PR en borrador.

## Controles
- Lectura 1 (Codex) y lectura 2 ciega (Antigravity): las tablas de adultos de ambos lectores coinciden celda a celda; 76 de 77 datos confirmados; no leída por ninguno una nota pequeña de la p. 22 (no usada).
- Auditoría del texto (Antigravity, no redactor) con copia de control: 6 de 6 cifras alteradas detectadas.
- Primera pasada de la copia real: DESFAVORABLE por caracteres dañados en el archivo del redactor («?» en lugar de «µ», 4 veces, y del guion de rango, 1 vez). Sin discrepancias de cifra. Corregido de forma mecánica y re-auditado: FAVORABLE CON OBSERVACIONES; todas las cifras, unidades, vías, intervalos, máximos y poblaciones coinciden con las pp. 32 y 33.
- El texto del módulo se copió del archivo corregido sin reescritura manual; la prueba `test_imp12_3x_dosis_rcem.py` fija su huella (`d652368be0555073`).

## Invariantes de seguridad modificados (decisión #209/8139913601)
- `tests/test_skill.py`: `test_aaa_sedation_and_rsi_have_rescue_pathways` y `test_v135_icu_sedation_safety_gates` exigían la redacción anterior (`ketamine 1 mg/kg`, `propofol 0.5--1 mg/kg`, `ketamine 1 mg/kg IV over 30--60 seconds`). Pasan a exigir la redacción literal de la tabla (`ketamine IV (give over 30-60secs), initial dose Adult: 1 mg/kg`; `propofol IV, initial dose Adult: 0.5– 1.0 mg/kg`). Las dosis no cambian.

## Observaciones abiertas
- La celda de repetición de midazolam en adulto imprime solo «After 2-5mins», sin cantidad.
- La fuente no imprime máximo de naloxona para adultos; inicio y duración figuran sin población expresa.
- Se conservan las erratas impresas de la p. 32.
- La frase «ACEP 2026 does not prescribe these doses» no se ha evaluado en esta tanda.
- Derechos de reproducción del RCEM sin verificar (la línea `3X-RC03` y las celdas de dosis son copia literal).
- Las hojas de revisión de traducción bajo `docs/translation-review/` conservan el texto anterior de la línea; no se han tocado.
- Sin copia de control con datos alterados en la fase de lectura.
