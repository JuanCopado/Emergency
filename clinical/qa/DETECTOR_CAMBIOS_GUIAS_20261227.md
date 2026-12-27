# Detector de cambios en las guías citadas · 27/12/2026

`CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`

**Encargo del propietario, 26/12/2026 (Bogotá), literal:** «sí, prepara el detector de cambios en un PR en borrador».

## Qué hace

`clinical/scripts/guideline_change_detector.py` lee los DOI y las guías NICE que cita cada módulo y busca:

- en PubMed, correcciones, retractaciones y avisos de cada fuente, sean de la fecha que sean;
- en PubMed, guías entradas desde la última revisión del módulo (menos 30 días de margen) en las revistas ya citadas y con el mismo tema en el título;
- en NICE, si la página se actualizó después de la revisión o ya no está en su dirección.

Solo informa. No renueva módulos ni cambia canon, registro, dosis o app, y no escribe dentro de `clinical/`. Si una consulta falla, el módulo queda como «comprobación incompleta» y el programa termina con código 2.

```bash
python3 clinical/scripts/guideline_change_detector.py --output CARPETA
```

Tarda alrededor de un minuto. Solo se conecta a `eutils.ncbi.nlm.nih.gov` y `www.nice.org.uk`.

## Límites

- **36 de los 132 módulos no citan ningún DOI ni guía NICE:** salen como «sin fuente comprobable» y necesitan revisión manual.
- No ve guías publicadas en revistas que el proyecto no cita, ni las que solo están en webs (DGS, RCH, GOLD, OMS, fichas técnicas).
- «Sin cambios detectados» no equivale a revisado.
- «Anotado en el proyecto» no significa leído.

## Control con sustituciones conocidas

Se probó con ocho guías antiguas y la que sustituyó a cada una: sepsis SSC, fibrilación auricular, endocarditis, insuficiencia cardíaca y síndrome coronario ESC; ictus, hipertensión y hemorragia subaracnoidea AHA. **Encontró las ocho.** La primera versión, basada en los artículos parecidos de PubMed, encontró cuatro y se descartó. En el control, la revista de la guía nueva era conocida; no mide las guías de revistas no citadas.

## Primera ejecución completa

Sin consultas fallidas. 25 módulos con cambios que revisar, 71 sin cambios detectados y 36 sin fuente comprobable.

**Veinte correcciones publicadas cuyo DOI no constaba en el proyecto.** Rectificación: tres de ellas, de `infective-endocarditis`, sí estaban leídas; el módulo las cita como «correction 1485», «correction 0955» y «ehad776». El detector reconoce ahora esas citas y las muestra como ya anotadas. El resultado de buscar las veinte está en [CORRECCIONES_GUIAS_20261227.md](CORRECCIONES_GUIAS_20261227.md).

| Guía o estudio citado | Corrección | Módulos |
|---|---|---|
| [10.1016/j.chest.2021.07.055](https://doi.org/10.1016/j.chest.2021.07.055) | [10.1016/j.chest.2022.05.028](https://doi.org/10.1016/j.chest.2022.05.028) | `dvt` |
| [10.1016/j.jacc.2021.07.053](https://doi.org/10.1016/j.jacc.2021.07.053) | [10.1016/j.jacc.2024.09.024](https://doi.org/10.1016/j.jacc.2024.09.024) | `non-coronary-chest-pain` |
| [10.1016/s1474-4422(25)00154-1](https://doi.org/10.1016/s1474-4422(25)00154-1) | [10.1016/s1474-4422(25)00393-x](https://doi.org/10.1016/s1474-4422(25)00393-x) | `pediatric-head-injury`, `traumatic-intracranial-mass-effect` |
| [10.1056/nejmra1003327](https://doi.org/10.1056/nejmra1003327) | N Engl J Med. 2014 Nov 13;371(20):1948 | `acid-base-emergencies` |
| [10.1093/eurheartj/ehad193](https://doi.org/10.1093/eurheartj/ehad193) | [10.1093/eurheartj/ehad776](https://doi.org/10.1093/eurheartj/ehad776) | `infective-endocarditis` |
| [10.1161/cir.0000000000000923](https://doi.org/10.1161/cir.0000000000000923) | [10.1161/cir.0000000000000955](https://doi.org/10.1161/cir.0000000000000955), [10.1161/cir.0000000000001177](https://doi.org/10.1161/cir.0000000000001177), [10.1161/cir.0000000000001190](https://doi.org/10.1161/cir.0000000000001190), [10.1161/cir.0000000000001284](https://doi.org/10.1161/cir.0000000000001284) | `infective-endocarditis` |
| [10.1161/cir.0000000000001295](https://doi.org/10.1161/cir.0000000000001295) | [10.1161/cir.0000000000001313](https://doi.org/10.1161/cir.0000000000001313), [10.1161/cir.0000000000001324](https://doi.org/10.1161/cir.0000000000001324) | `pediatric-fever-3-months-5-years` |
| [10.1161/cir.0000000000001356](https://doi.org/10.1161/cir.0000000000001356) | [10.1161/cir.0000000000001396](https://doi.org/10.1161/cir.0000000000001396), [10.1161/cir.0000000000001436](https://doi.org/10.1161/cir.0000000000001436) | `hypertensive-emergencies` |
| [10.1161/cir.0000000000001466](https://doi.org/10.1161/cir.0000000000001466) | [10.1161/cir.0000000000001485](https://doi.org/10.1161/cir.0000000000001485) | `infective-endocarditis` |
| [10.1161/str.0000000000000436](https://doi.org/10.1161/str.0000000000000436) | [10.1161/str.0000000000000449](https://doi.org/10.1161/str.0000000000000449) | `headache-sah` |
| [10.1164/rccm.201703-0548st](https://doi.org/10.1164/rccm.201703-0548st) | [10.1164/rccm.19511erratum](https://doi.org/10.1164/rccm.19511erratum) | `acute-respiratory-failure` |
| [10.1177/17511437251321338](https://doi.org/10.1177/17511437251321338) | [10.1177/17511437251347396](https://doi.org/10.1177/17511437251347396) | `status-epilepticus` |
| [10.1177/23969873221076968](https://doi.org/10.1177/23969873221076968) | [10.1177/23969873221133913](https://doi.org/10.1177/23969873221133913) | `acute-ischemic-stroke` |
| [10.1542/peds.2021-052228](https://doi.org/10.1542/peds.2021-052228) | [10.1542/peds.2021-054063](https://doi.org/10.1542/peds.2021-054063) | `febrile-infant-0-90-days` |
| [10.7326/m19-3602](https://doi.org/10.7326/m19-3602) | [10.7326/l23-0043](https://doi.org/10.7326/l23-0043) | `acute-musculoskeletal-pain` |
| [10.7326/m20-7533](https://doi.org/10.7326/m20-7533) | [10.7326/l23-0043](https://doi.org/10.7326/l23-0043) | `oxygen-therapy-emergency` |

**Guía posterior a valorar en `toxicology`:** víboras americanas, Estados Unidos y Canadá, [10.1016/j.annemergmed.2026.10.019](https://doi.org/10.1016/j.annemergmed.2026.10.019), entrada en PubMed en diciembre de 2026. Sin leer. No se ha comprobado su relación con la guía WMS ya citada.

El resto de guías señaladas son tres guías brasileñas de cardiología, una declaración de NAEMSP y artículos de comentario. En la penúltima ejecución hubo una coincidencia falsa (diabetes tipo 1 de la OMS, por la palabra «first»); está corregida, con prueba.
