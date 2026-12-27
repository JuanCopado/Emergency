# Ictus isquémico del adulto: decisiones ICT-01 a ICT-12

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** 27/12/2026. Aceptadas por el propietario y aplicadas en borrador. Sin activar.

## Registro de la decisión

- ID: `ICT-01` a `ICT-12`, versión 1.
- Pregunta: «¿Aceptas ICT-01 a ICT-12 para que las prepare en una PR en borrador, sin fusionar ni activar nada?»
- Respuesta literal: «Si». Fecha: 27/12/2026.
- Versión presentada: `CLAUDE_ictus-cotejo_20261227_v1.md`, 14.038 bytes, SHA-256 `0b789d6d641b7e3199d2309b8d413035826de02e7840771281e1739f557e5178`, sobre el commit `c3ff75d60f70a540eab797faf0114f0b1377db9c`.
- Alcance: los doce cambios descritos en esa versión, en el canon y en el plan de la app.
- No cubre: fusión, activación, uso asistencial, dosis de fibrinolítico fuera de 4,5 h, urapidil, ni la renovación de la vigencia del módulo.

La aceptación anterior del plan (`references/owner-acceptance-four-plans-20261205.json`) se conserva sin cambios y se refiere a la versión de esa fecha.

## Qué se ha aplicado

| Decisión | Canon (`acute-ischemic-stroke`) | App (`ictus-isquemico`) |
| --- | --- | --- |
| ICT-01 Trombectomía | Ya estaba | Actuación propia y criterios visibles |
| ICT-02 Ventana extendida, despertar, núcleo grande, basilar | Ya estaba | Solo documento de referencia; no calcula dosis |
| ICT-03 Presión por fase | Añadida ESO, actualización 2025 | Límite distinto en cada fase; tabla visible |
| ICT-04 Fármacos de presión | Sin cambio | Nicardipino, labetalol o clevidipino, uno solo, si se supera el límite de la fase |
| ICT-05 Nicardipino, ficha española | Sin cambio | Pauta y contraindicaciones junto a ENLS |
| ICT-06 Vigilancia | Ya estaba | Frecuencia explícita |
| ICT-07 Hemorragia tras fibrinólisis | Ya estaba | Secuencia visible; INDICADO si la imagen de control muestra hemorragia |
| ICT-08 Angioedema | Ya estaba | Secuencia visible |
| ICT-09 Contraindicaciones | Ya estaban | Fichas, AHA y ESO por separado, en el formulario y en la referencia |
| ICT-10 Antiagregación | Ya estaba | Variante con aterosclerosis presunta; ticagrelor solo como texto |
| ICT-11 Edema e infarto cerebeloso | Añadido, AHA §6.1–§6.4 | Visible |
| ICT-12 Soporte | Añadidas trombosis y movilización, AHA §5.4 y §5.7 | Visible; oxígeno solo con hipoxia |

Los bloqueos de la fibrinólisis no cambian: 4,5 h, NIHSS >25, PA ≥185/110 mmHg, glucemia, anticoagulación, déficit no discapacitante y peso ≤50 kg con Metalyse.

## Segunda lectura previa

- **AHA/ASA 2026, §5.4, §5.7 y §6.1–§6.4:** la extracción del PDF coincide con la lectura de las tablas en imagen.
- **ESO, actualización 2025:** los recuadros del texto coinciden con la Tabla 11 en las preguntas 1 a 4. La pregunta 5 se leyó solo en la tabla.
- No es una lectura independiente: las dos las hizo Claude Code. **Pendiente un segundo lector.**

## Discrepancias que se conservan

- ESO imprime 220/110 mmHg en la recomendación y 220/120 en el consenso. La app usa 220/120, como AHA.
- ESO imprime la flecha «en contra» en la recomendación de mantener <180/105 con trombectomía, pero el texto la sugiere. Su resumen da también una certeza distinta de la de la tabla.
- Tras trombectomía eficaz, AHA evita la sistólica <140 mmHg durante 72 h y ESO durante 24 h. Se mantiene 72 h.
- Usar los tres antihipertensivos después de la reperfusión es una extensión de ENLS 6.0, que da esas dosis para antes de la fibrinólisis. Ni AHA ni ESO recomiendan un fármaco concreto.
- Labetalol: pauta de ENLS (máximo total 300 mg) y de la ficha española (200 mg); no se combinan.
- Clevidipino: 21 mg/h y 72 h (AHA/ACC 2025), 32 mg/h y 1.000 mL en 24 h (ficha española).
- Metalyse busca fibrinógeno de 1 g/L y deja los antifibrinolíticos como última alternativa; AHA, ≥150 mg/dL y ácido tranexámico.
- NIHSS >25: contraindicado en ambas fichas; ESO 2021 recomienda alteplasa en ictus grave. El bloqueo se mantiene.

## Límites

- La ficha española de clevidipino (CIMA 76595) no se releyó: se usa lo ya recogido en el canon. Sus contraindicaciones no se enumeran; la app pide comprobarlas en la ficha.
- ENLS no indica la velocidad de la perfusión de labetalol; la app remite al protocolo del centro.
- Los perfiles nacionales de otros países no se han revisado.
