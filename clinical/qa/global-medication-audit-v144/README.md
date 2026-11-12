# Emergency v1.44 — evidencia de auditoría global

Fecha de auditoría: **18/10/2026**, Atlantic/Azores. HEAD auditado: `42b7d2bbc4acaa19c5072ad9a5fccbbaa19de95d`. Estado: **CLINICALLY_PENDING**.

Este directorio contiene documentación y herramientas de auditoría; no es un catálogo ejecutable ni autoriza tratamientos. No se ha cambiado lógica clínica.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `counts.json` | Recuentos con denominadores explícitos; el total global de regímenes atómicos queda no determinable. |
| `source-manifest.json`, `source-coverage.json` | Los 812 archivos versionados del HEAD, hashes, clasificación, lectura y exclusiones. |
| `entity-inventory.json` y CSV | Sustancias/entidades, sinónimos, familias, registros, productos, preparación, implementación y fuentes. |
| `combinations.json` | Siete combinaciones fijas explícitas; no combinaciones terapéuticas inventadas. |
| `regimens.json` y CSV | 222 registros fuente con todos los campos, datos originales y matriz de integración. No son 222 regímenes clínicos únicos conciliados. |
| `regimen-duplicates.json` | IDs repetidos y candidatos semánticos que impiden sumar catálogos. No agota posibles equivalencias narrativas. |
| `narrative-statements.json` | 364 declaraciones candidatas con texto íntegro y archivo/línea. Incluye contextos, ejemplos y sujetos no explícitos; no se infiere una pauta nueva. |
| `products.json` y CSV | Descriptores y perfiles de producto; diferencias de contenido de envase se preservan. No equivalen a stock hospitalario. |
| `preparations.json` y CSV | Referencias de preparación: cantidad, diluyente, volumen añadido/final, concentración, compatibilidad/estabilidad y lagunas. |
| `narrative-product-preparation-candidates.json` | 102 declaraciones pendientes de separación semántica; no se cuentan como 102 recetas. |
| `calculator-manifest.json` | Definición y lista de 16 archivos con cálculo farmacológico/fluidos/transfusión; cinco fórmulas genéricas están dentro de un motor. |
| `probes.json`, `probes-ts.json` | Peticiones y respuestas de sondas sintéticas, incluidos defectos reproducidos. NaN/Infinity se serializan como cadenas para no producir JSON inválido. |
| `verification.json`, `integrity-verification.json` | QA focal, incidencias de entorno, evidencia previa reutilizada y controles de integridad. |
| `findings.json`, `review-queue.json`, `lots.json` | Severidades, revisión profesional y lotes A–F. |
| `baseline.json` | Rama, HEAD, refs protegidas, registro de evidencia y comparación con fuentes anteriores. |
| `external-source-access.json` | Procedencia del dossier previo y límite de verificación externa actual. |
| `aliases.txt`, `unmatched-terms*.json` | Diccionario utilizado y términos residuales para revisar el alcance de la extracción. No constituyen una ontología farmacéutica aprobada. |
| `reproduce/` | Código de auditoría archivado. No se importa desde la aplicación ni desde los motores clínicos. |

## Alcance y exclusiones

Se leyó y clasificó todo el árbol **versionado**. No se suman dependencias, `.qa-tmp`, entornos virtuales, `graphify-out`, fuentes tipográficas, iconos, capturas, resultados exportados ficticios ni espejos generados. Las herramientas pueden leer fixtures e informes como evidencia sin convertirlos en nuevos medicamentos. El registro exacto de cada exclusión está en `source-coverage.json`.

Los 65 archivos binarios se inventariaron por hash y ruta; no se efectuó interpretación visual/OCR de ellos. Los archivos de texto se inspeccionaron computacionalmente y las fuentes/código relacionados con hallazgos se revisaron en detalle. **Un barrido léxico no prueba exhaustividad semántica:** medicamentos genéricos, mezclas, alternativas narrativas y equivalencias entre pautas requieren conciliación explícita. Las cifras no determinables no se sustituyen por estimaciones.

Las 252 sustancias son **nombres normalizados documentados**, incluyendo menciones de interacción, contraindicación o toxicología; no se afirma que sean 252 tratamientos implementados ni 252 productos comercializados. Las 18 entidades complejas/genéricas se separan y no se descomponen en ingredientes supuestos. Las sustancias tóxicas o clases sin un medicamento/regimen identificado no se convierten en tratamientos. Los fármacos citados sólo como exposición no implican indicación terapéutica.

No hay nueva revisión humana nominal y fechada ni protocolo local aprobado. El estado clínico no se modifica. La revisión regulatoria previa conserva sus fechas: no se afirma haber revalidado todas las fuentes externas hoy.

## Reproducción

Los JSON/CSV proporcionan los datos suficientes para recomputar las estadísticas sin ejecutar tratamientos ni alterar la aplicación. Desde la raíz del repositorio:

```powershell
C:\Python314\python.exe clinical/qa/global-medication-audit-v144/reproduce/verify_audit.py
```

La extracción original se ejecutó en `.qa-tmp/global-medication-audit/` en este orden: `explore.py`, `discover.py`, `probes.py`, `probes-ts.cjs`, `build_audit.py`. Para repetirla, copiar primero las herramientas y `aliases.txt` a un directorio separado dentro del workspace; no sobrescribir una auditoría previa sin reconciliarla. `build_audit.py` comprueba la rama y el HEAD auditados, pero genera los cinco informes y JSON de salida: no debe ejecutarse sobre otro estado como si fuera la misma auditoría.

Las sondas Python necesitan los módulos clínicos locales. Las TypeScript utilizan el `esbuild` ya instalado en `app/node_modules`. Ninguna descarga ni instalación es necesaria para reproducir los recuentos.

Las suites focales existentes y su reintento se detallan en `verification.json`. La evidencia de navegador reutilizada es del **17/10/2026**; las sondas y las suites focales son del **18/10/2026**. QA técnico no es validación clínica prospectiva.

## Continuidad

Sólo se antepone una nota de auditoría a `clinical/CURRENT_STATE.md` y `clinical/CHANGELOG.md`; sus contenidos históricos se preservan. No hay nuevos módulos, por lo que no se cambian sus IDs ni su índice. El registro de evidencia se conserva byte a byte, sin promoción YELLOW/GREEN. La cola profesional sigue abierta y los 19 contratos bloqueados conservan sus gates.
