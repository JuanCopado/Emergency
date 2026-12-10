Actualización: este documento es antecedente; el alcance vigente de A01 residual y orden JSON está en CODEX_C44_RESIDUAL_CORREGIDO.md.

Actualización C44: este informe se conserva como antecedente. El alcance vigente y la reauditoría están en CODEX_C44_CORRECCIONES_REAUDITORIA.md; los datos numéricos extraídos ya no se habilitan para cálculos por el canal legado.

# CODEX C44 · F2 / F3 / F4 · integración completada

10/12/2026. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Alcance y base

Este informe sustituye la entrega offline anterior. Integración técnica realizada en ramas aisladas, sin merge ni despliegue. No se habilitan cálculos ni aceptación automática de candidatos. La revisión de la nota, privacidad y plan continúa ligada a su versión. Núcleo internacional; no se selecciona país/hospital por inferencia.

Base común: PR229 HEAD aa386765a7b6279f3cbbeadb112dd2c45a741e68, verificado por refs/pull/229/head y origin/claude/c22-plan-integral-20261209. main remoto consultado: 4f37263f581c41874fd3253147e6679b0b0685d8, línea distinta. No se afirma que PR229 esté fusionada. Se conservaron los cambios ajenos del checkout habitual.

Leídos AGENTS.md, CODEX.md, STATE.md, clinical/AGENTS.md, clinical/CURRENT_STATE.md, alcance internacional, changelog y regresiones C43. El documento independiente «Work C43» no se encontró; ubicación solicitada, contraste pendiente. Las pruebas C43 disponibles permanecen verdes. No se atribuye validación médica a CI ni a estos tests.

## F2 · privacidad y bibliografía

Rama codex/c44-f2. Integración: actionReview.ts y planDocument.ts serializan las referencias reconocidas como IDs con espacio de nombres [C44REF:familia:id]. canonicalReferences.ts solo reconoce coincidencia exacta de título/URL contra los catálogos existentes. Las referencias desconocidas conservan su texto no fiable, sin exención.

El servidor resuelve los IDs contra frequentEvidence.json, acuteEvidence.json y fourPlanEvidence.json mediante canonical_plan_references.py; no acepta un cuerpo bibliográfico del cliente como confiable. Son los mismos catálogos canónicos existentes, sin duplicación ni cambio de recomendaciones. validate_for_analysis rechaza IDs desconocidos. PDF/DOCX reciben una sección bibliográfica resuelta después de examinar íntegramente la nota. JSON conserva los IDs, que el servidor resuelve y valida también al reimportar; no incrusta cuerpos que luego pudieran confundirse con texto clínico. El marcador es transporte textual de una referencia, no una excepción del detector ni una afirmación de pertinencia clínica.

Antes: el título canónico NHS de paracetamol dispara labelled_identifier. Después: la misma referencia transportada por ID permite exportar la nota sintética con plan SOLO tras revisión explícita. El cuerpo clínico sigue siendo no fiable aunque contenga un marcador válido. labelled_identifier y todas las expresiones regulares/política de privacidad están intactas. No se añaden exclusiones globales ni se elimina texto clínico.

Pruebas antes/después: test_c44_reference_integration.py recorre revisión y export_note_bytes en JSON/PDF/DOCX; comprueba el título resuelto en las secciones de nota/informe, revalidación del JSON, bloqueo sin revisión, cambio de nota y cambio de catálogo después de revisar. El contenido canónico resuelto queda ligado al context_digest: una actualización invalida el recibo previo. IDs desconocidos y texto malicioso con DNI/NHS de formato realista o sintético bloquean la salida. Son fixtures ficticias, no identificadores de personas reales.

Resultado: 4 pruebas de integración + 23 workflow + 15 privacidad/candidato = 42 Python PASS; 52 frontend PASS; TypeScript PASS. Logs en evidence/c44/f2-integration-tests.txt, f2-workflow-tests.txt, f2-privacy-regression.txt, f2-ui-tests.txt y f2-integration-typecheck.txt. Se conserva además el prototipo offline y su regresión como antecedente.

Impacto: elimina el falso positivo bibliográfico en el flujo integrado. No confirma indicación, vigencia clínica ni pertinencia de una cita elegida. No se migran automáticamente notas antiguas que ya tengan títulos pegados: siguen examinándose como texto clínico. Su conversión requeriría revisión explícita para evitar borrar o reclasificar identificadores. Ninguna nota antigua se sanea por regex.

## F3 · constantes y basal

Rama codex/c44-f3. contextualCandidate.ts se conecta a episodePlanFacts y EpisodeFactsPanel. Antes, «Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal» perdía peso y PA en la proyección del plan por el recent.test(item.text) de ámbito global. Después, ambos valores aparecen en el panel «Constantes pendientes de revisión», sin transferirse a valores de cálculo.

La proyección reutiliza el extractor canónico por cláusula explícita, conserva valor/unidad y literal original, documento, offsets del fragmento y fecha/hora disponibles. Marca la temporalidad ausente como no especificada y «basal» como basal/histórico por aclarar, sin inferir aire ambiente. Retiene incertidumbre, negación y contradicciones entre observaciones. Se limita a items actuales, no sustituidos ni resueltos, del flujo de integración existente. No reincorpora documentos excluidos o en cuarentena.

Todos los candidatos son needsReview=true y calcAllowed=false. El panel no tiene botones que los aprueben ni escriban campos de cálculo; remite a revisar la historia. Los recibos y bloqueos de conciliación vigentes permanecen intactos. No se modifica NOT_CURRENT_WEIGHT ni se promueven automáticamente valores antes descartados al cálculo farmacológico.

Pruebas antes/después: las propiedades antiguas weight/sbp siguen ausentes en el caso basal; las nuevas observaciones conservan 80 kg y 124/76 mmHg, procedencia verificable y bloqueo de cálculo. Contradicción 80/82, coma decimal e incertidumbre se conservan. Prueba React de AdultTreatmentPlans con ClinicalNoteDraftProvider: antes de cargar el episodio no existe el panel; al cargarlo aparecen ambos hechos y data-runtime-allowed=false.

Resultado: 17 tests PASS en 4 ficheros (integración de UI, candidato, simulación de plan y episodio/ictus); TypeScript PASS. Logs f3-integration-tests.txt y f3-integration-typecheck.txt. Impacto clínico potencial: peso/PA pueden alterar decisiones si se autorizasen como entradas; esta entrega solo recupera evidencia para revisión. Limitación: segmentación conservadora, no comprensión lingüística universal ni resolución automática de calificadores ambiguos.

## F4 · demografía y constantes explícitas

Rama codex/c44-f4. Incluye la dependencia F3 mediante cherry-pick, sin merge. structuredCandidate.ts se conecta al mismo episodio/panel y recibe los campos existentes, incluido sexo desde AdultTreatmentPlans. El panel «Datos explícitos pendientes de revisión» muestra únicamente candidatos explícitos y únicos reconocidos por el extractor canónico. No infiere de familiares, género gramatical ni duración de síntomas; rechaza duda, repeticiones y contradicciones reconocidas, incluso en una misma cláusula. Conserva literal y procedencia; no sobrescribe edad, sexo o peso existentes. No ofrece aplicar candidatos a cálculos.

Corrección de trazabilidad de la entrega previa: episodePlanFacts YA proyectaba determinadas edades explícitas con resolveFast antes de C44. No era correcto describirlo como lectura exclusiva del campo estructurado. Antes y después del caso «Varón de 52 años» el canal legado puede contener age=52; C44 no amplía ese permiso ni lo usa para aprobar candidatos nuevos. Las entradas y controles históricos se preservan, y el canal nuevo sigue siendo exclusivamente de revisión. El test verifica que los campos originales del borrador siguen vacíos/sin cambio y que sexo y peso recuperados no entran por este canal en contextForPlan.

Pruebas antes/después: antes no existe el panel estructurado; al introducir «Varón de 52 años. PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal» se ven edad/sexo explícitos para revisión, sin mutar el borrador. Tests con edad/sexo existentes, madre de 52 años, duración de síntomas, incertidumbre, repetición, sexo/edad discordantes, PA contradictoria y peso basal. Toda selección nueva requiere revisión y tiene calcAllowed=false/runtime_allowed=false.

Resultado: 51 tests PASS en 9 ficheros, incluyendo F3, F4, ruta real compartida, simulación/ictus y las regresiones C43. TypeScript PASS. Logs f4-integration-tests.txt y f4-integration-typecheck.txt. Alcance: formas explícitas ya soportadas por el extractor, sin promesa de cobertura universal, meses de edad u otros idiomas/expresiones no ensayados. Lo no reconocido permanece en el texto original; no se fabrica un dato.

## Autorización y límites

Implementado: serialización/resolución y exportación real F2; candidatos F3/F4 conectados al estado y página reales, con revisión obligatoria y sin nueva entrada a cálculos. Propuesta pendiente: cualquier aceptación de candidatos que rellene campos, recibos para uso farmacológico, interpretación automática de «basal» o ampliación clínica del extractor. Ninguna de esas conductas se activa.

Decisiones médicas C44-F3-v2 y C44-F4-v2: pendiente definir y autorizar el alcance preciso de una futura confirmación por hecho/versión antes de cálculos. C44-F2-v2: cambio técnico de procedencia autorizado en esta misión; no autoriza una liberación clínica ni saneamiento retrospectivo de notas. Respuesta de liberación del propietario: ninguna. No se vuelven a pedir aceptaciones históricas de otros contratos.

Las pruebas observadas usan APIs reales y componentes React reales con estado compartido; no se declara un ensayo asistencial ni una validación en navegador nativo. Compilación y tests técnicos no acreditan precisión clínica prospectiva. El contraste del documento Work C43 sigue pendiente de su localización.

## Depósito verificable

Worktrees adjuntos: C:/Users/juanc/.codex/worktrees/c44-f2/Emergency, c44-f3/Emergency y c44-f4/Emergency. Ramas publicadas: codex/c44-f2, codex/c44-f3, codex/c44-f4. F4 incorpora F3: no aplicar dos veces su delta compartido. Los logs y tests están versionados en cada rama; este informe también queda en las tres. Revisión mínima: git diff aa386765..codex/c44-f2 (análogo F3/F4). Dependencias Node reutilizadas por junction local, no versionada; lockfile intacto.

C44_EVIDENCIAS contiene COMMITS.txt, REMOTE_REFS.txt, patches por rama, bundle Git verificable con prerrequisito aa386765, logs y SHA256SUMS. Ninguna modificación en main ni despliegue. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
