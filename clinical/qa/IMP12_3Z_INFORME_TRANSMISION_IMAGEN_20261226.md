# Informe y transmisión electrónica de imágenes · lote 3Z, primera tanda · 26/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulo: `ct-mri-screenshot`. Decisiones de alcance 3Z-D1 (SÍ), D2 (NO) y D3 (SÍ) del propietario (25/12/2026, #209/8081125817) y sí a esta PR en borrador (26/12/2026, 12:41, Bogotá, #209/8099725598). **+3 líneas; ninguna línea existente cambia; no hay dosis.** Borrador: no es validación clínica.

## Qué se añade

| Línea | Contenido | Por qué |
|---|---|---|
| 3Z-RP01 | RCR, 3.ª ed., 2025: el contenido generado por IA se identifica como tal y lo revisa, verifica y aprueba un autor humano con nombre; un formato estructurado no debe aparentar un escrutinio que no hubo; quien informa valora la calidad de la imagen | El canon ya lo aplicaba por regla interna, sin fuente externa |
| 3Z-RP02 | RCR, 3.ª ed., 2025: una lectura completa revisa todas las imágenes adquiridas y documenta limitaciones, incertidumbre y recomendaciones concretas | Una captura o serie parcial no puede cumplirlo; respalda R54 |
| 3Z-AC01 | ACR–AAPM–SIIM, revisión 2022 y enmienda 2023: la compresión con pérdida solo vale si la calidad basta para la tarea; debe constar la compresión, el recorte, el procesado y la orientación | En una captura no se puede comprobar; respalda los límites de lateralidad, unidades Hounsfield y medidas |

## Lo que las fuentes no dicen, y así consta en el texto

- Ninguna mide ni avala la exactitud de un modelo. El RCR es una norma de informe profesional del Reino Unido; el ACR, una norma técnica de sistemas de imagen de EE. UU.
- Las páginas leídas del ACR no dicen que una captura de pantalla o una captura secundaria de TC o RM sirva para diagnóstico. «Secondary capture» solo aparece para tomosíntesis de mama.
- El ACR no fija una cantidad general de compresión aceptable.
- No se copian las cifras de la estación de lectura del ACR (iluminancia, distancia, luminancia ambiental, revisión de píxeles) ni el retraso de ejemplo del RCR: quedan fuera del alcance del módulo.

## Ubicación: cambio respecto al texto propuesto

El texto propuesto situaba RP01 y RP02 en `clinical-image-interpretation` (`clinical/modules/clinical-images.md`). Ese archivo es la única fuente canónica admitida en el laboratorio RAG y está fijado por versión y huella exactas (`rag/content-laboratory.json`, `clinical/scripts/rag_canonical_workflow.py`, `rag/CANONICAL_WORKFLOW.md`): cualquier edición exige reautorizar la fuente, que es un contrato y no se ha tocado. Las tres líneas van en `ct-mri-screenshot`, el otro módulo del lote. `clinical-images.md` queda byte a byte igual, y una prueba lo fija.

Único cambio de texto: en la nota entre corchetes de RP02, «see R54 above» pasa a «see the first line of this section (R54)», porque R54 es la primera línea de `ct-mri-screenshot`.

Consecuencia: RP01 y RP02 solo se cargan con TC y RM, no con las demás modalidades de imagen. **Pendiente de confirmación del propietario.**

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control |
|---|---|---|---|
| `IMP12_233_RCR.pdf` | 5, 6, 8, 9 | 13 de 13 | 6 de 6 |
| `IMP12_234_ACR.pdf` | 6, 7, 10 | 16 de 16 | 6 de 6 |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son datos alterados a propósito que debía copiar tal como estaban. Resultado en #209/8099000531.

**Lectura única (Claude), a comprobar por el auditor:** el resto del RCR, leído solo como texto; la edición del ACR, tomada del texto de la p. 22; «with its approximate ratio» es un resumen mío de la frase del ACR sobre la razón de compresión.

Las notas entre corchetes son de Claude, no de las fuentes, y van rotuladas «not printed».

## Límites

- Sin traducciones: las tres líneas solo están en inglés.
- Registro de evidencia sin cambios: la fuente primaria de `ct-mri-screenshot` sigue siendo la misma y RCR y ACR no se han dado de alta en `evidence-sources.json`.
- Licencias: no consta permiso de RCR ni de ACR para incorporar su texto a software. A revisar antes de distribuir.
- Segunda tanda del lote (las demás fuentes del dictamen 3Z): no empezada.

## Auditoría

Pendiente. La hará un agente que no haya leído las fuentes en esta tanda (ni Claude ni Antigravity). Sin fusión hasta auditoría y nuevo sí del propietario.
