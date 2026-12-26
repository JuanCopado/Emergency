# Emergency — reglas de sesión

La validación clínica del proyecto corresponde al Dr. Juan Copado Ceballos. Preparar la evidencia y presentar una pregunta SÍ/NO por decisión según `AGENTS.md`. Farmacia es consultiva.

Idioma: español. Respuestas breves, sin introducción ni resumen final.

**P1 permanente para TODAS las urgencias y emergencias, NO solo 18 planes:** leer y ejecutar antes de intervenir en planes el «CONTRATO CLÍNICO GLOBAL, VINCULANTE Y TRANSVERSAL · 09/12/2026» de `AGENTS.md`, [#207](https://github.com/JuanCopado/Emergency/issues/207) y [#209](https://github.com/JuanCopado/Emergency/issues/209). Todo cuadro clínico/procedimiento pertinente, existente o futuro, debe mostrar sin rellenar formularios su algoritmo secuenciado y TODAS las opciones relevantes verificadas (farmacológicas/no farmacológicas), con referencias, exclusiones, monitorización y destino; separar guía siempre visible y propuesta individual con bloqueos focales. Los 18 planes adultos son solo el primer lote; inventariar el resto como PLAN COMPLETO/SOLO GUÍA/PENDIENTE y probar la completitud. No declarar cierre por CI verde o formulario completo. No copiar texto entre patologías ni inventar dosis.

## Arranque mínimo
1. Leer `AGENTS.md`, `docs/INTERNATIONAL_SCOPE.md` y `STATE.md` (estado vivo, ≤30 líneas). Emergency mantiene un núcleo clínico global coherente, utilizable sin hospital seleccionado. No inferir país ni hospital del idioma o la biografía. Leer CHANGELOG, VALIDATION o updates/ solo cuando la tarea lo requiera.
2. No abrir bundles enteros: localizar con `grep -n "^## <id>" clinical/modules/*.md` y leer solo esa sección (offset/limit).
3. Índice de IDs: `grep -oE '^## [a-z0-9-]+' clinical/modules/*.md`.

## Intercambio entre agentes (ruta oficial)
- Carpeta común autorizada de EMERGENCY en Drive (`03_GEMINI`) para todos los intercambios entre Claude Code, Gemini, OpenCode, ChatGPT, Codex y Antigravity: https://drive.google.com/drive/folders/16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb (ID `16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb`). La carpeta anterior `1DUeujW5m2tVRiJxzg4mk1I4mOyAy86ah` está dentro de ella y sigue siendo válida.
- **Obligación de Claude Code:** depositar en esa carpeta todos sus entregables (informes, JSON, ZIP, resultados de QA, recibos) con nombre `CLAUDE_<tarea>_<fecha>_<versión>`, manifiesto SHA-256, rutas originales y commit exacto; conservar versiones anteriores; no crear carpetas alternativas.
- **Ciclo con Gemini:** Gemini investiga y deposita; Claude Code recibe, coteja (tamaño, SHA-256 y manifiestos frente al último registro de entregas vigente), integra como solo revisión (`runtime_allowed=false`), prueba y deposita tras cada incremento material: resultado de integración, perfiles reconciliados, resultados QA, bloqueos residuales, `SHA256SUMS` y recibo de transferencia con HEAD exacto y estado de CI, en versiones sucesivas inequívocas (`_v2`, `_v3`…) conservando los históricos. Solo se integra la versión de un lote que figure en el registro de Gemini; un depósito posterior no registrado se señala y espera a su registro. Las discrepancias reales se devuelven a Gemini; no se repiten investigaciones cerradas.
- Tras cada subida: comprobar existencia y acceso, tamaño en bytes y SHA-256 (los devueltos por Drive frente a los locales), y facilitar el enlace directo. Nunca declarar depositado lo que no se ha subido; declarar el bloqueo si lo hay. Sin datos de pacientes, imágenes restringidas ni credenciales.

## Mapa
- `clinical/` competencia emergency-medicine (módulos .md, `references/`, `scripts/`, `tests/`).
- `app/` PWA React+Vite+TS; datos en `app/src/data/drugs.json`, motor en `app/src/lib/infusion.ts`, textos en `app/src/i18n/locales/`.

## Herramientas
- Sin subagentes ni listas de tareas salvo petición expresa o trabajo clínico de alto riesgo.
- Web solo para dosis/guías cambiantes; nunca para lo que ya está en el repo.
- Editar con Edit; nunca reescribir archivos completos. Mostrar solo fragmentos cambiados.
- No leer: `node_modules/`, `dist/`, `package-lock.json`, `*.zip`, `screenshots/`, `SOURCE_SHA256.json`, `evidence-registry.json` completo (usar grep/jq).

## Arquitectura y procedencia
- `docs/ARCHITECTURE.md`: límites entre contenido canónico, app, grafo y futuro RAG.
- `clinical/references/evidence-registry.json` y `module-index.md` siguen siendo canónicos.
- Regenerar metadatos con `python3 clinical/scripts/normalize_evidence_sources.py`; comprobar con `--check`.
- El catálogo derivado y el grafo no pueden promover evidencia ni modificar decisiones clínicas.
- RAG y modelos externos son contratos/candidatos; no declararlos implementados o validados.

## Seguridad clínica (no se recorta nunca)
Aplicar `clinical/references/international-guideline-policy.md`: guías internacionales reconocidas seleccionadas por calidad, vigencia, consenso y población/indicación; mismo módulo canónico. Contrastar fuentes primarias y aplicar solo excepciones materiales justificadas de clínica, seguridad, regulación/producto o recursos, con pauta íntegra, procedencia, revisión y estado real. El catálogo territorial no genera protocolos completos por país ni prioridades automáticas; no universalizar NICE/AHA.

Dosis, unidades, diluyente, concentración, aritmética, mL/h, máximos, contraindicaciones y avisos se mantienen íntegros. Mantener el estado de revisión de cada componente y CLINICALLY_PENDING global. Aplicar la información de producto y el protocolo verificados para el contexto seleccionado, conservando discrepancias y contraindicaciones; DGS/INFARMED corresponden al perfil portugués. Una aceptación local no certifica uso internacional. Reglas INTL-01..07 en `docs/INTERNATIONAL_SCIENTIFIC_RULES.md`: dos capas por perfil (núcleo internacional y adaptadores nacionales), sin extrapolar fichas técnicas entre países. Leer `clinical/references/international-context.md` cuando la tarea dependa de jurisdicción o recursos.

## Verificar antes de cerrar (solo lo afectado)
- Clínico: `cd clinical && python3 scripts/validate_modules.py && python3 scripts/audit_evidence_coverage.py | tail -3 && python3 -m unittest discover -s tests -q`
- App: `cd app && npm test && npm run build`
- Al terminar: actualizar `STATE.md` (sustituir, no añadir histórico) y crear un fragmento por PR `clinical/changelog.d/AAAAMMDD-<slug>.md`, con una entrada cuya primera línea empieza por `dd/mm/aaaa · ` (la misma fecha que el nombre); `clinical/CHANGELOG.md` es histórico.
