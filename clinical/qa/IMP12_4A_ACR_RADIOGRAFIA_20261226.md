# Parámetros de práctica del ACR para radiografía de extremidades y de tórax · lote 4A, primera tanda · 26/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `musculoskeletal-xray` y `chest-xray`. Decisiones de alcance 4A-D1 (SÍ), D2 (NO) y D3 (SÍ) del propietario (25/12/2026, #209/8081125817) y sí a esta PR en borrador (26/12/2026, 17:51, Bogotá, #209/8105440004). **+2 líneas; ninguna línea existente cambia; no hay dosis ni factores técnicos.** Borrador: no es validación clínica.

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
- Sin traducciones. Registro de evidencia sin cambios. Licencia del ACR para software, sin aclarar.

## Auditoría

Pendiente. La hará un agente que no haya leído las fuentes en esta tanda. Sin fusión hasta auditoría y sí expreso del propietario.
