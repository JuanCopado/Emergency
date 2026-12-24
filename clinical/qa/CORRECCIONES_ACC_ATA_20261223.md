# Correcciones publicadas de ACC 2020 y ATA 2016 · 23/12/2026

Escritor y lector: Claude. **No puede auditar este cambio.** Decisión del propietario, Dr. Juan Copado Ceballos, en conversación con Claude, 23/12/2026, 12:14 (Bogotá): SÍ a VAL-01, VAL-02 y VAL-03, con el texto propuesto a la vista.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## Decisiones

| ID | Decisión | Efecto |
|---|---|---|
| VAL-01 | Cerrar sin cambios en el canon diez guías con correcciones publicadas | Ninguno en el texto. No renueva módulos |
| VAL-02 | Sustituir en 2M-AR14 la selección de andexanet de la ACC por la corregida y ajustar la nota 2M-AR15 | `anticoagulation-reversal` |
| VAL-03 | Sustituir en 2S-TS14 la tabla 6 de la ATA por la corregida | `thyroid-storm` |
| VAL-04 | Precisar en 2M-AR15 qué ocurre cuando faltan la dosis y la hora (23/12/2026, 15:35, Bogotá). Hallazgo menor AUD-07 del auditor independiente en la copia de control | `anticoagulation-reversal` |

VAL-01 comprende: Surviving Sepsis 2026, ESC insuficiencia cardiaca 2026, ESC/EACTS valvulopatías 2025, AHA/ACC embolia pulmonar 2026, ESC hipertensión 2024, ACC/AHA síndrome coronario agudo 2025, ESC endocarditis 2023, AHA/ASA hemorragia subaracnoidea 2023, ESGE hemorragia digestiva baja 2021 y AHA/ACC dolor torácico 2021.

## Qué cambia

| Línea | Antes | Ahora |
|---|---|---|
| 2M-AR14 | Notas de la figura 3 de agosto de 2020: pauta baja o alta solo por la dosis del anticoagulante | Notas corregidas en 2021: por la dosis y la hora de la última toma. Última toma hace ≥8 h: pauta baja (400 mg i.v. en bolo y 4 mg/min hasta 120 minutos, 480 mg). Las cantidades de cada pauta no cambian |
| 2M-AR15 | La selección de la ACC no sustituye a la de la EMA | Igual, y precisa que coinciden cuando se conocen dosis y hora. Si falta una, la ACC imprime regla y la ficha EMA no da una universal; si faltan las dos, ninguna la da |
| 2S-TS14 | Tabla 6 antigua, conservada como discrepancia no ejecutable | Tabla 6 corregida en 2025: precipitante negativo 0 y positivo 10; tormenta ≥45; inminente 25–44; insuficiencia cardiaca grave 15; frecuencia cardiaca desde 90; temperaturas sin solapamiento |

**No cambian:** las líneas de selección EMA, la tarjeta de reversión de la app, 2M-AR16 (betrixabán y edoxabán; el aviso no la menciona) ni las dosis de tratamiento de la tormenta tiroidea. La app no tiene calculadora de la escala de Burch-Wartofsky.

## Lo que las fuentes no dicen

- El aviso de la ACC no imprime pauta para dosis **y** hora desconocidas a la vez. Tampoco repite la velocidad del bolo; las notas sustituidas imprimían un objetivo de 30 mg/min.
- El aviso de la ATA no menciona en su introducción los cambios de insuficiencia cardiaca grave (20→15) ni de frecuencia cardiaca (100→90). Constan en la tabla impresa.

## Fuentes

| Fuente | DOI | SHA-256 del PDF leído |
|---|---|---|
| J Am Coll Cardiol 2021;77(21), corrección de Tomaselli 2020 | 10.1016/j.jacc.2021.04.020 | `43f312231d238ec918c651f82b0fa7686f1c45f5e63b48606d33dd60d101b4e3` |
| Thyroid 2025;35(9):1097, corrección de Ross 2016 | 10.1089/thy.2016.0229.correx2 | `91582d1ffc64fbf12a9a4ff6d9a1607df5372e0dbcb4ee8d21c31bfaa196c418` |
| Thyroid 2017;27(11):1462, corrección de Ross 2016 (recomendación 58; no está en el canon) | 10.1089/thy.2016.0229.correx | `552519efd3e33b15df2761fe12e6fee51690576c231d5ed1fc3b3422635b350c` |

Lectura del escritor (Claude): capa de texto e imagen de página en las dos primeras.

## Auditoría independiente

Antigravity (`agy` 1.6.4, `gemini-4-hydrogen-high`), 24/12/2026, 11:42–11:47 (Bogotá), sobre `1cdc4e30`. Leyó en imagen las ocho páginas de fuente.

- **Copia de control:** 8 de 8 defectos puestos a propósito detectados, los cuatro de la selección de andexanet entre ellos. Informe SHA-256 `09515c5da0b4c565a375d1072985db7c53c8035a955f7613423f7d17a1419e86`.
- **Copia real: FAVORABLE CON SALVEDADES.** Sin hallazgos bloqueantes ni mayores; cinco menores. Informe SHA-256 `d27beda6da8abb15fbee6d43858d0a2d447e83f2671b2f5b53babe61158b2421`.

| ID | Salvedad menor | Cotejo con la fuente |
|---|---|---|
| AUD-01 | 2S-TS14 da las temperaturas solo en °C; la tabla corregida imprime también °F | Cierto. No cambia los puntos. Sin aplicar |
| AUD-02 | La nota sobre la tabla antigua no menciona que imprimía >45 y no daba el tramo 25–44 | Cierto. La nota ya dice que esa tabla está sustituida y no debe usarse. Sin aplicar |
| AUD-03 | 2M-AR14 dice «recurrent anti-Xa activity»; la guía habla de aumento de los niveles del fármaco tras la perfusión | Cierto. Frase anterior a este cambio. Sin aplicar |
| AUD-04 | 2M-AR15 ya no dice «historical» ni cita el DOI de la corrección | Cierto. El DOI consta en 2M-AR14, la línea anterior. Sin aplicar |
| AUD-05 | El paquete no incluía el cambio de `generatedClinicalGuides.json`, y el CHANGELOG decía «app sin cambios» | Cierto. El texto de las dos guías sí cambia en la app; corregido en el CHANGELOG |

Aplicar AUD-01 a AUD-04 cambiaría líneas ya auditadas y exigiría auditarlas de nuevo.

Límites: Antigravity usa modelos Gemini, la misma familia que el lector 2 de 2M, que no vio estos avisos de corrección. El auditor no comprobó los SHA-256 de los PDF ni VAL-01.

Ninguna fecha `last_checked` cambia. Es fidelidad a la fuente, no validación clínica.
