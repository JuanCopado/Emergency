# CLAUDE — OCR local e inteligencia documental · resultado

Rama aislada `claude/ocr-inteligencia-documental` sobre PR180 `90a4899d480c5b9f9c98a32aa3cf383e3887d295`. No se tocan main, PR163 ni los HEAD auditados.
Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Datos 100 % sintéticos. Esto es una comprobación técnica, no una validación clínica.

## 1. Qué se entrega

| Pieza | Estado |
|---|---|
| `app/src/clinical-note/ocr/agreement.ts`: regla de acuerdo de dos motores (Tesseract autoridad de etiquetas, RapidOCR contraparte) | Implementado y medido |
| `ocr/review.ts`: confirmación médica por campo (pendiente, confirmado, editado, rechazado); el campo ilegible solo entra tecleado por el médico | Implementado, con tests |
| `ocr/backend.ts` + `ocr/sidecar/ocr_engines.py`: ejecución local (PDF escaneado e imágenes), sin transmisión externa | Implementado; probado vía sidecar Node/Python |
| `ocr/support.ts`: declaración de fiabilidad por idioma y cuatro ejes independientes | Implementado |
| Motor de notas: cronología de diagnósticos (S02), valor `ILEGIBLE` explícito, INR/pH sin unidad | Implementado |
| `integration/semanticRegistry.ts`: proveedores semánticos intercambiables por selección de líneas | Implementado; ningún modelo registrado ni adoptado |
| Batería de aceptación `ocr/acceptance.test.ts` | 8 casos, 0 errores críticos |

**No implementado (No verificado):** integración en la interfaz de la nota (pantalla de revisión por campo, enlace a la imagen) y motores OCR en el navegador (WASM). El OCR funciona hoy solo por el sidecar local. La demo visual es una página estática con la lectura real de S09.

## 2. Regla de aceptación aplicada

Un par valor+unidad se propone solo si ambos motores dan exactamente el mismo valor y unidad, con el mismo analito (ancla de hasta 4 palabras previas), bajo el mismo encabezado y con las mismas fechas de contexto. Si no, se muestra `ilegible / revisar`. La confianza estadística se conserva solo como procedencia y nunca decide. La identidad (NHC, utente) debe coincidir en ambos motores; si no, el documento queda bloqueado hasta que el médico la confirme sobre la imagen.

Páginas rechazadas: vacías, degradadas (acuerdo de filas < 0,25) o en idioma sin OCR fiable (árabe, hindi). Umbral 0,25 elegido barriendo {0,5; 0,34; 0,25; 0,15; 0,01} sobre un conjunto de ajuste y otro reservado.

## 3. Medición sobre salidas reales de motor (53 documentos × 3 niveles)

| Nivel | Pares reales | Propuestos | Correctos | Pares falsos | Ilegibles marcados | Páginas rechazadas |
|---|---|---|---|---|---|---|
| Limpio | 215 | 86 | 86 | 0 | 10 | 38/53 |
| Moderado | 215 | 73 | 73 | 0 | 15 | 34/53 |
| Severo | 215 | 0 | 0 | 0 | 0 | 53/53 |

Lectura honesta: **cero pares falsos en todas las condiciones, a costa de recall bajo** (≈40 % en limpio, ≈34 % en moderado). El rechazo de páginas es alto también en limpio. La regla es segura, no productiva: el médico tendrá que teclear o confirmar mucho. Solo es/pt tienen más de 20 documentos; el resto de idiomas tiene un único documento sintético por idioma, sin conclusión posible.

Límites estructurales: los valores sin unidad no pueden formar par, salvo INR y pH admitidos por etiqueta (si un motor ilegibiliza la etiqueta, no se proponen). RapidOCR lee mal con frecuencia los identificadores, por lo que la confirmación de identidad por el médico será habitual.

## 4. Banco independiente (evaluador original de Work, sin modificar)

| | Estricto | Tras adjudicación mecánica |
|---|---|---|
| Base PR180 | 11/20 | 17/20 |
| Esta rama | 13/20 | 19/20 |

- S02 (cronología de diagnósticos y problema resuelto): pasa. El motor trata las entradas fechadas anteriores a la más reciente como antecedentes, mantiene unida su frase de continuación y fusiona duplicados de un mismo problema; resuelto si algún registro lo dice.
- S09 (PDF escaneado): 0 valores erróneos, 5 de 7 valores correctos; pendientes: sodio (ilegible, bien marcado, pero la unidad no tiene acuerdo de motores) e INR (Tesseract no lo lee, así que correctamente no se propone). Con la identidad sin confirmar el documento queda bloqueado (0/7). El resultado 19/20 asume que el médico confirma la identidad: es un límite superior de evaluación, no un resultado desatendido.
- S10 (alergia a penicilinas frente a amoxicilina): resuelto como señal, no como decisión. Con la tabla ATC J01C aprobada (SÍ del 2026-12-01; fuente OMS ATC/DDD Index, actualizada 2026-01-20) y el reconocimiento de «cumpriu ciclo de X … sem reacções» como tolerancia, el motor emite `conflict: alergia a penicilinas`; la alergia sigue activa y sin resolver, a decisión médica. La tabla solo expande una etiqueta de familia hacia sus miembros (nunca al revés), excluye cefalosporinas y no se aplica a «alergia a penicilina vs amoxicilina prescrita» (contrato existente «sin inferencia de clase»; cambiarlo requiere nueva decisión SÍ/NO).
- El adaptador es nuestro: la puntuación mide motor y adaptador juntos.
- Los escenarios reservados S91–S99 dejan de ser ciegos. La batería de aceptación cubre identidades contradictorias, errores decimales, unidades incompatibles, tablas, varias páginas, campos ilegibles, dosis de medicación y multilingüe sobre desacuerdos fabricados; no mide recall.

## 5. Rendimiento (sandbox de 2 núcleos, no representativo del equipo clínico)

S09 (1 página): mediana 3,34 s (5 ejecuciones: 3,30–3,46 s), pico de memoria 592 MB. Tesseract 5.3.4, RapidOCR 1.2.3, onnxruntime 1.29.0. No se midió el equipo del propietario.

## 6. Comprensión semántica local

El contrato `SemanticProposer` se conserva y se añade el modo de selección de líneas: el proveedor devuelve números de línea y sección, nunca texto; la cita es la línea original y `verifyProposals` la comprueba. Toda sugerencia sale marcada `requiresHumanReview` y `autonomous: false`. Un proveedor registrado queda como candidato; `rejectProvider` lo bloquea (Qwen2.5-1.5B, no suficiente como motor autónomo). No se descargó ningún modelo.

## 7. Idiomas

Los cuatro ejes (interfaz, documento, salida, país) son independientes. Declarados **no fiables** para extracción clínica: todos salvo es y pt; sin OCR: ar y hi; OCR indicativo (un documento): en, fr, de, it, tr, id, ru, zh, ja, ko. Ninguna traducción automática se presenta como validada clínicamente.

## 8. Decisiones que necesita el propietario (SÍ/NO)

1. Fechas de contexto OCR: mantener modo estricto (cero falsos, menor recall) o permitir el modo `flag` (recall 48–53 %, fecha marcada como no verificada). Recomendación (no es hecho): mantener estricto hasta tener una medición con documentos reales anonimizados.
2. S10 (RESPONDIDA SÍ 2026-12-01): tabla de familias con fuente verificada implementada (penicilinas, ATC J01C). Pendiente nueva decisión SÍ/NO: ¿aplicarla también a una prescripción (alergia a penicilina vs amoxicilina prescrita)? Hoy no se aplica.
3. Equivalencias de nombres comerciales (p. ej. Sintrom = acenocumarol): pendientes de fuente y aprobación.

## 9. Verificación

- `npx vitest run`: 1723 pasan, 1 falla (`world-countries.test.ts`, sugerencia de país por zona horaria). No toco `src/context`; el mismo test falla igual en el baseline PR180 `90a4899` (preexistente, no causado por esta rama).
- `npm run build`: correcto tras excluir de `tsconfig.app.json` los tres archivos solo-Node (`backend.ts`, medición, ejecutor de banco).
- Coordinación: pendiente el dictamen de Antigravity sobre PR179/PR180; se incorporarán solo las correcciones materiales y se conservan DEC-01, DEC-02 y DEC-03.


## Equivalencias comerciales (decisión 3, SÍ condicionado a fuente)
- Sintrom = acenocumarol: verificado en fichas técnicas AEMPS (CIMA). Sin cambios en el código: ya figuraba.
- Marevan y Coumadin (varfarina/warfarina): solo fuentes secundarias; **No verificado** con fuente oficial. No se añade ninguna equivalencia nueva.
- Decisión 1 (SÍ): se mantiene el contexto de fecha estricto, sin modo `flag`.
