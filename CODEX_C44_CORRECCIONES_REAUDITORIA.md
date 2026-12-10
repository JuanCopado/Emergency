Actualización: este documento es antecedente; el alcance vigente de A01 residual y orden JSON está en CODEX_C44_RESIDUAL_CORREGIDO.md.

# C44 · corrección de los siete hallazgos y reauditoría

10/12/2026 · REAUDITORÍA FOCAL PASS · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Alcance

Se corrigen A01–A07 de CODEX_C44_AUDITORIA_INDEPENDIENTE.md en las mismas ramas aisladas, sin fusionar ni desplegar. Se conserva el informe y las evidencias anteriores como historial del antes. Esta entrega sustituye las conclusiones funcionales de CODEX_C44_F2_F3_F4.md.

La revisión sigue siendo obligatoria. La conciliación de un dato no autoriza su uso farmacológico: mientras permanezca este alcance, ningún dato numérico extraído de texto se promueve al cálculo, incluso si tiene recibo de conciliación. Los datos y correcciones permanecen visibles para revisión. Las fórmulas, dosis y labelled_identifier no se modifican.

Base histórica común: aa386765a7b6279f3cbbeadb112dd2c45a741e68. Se trabaja sobre los HEAD auditados anteriormente, preservando la historia y las aceptaciones clínicas ajenas a este alcance. No se interpreta esta corrección técnica como una liberación clínica.

## Código corregido sometido a reauditoría

| Rama | SHA de código auditado |
|---|---|
| codex/c44-f2 | 1ce264cb3385e94400d137a7c9baf57056bea790 |
| codex/c44-f3 | 96b068a76d4f39d0822cc28147857dea4ec53a46 |
| codex/c44-f4 | 12bda2941f91af8e20cd62a77d40b853cb127c22 |

Los commits posteriores de entrega solo añaden documentación/evidencias. Los SHA finales publicados y la comprobación de invariantes se consignan en el manifiesto externo. F4 conserva su dependencia histórica de F3; no se ha hecho ningún merge.

## Correcciones y contraejemplos

| Hallazgo | Antes | Después y regresión |
|---|---|---|
| A01 · P1 · canal legado, F2/F3/F4 | Peso 80 kg podía entrar por episode.values y producir 80 mg pese al candidato bloqueado; también con duda, contradicción o sin revisión general. | episodeCalculationHold.ts y episodePlanFacts.ts retiran los campos numéricos extraídos del mapa de valores; contextForPlan vuelve a retenerlos tras mezclar los valores locales, incluidos aliases de peso y dependencias de edad. Los bloqueos impiden validar el plan dependiente. c44CalculationGate.test.ts prueba los casos auditados, valores locales 999, presión/edad, cambios de versión, overrides y recibos. Una conciliación válida conserva su estado, pero no genera dosis. |
| A02 · P2 · demografía obsoleta, F4 | Tras corregir Varón/52 a Mujer/60, structuredReview volvía a ofrecer el original sin conflicto. | La proyección usa item.text efectivo. Conserva original y corrección como fuentes distintas. c44OverrideRegression.test.ts exige age=60/sex=female, original Varón/52 trazable y ningún valor de edad para cálculo. |
| A03 · P2 · calificadores tras coma, F3/F4 | «PA 120/80 mmHg, posible.» y «Peso 80 kg, probable/no medido.» perdían la duda. | Solo se corta la coma cuando introduce una constante nueva explícita; el resto del calificador sigue en el literal del hecho. Se conservan duda y no medición. c44EvidenceRegression.test.ts comprueba literalmente los tres contraejemplos y uncertain=true. El caso SpO2 basal mantiene los hechos separados cuando hay etiquetas explícitas. |
| A04 · P2 · procedencia del override, F3/F4 | «Peso 120 kg, incierto.» se atribuía al span de «Peso 80 kg.» del documento original. | candidateProvenance distingue sourceKind=document/override. Una corrección tiene su propia identidad y coordenadas, sourceText/effectiveText, y conserva document/literal/start/end originales por separado. El test verifica sourceText.slice(start,end)==literal y la conservación de «Peso 80 kg.». La UI identifica la corrección y muestra el original conservado. |
| A05 · P2 · coste cuadrático, F2 | Miles de prefijos C44REF sin cierre volvían a explorar los mismos sufijos. | Un recorrido hacia delante y una gramática de longitud acotada rechazan el primer marcador malformado; no buscan repetidamente un cierre lejano. test_c44_audit_regressions.py verifica 8.000 prefijos con una sola búsqueda y 2.000 referencias válidas con trabajo de búsqueda lineal. No se usan umbrales temporales para aprobar. IDs desconocidos, sintaxis inválida y cuerpos inyectados fallan cerrados. |
| A06 · P2 · contexto contaminado por salidas, F2 | Añadir solo una cita al informe producía THERAPY_CONTEXT_CHANGED. | context_digest excluye primero las salidas previstas por el contrato y después resuelve las referencias del contexto restante. _plan_digest liga por separado las referencias canónicas del propio plan al recibo: cambiar ese catálogo sigue invalidándolo. Las pruebas exigen que añadir una cita conocida al informe no invalide el tratamiento, pero introducir DNI siga bloqueando. También ensayan una cita añadida solo al plan y el cambio posterior de su fuente. |
| A07 · P3 · referencias sin resolver al paciente, F2 | La salida patient retornaba antes de resolver la bibliografía y mostraba marcadores internos. | render_references se aplica a la nota completa, documento profesional, documento del paciente e informe profesional. Solo resuelve las fuentes del contenido seleccionado; presenta citas [n] y bibliografía, sin C44REF visible en PDF/DOCX. JSON conserva el transporte por ID para reimportación, sin incorporar títulos como texto clínico. La prueba genera PDF/DOCX y comprueba que la fuente de instrucciones del paciente no aparezca en el documento profesional que las excluye. |

A01 se aplica también a F2 para cerrar el mismo camino legado en las tres ramas. A03/A04 están en F3 y F4; A02 solo en F4; A05–A07 solo en F2. No se introduce una excepción de privacidad ni se debilita una regex del detector: la gramática nueva es del transporte de referencias, separado del cribado clínico.

## Cambio deliberado de expectativas

Las pruebas antiguas que aceptaban un valor único extraído o una dosis tras recibo ahora exigen evidencia conservada y cálculo retenido. Se mantienen los negativos de recibos incorrectos/obsoletos, conflictos y cambio de episodio. No se ha cambiado aritmética para pasar tests. Los avisos y las acciones no dependientes continúan disponibles; se verifica expresamente la conservación de las actuaciones independientes en ictus/sepsis y embolia pulmonar.

El panel de conciliación puede registrar que la evidencia fue reconciliada. Eso no retira calculationHolds. Para habilitar posteriormente datos extraídos como entradas farmacológicas será necesaria otra decisión explícita del propietario y un contrato por hecho/versión; esta entrega no implementa una vía para hacerlo.

## Pruebas finales observadas

| Rama | Pruebas focales | Compilación |
|---|---|---|
| F2 | 113 Python PASS; 87 frontend PASS en 9 ficheros | TypeScript PASS |
| F3 | 66 frontend PASS en 11 ficheros | TypeScript PASS |
| F4 | 80 frontend PASS en 14 ficheros | TypeScript PASS |

Los recuentos se declaran por rama y contienen pruebas compartidas; no se presentan como un total de casos únicos. Los logs están versionados en evidence/c44/*-corrections-*.txt. Python incluye el workflow terapéutico, cambios de fuente, convivencia, cálculos de prueba, contexto de alta, documentos de alta, plantillas, privacidad HTTP y los nuevos contraejemplos. Frontend incluye gate, conciliación, episodio, escenarios clínicos y, donde procede, las regresiones C43/F3/F4.

## Reauditoría repetida

Se repitió el trazado desde la extracción hasta contextForPlan y los motores, contrastando los diffs con los SHA de la auditoría original. Los motores verifiedFourPlan/verifiedFrequentPlan/verifiedAcutePlan y la política clinical-note-privacy-policy.json permanecen sin delta respecto a la base. No se han habilitado flags de runtime.

1. replay-baseline.mjs vuelve a cargar la base mediante git show y la contrasta con F3 y F4 corregidas: siete casos antes/después por rama. Los casos que antes calculaban dosis con peso pendiente, incierto o contradictorio quedan retenidos después. También valida duda y procedencia de edición.
2. REAUDIT_GATE_AND_EVIDENCE.mjs carga los módulos reales de las tres ramas por Vite SSR: seis escenarios de gate por rama, valores locales persistidos, duda, override y demografía corregida. PASS en los tres SHA de código anteriores; runtimeAllowed=false comprobado en cada plan.
3. F2_DISCHARGE_REPLAY.py reproduce el cambio exclusivo de cita al informe: blocked=false antes y después; sin THERAPY_CONTEXT_CHANGED. F2_PATIENT_REPLAY.py confirma PDF generado con bibliografía y sin marcador interno.
4. BRIDGE_REAUDIT.py recorre el serializador TypeScript real actionReview.ts, el estado de nota y los servicios backend de revisión/exportación. La salida JSON/PDF/DOCX se genera solo tras revisión; los documentos legibles contienen el título canónico resuelto, sin C44REF. Es una prueba entre capas, no un recorrido de navegador nativo.
5. Los contraejemplos de catálogo cambiado, IDs desconocidos y texto identificativo siguen bloqueados. La búsqueda lineal se verifica por trabajo acotado, no mediante un benchmark repetido.

Resultado de alcance: siete hallazgos corregidos y contraejemplos focales sin reproducción del defecto anterior. No se han identificado nuevos bloqueantes en esta reauditoría focal. Esto no equivale a CI global, auditoría externa independiente adicional, exactitud clínica prospectiva ni autorización de liberación. No se simuló una firma médica. El documento externo Work C43 continúa pendiente de localización; los commits/tests C43 presentes sí se conservan y prueban.

## Depósito y estado final

CODEX_C44_CORRECCIONES_REAUDITORIA.md está en las tres ramas y en el directorio del proyecto. C44_CORRECCIONES_Y_REAUDITORIA conserva scripts ejecutables, comparaciones antes/después, JSON/logs, patches, manifiesto de SHA y bundle Git verificable con prerrequisito aa386765. La auditoría anterior no se sobrescribe. Los worktrees continúan adjuntos al chat; las ramas se publican sin modificar main.

No se activa uso farmacológico nuevo ni se retiran controles de caso. Revisión obligatoria · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Sin merge ni despliegue.
