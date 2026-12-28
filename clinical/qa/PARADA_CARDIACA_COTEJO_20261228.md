# Parada cardiaca del adulto y pediátrica · PCR-01 a PCR-14 · 28/12/2026

Cuarto cuadro del orden `PLAN-INV-01`. Un solo lector (Claude Code). Fichas técnicas de la AEMPS leídas el 27/12/2026; las guías se toman del canon, cotejado el 25/12/2026, sin reabrir las fuentes.

## Decisión del propietario

Pregunta presentada el 27/12/2026: «¿Acepto PCR-01 a PCR-14 para aplicarlas en canon y app en la PR en borrador, sin fusionar ni activar nada?». Respuesta: «Si». Alcance aceptado: el que se detalla abajo. No autoriza fusión, activación de perfiles ni uso asistencial.

## Estado previo comprobado

| Elemento | Hecho |
| --- | --- |
| Canon del adulto | `cardiovascular.md`, 89 viñetas con ERC 2025, RCUK 2025, AHA 2025 y los corrigenda 111313/111314. |
| Canon pediátrico | `special-populations.md`, 11 viñetas de prólogo y 37 entradas 3G-CA01 a 3G-CA36 y 3R-CA01. |
| App, adulto | Flujo secuenciado propio en español y portugués, sin hipotermia, embarazo, tóxicos, extracorpórea ni terminación. |
| App, pediatría | Sin flujo secuenciado; la traducción solo cubría los 11 bloques del prólogo. |
| Producto | **Ninguna** nota AEMPS/CIMA en ninguna de las dos secciones; la del adulto declaraba que la concentración impresa «is source notation, not verification of an available product or preparation». |

## Decisiones aplicadas

| Id | Qué se aplicó | Dónde |
| --- | --- | --- |
| PCR-01 | Las dos concentraciones españolas de adrenalina: ampolla de 1 mg/mL, que exige dilución previa a 1:10 000 para el bolo, y jeringa precargada de 0,1 mg/mL ya lista; la jeringa de 1 mg/mL no imprime posología pediátrica. | Canon de ambas secciones y tarjeta 13 de la guía pediátrica |
| PCR-02 | La jeringa de 0,1 mg/mL no se usa IV ni IO en recién nacidos ni por debajo de 5 kg (no permite menos de 0,5 mL); por debajo de ese peso, la ampolla diluida. | Canon pediátrico y aviso `syringe-weight-limit` |
| PCR-03 | Cuatro intervalos de adrenalina etiquetados, sin promediar: ERC 4 min, RCUK 3-5 min, Aguettant 3-5 min, B. Braun 5 min. | Canon pediátrico y discrepancia `adrenaline-interval` |
| PCR-04 | La vía intracardíaca que aún imprimen dos fichas de adrenalina y la del cloruro cálcico queda marcada como notación de producto sin respaldo de ninguna guía de 2025 y como no utilizable. | Canon de ambas secciones y aviso `obsolete-routes` |
| PCR-05 | La vía traqueal de la ficha (1 mL/kg de 1:10 000, máximo 2,5 mg) queda como último recurso de ficha, no recomendado por ERC ni RCUK, que dirigen a la vía IV o IO. | Canon pediátrico y aviso `obsolete-routes` |
| PCR-06 | Trangorex como única amiodarona IV del registro, con su indicación de FV resistente, 300 mg y 150 mg coincidentes con el algoritmo del adulto, diluyente exclusivo (dextrosa 5 %), concentración mínima de 600 mg/L y prohibición de mezclar. | Canon de ambas secciones |
| PCR-07 | La prohibición de una segunda inyección IV directa antes de 15 minutos frente a la segunda dosis tras la quinta descarga, unos 4 minutos después: ambas impresas, con aviso de que la ficha no retrasa la dosis de la guía elegida. | Canon de ambas secciones y discrepancia `amiodarone-15-min` |
| PCR-08 | La amiodarona pediátrica como uso fuera de ficha en España: seguridad y eficacia no establecidas, uso no recomendado por la ficha, alcohol bencílico 20 mg/mL con síndrome de respiración jadeante mortal en neonatos y reacciones tóxicas por debajo de 3 años. | Canon pediátrico y hueco `amiodarone-paediatric-offlabel` |
| PCR-09 | La lidocaína: indicación española de arritmias ventriculares graves, no recomendada en recién nacidos, sin dosis antiarrítmica pediátrica impresa (sus cifras pediátricas son de anestesia local, máximo 5 mg/kg); el 1 mg/kg de las guías queda como referencia de guía. | Canon de ambas secciones y hueco `lidocaine-no-paediatric-dose` |
| PCR-10 | Magnesio en torsades sin pulso: 25-50 mg/kg IV en bolo lento con máximo de 2 g, que cubre el máximo que el ERC no imprime, junto a su rango de 30-50 mg/kg. | Canon de ambas secciones y tarjeta 13 |
| PCR-11 | Cloruro cálcico 100 mg/mL: indicaciones coadyuvantes que el ERC deja fuera de su consejo contra el calcio y dosis pediátrica de 0,2 mL/kg (máximo de 1 a 10 mL) y 2-4 mL en adultos, por vía IV lenta o IO. | Canon de ambas secciones y tarjeta 13 |
| PCR-12 | Guía secuenciada de la parada pediátrica, siempre visible en español y portugués, sin formulario ni propuesta individual: trece tarjetas de reconocimiento a perfil español, con doce fuentes enlazadas. | `app/src/clinical-guides/PediatricCardiacArrest.tsx` |
| PCR-13 | Declaración de cobertura: las tres líneas nuevas del perfil español se cuentan y se marcan como huecos en su sitio en los trece idiomas con borrador (de 37 a 40). **La traducción adicional de las entradas etiquetadas no se aplicó**: el catálogo exige el mismo conjunto de bloques en todos los idiomas con borrador, de modo que traducir seis entradas al español y al portugués dejaba la guía bloqueada. En español y portugués ese contenido se lee ya en la guía secuenciada de PCR-12. | `guideLanguage.test.tsx` y la propia cobertura |
| PCR-14 | El flujo visible del adulto gana hipotermia (dosis única por debajo de 30 °C, tres descargas como máximo, intervalos de 6-10 min, traslado a centro con extracorpórea), embarazo (compresión aortocava, desplazamiento uterino, histerotomía con los umbrales de cada fuente), tóxicos con antídotos del canon, extracorpórea y terminación (ERC 20 min, RCUK 45 min, límites del CO₂ espirado). | `app/src/clinical-guides/ClinicalFlow.tsx` |

## Discrepancias conservadas, sin elegir entre ellas

1. Intervalo de adrenalina pediátrica: ERC 4 min, RCUK 3-5 min, ficha Aguettant 3-5 min, ficha B. Braun 5 min.
2. Segunda inyección de amiodarona: la ficha exige 15 minutos; la secuencia de guía la sitúa tras la quinta descarga.
3. Máximo de amiodarona tras la quinta descarga: 150 mg en el ERC, la guía RCUK y la V6 p. 6; 300 mg en la tabla de la V6 p. 3.
4. Inicio de la escalada de energía: más de cinco descargas, o desde la quinta.
5. Secuencia tras tres descargas consecutivas en la parada monitorizada: ERC y RCUK difieren.
6. Temperatura tras la recuperación: ERC y RCUK tratan la hipertermia; la V6 p. 6 imprime evitar la hipotermia; el ILCOR 2026 propone dos protocolos THAPCA.
7. Calcio en la parada hiperpotasémica: el ERC lo desaconseja; el ILCOR 2025 considera insuficiente la evidencia en ambos sentidos.
8. Dosis de magnesio: 25-50 mg/kg con máximo de 2 g en la ficha española frente a 30-50 mg/kg sin máximo en el ERC.

## Comprobaciones

- `validate_modules.py`: 132 módulos resueltos.
- `audit_evidence_coverage.py`: sin novedades.
- Derivados regenerados y huellas repinadas tras editar los módulos y `STATE.md`.
- Prueba nueva `app/src/test/pcr-01-14.test.tsx`: 15 casos, uno por decisión y dos para PCR-12.
- `guideLanguage.test.tsx`: 395 casos; recuento de huecos actualizado de 37 a 40 a propósito.
- Batería clínica completa y batería de la app en cuatro particiones, más `npm run build`.

## Límites

- Un solo lector; sin segundo revisor independiente.
- Las fichas son españolas: no valen para Portugal. El perfil portugués (INFARMED) de los siete medicamentos queda pendiente.
- No se reabrió ninguna guía: ERC 2025, RCUK V6 02/2026, RCUK 2025, ILCOR CoSTR 2025 e ILCOR 2026 se toman del canon.
- Sin propuesta individual con bloqueos focales en ninguno de los dos cuadros.
- `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`.

Informe de evidencia: `CLAUDE_parada-cardiaca-cotejo_20261227_v1.md`, SHA-256 `c2512d7ac90a9cb70ba134e58b134b6a4fc1334795541163df2c768d4276d7a5`.
