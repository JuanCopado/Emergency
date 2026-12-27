# Parámetros de práctica del ACR para radiografía de extremidades y de tórax · lote 4A, primera tanda · 26/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `musculoskeletal-xray` y `chest-xray`. Decisiones de alcance 4A-D1 (SÍ), D2 (NO) y D3 (SÍ) del propietario (25/12/2026, #209/8081125817) y sí a esta PR en borrador (26/12/2026, 17:51, Bogotá, #209/8105440004). **+2 líneas; ninguna línea existente cambia; no hay dosis ni factores técnicos.** Borrador: no es validación clínica.

**Las dos líneas son un resumen con palabras propias, no una reproducción.** El ACR no autoriza la reproducción ni la modificación de sus parámetros de práctica por entidades que no presten servicios de radiología (aviso impreso en sus documentos y en su web). Por decisión del propietario (26/12/2026, 19:05, #209/8107053326) se reescribieron sin copiar la Tabla 1 ni las frases del ACR, citando la fuente y sin cambiar ningún dato clínico. La primera redacción, casi literal, no llegó a fusionarse.

## Qué se añade

| Línea | Contenido | Por qué |
|---|---|---|
| 4A-EX01 | ACR–SPR–SSR, extremidades: proyecciones mínimas de rutina por región, radiografía en carga, oblicua de tibia ante fractura del niño pequeño y comparativas contralaterales en niños | El canon pedía declarar las proyecciones aportadas, pero no tenía la lista mínima; ahora se puede decir cuáles faltan |
| 4A-CX01 | ACR–SPR–STR, tórax: examen estándar, proyección única, cobertura de la placa, decúbitos y espiración en el neumotórax, y placas de rutina que no proceden | Complementa el aviso que ya existía sobre el neumotórax oculto en AP o supino |

## Lo que las fuentes no dicen, y así consta en el texto

- Son parámetros de adquisición e indicación: ninguna cifra de sensibilidad o exactitud, ni de la radiografía ni de software.
- El ACR reconoce que las proyecciones mínimas descansan a menudo en opinión experta y que la lista no es un dictado absoluto.
- No se copian los factores técnicos (tiempo de exposición, kilovoltaje, dosis de entrada, rejilla): son del servicio de imagen.
- No se copian las filas de escápula, articulación acromioclavicular, pelvis, rótula y edad ósea de la Tabla 1.

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control | SHA-256 (inicio) |
|---|---|---|---|---|
| `IMP12_250_ACR.pdf` | 2, 3 | 15 de 15 | 6 de 6 | `ca58118887af62a9` |
| `IMP12_251_ACR.pdf` | 2, 3 | 15 de 15 | 6 de 6 | `477328cce5c2dc83` |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son datos alterados a propósito que debía copiar tal como estaban. Resultado en #209/8104210531.

**A comprobar por el auditor:** cada frase frente a las páginas; que el agrupamiento de regiones de la Tabla 1 no cambie ninguna fila. Las notas entre corchetes son de Claude, rotuladas «not printed».

## Límites

- Páginas 1 y 4 a 8 de cada parámetro, sin leer. Año de revisión y título completo, no leídos en imagen; la cabecera lo declara.
- Sin líneas pediátricas separadas: solo lo que el ACR imprime sobre niños en esas páginas.
- NICE NG38 y el manual del OIEA: otra tanda.
- Sin traducciones. Registro de evidencia sin cambios.
- Derechos: el resumen con palabras propias reduce el riesgo, pero no es un dictamen jurídico; no se ha pedido permiso al ACR.

## Auditoría

Codex CLI, solo lectura, 26/12/2026, sobre `31a6bbbd` y las cuatro imágenes de página. Detectó los 6 errores puestos a propósito en la copia de control. **Resultado: FAVORABLE CON OBSERVACIONES.** Las 16 regiones copiadas de la Tabla 1 coinciden fila por fila; 4A-CX01, todas las frases coincidentes. Sin dosis. Dos correcciones, comprobadas por Claude en imagen y aplicadas sin nueva pasada de auditoría:

| N.º | Línea | Corrección |
|---|---|---|
| C1 | 4A-EX01 | La frase sobre comparativas contralaterales recupera sus condiciones: «when imaging a symptomatic bone or joint» y «to verify or exclude pathology after initial review of the symptomatic extremity» |
| C2 | 4A-EX01, cabecera | «in many instances expert opinion», en vez de «largely» |

Límites señalados por el auditor que no cambian: título, año y paginación no comprobables con solo esas páginas; el ACR atribuye la modificación del examen de tórax al médico o al técnico cualificado, y la línea no lo dice; las notas son de Claude y van rotuladas.

**Reescritura con palabras propias (tras la auditoría anterior):** el texto auditado arriba ya no es el de la rama; las tres reauditorías siguientes son sobre el texto reescrito. Reauditoría del texto reescrito (Codex, `5c814344`): control superado (5 de 6 errores de dato y la frase literal puesta a propósito); literalidad, sin frases reproducidas. **Resultado: DESFAVORABLE**, por defectos introducidos al reescribir, corregidos después:

| N.º | Línea | Corrección |
|---|---|---|
| R1, alta | 4A-CX01 | La placa preoperatoria que no procede es la de rutina; se dice así y se añade cuándo sí la contempla el ACR |
| R2, media | 4A-EX01 | Se recuperan AP y PA en cada región; «frontal» perdía la distinción |
| R3, media | 4A-CX01 | «should show», no «is complete only if» |
| R4, baja | 4A-EX01 | «of the pelvis», sin «whole» |

Segunda reauditoría (Codex, `1693a8a2`): control 5 de 5 y la frase literal; **FAVORABLE CON OBSERVACIONES**; los juegos de proyecciones coinciden con la tabla. Seis ajustes aplicados después: dispositivos «que no se han movido» (no «cambiado»); dos pasajes aún próximos al original, reformulados; «poca o ninguna evidencia»; «cadera afectada»; probabilidad «significativa» y morbimortalidad perioperatoria en el preoperatorio; «should not take the place» en vez de «does not accept».

Tercera reauditoría (Codex, `13fa9278`): control 5 de 5 y la frase literal; **FAVORABLE CON OBSERVACIONES**; las series coinciden región por región con la tabla y ninguna frase reproduce la fuente. Dos ajustes aplicados después, sin nueva pasada: la lateral con haz horizontal es «tras un traumatismo de rodilla» (no «rodilla lesionada») y las placas en carga, «cuando sea factible».

Sin fusión hasta nuevo sí expreso del propietario.
