# Informe M10 · skin-wound-image · 20/11/2026

PR en borrador: [JuanCopado/Emergency#51](https://github.com/JuanCopado/Emergency/pull/51) → `codex/v144-international-scope-20261116`. Rama `claude/m10-image-validation-20261120`, commit `c040a17`, base `21defd4` (árbol `d4b2eba`). Checks al último control: 2 OK, 5 pendientes, 0 fallidos; mergeable. **M10 sigue YELLOW; proyecto CLINICALLY_PENDING.** Sin cambios clínicos.

## HECHO
- Módulo real: texto de 4 viñetas + subida de la nota clínica + proveedor externo opcional sin configurar. No hay modelo propio; no se afirma sensibilidad ni exactitud.
- Investigación: 7 fuentes verificadas en PubMed (solo resúmenes): Freeman BMJ 2020, Cochrane 2018, Daneshjou 2022, Benčević 2024, Tschandl 2020, IDSA 2014, STARD-AI.
- 8 defectos técnicos corregidos:
  1. `skin_wound` inalcanzable en API y UI.
  2. Sin validación de contenido (PNG falso, ejecutable renombrado).
  3. EXIF/GPS/XMP/comentarios viajaban al proveedor.
  4. Sin revisión de identificadores incrustados en fotos de piel.
  5. Abstención tratada como error.
  6. Salida sin guarda contra falsa tranquilidad.
  7. Sin puerta de calidad previa al proveedor.
  8. MIME del cliente sin validar.
  La UI ahora muestra abstención y alertas.
- 48 pruebas sintéticas: 48/48 OK; 39 fallan contra el código base.
- Regresión: 1115 pruebas `clinical`, mismo conjunto de 49 fallos preexistentes (entorno Windows); app: tsc limpio, vitest 847/847, eslint limpio.
- Entregables en `clinical/qa/`: `M10_AUDITORIA_INDEPENDIENTE.md`, `M10_MATRIZ_RIESGOS.md`, `M10_PROTOCOLO_VALIDACION_CLINICA.md`, `M10_RESULTADOS_PRUEBAS.json`. Sin `M10_DECISION_MEDICA.md` (no hay decisión clínica nueva con fuente suficiente).

## FALLO
- F01–F08 reproducidos y corregidos.
- Abiertos: DICOM/PDF sin inspección ni limpieza de metadatos; sin detección de desenfoque, exposición, escala ni imágenes uniformes JPEG/WebP; regex de rutas de la UI floja; esquema de salida `image-output-schema.json` no impuesto en código.

## PENDIENTE
- Sin cohorte, denominadores ni métricas diagnósticas. Protocolo sin ejecutar y sin umbrales firmados.
- Sin proveedor real, sin navegador real ni lector de pantalla, sin resistencia medida a inyección visual.
- `STATE.md` y `CHANGELOG` sin tocar, para no chocar con PR49.
- Decisiones de producto reversibles incluidas: confianza del proveedor oculta, limitaciones fijas copiadas del módulo, abstención por resolución <64 px o PNG uniforme.

## SIGUIENTE (hacia GREEN)
1. Definir uso previsto y clasificación regulatoria del proveedor; que acepte el contrato `abstain`.
2. Resolver DICOM/PDF y calidad fotográfica, o excluirlos del estudio.
3. Firmar umbrales del protocolo, reunir imágenes autorizadas y desidentificadas con referencia ciega, y ejecutarlo.
