# Plan de mejora intensiva · Emergency

20/11/2026 · Documento de planificación. **No se ha ejecutado ningún cambio.** Parte de `INFORME_AUDITORIA_INTEGRACION.md` (I-01…I-12) y de `clinical/qa/M10_AUDITORIA_INDEPENDIENTE.md` (F03b, F07, F09, F10, F13), PR #51.

## 0. Reglas que no se negocian

1. **Nada clínico sin el médico propietario.** Este plan no toca dosis, algoritmos, recomendaciones, texto de módulos ni estados de evidencia. Donde una mejora técnica roce contenido clínico, se prepara el expediente y se formula una pregunta SÍ/NO (`AGENTS.md`); un NO deja la propuesta sin aprobar.
2. **Un cambio, una PR, una rama de tarea.** Nada se integra por existir una rama. Sin fusiones automáticas.
3. **Medir antes y después.** Cada tarea fija su métrica base el día 0 y la compara al cerrar.
4. **Los PASS técnicos no son validación clínica.** M10 sigue YELLOW y el proyecto CLINICALLY_PENDING hasta decisión expresa.
5. **Reversibilidad.** Operaciones destructivas (borrar ramas, reescribir historia, cambiar la rama por defecto) solo con copia previa verificada y confirmación expresa.

## 1. Objetivos y métricas (línea base → meta)

| Área | Métrica | Hoy | Meta fin de plan |
|---|---|---|---|
| Integración | Commits de `main` respecto a la rama de trabajo | 1537 detrás | 0 (una sola línea de integración) |
| Gobierno | Ramas con protección y checks obligatorios | 0 | 100 % de ramas de integración/release |
| CI | Checks duplicados por PR | sí (push + PR) | 0 |
| CI | Sonar: causa del gate visible en el job | no | sí, en el resumen |
| Estado | Fuentes de recuentos GREEN/YELLOW en conflicto | 2 cifras (117/14 vs 119/12) | 1 generada del registro y vigilada en CI |
| Evidencia | Módulos fuera de ventana de revisión | 13 / 131 | 0 sin dueño y fecha |
| Pruebas | Fallos preexistentes en Windows | 49 | 0 (o `skip` justificado) |
| Pruebas | Tiempo suite Python | ~200 s | < 90 s rápida + lenta nocturna |
| Repo | Ramas remotas | 224 (91 `backup/daily-*`) | < 40 |
| Repo | Duplicados byte a byte en `clinical/qa` | ≥ 4 grupos | 0 |
| PRs | PRs abiertas antiguas (#12-#17) | 6 | 0 |
| M10 | Hallazgos abiertos (F03b, F07, F09, F10) | 4 | 0 técnicos; F13 clínico a decisión |
| Producto | Funciones que necesitan backend, documentadas | no | tabla completa |

## 2. Estructura: 8 frentes en paralelo, 4 oleadas

Frentes (cada uno con dueño técnico y archivos propios para evitar solapes):

| Frente | Contenido | Hallazgos |
|---|---|---|
| A · Ramas y gobierno | Política de ramas, protección, CODEOWNERS, PR template | I-01, I-02, I-10, I-11 |
| B · CI/CD | Disparadores, versiones de acciones, Sonar, programados | I-03, I-09 |
| C · Estado y evidencia | Estado único generado, vigilancia de caducidad | I-04, I-05 |
| D · Pruebas | UTF-8, plataforma, rapidez, versión de Python | I-08 |
| E · Repositorio | Retención, deduplicación, backups, pesos | I-07 |
| F · Arquitectura y producto | Topología de backends, contratos, paridad, offline | I-06 |
| G · Imagen (M10) | Cerrar F03b, F07, F09, F10; proveedor; protocolo | M10 |
| H · Seguridad y cumplimiento | Dependencias, aviso legal, licencia, datos | I-09, I-12 |

### Oleada 0 · Estabilizar (días 1-3) · sin riesgo, alto retorno
- **A0.** Copia de seguridad verificada de `main` y de la rama internacional (tag + bundle). *Salida:* tags `pre-plan-20261120-*`.
- **A1.** `CODEOWNERS` para `clinical/modules/`, `clinical/references/evidence-registry.json`, `AGENTS.md`, `.github/workflows/`, `docs/INTERNATIONAL_SCOPE.md`. *Aceptación:* la PR de prueba solicita revisión automática del propietario.
- **A2.** Triaje de PRs: cerrar o retargetear #12-#17 y decidir #21 y #24 (comentario de cierre con motivo). *Aceptación:* 0 PRs sin base viva.
- **B1.** Resumen del job Sonar con las condiciones fallidas y el archivo del error UTF-8; aclarar el mensaje de `SONAR_TOKEN`. *Aceptación:* para la PR #51 se ve por qué falla sin iniciar sesión en SonarCloud.
- **C1.** Script que calcula recuentos desde `evidence-registry.json` y escribe la cifra en `STATE.md`; CI falla si `STATE.md`/`ESTADO_ACTUAL.md` discrepan. Archivar lo histórico de `CURRENT_STATE.md` en `CHANGELOG`. *Aceptación:* una sola cifra en toda la documentación.
- **D1.** Línea base de pruebas: lista de los 49 fallos con causa (codificación, plataforma, dependencia). Sin cambiar código.
- **G0.** Resolver el sonar de la PR #51 con B1; fusionar #51 solo con gate verde o excepción registrada por el propietario.

### Oleada 1 · Integración y CI fiables (semanas 1-2)
- **A3 · Política de ramas** (decisión del propietario, ver §4-D1): línea de integración única, ramas de tarea con prefijo y vida máxima, borrado al fusionar. Documento en `docs/ARCHITECTURE.md`.
- **A4 · Protección de ramas.** Checks obligatorios: `qa`, `ui`, `real-test-coverage`, `semgrep`, `trivy`, `native` (Windows/Linux) y Sonar cuando esté estable. Sin force-push, PR obligatoria. Dependabot para npm, pip, acciones.
- **B2 · Un disparador por evento.** `pull_request` en toda rama; `push` solo en ramas de integración; `concurrency` global. *Aceptación:* PR de prueba muestra un solo `qa`, `ui`, etc.
- **B3 · Unificar SHAs de acciones** y subir las que usan Node 20 deprecado. Dependabot las mantiene.
- **B4 · Programados.** Una vez resuelta la política de ramas (A3), situar `evidence-surveillance`, `urgent-medication-safety-surveillance` y el semanal de seguridad en la rama por defecto. *Aceptación:* una ejecución programada real con informe publicado; si falla, issue automático.
- **D2 · Arreglar los 49 fallos de Windows:** `encoding='utf-8'` explícito en E/S, `PYTHONUTF8=1` en runners, `skipUnless` con motivo para lo propio de plataforma. *Aceptación:* suite local en Windows sin rojos nuevos ni silenciados.
- **D3 · Entorno único:** `pyproject.toml` o `requirements` con versión mínima de Python; script `scripts/dev/test` que instala y ejecuta. CI en 3.12 y una celda en la versión local actual.
- **E1 · Retención.** Regla: evidencias > 500 KB fuera del árbol (artefactos de release o LFS) con manifiesto SHA-256 en el repo. Inventario de qué mover, sin mover todavía.
- **F1 · Matriz «funciona sin red / necesita backend»** por pantalla, en `docs/` y como etiqueta en la app.

### Oleada 2 · Calidad estructural (semanas 3-6)
- **A5 · Ramas.** Sustituir `backup/daily-*` por un bundle semanal y tags; eliminar ramas fusionadas y las abandonadas confirmadas con el propietario. Meta < 40.
- **E2 · Mover evidencias grandes** y deduplicar (`V1.44_*_BROWSER_RESULTS.json` en dos rutas, imágenes `v1.43/before`); retirar `.partial` y el bundle de `preservation/` a un release. Actualizar referencias y comprobar enlaces con script.
- **B5 · Sonar acotado:** `fetch-depth`/ramas limitadas, exclusión de datos generados, cobertura por archivo nuevo.
- **D4 · Suite dividida:** rápida (<90 s, en cada PR) y lenta/Windows completa (nocturna); paralelización donde no haya estado compartido.
- **F2 · Contratos app↔backend.** JSON Schema/OpenAPI versionados para los cuatro backends; pruebas de contrato en CI; la app rechaza respuestas con versión incompatible. *Aceptación:* cambiar un campo sin subir versión rompe CI.
- **F3 · Topología objetivo** (pasarela única o servicio por dominio) con diagrama, puertos, arranque y salud. Decisión del propietario en §4-D2.
- **C2 · Vigilancia de evidencia:** informe semanal con módulos fuera de ventana, prioridad y dueño; issue automático. Los vencidos de alto riesgo bloquean solo la etiqueta «release», no el desarrollo.
- **H1 · Dependencias:** política de versiones (exactas + lockfile), retirar la mitigación temporal de picomatch con fecha, `npm audit`/`pip-audit` programados.
- **G1 · M10-F03b:** inspección y limpieza de metadatos para DICOM (etiquetas con datos personales) y PDF; hasta entonces rechazar estos tipos en `skin_wound` para interpretación externa.
- **G2 · M10-F07:** calidad técnica adicional (desenfoque por varianza del Laplaciano, exposición por histograma, escala/regla detectable) con Pillow como dependencia opcional y pruebas sintéticas; los umbrales se declaran técnicos, no clínicos.
- **G3 · M10-F09:** `inferKind` de la UI sin subcadenas sueltas (límites de palabra) y una sola fuente de verdad entre UI y API (el servidor decide, la UI solo propone).
- **G4 · M10-F10:** imponer el esquema de salida (`image-output-schema.json`) con `quality`, `not_assessable` y urgencia; el adaptador rechaza lo que no valide.

### Oleada 3 · Producto y validación (semanas 7-12)
- **F4 · Paridad de cálculo** (si el propietario elige puertos a TypeScript para uso sin red): batería de casos canónicos ejecutada contra Python y TypeScript con tolerancia cero en decimales y unidades. Sin esa paridad no se publica ninguna calculadora offline.
- **F5 · Accesibilidad y navegador real:** auditoría con lector de pantalla, teclado y contraste en las pantallas críticas; incluir la alerta de abstención de M10 (sin verificar en navegador aún).
- **G5 · Estudio M10:** proveedor configurado y contrato `abstain` aceptado, imágenes autorizadas y desidentificadas, referencia ciega, umbrales firmados antes de abrir el conjunto reservado (`M10_PROTOCOLO_VALIDACION_CLINICA.md`). Es el único camino a GREEN para M10.
- **H2 · Cumplimiento:** aviso legal y licencia en la portada, declaración de borrador/no producto sanitario, revisión de datos que no deban vivir en un repositorio público.
- **A6 · Retrospectiva** con las métricas de §1 y decisión sobre extender el plan.

## 3. Calendario resumido

| Semana | Entregas | Puerta de salida |
|---|---|---|
| 0 (días 1-3) | A0, A1, A2, B1, C1, D1, G0 | Métricas base registradas; #51 con gate explicado |
| 1-2 | A3, A4, B2, B3, B4, D2, D3, E1, F1 | PR de prueba: un solo juego de checks, protección activa, suite Windows sin rojos |
| 3-6 | A5, B5, C2, D4, E2, F2, F3, G1-G4, H1 | Contratos en CI, ramas < 40, programados publicando informes |
| 7-12 | F4, F5, G5, H2, A6 | Informe de métricas; M10 en estudio, no en GREEN sin decisión |

## 4. Decisiones que pide el plan

Solo las imprescindibles, cada una formulada como SÍ/NO cuando llegue su fecha, con la evidencia correspondiente:

- **D1 · Política de ramas:** ¿la rama internacional pasa a ser la línea de integración y rama por defecto (previa copia verificada)? SÍ/NO. Alternativa: mantener `main` estable y mover solo los workflows programados.
- **D2 · Topología:** ¿se mantiene el cálculo en servidores Python o se portan las calculadoras críticas a TypeScript con prueba de paridad? Decisión de producto, no clínica.
- **D3 · Aviso y licencia** del repositorio público (H2).
- **D4 · Texto clínico de M10 (F13):** ampliar el módulo con calidad mínima fotográfica, abstención por defecto y limitación en pieles oscuras. **No se plantea hasta disponer de fuentes primarias vigentes** (IWII/WUWHS, estudio de foto-diagnóstico en infección aguda de piel y heridas); hoy el respaldo es de resumen.

## 5. Riesgos del plan y mitigación

| Riesgo | Mitigación |
|---|---|
| Cambiar la rama por defecto rompe enlaces o workflows | Copia verificada, ventana corta, prueba en un fork o rama espejo |
| Proteger ramas bloquea el trabajo de los colaboradores | Activar primero en modo informativo; checks obligatorios añadidos de uno en uno |
| Mover evidencias grandes pierde trazabilidad | Manifiesto SHA-256 en el repo y script de verificación; no borrar hasta comprobar |
| Cambios de CI mezclados con cambios clínicos | PR separadas, sin tocar `clinical/modules/` ni el registro |
| Fatiga de revisión del propietario | Agrupar decisiones, máximo una pregunta SÍ/NO por vez, con evidencia suficiente |
| Umbrales de calidad de imagen tomados por clínicos | Se etiquetan «técnicos»; cualquier umbral clínico lo fija el propietario antes de abrir datos |

## 6. Definición de «hecho» por tarea

1. Rama de tarea y PR con alcance, métrica antes/después y comandos reproducibles.
2. Checks verdes o excepción registrada con motivo.
3. Prueba que falla sin el cambio y pasa con él.
4. Sin cambio en contenido clínico ni en estados de evidencia.
5. Documentación y `STATE.md` actualizados por el script de C1, no a mano.
6. Revisión independiente (humana o de otro agente) antes de fusionar.

## 7. Ejecución en paralelo (si se aprueba)

Cada frente puede correr como sesión propia en su rama y su árbol de trabajo, siempre que no compartan archivos: A (`.github/`, ajustes de repo), B (`.github/workflows/`), C (`scripts/`, `STATE.md`), D (`clinical/tests/`, E/S de scripts), E (`clinical/qa/`, `preservation/`), F (`app/src`, contratos), G (`clinical/scripts` de imagen, `ClinicalNote.tsx`), H (`package.json`, README). **A y B tocan `.github/` y deben ir en serie.** G toca `ClinicalNote.tsx`; no solaparlo con F2.

## 8. Qué NO incluye este plan

Validación clínica de cualquier módulo, cambios de dosis o algoritmos, GREEN de M10, y decisiones de producto sanitario o regulatorio (se plantean, no se resuelven aquí).
