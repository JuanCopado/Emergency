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

Consecuencia: RP01 y RP02 solo se cargan con TC y RM, no con las demás modalidades de imagen. **Confirmado por el propietario el 26/12/2026, 13:56 (#209/8100772711).**

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control |
|---|---|---|---|
| `IMP12_233_RCR.pdf` | 5, 6, 8, 9 | 13 de 13 | 6 de 6 |
| `IMP12_234_ACR.pdf` | 6, 7, 10 | 16 de 16 | 6 de 6 |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son datos alterados a propósito que debía copiar tal como estaban. Resultado en #209/8099000531.

**Lectura única (Claude):** el resto del RCR, leído solo como texto; la edición del ACR, tomada del texto de la p. 22.

Las notas entre corchetes son de Claude, no de las fuentes, y van rotuladas «not printed».

## Límites

- Sin traducciones: las tres líneas solo están en inglés.
- Registro de evidencia sin cambios: la fuente primaria de `ct-mri-screenshot` sigue siendo la misma y RCR y ACR no se han dado de alta en `evidence-sources.json`.
- Licencias: no consta permiso de RCR ni de ACR para incorporar su texto a software. A revisar antes de distribuir.
- Segunda tanda del lote (las demás fuentes del dictamen 3Z): no empezada.

## Auditoría

Codex CLI 0.171.0, solo lectura, 26/12/2026, sobre `4584a440` y las imágenes de página. Detectó los 6 errores puestos a propósito en la copia de control. **Resultado: FAVORABLE CON OBSERVACIONES.** Sin dosis; ninguna cifra, cargo ni plazo sin respaldo. Cinco correcciones de matiz y contexto, aplicadas con el sí del propietario (#209/8100772711) tras comprobarlas Claude en imagen:

| N.º | Línea | Corrección |
|---|---|---|
| C1 | 3Z-RP01 | Se reconoce también «the need for» repetir el estudio o incluir salvedades (RCR p. 5) |
| C2 | 3Z-RP02 | «can prevent», no «prevents» (RCR p. 8) |
| C3 | 3Z-AC01 | «may be used», y «with no reduction in clinical diagnostic performance» (ACR p. 6) |
| C4 | 3Z-RP02 | La imagen previa no disponible es la de una modalidad o región fuera del ámbito de práctica de quien informa, que debe pasar a un radiólogo (RCR p. 8) |
| C5 | 3Z-AC01 | La razón aproximada de compresión la exige la FDA (ACR p. 7); la p. 10 pide indicar compresión, procesado o recorte |

Sin cambio: edición y paginación no comprobables con solo esas páginas; las notas entre corchetes son categóricas y siguen rotuladas «not printed».

Reauditoría de C1 a C5 (Codex, `61a8ed82`): control 5 de 5; **FAVORABLE CON OBSERVACIONES**, con las cinco conformes. Tres observaciones nuevas, aplicadas con el sí del propietario (#209/8101540567):

| N.º | Línea | Corrección |
|---|---|---|
| O1 | 3Z-RP02 | Se añade «and, if so, recommend further tests or actions» (RCR p. 9, comprobado en imagen) |
| O2 | 3Z-RP02, nota | «usually does not contain… unless it is shown to», en vez de la afirmación categórica |
| O3 | 3Z-AC01, nota | «unless such a record is supplied, these conditions cannot be checked» |

Tercera pasada (Codex, `5e99772e`): control 4 de 4; **FAVORABLE CON OBSERVACIONES**. Todas las frases atribuidas a las fuentes, incluida O1, figuran como coincidentes; ninguna discrepancia.

Límites conocidos que no cambian, señalados por el auditor:
- Edición y paginación no comprobables con solo esas páginas.
- El ACR dice «razón aproximada y/o factor de calidad», «compression ratio» e «imagen y/o superposición»; la línea lo abrevia.
- La p. 7 del ACR añade que la FDA no permite compresión irreversible en mamografía digital para conservación, transmisión o interpretación final. No se copia: la mamografía queda fuera de `ct-mri-screenshot`.
- «R54» es un identificador interno del proyecto, no de las fuentes.
- Las notas entre corchetes son inferencias de Claude sobre capturas y sobre el módulo, rotuladas «not printed».

## Reescritura de 3Z-AC01 con palabras propias (26/12/2026)

El ACR no autoriza la reproducción ni la modificación de sus parámetros de práctica y normas técnicas por entidades que no presten servicios de radiología (aviso impreso en sus documentos y en su web). Por decisión del propietario (19:05, Bogotá, #209/8107053326), 3Z-AC01 pasa a ser un resumen con palabras propias, con la fuente citada y sin cambiar ningún dato. La nota entre corchetes no cambia.

Reauditoría (Codex, `fe305f55`, imágenes de ACR pp. 6, 7 y 10): control 4 de 4 y la frase literal; **FAVORABLE CON OBSERVACIONES**. Tres ajustes aplicados después, sin nueva pasada: se recupera la razón de compresión en la indicación de la p. 10, y se reformulan dos frases aún próximas al original (rotación y mediciones).

Pasada final (Codex, `8875c27d`, mismas imágenes): control 4 de 4 y la frase literal; **FAVORABLE CON OBSERVACIONES**, con una discrepancia de alcance: «distances» era más estrecho que las mediciones lineales de la p. 10 y faltaban «calcular y mostrar» y los valores propios de la modalidad. Corregido, y añadido «(and/or quality factor)» al aviso de la FDA (p. 7). Reauditoría (`1a88e766`): control 4 de 4 y la frase literal; **FAVORABLE CON OBSERVACIONES**, las seis frases sustentadas; dos seguían próximas al original (orientación y mediciones) y faltaba el nombre o tipo del esquema de compresión (p. 7, comprobado en la imagen). Las dos frases se funden en una, se recupera «determinations» y se añade el esquema. Reauditoría (`e386a5de`): control 4 de 4 y la frase literal; **FAVORABLE CON OBSERVACIONES**; la frase de mediciones, fiel pero próxima al original, se mantiene por decisión del propietario («Todas si», 26/12). Por la misma decisión se añade una nota no impresa: la restricción de la FDA sobre la mamografía digital (p. 7) no se trata en esta sección.

3Z-RP01 y 3Z-RP02 (RCR) no se tocan en este cambio. El PDF del RCR lleva «© The Royal College of Radiologists» y dice que el material se produce para uso interno de las especialidades en el Reino Unido; no imprime una licencia de reproducción. Decisión pendiente del propietario.

## Reescritura de 3Z-RP01 y 3Z-RP02 con palabras propias (26/12/2026)

El PDF del RCR lleva «© The Royal College of Radiologists» y no imprime licencia de reproducción. Por decisión del propietario (19:20, Bogotá, #209/8107349478), las dos líneas pasan a ser un resumen con palabras propias, con la fuente citada y sin cambiar ningún dato. Las notas entre corchetes no cambian.

Reauditoría (Codex, `5aa24059`, imágenes de RCR pp. 5, 6, 8 y 9): control 5 de 5 y la frase literal; **FAVORABLE CON OBSERVACIONES**. Dos ajustes aplicados después, sin nueva pasada: «a named human author» y la primera frase de RP02, reformulada por proximidad al original.
