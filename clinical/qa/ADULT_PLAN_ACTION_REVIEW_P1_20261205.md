# P1 · Revisión por acción y transferencia de los 18 planes

Continuación de `3be00f5a1319fead6564c7d5effe14a3c086981e`, descendiente del candidato de simulación `c7577d15649c3c09f5776e3004986c5b15d7b6c3`. Se conservan las [cuatro decisiones aprobadas](ADULT_PLAN_APPROVED_GUARDS_20261205.md) y la [matriz de cobertura diagnóstica](ADULT_PLAN_EPISODE_P1_20261205.md).

Cada actuación ofertada, incluidas las de enfermería, vigilancia, precauciones y destino, muestra su estado, su procedencia y el dato o comprobación que impide revisarla. Una exclusión documentada queda registrada como tal. El cierre necesita la revisión de todas las actuaciones y la resolución de los pendientes. Una actualización del episodio o de la selección retira esa revisión incluso si después se restaura el valor anterior.

## Cobertura técnica de los 18 planes

La prueba positiva de cada perfil comprueba identificadores, procedencia y elegibilidad de todas sus acciones y, cuando procede, la selección de medicamentos por perfil. La negativa verifica el requisito a continuación y que una actuación inicial independiente sigue disponible. Las pruebas de los cuatro acuerdos cubren también los límites aprobados.

| Plan | Comprobación de la acción dependiente |
| --- | --- |
| Ictus isquémico | IVT pendiente sin peso, excluida por glucemia de ICTUS-01 para los productos seleccionados, con neuroimagen y circuito de trombectomía accesibles. |
| Sepsis | Vancomicina pendiente sin peso. Ceftriaxona sigue disponible en la variante evaluada. PAS ≤90 obliga a conciliar perfil y perfusión. |
| TEP | Enoxaparina pendiente sin peso. Fondaparinux sin dosis automática si peso >100 kg y ClCr 30–50 mL/min inclusive. |
| Edema agudo de pulmón | Se retira nitroglicerina con perfil/presión discordantes y se conserva la revisión de furosemida en la variante evaluada. |
| Asma | Prednisolona oral pendiente si la deglución es insegura. Ipratropio con SABA según entorno, gravedad, revisión y disponibilidad. |
| NAC grave | Hidrocortisona pendiente si la comprobación de contraindicaciones no permite esa pauta. |
| Bradicardia | Atropina pendiente si la dosis acumulada es incoherente con el marco elegido. |
| EPOC agudizado | La rama farmacológica habitual deja de ser revisable si se señala fracaso respiratorio. |
| NAC no grave | Amoxicilina pendiente sin ClCr. |
| Cistitis no complicada | Nitrofurantoína pendiente sin eGFR. |
| Pielonefritis estable | Cefalexina pendiente sin ClCr. |
| Cólico renal | Ibuprofeno pendiente si no se excluye el riesgo material del AINE. |
| Lumbalgia aguda | Ibuprofeno pendiente si no se excluye el riesgo material del AINE. Caso positivo usado para transferencia real. |
| Migraña aguda | Metoclopramida pendiente si no se descartan sus contraindicaciones. |
| Urticaria aguda | Cetirizina pendiente sin eGFR. |
| Anafilaxia | La repetición de adrenalina seleccionada queda pendiente con tiempo previo insuficiente en el escenario. |
| Hipoglucemia | Glucosa oral pendiente si la deglución es insegura. |
| Gastroenteritis | Loperamida pendiente si el perfil presenta riesgo de diarrea complicada. |

## Receptor de Claude Code y control documental

Contrato revisado con Claude Code en `ed43a4e3b7ac63509c2b4064b909922da2d0bbbf`. El commit `ea99b15` compone los archivos de su receptor en la rama aislada. La revisión del episodio se identifica mediante `adultPlanRevision`. Se reutilizan la extracción estructurada, el borrador y el exportador. El puente exige el registro de las acciones y la revisión explícita de seguridad de medicación, y solicita el recibo al backend con los controles existentes de privacidad y revisión médica.

La propuesta vigente se incorpora a la nota, al apartado de plan y al informe profesional de alta. Las instrucciones para el paciente son de autoría médica. Una revisión obsoleta impide exportar y retira el bloque vinculado. Si el médico alteró sus límites, se conserva el texto, se bloquea la salida y se ofrece recuperar expresamente el segmento. Sigue habiendo un solo circuito de validación terapéutica por episodio.

## ICTUS-01 y límites

En el caso sintético con glucemia 444 mg/dL, PA 150/60, última vez bien 89 minutos, NIHSS 13 y peso sin documentar, se indica confirmar, evaluar y corregir la hiperglucemia con un protocolo verificado, en paralelo al código ictus y la evaluación de reperfusión. Se comprueban la exclusión de lisis en este perfil, la ausencia de una dosis de alteplasa, la revisión de PA según indicación, el cribado de deglución, el sondaje solo por indicación individual, la vigilancia y la unidad de ictus o traslado. El candidato no genera una pauta de insulina. La comparación verificó resultados de PDF/DOCX con datos sintéticos y sin instrucciones domiciliarias generadas.

La cobertura técnica usa perfiles sintéticos. Persisten las limitaciones de producto, contraindicaciones, formulación y circuitos clínicos locales. No se amplían indicaciones, posología, estados ni admisiones. Sin decisiones médicas nuevas.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
