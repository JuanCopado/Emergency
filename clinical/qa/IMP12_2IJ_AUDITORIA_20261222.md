# IMP-12 2I y 2J: auditoría en imagen del canon (22/12/2026)

- **Objeto:** `clinical/modules/cardiovascular.md` en `49c2fccaa105f2e482178a6c5200f190c8968adc`, 324 líneas de contenido añadidas: 278 filas numeradas 2I, 2 encabezados y 44 líneas sin numerar, casi todas de 2J.
- **Auditor:** Claude. No escribió el canon ni fue su lector; sí trasladó el canon al tronco y anotó las decisiones DEC. Escritor: Codex. Segundo lector: ChatGPT.
- **Método:** cifras de cada fila 2I contra la página citada (270 de 278 sin faltas; las 8 restantes son notas o tienen explicación). Tablas de dosis, energías y figuras, leídas en imagen; recomendaciones y narrativa, en texto y, si había dudas, en imagen.
- **Límite:** auditoría documental de fidelidad a la fuente. No es validación clínica ni aprueba ninguna dosis.

## Resultado

Ninguna dosis, unidad ni signo mal transcritos. Una línea con el sentido invertido, una omisión de seguridad y trece correcciones menores o medias, todas aplicadas en este cambio.

| N.º | Gravedad | Línea | Hallazgo | Corrección |
|---|---|---|---|---|
| 1 | Mayor | Conversión de FA, ERC 2025 p. 40 | La fuente dice que en HVI grave, ICFEr y coronariopatía solo está indicada la amiodarona; el canon decía que la amiodarona se reserva para ellos | Sentido restituido |
| 2 | Mayor | Regla general 2I, H092, H093 | Faltaba que en la disección aórtica el betabloqueo precede al vasodilatador (AHA/ACC 2025 T27) | Añadido |
| 3 | Media | Conversión de FA 2023 | Con FEVI ≤40 % la figura 22 solo deja amiodarona i.v.; el canon no lo concretaba | Concretado |
| 4 | Media | Quinidina i.v., AV 2017 | Imprime 50 mg/min y EHRA 2024 imprime 50 μg/min | Marcada como no ejecutable |
| 5 | Media | H086 | La fuente dice betabloqueantes contraindicados con edema pulmonar moderado o grave; el canon decía evitar | Corregido |
| 6 | Menor | H155 | T26 y T27 de la misma guía difieren sobre nitroprusiato en el embarazo | Discrepancia declarada |
| 7 | Menor | H178 | Faltaba la recomendación 1 del paquete de HIC (clase 1, B-R) | Añadida |
| 8 | Menor | H177 | Faltaba «desde el inicio de los síntomas» | Añadido |
| 9 | Menor | H136 | Faltaban taquicardia y cefalea con nifedipino | Añadido; completado en la segunda lectura |
| 10 | Menor | H036 y H126 | Rótulo de unidad anómala en una anomalía de nombre | Rótulo corregido |
| 11 | Menor | Regla general 2I | Faltaba el título impreso «Preferred Drug(s)» | Añadido |
| 12 | Menor | Energías de cardioversión | Faltaba: energía del equipo o, si se desconoce, la máxima (AHA 2025 Fig. 6) | Añadido |
| 13 | Menor | FA y anticoagulación | Faltaba la imagen previa con <48 h y riesgo alto (2b, C-LD) | Añadido |
| 14 | Menor | Infección de bolsillo, EHRA 2020 | Cobertura gramnegativa impresa como opcional (+/-) | Corregido |
| 15 | Menor | `STATE.md` | ChatGPT fue lector de 2I y de 2J | Corregido |

La capa de texto de dos PDF cambia μg por mg (ESH 2023 T25; ERC 2025 p. 40). El canon coincide con la imagen.

## Lectura independiente de las correcciones

ChatGPT leyó contra los PDF las 16 líneas corregidas en `e5d3cf65` (informe `WORK_LECTURA_PR312_16_LINEAS_e5d3cf65_2026-12-22.md`, carpeta común): 12 fieles y 4 con faltas. Las 4, comprobadas en imagen y corregidas:

| Línea | Falta | Corrección |
|---|---|---|
| FA y anticoagulación, ACC/AHA 2023 p. 69 R6 | Faltaba «fuera del contexto de cirugía cardíaca» en FA <48 h | Añadido |
| Conversión de FA, ERC 2025 p. 36, ibutilida | El canon conservaba el texto original y decía que la corrección 111313 no estaba depositada; sí lo está | Consta la corrección de la editorial (p. 1): <60 kg, 0,01 mg/kg i.v. en 10 min; ≥60 kg, 1 mg i.v. en 10 min; repetible a los 10 min si no es eficaz. El original (0,6 mg/kg) queda como incorrecto y sustituido. Referencia documental, no ejecutable |
| H136, nifedipino, AHA/ACC 2025 T22 p. 62 | Faltaba reservar la liberación inmediata para PA grave de elevación aguda en pacientes hospitalizadas | Añadido |
| H178, CODE-ICH, AHA/ASA 2026 | Las métricas se atribuían a la figura 1 (p. 8), que no las contiene | Atribuidas a R2 p. 15, con apoyo en p. 17; ≤25 min es la métrica de los códigos ictus genéricos |

### Relectura de las 4 líneas

OpenCode con MiMo V2.6 Flash, en el equipo del propietario, sobre el texto de `980da3a2` (idéntico en este documento): **las 4 líneas, FIEL**. ChatGPT no tenía cuota.

- **Primera pasada:** una sesión con siete páginas. Solo abrió cuatro; dio por fiel la línea de FA <48 h y señaló «>60 kg» en la ibutilida.
- **Segunda pasada:** una imagen ampliada por sesión para ibutilida, H136 y H178. Transcribió «≥60 kg» y dio las tres por fieles. El signo se comprobó además en la página ampliada (Claude): es «≥».
- **Control:** la segunda pasada incluía 15 afirmaciones, 9 de ellas falsas a propósito. Detectó las 9 y no rechazó ninguna correcta.
- **Límite:** es un modelo gratuito que falló un signo en la primera pasada; la segunda lo hizo con la imagen ampliada. Es lectura de fidelidad, no validación clínica.

## Celdas retenidas, ya con segunda lectura

No se insertan aquí: quien las leyó no debe ser su único control.

- EHRA 2024 T8, esmolol: bolo de 0,5 mg/kg durante 1 min.
- EHRA 2020 T9 p. 20, endocarditis: válvula nativa, 4 semanas tras la extracción; protésica, (4-)6 semanas; vegetación aislada en electrodo, 2 semanas tras la extracción (4 en total), salvo S. aureus.

## Pendiente

- Aplicar D1–D7, aceptadas por el propietario el 22/12/2026 (#209, comentario 7970272436), sobre las 10 discrepancias con texto previo (2I-H002, H003, V002–V009). Faltan los PDF de ocho fichas técnicas y dos lecturas en imagen.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false
