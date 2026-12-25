# Segunda comprobación independiente de doce frases corregidas (lotes 3C, 3E y 3F) · 24/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Esta entrega no cambia el canon. Es una comprobación documental. No es validación clínica.

## Qué se comprueba

Doce frases del canon que se corrigieron por decisión del propietario y entraron sin segunda comprobación:

- Lote 3C: tres frases (#355, `99cf6a05`; decisión #209/8013672314).
- Lotes 3E y 3F: diez frases (#350, `1de55d14`; decisión #209/8009374907).

«Haloperidol safety» está en los dos commits: son doce frases distintas. Ninguna ha cambiado desde su commit. Tronco de referencia: `5ba7deeb`.

| N.º | Línea | Frase |
|---|---|---|
| S01 | `special-populations.md`:183 | Detection |
| S02 | `special-populations.md`:186 | First treatment |
| S03 | `special-populations.md`:187 | Medication is conditional |
| S04 | `special-populations.md`:188 | Haloperidol safety |
| S05 | `special-populations.md`:189 | ICU evidence boundary |
| S06 | `special-populations.md`:290 | In alert, medically stable adults, testing… |
| S07 | `special-populations.md`:291 | Use verbal de-escalation… |
| S08 | `special-populations.md`:292 | Medication must match cause, route and patient factors… |
| S09 | `special-populations.md`:367 | Treat medical consequences… |
| S10 | `special-populations.md`:368 | Arrange timely psychosocial/specialist assessment… |
| S11 | `procedures-pharmacology.md`:374 | High-alert medication gate (ácido tranexámico) |
| S12 | `special-populations.md`:293 | Product-specific warning (olanzapina IM y benzodiazepina) |

## Método

- **Auditor:** Antigravity (`agy` 1.6.4, modelo `gemini-4-hydrogen-high`), aislado, sin órdenes ni internet. No es Claude.
- **Material:** las doce frases, íntegras, y las 128 líneas documentales del canon de las series 3C-TX, 3E-DL, 3E-DF, 3F-PS, 3F-PF y 3F-SU, más 3D-GE06. Construido desde objetos de git, con la misma huella en la nube y en el PC.
- **Tarea:** para cada afirmación que una frase atribuye a una fuente, comprobar contenido, cifras, fuerza, atribución y respaldo contra las líneas documentales de esa fuente.
- **Control:** una segunda copia con doce errores sembrados en las frases. Clave y umbral fijados antes de construir y de lanzar: al menos 10 de 12, y los ocho clínicos (cifra, contraindicación o fármaco).

**Límite:** la referencia son las líneas documentales, que ya tuvieron auditoría y segunda lectura contra sus fuentes. No se han vuelto a abrir los PDF, salvo en dos puntos (abajo). Este control no detecta un error que esté a la vez en la línea documental y en la frase.

## Resultado del control

**12 de 12 detectados**, los ocho clínicos incluidos. El control es válido.

Errores sembrados: tres plazos y un umbral del haloperidol y la olanzapina (1 hora → 2; 4 horas → 2; QTc 500 ms → 450; 1 semana → 2), contención manual (10 minutos → 15), atención inicial tras autolesión (48 horas → 72), un fármaco (lorazepam IM → olanzapina IM), una contraindicación añadida a la ficha de EE. UU., una contraindicación rebajada a «no recomendado», dos grados (1C → 1B; Level C → Level B) y una fuente cambiada (APA → NICE).

## Resultado de la copia real

**En las afirmaciones atribuidas a una fuente que tiene línea documental, ninguna discrepancia de cifra, contraindicación, fármaco, grado, fuente ni jurisdicción.** Sus tiempos, umbrales, contraindicaciones y fármacos coinciden con las líneas.

**No comprobado:**

- Las partes de cada frase que no citan fuente. El auditor las lista en su informe; entre ellas están la reserva de benzodiazepinas de S03, la sedación de UCI de S05 y la lista de fármacos de alto riesgo de S11.
- Las tres atribuciones sin línea documental: PADIS 2025, ISMP 2024 y WHO Medication Without Harm.

El auditor anotó 11 hallazgos: ninguno bloqueante, seis mayores y cinco menores en su escala (mayor: cambia la fuerza, la fuente o la población; también calificó así las dos atribuciones sin línea documental). El informe de control añadió observaciones que no eran errores sembrados y que también valen para las frases reales: en sus hallazgos H-07, H-11, H-12, H-13 y H-14 (los dos últimos, sobre la misma frase, van juntos en R9), en «Frase a frase» (S04) y en «Sin fuente citada» (S11). Dan seis filas de la tabla: R7 a R10, R12 y R13. Revisados uno a uno contra el canon:

### Resueltos contra el PDF de la fuente (2)

| Frase | Duda del auditor | Comprobación |
|---|---|---|
| S04 | «section 4.3» no figura en la línea 3E-DF03 | El PDF `3F_P01_EMA_HALOPERIDOL_ART30_ANEXO3.pdf` imprime «4.3 Contraindications» en las páginas 9 (oral) y 25 (inyectable). Correcto. |
| S06 | «ungraded text» no figura en la línea 3F-PS04 | El PDF `3F_F02_ACEP_PSIQUIATRICO_2017.pdf` imprime la recomendación de Level C en la lista de recomendaciones graduadas (página 4) y la frase de los subgrupos en el texto de resumen (página 5, impresa 484), fuera de las recomendaciones graduadas. Correcto. |

Son los hallazgos H-04 y H-07 del auditor, los dos menores.

### Sin línea documental (2)

Son los hallazgos H-06 y H-09 del auditor, los dos mayores. Siguen abiertos.

- S05: PADIS 2025 no tiene línea documental. Consta en `STATE.md` («falta PADIS 2025»).
- S11: ISMP 2024 y WHO Medication Without Harm no tienen línea documental. La de ISMP consta en `STATE.md`. **La de la OMS no constaba.**

### Observaciones de redacción y trazabilidad, pendientes de decisión del propietario (13)

Se conserva la gravedad que les dio el auditor: cuatro son mayores en su escala, porque la frase omite la población de la fuente (R4, R5, R6 y R11). Ninguna cambia una cifra, un plazo, una contraindicación ni un fármaco. No se aplica ninguna en esta entrega.

Origen: «H-» es un hallazgo del informe de la copia real; «control» es una observación del informe de control que vale para la frase real.

| N.º | Frase | Origen | Qué pasa | Texto actual | Texto propuesto |
|---|---|---|---|---|---|
| R1 | S03 | H-03, menor | Una nota propia del proyecto queda sin rótulo dentro de la cláusula atribuida a Beers. En 3D-GE06 es «Safety note, not printed on this page». | «…not executable); this US criterion does not delay management of immediate danger; see `geriatric-emergencies` 3D-GE06.» | «…not executable); see `geriatric-emergencies` 3D-GE06. Project rule, not a Beers statement: this US criterion does not delay management of immediate danger.» |
| R2 | S12 | H-10, menor | La línea 3F-PS23 habla de benzodiazepinas IM. Por el contexto, la frase se lee como cualquier benzodiazepina parenteral. | «BAP/NAPICU 2018 (UK) differs: at least 1 hour between the two, with no order stated (3F-PS23).» | «BAP/NAPICU 2018 (UK; adults, mental-health document, not ED-specific) differs: at least 1 hour between IM olanzapine and IM benzodiazepines, with no order stated (3F-PS23).» |
| R3 | S12 | H-11, menor | El aviso de vigilancia de la ficha europea está abreviado: faltan la hipotensión postural y el tratamiento corrector (3F-PF09). | «…closely observed for hypotension, bradyarrhythmia and/or hypoventilation, with regular BP, pulse, respiratory rate and consciousness checks, particularly…» | «…closely observed for hypotension including postural hypotension, bradyarrhythmia and/or hypoventilation, with regular BP, pulse, respiratory rate and consciousness checks and remedial treatment if required, particularly…» |
| R4 | S03 | H-02, mayor | Falta la población de Beers (3D-GE06: «older adults with dementia or delirium»). | «US AGS Beers 2023 differs: its antipsychotic exception…» | «US AGS Beers 2023 (older adults) differs: its antipsychotic exception…» |
| R5 | S04 | H-05, mayor | La indicación europea está abreviada: es tratamiento agudo, en adultos (3E-DF01, 3E-DF02). | «Delirium is a labelled indication in the EU, when non-pharmacological treatments have failed (3E-DF01, 3E-DF02)» | «Acute treatment of delirium in adults is a labelled indication in the EU, when non-pharmacological treatments have failed (3E-DF01, 3E-DF02)» |
| R6 | S01 | H-01, mayor | NICE CG103 abreviada: falta «or long-term care», «(within hours or days)», quién puede comunicar los cambios y la obligación de documentarlos (3E-DL20). El alcance y las exclusiones de la guía están en 3E-DL01, que la frase no cita. | «observe people in hospital at least daily for recent changes or fluctuations indicating delirium, and assess with an appropriate tool if any is present (3E-DL20).» | «observe people in hospital or long-term care at least daily for recent (within hours or days) changes or fluctuations indicating delirium, which the person, a carer or a relative may report; assess with an appropriate tool if any is present, and document any such change (3E-DL20; scope and exclusions in 3E-DL01).» |
| R7 | S10 | control (dentro de H-12) | Falta quién hace la valoración (3F-SU04) y faltan los identificadores. | «carry out the psychosocial assessment at the earliest opportunity, concurrently with physical healthcare, and do not delay it until medical treatment is completed; if there are ongoing safety concerns, provide initial aftercare within 48 hours of the psychosocial assessment.» | «a mental health professional should carry out the psychosocial assessment at the earliest opportunity, concurrently with physical healthcare, and it is not delayed until medical treatment is completed (3F-SU04); if there are ongoing safety concerns, provide initial aftercare within 48 hours of the psychosocial assessment (3F-SU18).» |
| R8 | S08 | control (H-11, menor) | La frase de ACEP no da año, país ni identificador. | «ACEP severe-agitation recommendations concern a defined adult emergency population; … or adults older than 65.» | «ACEP 2023 (US) severe-agitation recommendations concern a defined adult emergency population; … or adults older than 65 (3F-PS03).» |
| R9 | S11 | control (H-14, menor, y dentro de H-13) | Las dos contraindicaciones de vía no citan identificador. | «…intracerebral application are contraindicated. US label (revised 8/2025): neuraxial (intrathecal, epidural) injection is contraindicated.» | «…intracerebral application are contraindicated (3C-TX01). US label (revised 8/2025): neuraxial (intrathecal, epidural) injection is contraindicated (3C-TX02).» |
| R10 | S05 | control (dentro de H-07) | «not ICU-specific» no es literal de ninguna línea. Se deduce del alcance de 3E-DL02, que la frase no cita. | «APA 2025 (US; not ICU-specific) differs» | «APA 2025 (US; not ICU-specific, scope in 3E-DL02) differs» |
| R11 | S06 | H-08, mayor | La atribución a ACEP 2017 no da su población: adultos alerta en urgencias con síntomas psiquiátricos agudos, con el delirium excluido en esa pregunta y sin pediatría (3F-PS04). El inicio de la frase («In alert, medically stable adults») no es texto de ACEP, y la mención del delirium es una regla del proyecto. | «ACEP 2017 (US), in ungraded text beside its Level C advice against routine testing, adds…» | «ACEP 2017 (US; alert adult ED patients with acute psychiatric symptoms, delirium excluded for this question, paediatric patients excluded), in ungraded text beside its Level C advice against routine testing, adds…» |
| R12 | S04 | control («Frase a frase») | La frase sobre la vía IM y la vía IV no cita identificador. La respaldan 3E-DF02, 3E-DF04, 3E-DF05 y 3F-PF04. | «…the ECG monitoring both print for IV use is not an authorization of that route.» | «…the ECG monitoring both print for IV use is not an authorization of that route (3E-DF02, 3E-DF04, 3E-DF05, 3F-PF04).» |
| R13 | S11 | control («Sin fuente citada») | Tras «project designation» van medidas que sí están en las fuentes, sin citarlas: vía intravenosa exclusiva (3C-TX01, UE; 3C-TX02, EE. UU.), confirmar la vía, rotular las jeringas y evitar la confusión con otros inyectables (3C-TX03, UE, que nombra los intratecales; 3C-TX04, EE. UU.). «verify the vial» no está en esas líneas. | «…avoid confusion with other injectables, particularly intrathecal ones used during the same procedure.» | «…avoid confusion with other injectables, particularly intrathecal ones used during the same procedure (EU: 3C-TX01, 3C-TX03; US: 3C-TX02, 3C-TX04; verifying the vial is a project measure).» |

Las frases S02, S07 y S09 quedan conformes sin observaciones.

## Trazabilidad

- Clave, defectos sembrados y umbral: documento del proyecto `CLAUDE_R09_3C-3EF_CLAVE_CONTROLES_2026-12-24_v1.md`, fijado a las 21:57 (hora de Bogotá). Auditoría: de 22:00 a 22:05.
- Huella del material: copia real `1dcb3a0e0045937edda204ce2f52c1713d95557bd522d0ad90e9fdde1af46bb3`; copia de control `11f652f7e2feda55c9d1d76b2a9eeacffc02c13ff1cef757abb4ec35e59e080f`.
- Informes (SHA-256): copia real `e01403833fc7a7e4ca14ff5fc66253862d2453a6af74c7e09aac2f03c5f7781e`; copia de control `6bc781af5209698a57b2fd7e77f31edf8e6f7d43bfdd7b136803b66a45d0ea7d`.
- Dictamen literal del auditor sobre la copia real: S02, S07, S08, S09 y S10 conformes; S04 conforme con salvedades; S01, S03, S05, S06, S11 y S12 no conformes. Sus «no conforme» y su «con salvedades» son los once hallazgos de arriba: datos de la fuente omitidos, una nota del proyecto sin rótulo, dos dudas que resolvió el PDF y las dos carencias de línea documental.
