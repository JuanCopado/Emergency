# Acta IMP-12 3B: ORL y oftalmología — 29/12/2026

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Paquete para una PR en borrador; no autoriza fusión, dosis ni liberación clínica.

## Fuentes

- BLA / ENT UK, *Adult Acute Severe Sore Throat Management Guidelines for Emergency Department Doctors*: sin fecha ni versión impresas; país no impreso.
- NHS FORTH VALLEY, *Orbital and Pre-Septal (Peri-Orbital) Cellulitis Adult Protocol*: protocolo local, no guía nacional; portada «Current Issue Date 21/10/2024»; versión 2.0 con fecha 29/03/2024 en el pie. País no impreso.
- NICE, *Hearing loss in adults: assessment and management* (NG98): publicación 21 June 2018, última actualización 2 October 2023 y cambios menores March 2025; país no impreso en portada.

## Decisiones del propietario

Registro #209, comentarios 8080650320 y 8081463471. 3B-D1, D2, D3 y D5 firmes. D4 NO según aclaración expresa del propietario. No se amplía el alcance.

Alcance de redacción del paquete. Véanse también las seis decisiones originales en #209, comentario 8174259716:

1. Solo adultos, sin criterios pediátricos ni para 16–17 años.
2. Sin dosis ni pautas farmacológicas en esta tanda; inventariar las pautas impresas para copia literal posterior.
3. Fuera de alcance la cirugía ocular, la extracción instrumental compleja y el tratamiento definitivo de infección cervical profunda; limitarse a reconocimiento, alarma, prueba, consulta o traslado, sin técnica.
4. Identificar el protocolo de celulitis orbitaria como local y conservar sus dos fechas y las indicaciones sobre datos no impresos.
5. Usar ENT UK declarando que no imprime fecha ni versión.
6. Redactar en inglés con palabras propias y fidelidad a cifras, umbrales, plazos, unidades y condiciones; no extrapolar ni resolver ambigüedades no definidas en la fuente.

## Lecturas y auditorías documentadas

- `INFORME_ENT.md`: lectura visual de la página única asignada y render al 200%; ninguna zona identificada como no leída. `COTEJO_ENT.md`: 40 preguntas L1, 40 bloques L2, 0 a revisar.
- `INFORME_ORB.md`: lectura visual de las cinco páginas; ninguna zona no leída. `COTEJO_ORB.md`: 73 preguntas L1, 73 bloques L2, 2 a revisar, relativas a país y derechos no impresos.
- `INFORME_NG98_V2.md`: lectura visual L1 de las 24 páginas, sin zonas identificadas como no leídas; L1 no constituye segunda lectura independiente. `COTEJO_NG98_V2.md`: 104 pares, 39 diferencias resueltas y 65 equivalentes.
- Auditoría inicial A (`aud-3b/informes/informe_A.md`): FAVORABLE CON OBSERVACIONES; señaló correcciones y paráfrasis, además de páginas 2–3 de ORB no aportadas a esa auditoría. Auditoría inicial B (`informe_B.md`): DESFAVORABLE por seis discrepancias altas en la copia examinada y literalidad. El dictamen se refiere a esa copia, no debe atribuirse automáticamente a las líneas aceptadas.
- `INFORME_CORRECCIONES_3B.md` documenta tres sustituciones y una adición verificada en las siete líneas. Auditoría posterior A (`entrega_v2_ng98/RESPUESTA_a.md`): V2 FAVORABLE CON SALVEDADES por páginas ORB 2–3 ausentes en su copia y trazabilidad, con cierre farmacológico y validación pendientes; NG98 FAVORABLE con observaciones no invalidantes. `RESPUESTA_b.md` da DESFAVORABLE para su copia examinada, con seis discrepancias altas; no se atribuye ese resultado a otra copia.
- La adenda `adenda_v2_1_ng98/RESPUESTA_ANTIGRAVITY.md` registra FAVORABLE técnico-documental para las siete líneas y FAVORABLE para NG98, sin aprobación clínica. Indica inspección de ORB 2–3, cobertura 5/5 y corrección de la etiqueta de trazabilidad, sin cambio en las siete líneas clínicas. Para NG98 registra 104 pares, 39 diferencias resueltas, 65 equivalentes y 0 abiertas; los recursos externos citados en NG98 no fueron verificados directamente.

## Pendientes y aceptación

Pautas farmacológicas y gases médicos, incluidos oxígeno y heliox, diferidos. No se han verificado los derechos de reproducción de estas fuentes. El control histórico de la entrega del 29/12 cubría ENT/ORB, sin control equivalente de NG98. La adenda mantiene la ambigüedad sintáctica heredada en EN02 y la validación clínica humana pendiente; los dictámenes documentales no equivalen a autorización clínica.

Según el registro #209 cotejado directamente, el Dr. Juan Copado aceptó literalmente «Si» el 29/12/2026 a las 22:29 para abrir una PR en borrador (registro #209, comentario 8208669053); no autorizó fusión ni dosis.

## V2.4 · PR #454

El control del borrador inicial detectó 6/6 errores sembrados. La copia real requirió revisión. Se preservan los dictámenes intermedios fuera del canon. La redacción de [V2.4](https://github.com/JuanCopado/Emergency/issues/209#issuecomment-8209943721) revisa EN02, EN03, EN09, EN10, EN11, EN13, OR03 y OR04. Las otras nueve líneas permanecen intactas.

Antigravity examinó 19 imágenes y encontró concordancia documental alta en las 17 líneas, 0 discrepancias críticas, 0 mayores y 10 observaciones menores. El control independiente de V2.4 detectó 6/6 errores. Esta ronda no cubrió NG98 pp. 3, 11, 14 y 16–23 ni los documentos externos. Persisten los límites clínicos, de derechos y de alcance señalados arriba. EN11 menciona requisitos de los métodos de extracción, sin describir la técnica.

SHA-256 de las 17 líneas en orden EN y OR, UTF-8 con LF final: `af4ce266541a87c5a995b1083942e47b2e1dceba0d132a2e2e0ba14ab55252d8`.

[Decisión literal del propietario](https://github.com/JuanCopado/Emergency/issues/209#issuecomment-8209967230):

> Sí, apruebo la redacción V2.4 para actualizar el borrador de PR454. Verifica la CI del nuevo SHA y preséntame la decisión de fusión. Sin fusionar ni desplegar.
