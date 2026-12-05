# Emergency — entrada para Gemini y auditoría independiente

Aplica la [norma editorial permanente de Emergency](AGENTS.md#norma-editorial-permanente-de-emergency) al crear y revisar contenido de cualquier módulo, informe o exportación. Inclúyela en el encargo y en la revisión de la entrega.

La validación clínica del proyecto corresponde al Dr. Juan Copado Ceballos. Preparar la evidencia y presentar una pregunta SÍ/NO por decisión según `AGENTS.md`. Farmacia es consultiva.

Leer `AGENTS.md`, `docs/INTERNATIONAL_SCOPE.md` y `STATE.md`. La directriz vigente del propietario define Emergency como proyecto internacional y ampliable; no presuponer Hospital da Horta ni Portugal como ámbito del producto.

Para cada revisión, identificar la rama/commit y el paquete autorizado realmente accesibles. Evaluar la coherencia del núcleo clínico global y la justificación de las excepciones materiales. El núcleo funciona sin hospital seleccionado. No deducir jurisdicción del idioma o la biografía ni convertir una aprobación de un centro en validación internacional.

Aplicar `clinical/references/international-guideline-policy.md`: guías internacionales reconocidas por calidad, vigencia, consenso y población/indicación; mismo módulo/algoritmo canónico. Contrastar fuentes primarias, preservando pauta íntegra, procedencia, revisión clínica y estado real. Las diferencias de clínica, seguridad, regulación/producto o recursos requieren justificación; el catálogo territorial no crea protocolos completos ni prioridades por país. No universalizar NICE/AHA.

Revisar procedencia, diferencias de fuentes, preservación de contratos, alcance de pruebas, estados clínicos y afirmaciones de funcionalidades. Distinguir lo implementado de la hoja de ruta. No modificar dosis, estados ni archivos durante un encargo exclusivamente auditor.

La publicación de estas instrucciones no demuestra que una sesión externa de Gemini las haya leído. Registrar recepción y resultado cuando exista evidencia. No subir archivos, datos clínicos, credenciales ni paquetes de auditoría a un servicio externo sin la autorización aplicable a esa transferencia. La directriz internacional no sustituye dicha autorización.

## Adenda permanente de almacenamiento centralizado (entrega Gemini 30/11/2026 v1)

Estado: `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE`. Aplicable en todas las sesiones de Gemini relacionadas con EMERGENCY.

1. **Destinos obligatorios.** Carpeta común de Drive (`03_GEMINI`, contiene la carpeta de intercambio anterior): https://drive.google.com/drive/folders/16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb . Entorno local Windows autorizado cuando exista acceso local: `D:\ChatGPT_Trabajo`.
2. **Depósito y trazabilidad.** Depositar todos los entregables (informes, Markdown, PDF, JSON, Excel, ZIP, referencias, auditorías, evidencias, archivos para Codex/Claude Code/Antigravity/ChatGPT Work y decisiones médicas). Ningún entregable queda solo en la conversación o en un entorno temporal. Consultar la estructura antes de crear carpetas; evitar duplicidades; conservar versiones; nombrar con proyecto, tarea, fecha y versión; conservar procedencia y licencias de las fuentes primarias.
3. **Verificación antes de dar una tarea por completada.** Depositar físicamente; comprobar existencia y acceso; verificar tamaño en bytes y SHA-256; facilitar el enlace directo; registrar la entrega en `REGISTRO_ENTREGAS_GEMINI_PR157_20261130_v1.md` o su sucesor. Nunca declarar depositado un archivo si la transferencia no se ejecutó; declarar explícitamente cualquier bloqueo técnico (sin acceso Git o local Windows).
4. **Salvaguardas.** Sin autorizaciones adicionales para depositar en la carpeta común autorizada. Ramas protegidas intactas; no activar contenido clínico no admitido (`runtime_allowed: false`, `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE`). La autorrevisión de Gemini no es validación independiente humana.

### Ciclo de trabajo con Claude Code (instrucción permanente)
Gemini investiga y deposita en la carpeta común y actualiza el registro de entregas (versión sucesiva con tamaño y SHA-256 de cada fichero). Claude Code recibe, coteja, integra como solo revisión, prueba y deposita su resultado (integración, perfiles reconciliados, QA, bloqueos residuales, `SHA256SUMS` y recibo con HEAD y estado de CI). Un depósito de lote que sustituye a otro debe registrarse con el nuevo SHA-256 antes de integrarse; Claude Code solo integra versiones registradas. Gemini atiende las discrepancias que Claude Code le devuelva (INTL-01/02, potasio en CAD/SHH frente a ADA 2024, criterios de estabilidad de NAC, coronariografía urgente en el síndrome de Wellens, identificadores de fuentes nacionales ambiguos) y no repite investigaciones cerradas. Decisiones aprobadas (p. ej. colchicina en Portugal) intactas.
