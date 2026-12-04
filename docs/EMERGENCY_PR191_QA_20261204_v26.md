# Emergency · Revisión documental v26 · 04/12/2026

Rama fix/idioma-pr191. Mantener exclusivamente en auditoría. Horta queda fuera de esta tanda. No se han aprobado pautas ni cambiado el paquete firmado.

## Traducciones
44 alertas corregidas en siete módulos. Quedan 1792 en 105 módulos. El alcance incluye parada adulta y pediátrica, quemaduras pediátricas, escalas, infección del sistema nervioso central pediátrica, ingestión de cuerpos extraños y sepsis neonatal. Los 129 módulos siguen pendientes de revisión integral. Ver docs/translation-review/alertas-v26.csv. El detector comprueba cifras y signos, pero no garantiza equivalencia semántica ni clínica.

## Revisión médica
Continúan pendientes las decisiones sobre fenitoína, octreótido, plazos de reevaluación antibiótica, límites del salbutamol infantil y cálculo de fluidos en quemaduras pediátricas tardías. Se han incorporado al comparador las notas del lector en 14 idiomas, incluidas las dos menciones de octreótido.

## Comprobación de PDF
Se regeneraron los archivos afectados. El comparador reúne 1834 combinaciones, 7170 páginas y 25186 bloques. Se añadió una prueba de impresión que verifica que los controles desaparezcan y que la nota siga junto al párrafo con su fuente. check-cautions.py comprueba los dominios y la ausencia de la barra de controles en 140 PDF de cinco guías por catorce idiomas y dos formatos. Pasar primero el directorio del comparador y después el del lector. Conservar las instrucciones de reproducción de v24 y v25. Regenerar la cola con export_alerts.py alertas-v26.csv.

## Referencias contrastadas
- [RCUK · soporte vital avanzado en adultos](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines)
- [RCUK · soporte vital pediátrico](https://www.resus.org.uk/sites/default/files/2025-12/Paediatric%20advanced%20life%20support%20algorithm%20Nov%202025%20V2.pdf)
- [RCH · quemaduras](https://www.rch.org.au/burns/burns_safety/)
- [RCH · enfermedad meningocócica](https://www.rch.org.au/clinicalguide/guideline_index/Acute_meningococcal_disease/)
- [RCH · cuerpos extraños](https://www.rch.org.au/clinicalguide/guideline_index/Foreign_body_ingestion/)
- [NICE · sepsis pediátrica](https://www.nice.org.uk/guidance/ng254)

El lector integrado reúne 1834 PDF y 4843 páginas sin ausencias detectadas de marcadores.
