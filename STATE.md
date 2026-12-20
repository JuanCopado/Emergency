20/12/2026 · NUM paso 1 · candidato técnico aislado `20623042855b` en `codex/num-seguridad-paso1`, base `647bb47b`. Sin agrupación numérica en cinco puntos y sin normalización de coma en escalas/entradas manuales de planes; fórmulas, canon, OCR, sncB y exportadores intactos. 132 regresiones nuevas; focal principal 1040 PASS; tipos de aplicación y ESLint PASS. Suite completa final: Test Files  267 passed | 1 skipped (268); Tests  6895 passed | 3 skipped | 2 todo (6900). Matriz por los 14 idiomas activos y SHA: [V1.44_FUNCTIONAL_VALIDATION_MATRIX.md](clinical/qa/V1.44_FUNCTIONAL_VALIDATION_MATRIX.md). Informe íntegro externo: `OUT/CODEX_NUM_PASO1_ESCRITOR_INFORME_2026-12-20_v1.md`. PARCIAL: traducción/equivalencia clínica, cobertura global de impresión/exportación/cambio de episodio y paso 2 pendientes. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Sin push, fusión ni despliegue.

20/12/2026 · IMP-12 lote 2D (`acute-coronary-syndrome`, `adult-cardiac-arrest`) · candidato a cierre técnico, nada fusionado, `main` = `4f37263f`. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Lotes 2A–2C y pendientes menores ya en el tronco `work/c49-ev01-evidencia-0c66629b` (`0c5ddc5c`, PR #284 y #285). PR en borrador: #286 canon 2D `99f8d3e9` (CI verde) y #287 aplicación 2D `9f93467f` + cierre documental. Escritor ≠ auditor: síndrome coronario escrito por Antigravity y auditado por Codex (críticos subsanados; cerrado con pendientes declarados por decisión del propietario); parada cardiaca escrita por Codex y auditada por OpenCode (favorable); aplicación escrita por Codex y auditada por Antigravity (favorable, 0 críticos). Regresión Windows `9f93467f`: 264 archivos, 6755 pruebas, 0 fallos. Límites: dosis europeas nuevas de parada cardiaca (ERC circunstancias especiales, posresucitación, RCUK) y grados de AHA Parte 10 con lectura única; 16 datos «not transcribed» en parada cardiaca; síndrome coronario no es «plan completo» para gestación ni shock tardío; `MAX_DOCUMENT_BYTES` del RAG 262144 e informe de amiodarona de 10 páginas aceptados por el propietario. Falta validación clínica del propietario y su decisión de fusión.

27/11 · Laboratorio funcional aislado sobre receptor fa2381dc (PR127 integrada por autorización expresa). RAG extractivo de gobernanza propia/fixtures separados; FHIR/HL7/DICOM sintéticos sin red hospitalaria; guarda de finalidad dermatológica sin admisión de píxeles. QA focal observada, CI/auditoría del candidato por registrar. Sin dosis, cálculos, last_checked ni validación clínica nueva. docs/coordination/functional-lab-20261127/README.md. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.
28/11 · UI/UX (rama `claude/uiux-design-20261128`, sin fusión): nueva pestaña «Texto libre» en la nota clínica: original inmutable, propuesta de estructura por encabezados ya escritos (es/pt/en, determinista, sin pérdida) y documento final editable; «Aplicar a la nota» solo añade, sin sobrescribir ni duplicar. Solo en memoria, sin almacenamiento. Sin cambios de dosis, motor ni decisiones clínicas. Pendiente: portada, sistema de diseño, a11y. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.

27/11 · Decisiones del propietario sobre base `2058e971`: registro `9018e14` reconciliado en `codex/owner-decisions-20261127`. GMA-P1-003 cerrado exclusivamente como perfil histórico revocado español, runtime desactivado y límite histórico estricto; rutas activas intactas. CARDIO-01–06 aprobadas, comparación documental preparada; formulación original de las 06:10:21 UTC pendiente de recuperación (trazabilidad, no voto). 23 decisiones dermatológicas y Clinical Minimal preservados. Recibos y pendientes: `docs/coordination/owner-decisions-20261127/`. Sin merge ni despliegue. CLINICALLY_PENDING · NOT_FROZEN_NOT_VALIDATED · NO_GO_CLINICAL_RELEASE.

Seguimiento de receptor: avance externo PR117 a `570aa11`; incorporado únicamente en las ramas aisladas de fuente/candidato. Catálogos actuales preservados, sin reaplicar PR111 ni modificar el receptor protegido. Se repite CI sobre el SHA resultante. CLINICALLY_PENDING.

26/11 · Sonar: diagnóstico exacto recuperado por rama aislada de solo lectura. Los diccionarios ES/PT/EN/ZH pasan a recursos JSON con acceso tipado y valores íntegros; etiqueta then renombrada, ordenación canónica explícita sin depender de idioma. Se conservan los FAIL y se repite CI del nuevo SHA. CLINICALLY_PENDING.

26/11 · Seguimiento de CI: corregida identidad de fuente corticoide bajo checkout Windows mediante atributo LF específico, con regresión Git real y negativo de metadatos; fuentes/dosis intactas. Se conserva el FAIL previo y se repite CI del SHA final. Antigravity: paquete y orden publicados para recogida según instrucción del propietario; dictamen pendiente.

## 26/11/2026 · Candidato aislado PR115 + PR116

Receptor leído `87a1730` con PR111 ya incorporada. Conciliación de PR115 `82278d3` y PR116 corregida `43d6201` en `codex/pr115-pr116-integrated-20261126`; sin reintroducir el delta PR111. Se conservan transporte fail-closed, errores tipados terapéuticos, procedencia T06 y controles médicos. Chromium integrado 16/16 API/UI/JSON y PDF/Word PASS; frontend 1.110 PASS, T06 Linux 9/9. QA completa/CI del SHA final en recibos; auditoría Antigravity y recepción pendientes. Entregables `CODEX_PR116_REGRESSION_RESULTS.md`, `CODEX_PR115_RECONCILIATION.md` y `CODEX_RESIDUAL_CLINICAL_CONTRACTS.json`. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin fusión ni despliegue. Cortes siguientes históricos.

## 26/11/2026 · Regresión PR116

El arnés funcional usa ahora generación y revisión terapéutica reales con contenido sintético no prescriptivo; se conservan las expectativas clínicas históricas. Notas sin tratamiento siguen exportándose con los controles existentes. Nuevas regresiones de recibo ausente/falso/obsoleto y privacidad; QA completa y conciliación PR115 se registran por SHA en los recibos de cierre. CLINICALLY_PENDING; sin fusión ni despliegue.

# 26/11/2026 · Corticoides y pauta terapéutica por versión

Candidato de implementación en `codex/corticosteroids-therapeutic-review-20261126`, desde `228cd21d75d14e1012beb7f5dfe82c2c920c4ccc`: consulta de corticoides adultos/pediatría y circuito de pauta editable, revisión roja/verde ligada a contenido y salida comprobada. Alcance, límites y evidencia: [THERAPY-20261126](clinical/qa/THERAPEUTIC_PLAN_REVIEW_20261126.md). Esta entrada no declara merge ni despliegue. Se conservan estados clínicos y aceptaciones previas.

Actualización de cierre: Bell tiene acceso focal y el asma incorpora la banda explícita de 12–17 años; sus candidatos diagnósticos remiten al módulo apropiado a la edad conocida. La revisión de dosis sigue siendo médica. Navegación real pendiente y publicación no completada.

# Supercoordinación final · candidato aislado · 26/11/2026

Receptor confirmado `228cd21d75d14e1012beb7f5dfe82c2c920c4ccc`, protegido por
C12 y sin modificar. Propuesta `review/final-closure-20261126`: composición
de PR111–114, 37 archivos fuente sin solapamientos y dos documentos centrales;
las PR fuente siguen abiertas.
Se corrigen el manejo de cuerpos HTTP200, el arnés de nota localizado,
metadatos textuales R89 mal codificados y dos literales de prueba cuyo AST
reproduce UTF-8 inválido en Protobuf de Sonar. Sin retirar controles ni cambiar
reglas/exclusiones. El fallo real del sello T06 se concilia manteniendo el
manifiesto histórico y sus19 hashes:18 destinos idénticos y una adaptación
exacta con original conservado. CI del candidato final por comprobar en su recibo.
Registro confirmado 129 GREEN/2 YELLOW/0 RED, intacto. Banco 10/30 canónicos,
20 pendientes, cero adjudicaciones; se recuperan cinco tomas físicas ya
preparadas y cinco selecciones del propietario para preparación con límites.
No repetir esas aceptaciones ni confundirlas con adjudicación clínica.
Custodia R89/R99 verificada; AHA editorial, tabla IFEM legible, derechos,
estudios R5 y G05 conservan bloqueos reales. Nueva auditoría Antigravity
rechazada por permisos antes de leer; sin dictamen. Gemini previo recuperado,
nuevo encargo no enviado por bloqueo de entrada. [Informe y fuentes](docs/coordination/final-closure-20261126/README.md).
CLINICALLY_PENDING · NOT_FROZEN_NOT_VALIDATED · NO_GO_CLINICAL_RELEASE.
No fusión en receptor protegido, despliegue o promoción. Cortes siguientes históricos.

# R5/G05 · candidato técnico aislado · 26/11/2026

Base internacional `228cd21d75d14e1012beb7f5dfe82c2c920c4ccc`; rama
`fix/r5-g05-functional-20261126`. Corregida la resolución errónea de una
respuesta HTTP 200 cuando falla su lectura JSON, por red o timeout en el
cliente de nota clínica. Tres regresiones fallan antes y pasan después.
React: 1.045 PASS y dos omitidas; suites Python de nota/HTTP y M10: 116 PASS.
Sin cambio de dosis, fórmulas, lexicón, ámbito de abstención o contratos médicos.
[Expediente y seis requisitos G05](docs/coordination/r5-g05-20261126/README.md).
CI del candidato, pruebas nativas y auditoría independiente deben acreditarse
por el SHA de entrega. PR108–110 ya integradas; no se repiten sus cambios.
R5-1, R5-2 y G05 siguen pendientes por evidencia y alcance concretos;
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Cortes siguientes históricos.

# R96 · Integración técnica comprobada · 25/11/2026

PR106 integrada en `1733faa2a63ea93a63e2edb1b8fa4a37b21a3c3a`, árbol
`1ba2630c0184b9c09b2f7d27fea546f2bb78b3dd`, sobre receptor PR108
`f67523e2838ab057b50218dde0a3eaa9709247c8`.
El [dictamen independiente MERGE_READY](https://github.com/JuanCopado/Emergency/pull/106#issuecomment-7163208626)
acredita el HEAD exacto `52881a609bdd75445781c141f3fe793515f4d005`.
Se retiró Draft y se fusionó con comprobación de ese SHA, sin modificar su rama.

Sobre el merge real: 20 pruebas de recepción PASS con Pillow 13.0.0;
Chromium/Linux PASS en 106 estados de navegación, nueve de historial pediátrico,
once controles negativos y 513 enlaces; catálogo 89 pautas / 52 grupos intacto.
No certifica Edge/Chrome nativos en Windows ni validación diagnóstica.
CI push real: [Clinical QA](https://github.com/JuanCopado/Emergency/actions/runs/45620530571)
y [Security and quality](https://github.com/JuanCopado/Emergency/actions/runs/45620530573).
El recibo final y sus conclusiones se registran en `docs/coordination/r96/`.

C12: ruleset 27994721 activo, rama protegida, seis checks obligatorios,
strict=true, bloqueo de force-push y borrado, sin bypass. Cero aprobaciones
nativas exigidas: la auditoría independiente del proyecto es una condición
separada y se satisfizo para PR106. No se cambió la configuración.
PR89 cerrada sin merge como sustituida por PR99; PR107 permanece cerrada
sin merge como antecedente. PR104/105 ya integradas por PR108: no se repitieron.

Banco: 10/30 archivos técnicos, 20 pendientes, 0/30 adjudicados; M1=8, M2=4,
M3=18. Historial S2-09 y ficha sucesora preservados. Sin cambios de dosis,
fórmulas, catálogos, algoritmos, `last_checked`, main, RC1 o producción.
YELLOW · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. R5-1, R5-2 y G05
conservan sus requisitos pendientes. Los cortes siguientes son históricos.

---

# STATE · R92 · 25/11/2026

**R92 · candidato combinado aislado PR104/PR105, sin integración en receptor.**
Base `bba8827`; historias `fa37671` y `7017c7d` conservadas mediante merges,
sin archivos solapados. Test S2187 significativo, seis negativos originales
conservados; regresiones combinadas React/navegador, 106 estados, nueve de
historial, once negativos y catálogo 89/52 intacto. Frontend local 1.044 PASS;
resultados remotos, SHA y árbol finales en el recibo de la PR candidata y
[cinco informes R92](docs/coordination/r92/R92_CODEX_CHECKLIST.md).
Auditoría independiente pendiente antes de fusionar. Sin dosis, fórmulas,
reglas clínicas, main, RC1, producción ni C12 alterados.
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Cortes siguientes históricos.

Estado global: **CLINICALLY_PENDING**. Registro: **129 GREEN / 2 YELLOW / 0 RED**, 131 módulos.

**R69 · candidato técnico sobre bba8827, tras PR103.** R55 usó `/pediatric-outpatient` y `/clinical-scores` en vez de `/pediatrics` y `/scores`; HTTP 200 + marco/h1 no acreditaban módulo. Nuevos gates de identidad/controles y negativos en CI; 97 estados, siete rechazos y 510 enlaces verificados; catálogo 89/52 intacto. Frontend 1.042 pruebas; Clinical QA inicial 1.674 (16 omitidas), repetición final en recibo de la PR. [Causa, evidencia y checklist](docs/coordination/R69_NAVIGATION_QA.md). PR102/103 fusionadas; sucesora de ficha S2-09 preparada en R68, pendiente de incorporar y sin duplicarla. Sin cambio clínico ni producción; NO_GO_CLINICAL_RELEASE. Los cortes siguientes son históricos.

**R54 · candidato aislado sobre 2032374 (PR100).** MED-DEC-R46-01/02 APPROVED_MEDICAL_OWNER (SÍ, 24/11), formulaciones R50 incorporadas; cinco salvaguardas canónicas y proyección, protocolo y 30 fichas reales sin firmar. Banco 8 M1 / 4 M2 / 18 M3, 10 archivos / 20 pendientes / 0 adjudicados. [Dosier literal R51/R54](docs/coordination/r54/README.md) con SHA y discrepancia M1 de R56 documentada. `last_checked` intacto; padre YELLOW; R5-1 abierto, R5-2 pendiente, G05 bloqueado y NO_GO_CLINICAL_RELEASE. Sin producción ni fusión. Los cortes siguientes son históricos.

**R39 · 24/11/2026 (infraestructura de CI, sin cambio clínico).** PR95, PR96 y PR97 fusionadas (laboratorio; contrato `canonical-r27-v1.2`, `?lab_locale=pt-PT` solo en laboratorio, pt-BR falla cerrado). PR98 fusionada: `real-test-coverage` con límite de 30 min y paso FFmpeg acotado a 12 min con prefetch paralelo (causa medida: descarga apt de 19 s a 12–18 min con el mismo commit). Receptor `573fd10c`, árbol `60f8c2cb`: Security and quality completo (Semgrep, Trivy, T05, T06, cobertura, Sonar) y Clinical QA en success. `a5eddf84` no tuvo CI completo (runs cancelados). Pendientes: vectores Gemini R32 (archivo no recibido), banco 5/30 con hash, C12 (BLOCKED_ADMIN) y decisiones del propietario del laboratorio. CLINICALLY_PENDING.
Validador clínico final: Dr. Juan Copado Ceballos; Farmacia consultiva, según PR35.

**R24 · 23/11 · R8-PDF y R8-ORACLE.** Rama `codex/r24-r8-p2-20261123` sobre `58fe00cf`: la categoría efectiva visible muestra PDF/Documento si `prepared.kind=pdf_document` (solo etiqueta; transporte, enrutamiento, filtro cutáneo y firma intactos) y la equivalencia de encaminamiento se comprueba con un oracle independiente congelado frente a `2116899b` (8316 casos, control de mutación). C12 sigue sin protección remota (BLOCKED, requiere administrador). Sin cambios clínicos; CLINICALLY_PENDING.

**22/11 · correcciones actuales integradas.** [PR70](https://github.com/JuanCopado/Emergency/pull/70) integra doce correcciones en `e8de202d874c6db588d3561ff13859e5ee53c96d`; [PR71](https://github.com/JuanCopado/Emergency/pull/71) añade la publicación atómica de recibos C14 en `842e4a2864f7b746659504dd8ae53faaac3e58b2`. El [checklist](docs/coordination/CURRENT_DEFECTS_CHECKLIST_20261122.md) registra **13 puntos OK** y **C12 pendiente de acceso administrativo**. Clinical QA del último candidato: 1.205 pruebas, 14 omitidas; Security and quality de push/PR: seis jobs PASS en cada ejecución, incluido T05 Windows. La evidencia UI 947/947 corresponde a PR70/e8; PR71 no cambia la interfaz. El [recibo](docs/coordination/PR70_INTEGRACION_20261122.md) conserva el fallo de arranque posterior a PR70, su corrección, las pruebas y los límites del escáner. Se mantienen decisiones clínicas, procesos en construcción y CLINICALLY_PENDING; no se acredita una instalación asistencial.

Seguimiento de PR61, 21/11. [QA de PDF nativo y Narrador](clinical/qa/PR61_NATIVE_PDF_NARRATOR_QA_20261121.md) incorpora el informe R2 y el cotejo aportado por el usuario, con sus límites literales y evidencias verificadas. CLINICALLY_PENDING.

**R4, 21/11.** El [resumen de la nota, imágenes, impresión y G05](docs/coordination/R4_INTEGRACION_20261121.md) recoge los ensayos posteriores al corte PR54 y las limitaciones clínicas pendientes.

- [PR53 · nota](https://github.com/JuanCopado/Emergency/pull/53) integrada en `fc8d5da2`. [PR51 · piel y heridas](https://github.com/JuanCopado/Emergency/pull/51) integrada en `bbd53d42`, árbol `46e7a8ceb69758be0ec3d9423f365722083c723c`.
- En `8179853e`, de árbol idéntico al merge de PR51, [9/9 checks aprobados](https://github.com/JuanCopado/Emergency/pull/51/checks). Sonar registró 87,2 % de cobertura nueva. Pasaron [853 pruebas de interfaz](https://github.com/JuanCopado/Emergency/actions/runs/44902659649) y [Clinical QA](https://github.com/JuanCopado/Emergency/actions/runs/44902659668) contabilizó 1.148 pruebas, 14 omitidas.
- [Recorrido Chromium del árbol integrado](https://github.com/JuanCopado/Emergency/actions/runs/44903275835): 12/12 comprobaciones sintéticas. En ese corte de PR51, impresión nativa y lector de pantalla estaban pendientes. La [QA posterior de PR61](clinical/qa/PR61_NATIVE_PDF_NARRATOR_QA_20261121.md) acredita un PDF nativo concreto y cinco cifras cotejadas; conserva límites de unidades/comparador y del recorrido gráfico completo. [Seguridad y calidad tras la fusión de PR51](https://github.com/JuanCopado/Emergency/actions/runs/44903396363).
- T05/T06 integrados mediante PR33; correcciones previas Sonar en PR34. Alcance: `clinical/qa/T05_T06_INTEGRATION_20261119.md`.
- PR48: accesibilidad y prototipo multimodal sintético E1; sin inferencia ciega ni validación diagnóstica.
- Gate de referencia revisado íntegramente y GREEN con la aceptación PR35 ya existente; no es autorización asistencial.
- Nota: corregidas fuentes de 18 síndromes y una referencia vasoactiva; 60 casos sin cambios fuera de procedencia.
- Nota: 60 casos conservados; negaciones, discriminantes y relaciones visibles. P1 de puntuación en notas mixtas y rendimiento clínico pendientes. Alcance: `clinical/qa/NOTE_OBSERVATIONS_20261121.md`.
- PR51/M10: normalización técnica de rasters, abstención y exclusión externa de PDF/DICOM. Alcance y controles en `clinical/qa/M10_TECHNICAL_FOLLOWUP_20261121.md`.
- Nueve fichas de imagen v1 aceptadas: «si claro que si», 20/11; GREEN de referencia con alcance y fuentes registrados.
- POCUS-MODE v1 aplicado exactamente; 12 pruebas de proyección, 4 de normalización y 2 del gate PASS; QA remota: checks del commit entregado.
- Aceptación: `clinical/qa/IMAGE_REFERENCE_OWNER_APPROVAL_20261120.md`; padres de imagen y nota YELLOW, rendimiento pendiente.
- ECG-PT v1 ya aceptado e integrado en PR47; cuatro flujos posteriores al merge PASS. Cola técnica conciliada.
- T05: revisión visual y trazabilidad FiO₂; extracción protegida solo Windows, bloqueo explícito en Linux.
- T06: R6/B1/Q4 se verificó con TLS sintético y backend Linux. G05 sigue abierto. Los proveedores públicos, las consultas libres y RAG quedan fuera del circuito verificado.
- Aplicación/launcher comunes; procesos y límites separados. Uso: `docs/LOCAL_REVIEW.md`.
- JSON estricto, protección no nulo→cero y fronteras HTTP/Host/Origin conservadas.
- SCORE-REF-20261120: 13 formularios aceptados, entrada manual o importación revisada y cálculo a petición médica.
- ARR-SELECTOR-20261120: cuatro circuitos manuales aceptados; ocho recorridos Chromium verificados en dos vistas.
- T02: once anotaciones aceptadas; escalas/fórmulas/PDF en PR41/44. Se conservan sus alcances y decisiones.
- Preservar los 46 IDs del catálogo y el alcance aceptado de los 19 contratos antes bloqueados; no restablecer bloqueos históricos ni repetir aceptación.
- `main`, RC1 y v1.43 reservados por las instrucciones de colaboración. Esto no acredita protección automática de GitHub: el 22/11/2026 la API devuelve `protected: false` para `main` y la rama internacional, sin rulesets. Sin GO_RELEASE ni exactitud prospectiva inferida de pruebas técnicas.

R4 · 21/11/2026 · Se verificó la presentación compartida de la fuente de farmacología aguda en ambos PDF. [Ensayo sintético de impresión](clinical/qa/R4_ACUTE_PRINT_MARKUP_20261121.md).

R4 · Seguimiento de formato e idioma en copia aislada. El conversor de farmacología reconoce el énfasis en prosa mixta y conserva los literales de código. La nota transmite el idioma de interfaz y localiza sus avisos automáticos. Los cálculos y estados de evidencia se conservan. Las comprobaciones del PDF nativo y de la entrega se registran en el expediente de seguimiento.

R5 · 21/11/2026 · [Consolidación técnica y límites](docs/coordination/R5_INTEGRACION_20261121.md). Estudio offline de 153 casos sin cambio clínico, corrección focal de presentación S8786 y auditorías reales Claude Code/Gemini. G05 global y QA gráfica nueva pendientes según expediente. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R6 · 21/11/2026 · [Consolidación y límites](docs/coordination/R6_INTEGRACION_20261121.md): avisos de calidad previos a interpretar, auditoría Claude Code, instrumento externo con 153 registros conservados y expedientes Gemini inactivos. [G05](docs/coordination/R6_G05_20261121.md) global BLOCKED. CLINICALLY_PENDING; 129 GREEN / 2 YELLOW / 0 RED. CI e integración final se registran por SHA en recibo separado.

R6 · 21/11/2026 · M10 N3/N2 técnico: errores del proveedor distinguidos (503/502/422) y procedencia manual tras abstención. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R6 · 21/11/2026 · M10 N4/N1b técnico: cota de segmentos JPEG/WebP y avisos categóricos de metadatos. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R7 · 21/11/2026 · M10 R5-2 técnico: normalización de codificación en el filtro de tranquilización; R5-1/R5-2 restantes en [ficha](clinical/qa/R7_M10_R5_RESIDUAL_FICHA_20261121.md), sin decisión médica aún. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R8 · 21/11/2026 · M10 R5-1 técnico de transparencia: categoría efectiva y origen visibles antes de interpretar; sin cambio de encaminamiento ni de criterios. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R8 · 21/11/2026 · M10 R5-1/R5-2: [contratos propuestos inactivos y corpus sintético](clinical/qa/R8_M10_R5_CONTRATOS_PROPUESTOS_20261121.md); decisiones DEC-CLIN-R7-03/06 pendientes. CLINICALLY_PENDING, 129 GREEN / 2 YELLOW / 0 RED.

R11 · 22/11/2026 · Nota clínica, conexión (técnico, sin cambio clínico): `postJson` distingue fallo de red y tiempo agotado (60 s; 200 s para la llamada al proveedor, por encima de su máximo de 180 s) de una respuesta del servidor, muestra mensajes localizados pt/es/en/zh sin el texto crudo del navegador, avisa de que una petición al proveedor pudo haber llegado y nunca reintenta. Un fallo de conexión no es un resultado clínico. No añade almacenamiento ni cambia la API local. Mensajes específicos para HEIC/HEIF y para fotografías por encima del límite técnico de ≈ 12,5 MP, sin reescalado automático ([medición](clinical/qa/R11_IMAGENES_HEIC_Y_GRANDES_20261122.md)). CLINICALLY_PENDING.

R10 · 22/11/2026 · M10 R5-1 Fase A (solo datos): `prepared.kind_assessment` registra categoría declarada, todas las pistas del nombre, sospechas técnicas y `modality_verification=not_verified`, dentro del token HMAC y sin llegar al proveedor; encaminamiento, confianza, salida clínica y abstenciones sin cambio (equivalencia probada). La modalidad real no se verifica (RGB, EXIF y la ausencia de DICOM no son prueba). El servidor distingue `other_image` explícito de la ausencia de categoría cuando recibe `explicit_kind`, pero la interfaz actual no envía «Outro» (`undefined`): un «Outro» elegido y el predeterminado siguen indistinguibles de extremo a extremo; cambio de interfaz posterior y separado, no incluido. Fase B, opciones 2A–2E y clasificación visual siguen pendientes de decisión médica. CLINICALLY_PENDING.

R11 · 22/11/2026 · Decisiones médicas registradas ([expediente](clinical/qa/R10_DECISION_MEDICA_FASE_A_B_20261122.md)): `DEC-CLIN-R10-FASE-A` SÍ (instrumentación técnica de R5-1 sin modificar resultados clínicos, con HMAC, equivalencia, CI y auditoría independiente) y `DEC-CLIN-R10-FASE-B` SÍ a mantenerla desactivada (solo prototipos inactivos hasta tener evidencia de falsos avisos y usabilidad). R5-1/R5-2 siguen abiertos; opciones 2A–2E, clasificación visual y regex nuevas no autorizadas. CLINICALLY_PENDING.

R10 · 22/11/2026 · PWA (técnico, sin cambio clínico): prueba `pwa:offline-check` con el service worker instalado y la conexión cortada (servidor detenido y navegador sin red) sobre las rutas locales y `/api/*`; reproduce que, sin red, una navegación a `/api/*` recibía el shell de la aplicación y lo corrige con `navigateFallbackDenylist` solo para `/api/`. Límites: Chromium en Linux; no sustituye dispositivos Android/iOS ni verifica HEIC. CLINICALLY_PENDING.

R11 · 22/11/2026 · Identidad de compilación en Windows (técnico, sin cambio clínico): `readBuildIdentity` fijaba `GIT_CONFIG_GLOBAL=os.devNull` (`\\.\nul`), que Git for Windows 2.56.1 rechaza (exit 128), y devolvía revisión desconocida en Windows; ahora usa `NUL` en Windows y mantiene el aislamiento (medido: solo se lee `.git/config`). Defecto previo, ajeno a PR74. CLINICALLY_PENDING.

R12 · 22/11/2026 · R5-2, corpus ciego independiente (DEC-CLIN-R8-06B: SÍ; ninguna regex nueva autorizada): [protocolo](clinical/qa/corpus/blind/PROTOCOL.md) y herramientas `clinical/scripts/blind_corpus_tools.py` (manifiesto de recuentos y hash, paquetes de adjudicación sin etiquetas, validación y concordancia). Aislamiento: las herramientas no acceden al sistema de archivos (solo entrada y salida estándar; prueba estructural), nada del corpus ni de las claves en el repositorio y ninguna herramienta importada por el producto o el filtro (pruebas). Tres lenguas base (es, pt, en) y cuatro estratos (es-ES, pt-PT, pt-BR, en); portugués conforme al AO90 conservando las diferencias terminológicas regionales. No se ha construido corpus ni designado adjudicadores; no cambia el filtro; R5-2 sigue abierto. CLINICALLY_PENDING.

R12 · 22/11/2026 · Contrato inactivo de Fase 1 (piel/heridas), enmienda 0.2 (DEC-CLIN-R8-03: SÍ, cinco estados): se añade `not_applicable` solo a `clinical/references/skin-wound-phase1-contract.proposed.json`, y solo con `premise_absent_confirmed=true` (ausencia confirmada de la premisa clínica del signo); las premisas de cada signo siguen pendientes de redacción médica. No conectado al producto; no modifica la salida actual, el filtro ni las abstenciones; Fase 2 bloqueada. CLINICALLY_PENDING.

R12 · 22/11/2026 · Decisiones médicas registradas ([expediente](clinical/qa/R12_DECISION_MEDICA_R8_20261122.md)): `DEC-CLIN-R8-06A` SÍ (política de seguridad en ocho capas, prototipos inactivos y pruebas sintéticas; la definición de las capas no consta en el repositorio y no se implementa), `DEC-CLIN-R8-06B` SÍ (corpus ciego R5-2 independiente; ninguna regex nueva) y `DEC-CLIN-R8-03` SÍ (cinco estados, «No aplicable» solo en el contrato inactivo; Fase 2 bloqueada). R5-1 (P1) y R5-2 siguen abiertos. CLINICALLY_PENDING.

R15 · 22/11/2026 · Contrato inactivo de Fase 1, enmienda 0.3 (DEC-CLIN-R14-02: SÍ, con precisión; [expediente](clinical/qa/R15_DECISION_MEDICA_R14_02_20261122.md)): `not_applicable` exige confirmación con procedencia verificable (`premise_confirmation_source`; un booleano aislado no vale), está prohibido para `necrotic_appearing_tissue` y en `visible_edge_separation` exige `wound_closure_history="never_closed"` (si falta: `uncertain`/`closure_history_unavailable`, sin inferir de la foto); sin texto libre. Solo `skin-wound-phase1-contract.proposed.json` y sus pruebas negativas por signo y estado; Fase 1 PROPOSED_INACTIVE, Fase 2 bloqueada, sin cambio de salida clínica. CLINICALLY_PENDING. R20 · 23/11/2026: [diccionario canónico](clinical/qa/R20_DICCIONARIO_CANONICO_PHASE1_V03.md) de los nombres reales del contrato (`clinician_entry`, `structured_clinical_record`, `closure_history_unavailable`), sin consumidores ni serializadores; pruebas de rechazo de `direct_visual_fact` y de la correspondencia del diccionario; la equivalencia con las denominaciones de Gemini sigue No verificada (informe no disponible). Sin cambio del contrato.

R13 · 22/11/2026 · R5-1, política de seguridad por modalidad en ocho capas v1.0 incorporada como especificación ([documento](clinical/qa/R13_R5_1_POLITICA_SEGURIDAD_OCHO_CAPAS_v1.md); `DEC-CLIN-R8-06A`): texto operativo reproducido por el propietario en la instrucción R13 del 22/11/2026; los expedientes Gemini R11/R12 citados no están en el repositorio (texto íntegro y fuentes No verificados aquí); sin firma física. Estado por capa: prototipo inactivo (1-4, 6), parcial (5), no implementada (7) y no realizada (8). No activa comportamiento clínico; R5-1 (P1) sigue abierto. CLINICALLY_PENDING.

R13 · 22/11/2026 · R5-1, prototipo INACTIVO de las capas 1-6 de la [política de ocho capas](clinical/qa/R13_R5_1_POLITICA_SEGURIDAD_OCHO_CAPAS_v1.md) (`DEC-CLIN-R8-06A`): entradas por modalidad (piel/ferida, ECG, Rx, POCUS, documento) sin categoría por defecto, vista previa, botón «Confirmar e enviar como X» y «Alterar modalidad», con limitación fija provisional (redacción médica pendiente). Tras `VITE_R51_PROTOTYPE=1`: apagado por defecto y ignorado por las compilaciones de producción (comprobación automática `npm run r51:flag-check`: con la variable puesta, el código del prototipo no llega al paquete de producción). «Documento» no envía categoría y conserva el circuito actual del servidor. Con la bandera apagada la interfaz y el servidor no cambian (suite completa de la aplicación y pruebas de backend); el servidor no se toca. No activa avisos de Fase B ni la capa 7; R5-1 (P1) sigue abierto. CLINICALLY_PENDING. R16 · 22/11/2026 (UTC): se incorporan los cinco textos aprobados de `DEC-CLIN-R14-01` (es/pt/en, literales, recurso determinista [`r51-limitations.approved.json`](app/src/clinical-note/r51-limitations.approved.json); [expediente](clinical/qa/R16_DECISION_MEDICA_R14_01_20261123.md)) solo en el prototipo inactivo; fail-closed a provisional; ausentes del paquete de producción (`r51:flag-check`); corregido desbordamiento horizontal móvil de la entrada de modalidad (360 px). R21: preflight del laboratorio A/B de factores humanos (`npm run hf:lab-preflight`): ambos brazos se compilan del mismo árbol en el mismo modo no productivo, solo difiere `VITE_R51_PROTOTYPE`; comprueba que el brazo A no contiene código del prototipo y el B sí, que la bandera se lee y el prototipo se monta en un único lugar y que el servidor es idéntico (SHA-256); sin estudio ni participantes. Cobertura real del preflight (R21.1): refactorizado en funciones comprobables (dependencias inyectables) con 23 pruebas de éxito y fallo (`app/scripts/hf-lab-preflight.test.ts`), sin cambiar exclusiones ni umbrales.

R14 · 22/11/2026 · R5-1, preparación INACTIVA de las capas 7 y 8 de la [política](clinical/qa/R13_R5_1_POLITICA_SEGURIDAD_OCHO_CAPAS_v1.md): contrato propuesto de abstención neutral (`clinical/references/modality-abstention-layer7.contract.proposed.json`: sin texto libre, procedencia determinista, evidencia solo de contenedor y nunca RGB, EXIF, nombre de archivo, ausencia de DICOM, estadísticas de píxeles ni salida de modelo; códigos y textos pendientes de definición médica) y [protocolo de factores humanos](clinical/qa/R14_PROTOCOLO_FACTORES_HUMANOS_R5_1.md) con herramienta de análisis (`human_factors_tools.py`: análisis principal por remuestreo de participantes, *cluster bootstrap* pareado, porque los ensayos de un profesional no son independientes; Wilson y Clopper-Pearson solo como exploración descriptiva etiquetada; seudónimos; sin acceso a archivos ni margen de aceptación). No conectado al producto, no abstiene ni cambia ningún resultado; no se ha ejecutado ningún estudio. R5-1 (P1) abierto. CLINICALLY_PENDING. R18 · 23/11/2026: factores humanos, análisis ampliado (estratificación AB/BA, ≥5.000 réplicas, nivel de ensayo y de participante separados, ceros eventos con intervalo degenerado declarado, web/móvil, periodo y aprendizaje; sin tamaño muestral ni umbral clínico; estudio NOT_EXECUTED) y corrección de la aserción de identidad (S5863) de la prueba de determinismo. R19 · 23/11/2026: `DEC-CLIN-R15-01` (SÍ, especificación inactiva; [expediente](clinical/qa/R19_DECISION_MEDICA_R15_01_20261123.md)): contrato de la capa 7 `layer7-0.2-proposed` con los cuatro disparadores cerrados T7-01 a T7-04, flujos protegidos (clásico y puente documental `kind=null`), sin envío forzado y bandera apagada; cuatro mensajes neutros literales incorporados (R20; A para T7-01/T7-02, B y D como variantes de T7-04 por causa técnica objetiva, C para T7-03); sin conexión al producto. R20 · 23/11/2026: se registra `DEC-CLIN-R19-01` (SÍ, plan de factores humanos en dos etapas; [expediente](clinical/qa/R20_DECISION_MEDICA_R19_01_20261123.md), sin firma física) y se prepara la infraestructura técnica de la Etapa 1 (manifiesto versionado de escenarios sintéticos, asignación AB/BA, exportación reproducible); sin estudio ejecutado, sin tamaño muestral ni umbrales. R20 · 23/11/2026: protocolo científico de Etapa 1 de Gemini R20 integrado por referencia ([protocolo integrado](clinical/qa/R20_PROTOCOLO_ETAPA1_INTEGRADO.md)); la herramienta añade BCa, McNemar y Clopper-Pearson exactos a nivel de participante, informe de cero eventos, ρ̂/DEFF para la planificación de la Etapa 2 y aviso de pocos clústeres (GLMM/GEE y contraste de dispositivo no implementados); sin estudio ejecutado. R21 · 23/11/2026: laboratorio aislado de la Etapa 1 ([estructura](clinical/qa/human-factors/stage1/README.md)): manifiesto con bancos disjuntos y huellas SHA-256 por estímulo, identidad de escenarios, esquema de exportación validado (`human-factors-export.schema.json`), prueba sintética de extremo a extremo con ≥5.000 réplicas y escaneo de datos personales; sin estudio ni participantes. R24 · 23/11/2026 (rama de laboratorio, sin fusionar): BCa solo con P≥20 y ≥2 participantes con y sin eventos (si no, bca_status FALLBACK_SMALL_SAMPLE_OR_DEGENERATE y percentil de clúster), banderas P<30 y P<16 (very_small_cluster_descriptive_only), partición M1/M2/M3 (M2 solo brazo B, sin contraste entre brazos), exportación versionada alt-b-0.1 con etiquetas STAGE_1_FORMATIVE_ALT_B / SIMULATED_LAB_HARNESS_ONLY / NOT_EXECUTED_PROTOCOL_ONLY, banco de 30 estímulos (5 generados con SHA-256 sobre bytes, 25 PENDING_STIMULUS_GENERATION; sin congelar ni adjudicar), interfaz de laboratorio E1/E2 sin botón de forzar envío y dry-run técnico sin personas; GLMM, GEE de muestra pequeña e interacción dispositivo×brazo siguen NOT_IMPLEMENTED. Sin cambio de producto, servidor, dosis ni reglas; pendiente auditoría independiente.
