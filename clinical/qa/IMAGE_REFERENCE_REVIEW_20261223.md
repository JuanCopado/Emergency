# Revisión de evidencia: ECG, gasometría, TC/RM y ojo

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud diagnóstica.

**Fecha:** 23/12/2026. **Expedientes aceptados el 23/12/2026:** `ECG-REF-20261223`, `GAS-REF-20261223`, `CT-REF-20261223`, `EYE-REF-20261223`, versión 1.
Continúa [gasometría, TC y ojo](IMAGE_REFERENCE_REVIEW_GAS_CT_EYE_20261120.md) y [ECG](IMAGE_REFERENCE_REVIEW_ECG_POCUS_20261120.md) del 20/11/2026.

Revisión autorizada por el Dr. Juan Copado Ceballos el 23/12/2026 como PR en borrador: «si a los bolos pediátricos y a los módulos de imagen». Esa respuesta no aceptaba el resultado ni autorizaba la fusión.

## Resultado

- **Hecho:** ninguna fuente consultada contradice el texto actual de los cuatro módulos. No se cambia ese texto.
- **Hecho:** hay seis correcciones publicadas que el expediente de noviembre no citaba. Ninguna afecta a estos módulos.
- **Hecho:** `ecg-image` y `ct-mri-screenshot` tienen párrafos añadidos el 24/11/2026, posteriores a la aceptación del 20/11/2026.
- **Decisión del propietario, 23/12/2026:** los cuatro marcos quedan aceptados sin cambiar su texto, con una ventana de revisión de 90 días. Próxima revisión: hasta el 23/03/2027.

## Texto revisado

SHA-256 de cada sección de [`image-modalities.md`](../modules/image-modalities.md), desde su `##` hasta el siguiente.

| Módulo | SHA-256 actual | Frente a lo aceptado el 20/11/2026 |
|---|---|---|
| `blood-gas-image` | `4f6b62a9e4d4f2b614c9a9d98087bf4d6930db6b09c6e275b4e3e2dd1b372163` | Igual |
| `ophthalmology-image` | `81c99096193fd15a99ab67b2e16294b3fb4adfc62b04dc4cb7d174a32da948c6` | Igual |
| `ct-mri-screenshot` | `fe1efe42dce7bca02ad14eb03415f1e62a6aa68907397b339e625c826d4bea0c` | Dos párrafos nuevos |
| `ecg-image` | `22b86689405dd1c98c9728edaf2bb3296c638c17c0959fa5d7beff06f94dd5b1` | Un párrafo nuevo |

Los párrafos nuevos son salvaguardas de R54, autorizadas en [MED-DEC-R46-01 y MED-DEC-R46-02](R54_MEDICAL_OWNER_DECISIONS_20261124.md). Solo restringen: lectura médica directa, estudio DICOM completo y prohibición de excluir hemorragia o ictus con cortes sueltos. El acta no cambió la aceptación bibliográfica, así que la respuesta registrada abajo es la primera que los cubre como parte de la referencia.

## ECG

| Clave | Fuente | Comprobado el 23/12/2026 |
|---|---|---|
| E1 | SBC 2022, [10.36660/abc.20220623](https://doi.org/10.36660/abc.20220623) | Pasajes leídos: calibración (1 mV = 10 mm) y Peñaloza-Tranchesi (§6.1.2). [Fe de erratas de 2022](https://doi.org/10.36660/abc.20220846) sobre Sokolow-Lyon en atletas y duración del QRS: no aparecen en el módulo. |
| E2 | ACC 2022, [10.1016/j.jacc.2022.08.750](https://doi.org/10.1016/j.jacc.2022.08.750) | Texto completo accesible; leídos §5.2 y tabla 1 (de Winter y Wellens). [Corrección de 2024](https://doi.org/10.1016/j.jacc.2024.07.009): el IAM posterior exige ≥0,5 mm en V7–V9 (decía ≤0,5) y las T hiperagudas son simétricas (decía asimétricas). El módulo no usa ninguno de los dos. |
| E3 | ACC/AHA 2025, [10.1161/CIR.0000000000001309](https://doi.org/10.1161/CIR.0000000000001309) | Leído el apartado de ECG inicial: ECG seriados si el primero no es diagnóstico. Correcciones de [abril](https://doi.org/10.1161/CIR.0000000000001328), [junio](https://doi.org/10.1161/CIR.0000000000001346) y [noviembre de 2025](https://doi.org/10.1161/CIR.0000000000001397): ezetimiba, TTPa con fibrinólisis (50–70 s) y enoxaparina en ICP (0,3 mg/kg, no 0,3 mg). No tratan del ECG; `cardiovascular.md` ya recoge las dos últimas. |
| E4 | de Winter 2008, [10.1056/NEJMc0804737](https://doi.org/10.1056/NEJMc0804737) | Leída la descripción: descenso ascendente de 1 a 3 mm en el punto J, V1–V6, con T altas y simétricas. Coincide. |
| E5 | Lutz 2021, [10.1161/CIRCULATIONAHA.121.053333](https://doi.org/10.1161/CIRCULATIONAHA.121.053333) | Leído completo. Wellens A bifásica y B invertida simétrica. Coincide. |
| E6 | AHA/ACC 2021, dolor torácico, [10.1016/j.jacc.2021.07.052](https://doi.org/10.1016/j.jacc.2021.07.052) | Leída la tabla de contraindicaciones de las pruebas de esfuerzo: incluye angina inestable de alto riesgo. |
| E7 | ISHNE-HRS 2017, [10.1111/anec.12447](https://doi.org/10.1111/anec.12447) | Leído el pasaje que impide equiparar el registro ambulatorio al ECG estándar. |
| E8, E9 | RCUK 2025, [soporte vital avanzado](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines) y [circunstancias especiales](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/special-circumstances-guidelines) | Publicadas el 27/10/2025, sin versión posterior indicada. Leídos los signos de riesgo vital y la hiperpotasemia con cambios en el ECG. |
| E10 | Santos 2017, [10.1016/j.jelectrocard.2017.07.009](https://doi.org/10.1016/j.jelectrocard.2017.07.009) | Sin avisos en PubMed. No releído. |

- **Inferencia, ya aceptada en noviembre:** «no hacer prueba de esfuerzo si se sospecha Wellens» aplica E6 a Wellens. E3 y E6 no nombran ese patrón.
- **Omisión menor:** E2 y E5 piden ausencia de ondas Q precordiales en Wellens y el módulo no lo dice. El texto actual es más sensible y termina igual, en valoración cardiológica urgente. No se propone cambio.

## Gasometría

| Clave | Fuente | Comprobado el 23/12/2026 |
|---|---|---|
| G1 | AARC 2013, [10.4187/respcare.02786](https://doi.org/10.4187/respcare.02786) | Sigue en el catálogo oficial. Leídos indicaciones, metadatos y límites: la PO₂ venosa no sustituye a la arterial y la capilar no sirve para valorar oxigenación. |
| G2 | AARC capilar 2022, [10.4187/respcare.10151](https://doi.org/10.4187/respcare.10151) | Sigue en el catálogo oficial, sin avisos en PubMed. No releída. |
| G3 | ANZSRS 2024, [10.1111/imj.16439](https://doi.org/10.1111/imj.16439) | Leídas las recomendaciones de manejo: analizar en 15 min y evacuar burbujas en 30 s. El módulo no fija plazos. |
| G4 | [ATS, interpretación de gasometrías](https://site.thoracic.org/assemblies/cc/clinical-education/interpretation-of-abgs) | Leídos los pasos 1 a 4. Sin fecha editorial. |
| G5 | Definición global de SDRA 2024, [10.1164/rccm.202303-0558WS](https://doi.org/10.1164/rccm.202303-0558WS) | **Texto completo leído por primera vez.** Confirma que P/F no basta: exige factor de riesgo, plazo de 1 semana, imagen y soporte según categoría. |

La búsqueda en PubMed no halló una guía de gasometría más reciente.

## TC y RM

| Clave | Fuente | Comprobado el 23/12/2026 |
|---|---|---|
| C1 | ACR–ASNR–SPR, TC de cabeza, [revisión 2025, resolución 20](https://gravitas.acr.org/PPTS/GetDocumentView?docId=76) | **Apartado IV leído por primera vez**, en la vista PDF oficial: cortes axiales contiguos de hasta 5 mm, reconstrucciones en otros planos, dos filtros y ventanas de cerebro, hueso y partes blandas. |
| C2 | [ACS, traumatismo craneoencefálico, 2024](https://www.facs.org/media/vgfgjpfk/best-practices-guidelines-traumatic-brain-injury.pdf) | Leído el apartado de imagen: cisternas, línea media, colecciones y planos. Una TC negativa no excluye traumatismo craneoencefálico. |
| C3 | [DICOM PS3.3 §C.7.6.2](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.7.6.2.html) | La edición vigente es **2026e**; el registro citaba 2026d. Orientación, posición y espaciado respaldan lo mismo. No se compararon las dos ediciones línea a línea. |

## Ojo

| Clave | Fuente | Comprobado el 23/12/2026 |
|---|---|---|
| O1 | [College of Optometrists, anexo 4](https://www.college-optometrists.org/clinical-guidance/guidance/guidance-annexes/annex-4-urgency-of-referrals-table) | Leído. Las seis alertas del módulo figuran como urgentes. Sin fecha. |
| O2 | [Lesión química](https://www.college-optometrists.org/clinical-guidance/clinical-management-guidelines/trauma_chemical), v14, 13/03/2026 | Vigente: irrigar de inmediato. Detalle para miembros no leído. |
| O3 | [AAO, globo abierto](https://www.aao.org/education/disease-review/open-globe-injury), 01/08/2020 | Leído: retrasar la tonometría hasta descartar globo abierto y evitar presión. Respalda «pressure (when safe)». |
| O4 | AHA, oclusión de arteria central de la retina, 2021, [10.1161/STR.0000000000000366](https://doi.org/10.1161/STR.0000000000000366) | Resumen oficial leído. La [corrección de 2021](https://doi.org/10.1161/STR.0000000000000374) solo añade el aval de la academia de neurología. |
| O5 | [Cierre angular](https://www.college-optometrists.org/clinical-guidance/clinical-management-guidelines/primaryangleclosure_primaryangleclosureglaucoma_pa), v18, 01/09/2026 | Vigente: derivación el mismo día. |
| O6 | [Celulitis preseptal y orbitaria](https://www.college-optometrists.org/clinical-guidance/clinical-management-guidelines/cellulitis_preseptalandorbital), v15, 14/10/2025 | Vigente: urgencia el mismo día. |
| O7, nueva | AAO, cierre angular primario, febrero de 2026, [10.1016/j.ophtha.2025.12.030](https://doi.org/10.1016/j.ophtha.2025.12.030) | No citada en noviembre. Leídos los pasajes sobre crisis aguda: bajar la presión con prontitud. Concuerda con escalar de forma urgente. |

O1 a O6 son las claves E1 a E6 del expediente de noviembre.

## Límites

- Lectura dirigida a los pasajes que sostienen el módulo. Solo G5 y E5 se leyeron completos.
- Los datos de artículos y avisos de corrección proceden de PubMed. Las páginas de sociedades y editores se leyeron con Firecrawl, porque la red del entorno no permite abrirlas directamente.
- En PubMed se revisaron los primeros resultados de cada búsqueda, no la totalidad.
- No se mide exactitud diagnóstica, lectura automática ni rendimiento con imágenes reales.

## Decisiones del propietario

Versión examinada: `722f4a6` del PR #348. A tres preguntas numeradas (1, límites PED-BOL-01 a 03 del PR #347; 2, renovar la referencia de los cuatro módulos; 3, pasar su ventana de 30 a 90 días), el Dr. Juan Copado Ceballos respondió el 23/12/2026 en la sesión de trabajo: «1 2 3 si». Se registra como SÍ a las cinco decisiones de esta tabla. No cambia el estado clínico ni autoriza la fusión, que se autorizó aparte el mismo día: «si, fusiona el 347 y el 348».

| ID | Pregunta | Respuesta |
|---|---|---|
| `GAS-REF-20261223` | ¿Aceptas el marco de referencia de `blood-gas-image`, sin cambios de texto? | SÍ |
| `CT-REF-20261223` | ¿Aceptas el de `ct-mri-screenshot`, con los dos párrafos de R54 y DICOM 2026e? | SÍ |
| `ECG-REF-20261223` | ¿Aceptas el de `ecg-image`, con el párrafo de R54? | SÍ |
| `EYE-REF-20261223` | ¿Aceptas el de `ophthalmology-image`, con la guía AAO 2026 añadida? | SÍ |
| `IMG-VENT-01` | ¿Pasas la ventana de revisión de estos cuatro módulos de 30 a 90 días? | SÍ |

**Aplicado:** fecha de revisión 23/12/2026, versión registrada y expediente de cada módulo; ventana de 90 días en `review_policy.module_days`, sin bajar su prioridad `high`; retirada de la prórroga hasta el 19/01/2027 en estos cuatro módulos.

**Sobre `IMG-VENT-01`:** con 30 días, la renovación vencía el 22/01/2027, solo tres días después de la prórroga. La [política del 22/12/2026](REVIEW_WINDOW_POLICY_20261222.json) había mantenido 30 días porque estos módulos ordenan actuar con urgencia. **Motivos presentados:** `chest-xray` y `skin-wound-image` también señalan urgencias y ya usan 90 días; los cuatro carecen de dosis, y en 33 días ninguna fuente obligó a cambiar el texto. **Riesgo aceptado:** una guía nueva podría tardar hasta 90 días en revisarse, en lugar de 30.
