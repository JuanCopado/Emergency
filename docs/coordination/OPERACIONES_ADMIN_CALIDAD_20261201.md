# Operaciones administrativas pendientes del sistema de calidad · 1/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Documento de seguimiento: **nada de lo siguiente está aplicado**. Las agencias de la sesión publican con la cuenta del propietario y no tienen permiso de administración del repositorio (la API de rulesets y secretos de Actions no es accesible o modificable desde aquí). No se usa bypass, no se modifica ningún ruleset y no se toca `main`.

Autorización registrada: comentario `issuecomment-7315134135` en la PR 172 («integrar PR172 en la rama candidata de PR163; resolver exclusivamente el bloqueo deliberado de gobernanza mediante autorización registrada, sin eludir otros controles»). Auditoría independiente: `APROBADO_TECNICO` sobre `3432d85` (Antigravity). Configuración detallada y texto exacto del ruleset y de `CODEOWNERS`: `WORK_PROTECTION_RULES_INDEPENDENT_CODE_QUALITY.md` (carpeta común de Drive); no se copia aquí para no duplicarla.

## Estado leído por API, solo lectura (1/12/2026)
| Elemento | Estado observado |
|---|---|
| `main` | sin protección de rama |
| Ruleset `27994721` (`emergency-international-branch-protection`) | activo solo sobre `refs/heads/codex/v144-international-scope-20261116`; exige `semgrep`, `trivy`, `real-test-coverage`, `sonarqube`, `Native local review … t05 native (windows-latest)` y `… t06 native (ubuntu-24.04)`; sin bypass; 0 aprobaciones |
| Rama de destino de la PR 163 (`claude/pr157-integracion-gemini-20261130`) | sin ruleset |
| `.github/CODEOWNERS` | no existe |
| `SONAR_TOKEN` | no se puede listar desde esta sesión (el proxy bloquea la ruta de secretos de Actions) |

## Operaciones pendientes (las ejecuta el propietario, en este orden)
1. **Gobernanza de la PR 163:** `quality-governance` falla por diseño porque su diff contra la base introduce los ficheros protegidos de la puerta. Resolución: fusión por el propietario tras la revisión independiente ya registrada; no se relaja la regla ni se cambia la base.
2. **Ruleset 27994721:** sustituir el check requerido `sonarqube` por `independent-code-quality` **en el mismo momento** en que se fusione el cambio que retira el job; si no, la rama `codex/v144-international-scope-20261116` quedaría bloqueada esperando un check que ya no se informa.
3. **Ruleset nuevo** (texto en el documento de Drive): exigir `independent-code-quality` y los checks individuales en `main` y en las ramas de integración que decida el propietario, con revisión de code owner, descarte de aprobaciones obsoletas y bypass solo para el administrador al fusionar una PR.
4. **`.github/CODEOWNERS`:** añadirlo en una PR propia. Es una ruta protegida: esa PR también fallará `quality-governance` y se fusiona por el bypass del administrador tras revisión. No se incluye en el candidato porque añadiría un cambio protegido sin la revisión independiente que cubre `3432d85`.
5. **Identidad de los agentes:** publicar con una cuenta o GitHub App propia, sin rol de administrador. Con la cuenta del propietario, GitHub no permite aprobar una PR propia y la independencia solo la acredita el informe de revisión registrado en la PR.
6. **Secreto `SONAR_TOKEN`:** retirarlo del repositorio si aún existe.
7. **Jobs `qa` y `ui`:** darles un `name:` único antes de hacerlos requeridos (el contexto `qa` existe también en «Evidence surveillance guardrails»).
8. **EXT-TRIVY:** resuelto en `3432d85` (cross-spawn y glob); comprobar que `trivy` figura en verde en el HEAD que se fusione.

## Comprobación tras activar
Una PR sonda sin cambios protegidos debe mostrar `independent-code-quality` como requerido y bloqueante hasta `success`; otra que toque `security/quality-thresholds.json` debe fallar `quality-governance` y no poder fusionarse sin bypass; ambas se cierran sin fusionar.

## Secuencia de transición (estado leído el 1/12/2026 sobre HEAD 4bf8347; sin aplicar)
Estado observado: un único ruleset (`27994721`, activo solo sobre `refs/heads/codex/v144-international-scope-20261116`, exige `semgrep`, `trivy`, `real-test-coverage`, `sonarqube` y los dos `Native local review…`); no existe `.github/CODEOWNERS`; `main` y la rama candidata sin protección. En PR163 solo falla `quality-governance` (y, por agregación, `independent-code-quality`), por introducir los ficheros protegidos de la puerta; el resto de comprobaciones está en verde.

Orden recomendado (todo lo ejecuta el propietario; ninguno lo ha aplicado ningún agente):
1. **Fusionar PR163** en su base con bypass de administrador. Es el único camino previsto para `GOVERNANCE_CHANGE_REQUIRES_INDEPENDENT_REVIEW`: la revisión independiente consta en `ANTIGRAVITY_PR172_FINAL_AUDIT.md`, `ANTIGRAVITY_PR173_FINAL_AUDIT.md` y `ANTIGRAVITY_PR174_FINAL_AUDIT.md`, más la autorización de la PR 172 (`issuecomment-7315134135`). Hasta entonces no activar ninguna regla que exija `independent-code-quality` sobre esta rama.
2. **Ruleset 27994721:** en el mismo momento, sustituir el check requerido `sonarqube` por `independent-code-quality`; antes de la fusión sigue informándose `sonarqube` y después no.
3. **Ruleset nuevo** sobre `main` y las ramas de integración que decida el propietario: exigir `independent-code-quality` y los checks individuales, revisión de code owner, descarte de aprobaciones obsoletas, y bypass solo para el administrador. Hacerlo después del punto 1 evita bloquear la propia fusión.
4. **CODEOWNERS** en PR propia (ruta protegida: fallará `quality-governance` y se fusiona por bypass tras revisión).
5. **Identidad de los agentes** (cuenta o GitHub App sin rol de administrador) antes de exigir revisión de code owner; si no, GitHub no permite aprobar la PR propia.
6. **`SONAR_TOKEN`:** retirar el secreto.
7. **Nombres únicos** de los jobs `qa` y `ui` antes de hacerlos requeridos.
8. **Verificación:** las dos PR sonda de la sección anterior, cerradas sin fusionar.

