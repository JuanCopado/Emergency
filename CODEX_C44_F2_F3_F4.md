# CODEX C44 · F2 / F3 / F4

10/12/2026 · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Base y alcance real

Base común: aa386765a7b6279f3cbbeadb112dd2c45a741e68. `git ls-remote origin refs/pull/229/head` devuelve exactamente ese SHA; también coincide origin/claude/c22-plan-integral-20261209 tras fetch. main remoto: 4f37263f581c41874fd3253147e6679b0b0685d8, una línea distinta. No se presupone que PR229 esté fusionada: la consulta de metadatos del conector falló y la API HTTP no respondió. Se mantiene la base solicitada y verificada por ref Git.

Leídos AGENTS.md, CODEX.md, STATE.md, clinical/AGENTS.md, clinical/CURRENT_STATE.md, alcance internacional, entradas C43 del CHANGELOG y tests engine.c43/hcC43Provisional/hcC43Allergies. STATE contiene cortes históricos; no se interpreta como liberación. No se encontró un documento independiente «Work C43» en los lugares consultados; se ha solicitado su ubicación. Su contraste permanece pendiente y puede cambiar esta propuesta.

Implementado: prototipos ejecutables offline y pruebas. No implementado: conexión de estos prototipos con formulario, API clínica, exportación o cálculos. Los defectos de producción NO se declaran cerrados. No hay merge, despliegue, cambio de recomendaciones, dosis ni estados clínicos. Núcleo internacional, sin inferir país ni hospital.

## F2 · separación de referencias

Rama codex/c44-f2. Código: clinical/scripts/c44_reference_candidate.py; prueba: clinical/tests/test_c44_reference_candidate.py. Evidencia: evidence/c44/f2-tests.txt.

Antes: el título canónico src-56e08fbf contiene «NHS GGC NIV protocol in COPD» y scan_privacy lo marca labelled_identifier. La prueba conserva esa reproducción. Después, el prototipo examina íntegramente el texto clínico y resuelve exclusivamente IDs contra clinical/references/evidence-sources.json; devuelve referencias en un canal separado. No acepta cuerpos bibliográficos del cliente ni elimina texto pegado. IDs desconocidos, objetos e inyección en ID fallan cerrados. No cambia labelled_identifier, el fichero de política, ninguna regex ni los trusted_source_paths vigentes.

Pruebas observadas: 15 PASS (3 nuevas + 12 guardrails existentes). Incluyen DNI/NIF sintéticos, NHS de formato realista, identificador explícitamente sintético, instrucción maliciosa, título canónico pegado como texto clínico, ID válido/desconocido/inyectado. No se usaron datos personales reales; «formato realista» no acredita identidad real ni validez registral.

Impacto: evita clasificar bibliografía confiable como texto de paciente dentro de la propuesta; conserva el bloqueo del mismo contenido si viene del usuario. export_allowed=false siempre: no acredita exportación de una nota con plan. Antes de integrar: adaptar contrato, renderizador y gate de exportación completos, resolver referencias por ID en servidor y probar recibos/versiones, PDF/DOCX y manipulación de payload. El catálogo reutilizado contiene fuentes compuestas históricas: resolver ID no certifica su vigencia clínica ni autoriza su contenido. Decisión C44-F2-v1 pendiente: ¿SÍ/NO a integrar esta separación de procedencia, conservando íntegros los controles de texto clínico y revisión?

## F3 · contexto por hecho

Rama codex/c44-f3. Código: app/src/clinical-note/contextualCandidate.ts; prueba homónima. Evidencia: evidence/c44/f3-tests.txt.

Antes reproducido por episodePlanFacts: «Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal» produce weight y sbp ausentes. Causa: recent.test(item.text) excluye el item completo; además factReconciliation aplica NOT_CURRENT_WEIGHT al fragmento completo. Ambos archivos productivos quedan intactos.

Después offline: el candidato reutiliza el extractor canónico sobre cláusulas explícitas; conserva PA 124/76 mmHg y peso 80 kg, dejando la cláusula SpO2 basal como historical_or_baseline. Conserva valor, unidad, documento, literal exacto, offsets del fragmento, fecha/hora disponibles, incertidumbre, negación y conflictos. El literal mantiene grafía original incluso donde el extractor normaliza una unidad. La temporalidad ausente se declara unspecified, nunca «actual». «Basal» no se interpreta automáticamente como aire ambiente.

2 tests PASS: antes/después, procedencia verificable por slice, coma decimal 80,5, contradicción 80,5/82/81 kg, incertidumbre y cálculo deshabilitado. Todos los hechos necesitan revisión; calcAllowed=false. Limitación: segmentación conservadora por separadores, no análisis lingüístico universal; no asigna una temporalidad nueva ni resuelve calificadores ambiguos dentro de una cláusula. Necesita corpus adversarial multilingüe y selección por span antes de integración.

Impacto: recuperar datos omitidos podría cambiar dosis dependientes de peso o decisiones por PA si se conectase al plan. No se ha conectado. Decisión C44-F3-v1 pendiente: ¿SÍ/NO a mostrar estos candidatos con revisión por hecho, conservando bloqueo ante contradicción y sin habilitar cálculo automáticamente?

## F4 · estructura explícita sin sobrescritura

Rama codex/c44-f4. Reutiliza el commit de F3 mediante cherry-pick (dependencia explícita; no aplicar dos veces el mismo módulo). Código adicional: app/src/clinical-note/structuredCandidate.ts y prueba homónima. Evidencia: evidence/c44/f4-tests.txt y f4-typecheck.txt.

Antes: el motor ya reconoce menciones demográficas en texto; no se debe confundir esa capacidad existente con un contrato que rellene y autorice campos clínicos. episodePlanFacts solo añade edad desde el campo estructurado; los tests F3 conservan los campos vacíos y no los rellenan. No se acreditó un recorrido visual antes/después F4.

Después offline, «Varón de 52 años. PA 124/76 mmHg, peso 80 kg» produce candidatos explícitos de edad, sexo, PA y peso. Reutiliza findDemographics y el extractor de constantes; no crea otro algoritmo clínico. Los campos existentes, incluso discordantes, no se sobrescriben. Ausencia, familiar, duración de síntomas, duda, duplicidad y contradicción no generan selección automática. Mantiene evidencia y conflictos para revisión. Ante duda textual suprime conservadoramente las selecciones, incluso si afecta a otra cláusula. Solo soporta las formas explícitas reconocidas por el extractor existente: no promete cobertura universal de texto libre, edades en meses u otras expresiones no ensayadas.

Verificación final observada: 5 ficheros / 32 tests PASS, incluyendo regresiones C43, F3 y F4; TypeScript `tsc -b app/tsconfig.json --noEmit` PASS. Son pruebas unitarias/de compilación, no E2E, validación diagnóstica ni aceptación médica. calcAllowed=false y needsReview=true; sin escritura en UI/persistencia ni conexión a cálculos. Un candidato no es un dato validado.

Impacto: edad/sexo/peso pueden afectar población y fórmulas. Decisión C44-F4-v1 pendiente: ¿SÍ/NO a presentar candidatos únicos explícitos para revisión, sin sobrescribir campos y exigiendo confirmación ligada a la versión antes de cualquier uso en cálculos? Alcance de recibos/revisión y corpus multilingüe pendiente de especificar antes de activar.

## Evidencia reproducible y depósito

Cada rama parte del SHA común; F4 incorpora la implementación F3 como dependencia. Worktrees en C:/Users/juanc/.codex/worktrees/c44-f2/Emergency, c44-f3/Emergency y c44-f4/Emergency, adjuntos al chat. El checkout habitual conserva sus cambios ajenos. Dependencias Node reutilizadas mediante junction local a node_modules; no se versiona ni cambia el lockfile.

Comandos: `python -m unittest clinical.tests.test_c44_reference_candidate clinical.tests.test_privacy_document_guardrails -v`; `node app/node_modules/vitest/vitest.mjs run src/clinical-note/contextualCandidate.test.ts --root app`; suite ampliada F4 consignada en logs; `node app/node_modules/typescript/bin/tsc -b app/tsconfig.json --noEmit`. Para revisar diff: `git diff aa386765..codex/c44-f2`, análogo F3/F4. Logs, código y pruebas quedan en commits de las ramas. Las referencias SHA finales y patches se depositan junto a esta entrega en C44_EVIDENCIAS.

Las tres preguntas anteriores registran decisiones propuestas, no solicitan activación en esta entrega. Respuesta del propietario: PENDIENTE; fecha de aceptación: ninguna. La autorización histórica de otros contratos no se extiende a estos cambios. Falta contraste con Work C43, integración completa y autorización específica antes de modificar comportamiento. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
