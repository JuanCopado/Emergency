# Auditoría de integración del proyecto Emergency · informe de mejoras

20/11/2026 · Solo lectura: no se ha modificado ningún archivo del repositorio ni de GitHub. Este documento es el único artefacto. Alcance: cómo se integran ramas, CI, estado documental, contenido clínico, app y backends. **No evalúa la corrección clínica de ningún módulo.**

**Base examinada:** rama `codex/v144-international-scope-20261116`, HEAD `21defd4` (PR #48 integrada; PR #50 es la última fusionada). Repositorio `JuanCopado/Emergency` (público, 1245 archivos versionados, ~20 MB en GitHub). Fuentes: `git`, `gh` (PRs, checks, protección de ramas, ejecuciones), lectura de workflows y documentos, y ejecuciones locales de pruebas hechas en la auditoría M10 de hoy.

## 1. Resumen ejecutivo

El proyecto tiene buenos controles técnicos (acciones fijadas por SHA, permisos mínimos, comprobación de catálogos generados, firma HMAC de subidas, matriz de pruebas amplia). Los problemas están en **cómo se integra**: la rama por defecto está a 1537 commits de la de trabajo, ninguna rama está protegida, los flujos programados probablemente no corren, los documentos de estado discrepan entre sí y el repositorio acumula ramas, PRs y evidencias duplicadas. Ninguno bloquea el trabajo diario; varios pueden ocultar una regresión o una caducidad de evidencia.

| ID | Prio | Mejora | Esfuerzo |
|---|---|---|---|
| I-01 | P1 | Resolver la divergencia `main` ↔ rama internacional y los workflows programados | Medio |
| I-02 | P1 | Proteger ramas, exigir checks y añadir CODEOWNERS | Bajo |
| I-03 | P1 | Aclarar el gate de Sonar (token, causa del fallo, protobuf) | Bajo-medio |
| I-04 | P1 | Una sola fuente del estado y comprobación automática de recuentos | Bajo |
| I-05 | P2 | Caducidad de evidencia sin vigilancia efectiva | Bajo (tras I-01) |
| I-06 | P2 | Topología de backends y despliegue sin documentar | Medio |
| I-07 | P2 | Peso y duplicación del repositorio (evidencias, bundle, ramas) | Medio |
| I-08 | P2 | Pruebas: base roja en Windows, duración, versión de Python | Medio |
| I-09 | P2 | CI duplicado, versiones de acciones, dependencia de mitigación temporal | Bajo |
| I-10 | P2 | Higiene de PRs y ramas | Bajo |
| I-11 | P3 | Directivas de colaboración acumulativas | Bajo |
| I-12 | P3 | Verificar aviso legal y licencia del repositorio público | Bajo |

## 2. Hallazgos

### I-01 · `main` queda 1537 commits por detrás y los workflows programados no están en la rama por defecto — P1
**Evidencia.** `git rev-list --left-right --count origin/main...origin/codex/v144-international-scope-20261116` → `10 1537`; `main` es del 02/10/2026, la rama internacional del 20/11. `gh repo view` → rama por defecto `main`. `main` solo contiene `app-ci.yml` y `clinical-ci.yml`; los nueve workflows actuales solo existen en la rama internacional.

**Impacto.** GitHub ejecuta los `schedule:` únicamente desde la rama por defecto. Por tanto `evidence-surveillance.yml` (semanal), `urgent-medication-safety-surveillance.yml` (cada 6 h) y la tarea semanal de `security-and-quality.yml` no deberían estar disparándose con la versión actual. *No he comprobado el historial de ejecuciones programadas*; la conclusión se basa en el listado de workflows de `main` y en la regla de GitHub. Además, la portada del repositorio y los baselines de «código nuevo» de Sonar reflejan octubre. Hay 10 commits en `main` ausentes de la rama internacional (no analizados: pueden ser solo CLAUDE.md/tokens, ver PR #21).

**Mejora.** Decidir una de dos: (a) fusionar la línea internacional en `main` por etapas o cambiar la rama por defecto a la de integración; (b) mantener `main` estable pero copiar a `main` los workflows programados. En ambos casos registrar la política de ramas (rama de integración, de release, vida de las ramas de tarea) en `docs/ARCHITECTURE.md`.

### I-02 · Sin protección de ramas ni CODEOWNERS — P1
**Evidencia.** `gh api .../branches/main/protection` y `.../branches/codex%2Fv144-international-scope-20261116/protection` → «Branch not protected». No existen `CODEOWNERS` ni `dependabot.yml`; `.github/` solo tiene `workflows/` y `ptbxl-intake-trigger`. Nueve PRs se fusionaron en la rama internacional el 19-20/11; la PR #51 está en borrador con Sonar en rojo y la #52 con checks pendientes.

**Impacto.** Un push directo o una fusión con checks rojos no está impedido. El gobierno clínico exige que el médico propietario sea el único validador final, pero nada obliga a que `clinical/modules/`, `clinical/references/evidence-registry.json` o `AGENTS.md` pasen por su revisión.

**Mejora.** Protección con checks obligatorios (`qa`, `ui`, `real-test-coverage`, `semgrep`, `trivy`, `native` Windows/Linux, y Sonar cuando se resuelva I-03), prohibir force-push, exigir PR. `CODEOWNERS` para las rutas clínicas y de gobernanza. Dependabot/Renovate para npm, pip y acciones.

### I-03 · El gate de Sonar es ambiguo y está en rojo en la PR #51 — P1
**Evidencia.** En el job `sonarqube` de la PR #51 (run 44808221614): el paso «Require configured Sonar credential» contiene el mensaje `CONFIGURATION_ERROR: repository Actions secret SONAR_TOKEN is missing`, pero el escaneo se ejecutó y terminó `QUALITY GATE STATUS: FAILED` (exit 3). También aparece `ERROR Failed to deserialize Protobuf message: Protocol message had invalid UTF-8`. Las condiciones concretas del gate **no son visibles** sin iniciar sesión en SonarCloud.

**Impacto.** No se distingue «mal configurado» de «gate roto por el código»; hay un error de Protobuf no explicado (posible archivo con codificación inválida entre los analizados); el gate rojo queda sin dueño.

**Mejora.** Volcar al resumen del job las condiciones fallidas del gate (API de Sonar con el token); aclarar si el mensaje del token es solo texto de la rama «sin token»; localizar el archivo que provoca el error UTF-8 (candidatos: JSON/TXT con mojibake; ver I-08); documentar si Sonar es requisito de fusión. Para la PR #51, revisar el dashboard (`pullRequest=51`) antes de fusionar.

### I-04 · Varias fuentes del estado y discrepancias — P1
**Evidencia.** Registro (`evidence-registry.json`): 131 módulos, **119 GREEN / 12 YELLOW**. `STATE.md` y `clinical/CURRENT_STATE.md` coinciden. `ESTADO_ACTUAL.md` (verificado 14/11) dice **117 GREEN / 14 YELLOW** y sigue citando una rama de respaldo. `clinical/CURRENT_STATE.md` tiene **1080 líneas** de secciones históricas acumuladas (`STATE.md` sí cumple: 25 líneas), aunque `CLAUDE.md` pide un estado vivo de ≤30 líneas que se sustituya. El `last_global_review` del registro es 2026-09-27.

**Impacto.** Un lector (humano o agente) puede tomar cifras caducadas; ya existe la advertencia explícita de no reconstruir colores desde notas históricas.

**Mejora.** Generar la tabla de recuentos desde el registro con un script y comprobar en CI que `STATE.md`, `ESTADO_ACTUAL.md` y `CURRENT_STATE.md` no contradicen el registro (o eliminar `ESTADO_ACTUAL.md` a favor de uno solo). Mover lo histórico de `CURRENT_STATE.md` a un `CHANGELOG`.

### I-05 · Evidencia caducada sin vigilancia efectiva — P2
**Evidencia.** Con la política del registro (30 días alto riesgo, 90 estándar, 180 bajo cambio) y fechas a 20/11: 13 de 131 módulos superan los 30 días (2 superan 60: `urologic-emergencies` 67 d, `clinical-image-interpretation` 64 d; `skin-wound-image` 54 d). `audit_evidence_coverage.py` marca `final-human-review-gate` vencido (45 días, límite 30).

**Impacto.** El mecanismo previsto para avisar (I-01) probablemente no corre. Los límites dependen de la clasificación `priority` de cada módulo, que no he auditado.

**Mejora.** Tras I-01, comprobar que la vigilancia semanal publica un informe; añadir al PR template un campo «fecha de evidencia» y fallo de CI solo para módulos GREEN de alto riesgo vencidos.

### I-06 · Topología de backends y despliegue sin documentar — P2
**Evidencia.** `vite.config.ts` enruta `/api/clinical-note`, `/api/pediatric-outpatient`, `/api/clinical-scores`, `/api/acute-medications` a `127.0.0.1:8765` y otros a 8766/8767 (hasta cuatro procesos Python). `api.ts`: `VITE_CLINICAL_NOTE_API_BASE` vacío por defecto → URL relativa. La app se presenta como PWA offline (`registerSW`), pero el servidor de revisión usa CSP con `worker-src 'none'`. Las búsquedas de «despliegue/producción» en `docs/ARCHITECTURE.md` y `README.md` no devolvieron resultados.

**Impacto.** Cálculos y subidas dependen de procesos locales; no hay descripción de cómo se sirve a usuarios reales, cómo se versionan los contratos app↔backend ni qué funciona sin backend.

**Mejora.** Documentar una topología objetivo (pasarela única, o puertos de las calculadoras críticas a TypeScript con pruebas de paridad contra el motor Python); contratos JSON Schema/OpenAPI versionados (ya existe `API_VERSION`) con pruebas de contrato en CI; matriz «funciona sin red / necesita backend» visible en la app.

### I-07 · Peso y duplicación del repositorio — P2
**Evidencia.** 397 archivos en `clinical/qa` (134 con fecha en el nombre). Blobs de evidencia de navegador de 1-3.7 MB (`REVIEWED_ACUTE_BROWSER_2026-11-16.json` 3.7 MB, otros ~2 MB). Duplicados byte a byte: al menos 4 grupos (resultados `V1.44_*_BROWSER_RESULTS.json` presentes en `clinical/qa/` y en `clinical/qa/product-reconciliation-v144/`; dos imágenes `v1.43/before`). `preservation/EMERGENCY_2026-11-14_90c95ce.bundle` (818 KB) y `V1.44_ACUTE_PEDIATRIC_RETRY_INTERRUPTED.partial.txt` versionados. 224 ramas remotas, 91 de ellas `backup/daily-*`; el job `sonarqube` descarga todas las ramas en cada ejecución.

**Impacto.** Clones y CI más lentos, diffs ruidosos, difícil saber qué evidencia es la vigente.

**Mejora.** Política de retención: evidencias grandes a artefactos de release o LFS, con manifiesto SHA-256 en el repo; eliminar duplicados (referenciar uno); sustituir ramas `backup/daily-*` por tags o un único bundle semanal; `fetch-depth` y ramas acotadas en Sonar; retirar archivos `.partial`.

### I-08 · Pruebas: base roja en Windows, duración y entorno — P2
**Evidencia.** `python -m unittest discover -s tests`: 1115 pruebas, ~200 s, **49 fallos/errores preexistentes en Windows** incluso con `requirements-test.txt` instalado (por módulo: `test_blood_gas_multiformat` 18, `test_next_ten_pediatric_adult_reference_safety` 9, `test_blood_gas_review_contract` 6, `test_blood_gas_geometry` 5, otros ≤3). Un caso muestra mojibake (`24�48h`), indicio de lectura/escritura sin `encoding` explícito. Sin entorno completo, la misma suite da 455 fallos (faltan `reportlab`, `pypdf`, `PIL`, `jsonschema`). CI usa Python 3.12; local 3.14; no hay `pyproject.toml` ni versión mínima declarada. CI Windows cubre solo la revisión nativa T05.

**Impacto.** En Windows no hay una base verde para detectar regresiones; los 49 fallos se normalizan.

**Mejora.** Fijar `encoding='utf-8'` en las E/S, o `PYTHONUTF8=1` en los runners; etiquetar con `skipUnless` lo que depende del sistema operativo; ejecutar la suite completa en Windows al menos en nocturno; declarar versión de Python y un único comando de preparación (`make test`/script); separar pruebas rápidas y lentas. Instalar las dependencias de prueba de forma obligatoria en lugar de saltar silenciosamente.

### I-09 · CI duplicado, versiones y mitigación temporal — P2
**Evidencia.** Las PRs muestran checks repetidos (p. ej. #52: dos `qa`, dos `t06 native`, varios `ui`/`real-test-coverage`), porque `push` a `codex/**` y `pull_request` disparan a la vez. `actions/checkout` está fijado a dos SHAs distintos según el workflow (v4.3.1 y v4.4.0). Aviso de Node 20 deprecado en las acciones. Las ramas `claude/**`, `design/**`, `qa/**`, `review/**` no están en los `push:` (solo `main`, `v1.*`, `codex/**`). Hay tres workflows/guardas dedicados a una dependencia transitiva (`picomatch-mitigation-ci.yml`, paso «Verify temporary picomatch guard», scripts y `security/picomatch-mitigation.json`). `package.json` mezcla versiones exactas (`react-router-dom 7.18.5`, `vite 6.4.6`) y rangos (`react ^18.3.1`).

**Impacto.** Coste de CI doble, comportamiento distinto según el prefijo de rama, mantenimiento de una excepción «temporal» sin fecha de retirada.

**Mejora.** Un solo disparador por evento (PR + push solo a ramas de integración, o `concurrency` global); unificar SHAs; fecha de caducidad para la mitigación de picomatch y retirarla al subir la dependencia; política de rangos (exactos + lockfile, con Dependabot).

### I-10 · Higiene de PRs y ramas — P2
**Evidencia.** 10 PRs abiertas. Seis (#12-#17) son de octubre o del 15/11 y apuntan a bases obsoletas (`v1.39`, `v1.40`, `backup/…`, `review/orbit-noctis…`); #12 está `DIRTY` y su título dice «validation only (do not merge)»; #21 (optimización de tokens de CLAUDE.md) apunta a `main`, no a la rama de integración; #24 apunta a una rama Sonar aislada. Ramas por prefijo: backup 93, codex 49, claude 43, feat 9, fix 7, review 5.

**Mejora.** Triaje: cerrar o retargetear las seis antiguas; etiqueta y fecha límite para ramas de tarea; borrar ramas fusionadas automáticamente; plantilla de PR con base, alcance, checks y decisión médica registrada.

### I-11 · Directivas de colaboración acumulativas — P3
**Evidencia.** `AGENTS.md` abre con varios bloques fechados que se sustituyen entre sí (decisión del 20/11, directriz del 16/11, alcance vigente); además existen `CODEX.md`, `CLAUDE.md`, `GEMINI.md` y `docs/coordination/`. La `CLAUDE.md` del checkout principal y la de la rama internacional no son iguales (la primera pide leer solo `STATE.md`).

**Mejora.** Un único documento de política con registro de cambios, y que los archivos por colaborador solo apunten a él. Probar en CI que no hay dos directivas contradictorias sobre una misma rama de entrega.

### I-12 · Repositorio público con contenido clínico en borrador — P3
**Evidencia.** `gh repo view` → `isPrivate=false`. No he verificado si existen aviso legal, licencia y declaración de «no es producto sanitario / borrador sin validar» en la portada del repositorio.

**Mejora.** Verificar esos tres elementos y que los documentos que hablan de dosis lleven el aviso de borrador visible; valorar si ciertos expedientes (p. ej. hashes de pacientes de bancos ciegos, rutas de datos) deben vivir en un repositorio privado.

## 3. Lo que funciona bien (mantener)

- Acciones fijadas por SHA, `permissions: contents: read`, `timeout-minutes` y `concurrency` en workflows.
- CI de UI incluye lint, typecheck, pruebas, build y la comprobación `git diff --exit-code` de catálogos generados.
- Cobertura real de Python medida y revisión nativa Windows/Linux.
- Subidas de la nota clínica firmadas con HMAC y ligadas a SHA-256; el original no se retiene.
- Gobierno clínico explícito: estado `CLINICALLY_PENDING`, separación entre pruebas técnicas y validación, registro de aceptaciones del propietario.
- Trazabilidad por documento QA fechado y registros JSON de resultados.

## 4. Hoja de ruta sugerida

| Plazo | Acciones |
|---|---|
| 1-2 semanas | I-02 (protección, CODEOWNERS), I-03 (condiciones del gate visibles y causa del UTF-8), I-04 (script de recuentos), I-10 (cerrar PRs obsoletas), I-09 (un disparador por evento, unificar SHAs) |
| 3-6 semanas | I-01 (política de ramas y workflows programados), I-05, I-08 (UTF-8, skips por plataforma, nocturno Windows) |
| 6-12 semanas | I-06 (topología, contratos, pruebas de paridad), I-07 (retención y deduplicación), I-11, I-12 |

## 5. Límites de esta auditoría

- Solo lectura; no se ejecutaron los workflows ni se cambió configuración.
- No he visto las condiciones del gate de Sonar ni el historial de ejecuciones programadas.
- Los 135 scripts de `clinical/scripts` y las 122 fuentes de `app/src` no se han revisado línea a línea; el análisis de arquitectura se apoya en configuración, documentación y puntos de integración.
- El contenido clínico no se ha evaluado. Los 10 commits de `main` ausentes en la rama internacional no se han inspeccionado.
- Cifras de pruebas locales obtenidas en Windows con Python 3.14; en CI (Linux, Python 3.12) pueden diferir.
