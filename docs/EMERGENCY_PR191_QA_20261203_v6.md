# Emergency · Revisión técnica v6 · 03/12/2026

PR191 · copia de revisión local 5190. El paquete firmado 56695 permanece intacto. Solo simulación. Sin validación clínica ni autorización de uso asistencial.

## Biblioteca y pediatría

Se añadió acceso a 31 guías pediátricas y enlace a tratamientos por diagnóstico. La biblioteca muestra títulos y temas ES/PT. Persisten textos originales y traducciones pendientes, especialmente en farmacología portuguesa. Revisar las fichas completas antes de la prueba humana.

## Bloqueos

89 pautas ambulatorias. Motor con 972 escenarios sintéticos, 353 bloqueos esperados, cero discrepancias. Se omitieron campos nulos de conciliación como hace el formulario. Casos nominales correctos en Edge para las 89 pautas. La prueba de peso negativo original no era aplicable a 39 formularios. Al introducir valores inválidos en un campo de edad o peso disponible hubo 80 rechazos locales. Nueve formularios sin esos campos requieren casos específicos. No se forzaron criterios clínicos.

Se corrigió la imposibilidad de contestar explícitamente en negativo en dos pautas de aciclovir y una de cefalexina. La concentración debe cotejarse con el producto. Aciclovir oral para gingivoestomatitis herpética por peso solo en simulación separada, fuera de ficha técnica, sin exportación. Referencia española [Guía-ABE](https://www.guia-abe.es/generalidades-antivirales-de-uso-en-pediatr%C3%ADa). No se ha validado como protocolo portugués. La verificación de seguridad reutiliza el motor por edad y descarta su resultado posológico. Requiere revisión específica.

### Casos que necesitan otra prueba de entrada
- mupirocin-localized-impetigo:invalid-numeric
- hydrocortisone1-eczema-sensitive-mild:invalid-numeric
- methylprednisolone-aceponate-eczema-body-moderate:invalid-numeric
- mometasone-eczema-body-severe:invalid-numeric
- permethrin5-scabies:invalid-numeric
- clotrimazole1-tinea-corporis:invalid-numeric
- clotrimazole1-cutaneous-candida:invalid-numeric
- phenazone-lidocaine-aom-pain:invalid-numeric
- dimeticone4-head-lice:invalid-numeric

## Guías

124 recorridos de decisión ES/PT. 496 vistas comprobadas en dos rutas e idiomas. Las comprobaciones evalúan presentación, enlaces y presencia de ramas, sin validar el contenido médico. Las escalas enlazadas no siempre son calculadoras. La revisión de enlaces no acredita actualización integral de evidencia. Quedan pendientes de contraste clínico las afirmaciones de dosis sin cita directa y la traducción completa del original.

### Interpretación de imágenes clínicas / Interpretação de imagens clínicas

https://www.acr.org/-/media/ACR/Files/Practice-Parameters/CommunicationDiag.pdf

Sin calculadora vinculada en este recorrido.

### Radiografía musculoesquelética / Radiografia musculoesquelética

https://www.nice.org.uk/guidance/ng38/chapter/recommendations

Sin calculadora vinculada en este recorrido.

### Radiografía de tórax / Radiografia do tórax

https://gravitas.acr.org/PPTS/DownloadPreviewDocument?DocId=129&ReleaseId=2 · https://www.acr.org/-/media/ACR/Files/Practice-Parameters/ChestRad.pdf

Sin calculadora vinculada en este recorrido.

### Ecografía clínica en imágenes / Imagens de ecografia clínica

https://www.acep.org/sonoguide/basic/lung

Sin calculadora vinculada en este recorrido.

### Imagen de ECG / Imagem de ECG

https://doi.org/10.36660/abc.20220623

Sin calculadora vinculada en este recorrido.

### Imagen de gasometría / Imagem de gasimetria

https://doi.org/10.4187/respcare.02786

Sin calculadora vinculada en este recorrido.

### Imágenes de piel y heridas / Imagens da pele e feridas

https://doi.org/10.1111/ajd.14599

Sin calculadora vinculada en este recorrido.

### Capturas de TC y RM / Imagens de TC e RM

https://www.facs.org/media/vgfgjpfk/best-practices-guidelines-traumatic-brain-injury.pdf

Sin calculadora vinculada en este recorrido.

### Imágenes oftalmológicas / Imagens oftalmológicas

https://www.college-optometrists.org/clinical-guidance/guidance/guidance-annexes/annex-4-urgency-of-referrals-table

Sin calculadora vinculada en este recorrido.

### Otras imágenes clínicas / Outras imagens clínicas

https://www.imdrf.org/sites/default/files/2025-02/IMDRF_AIML%20WG_GMLP_N88%20Final.pdf

Sin calculadora vinculada en este recorrido.

### Hemorragia intracerebral espontánea / Hemorragia intracerebral espontânea

https://academic.oup.com/esj/article/10/4/1007/8377192

Escalas enlazadas glasgow-coma

### Síndrome coronario agudo / Síndrome coronária aguda

https://doi.org/10.1093/eurheartj/ehad191

Escalas enlazadas heart, grace-2

### Embolia pulmonar / Embolia pulmonar

https://doi.org/10.1016/j.jacc.2025.11.005 · https://professional.heart.org/en/science-news/2026-guideline-for-the-evaluation-and-management-of-acute-pulmonary-embolism

Escalas enlazadas wells-pe, perc, years-pe

### Sepsis y shock / Sépsis e choque

https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026

Escalas enlazadas sofa, sofa-2, news2

### Vía aérea e intubación de secuencia rápida / Via aérea e intubação de sequência rápida

https://das.uk.com/new-das-2025-intubation-guidelines/

Sin calculadora vinculada en este recorrido.

### Vía aérea e intubación rápida pediátrica / Via aérea e intubação rápida pediátrica

https://www.rch.org.au/clinicalguide/guideline_index/Emergency_airway_management/

Sin calculadora vinculada en este recorrido.

### Arritmias y parada cardiaca / Arritmias e paragem cardíaca

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Arritmias en adultos / Arritmias no adulto

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Shock indiferenciado / Choque indiferenciado

https://www.erc.edu/science-research/guidelines/guidelines-2025/

Escalas enlazadas sofa

### Electrolitos / Eletrólitos

https://guidelines.ukkidney.org/hyperkalaemia/

Sin calculadora vinculada en este recorrido.

### Urgencias del potasio / Emergências do potássio

https://www.ukkidney.org/wp-content/uploads/drupal-archive/documents/FINAL%20VERSION%20-%20UKKA%20CLINICAL%20PRACTICE%20GUIDELINE%20-%20MANAGEMENT%20OF%20HYPERKALAEMIA%20IN%20ADULTS%20-%20UPDATED%20JULY%202026_0.pdf

Sin calculadora vinculada en este recorrido.

### Urgencias del calcio y el magnesio / Emergências do cálcio e magnésio

https://pmc.ncbi.nlm.nih.gov/articles/PMC8117371/ · https://www.endocrinology.org/media/4277/emergency-guidance_acute-hypercalcaemia-in-adults.pdf

Sin calculadora vinculada en este recorrido.

### Perfusiones de sedoanalgesia en UCI / Perfusões de sedoanalgesia em cuidados intensivos

https://sccm.org/clinical-resources/guidelines/guidelines/focused-update-padis-guideline

Sin calculadora vinculada en este recorrido.

### Antibioterapia empírica / Antibioterapia empírica

https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026

Sin calculadora vinculada en este recorrido.

### Toxicología / Toxicologia

https://doi.org/10.1161/CIR.0000000000001380 · https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-and-pediatric-special-circumstances-of-resuscitation

Escalas enlazadas glasgow-coma

### Urgencias pediátricas / Urgências pediátricas

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Sedación pediátrica para procedimientos / Sedação pediátrica para procedimentos

https://www.rch.org.au/clinicalguide/guideline_index/Procedural_sedation/

Sin calculadora vinculada en este recorrido.

### Soporte respiratorio agudo pediátrico / Suporte respiratório agudo pediátrico

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Infección del SNC en pediatría / Infeção do SNC em pediatria

https://www.who.int/publications/i/item/9789240108042

Sin calculadora vinculada en este recorrido.

### Cetoacidosis diabética pediátrica / Cetoacidose diabética pediátrica

https://www.rch.org.au/clinicalguide/guideline_index/Diabetic_ketoacidosis/

Sin calculadora vinculada en este recorrido.

### Sepsis pediátrica / Sépsis pediátrica

https://sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-the-management-of-sepsis-and-septic-shock-in

Sin calculadora vinculada en este recorrido.

### Urgencias hematooncológicas pediátricas / Urgências hemato-oncológicas pediátricas

https://www.rch.org.au/clinicalguide/guideline_index/Fever_and_suspected_or_confirmed_neutropenia/

Sin calculadora vinculada en este recorrido.

### Ahogamiento e hipotermia pediátricos / Afogamento e hipotermia em pediatria

https://www.erc.edu/media/03xnpjmj/gl2025-09-pls-e.pdf

Sin calculadora vinculada en este recorrido.

### Cuerpos extraños en pediatría / Corpos estranhos em pediatria

https://www.rch.org.au/clinicalguide/guideline_index/Foreign_body_ingestion/

Sin calculadora vinculada en este recorrido.

### Emergencia hipertensiva pediátrica / Emergência hipertensiva pediátrica

https://www.pch.health.wa.gov.au/~/media/Files/Hospitals/PCH/General-documents/Health-professionals/MedicationMonographs/Labetalol.pdf

Sin calculadora vinculada en este recorrido.

### Trauma grave pediátrico / Trauma grave pediátrico

https://www.rch.org.au/clinicalguide/guideline_index/Major_paediatric_trauma_the_primary_survey/

Sin calculadora vinculada en este recorrido.

### Traumatismo craneal pediátrico / Traumatismo craniano pediátrico

https://www.rch.org.au/clinicalguide/guideline_index/Head_injury/

Sin calculadora vinculada en este recorrido.

### Crisis suprarrenal pediátrica / Crise suprarrenal pediátrica

https://www.rch.org.au/clinicalguide/guideline_index/Adrenal_crisis_and_acute_adrenal_insufficiency/

Sin calculadora vinculada en este recorrido.

### Quemaduras pediátricas / Queimaduras pediátricas

https://www.rch.org.au/clinicalguide/guideline_index/Burns/

Sin calculadora vinculada en este recorrido.

### Toxicología pediátrica / Toxicologia pediátrica

https://www.rch.org.au/clinicalguide/guideline_index/Poisoning_-_Acute_Guidelines_For_Initial_Management/

Sin calculadora vinculada en este recorrido.

### Asma aguda pediátrica / Asma aguda pediátrica

https://ginasthma.org/2026-gina-strategy-report/

Sin calculadora vinculada en este recorrido.

### Medicación de urgencias pediátricas / Medicação de urgência pediátrica

https://www.erc.edu/science-research/guidelines/guidelines-2025/

Sin calculadora vinculada en este recorrido.

### Medicación ambulatoria pediátrica / Medicação de ambulatório pediátrica

https://www.rch.org.au/clinicalguide/

Sin calculadora vinculada en este recorrido.

### Fluidoterapia IV pediátrica / Fluidoterapia IV pediátrica

https://www.nice.org.uk/guidance/ng29/chapter/recommendations

Sin calculadora vinculada en este recorrido.

### Urgencias electrolíticas pediátricas / Urgências eletrolíticas pediátricas

https://www.rch.org.au/clinicalguide/guideline_index/Hyperkalaemia/

Sin calculadora vinculada en este recorrido.

### Transfusión y hemorragia grave pediátricas / Transfusão e hemorragia grave em pediatria

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Lactante febril de 0 a 90 días / Lactente febril dos 0 aos 90 dias

https://cps.ca/en/documents/position/management-of-well-appearing-febrile-young-infants-aged-90-days

Sin calculadora vinculada en este recorrido.

### Bronquiolitis / Bronquiolite

https://www.nice.org.uk/guidance/ng9/chapter/1-recommendations · https://www.nice.org.uk/guidance/ng9/chapter/Recommendations

Sin calculadora vinculada en este recorrido.

### Crup / Crupe

https://www.rch.org.au/clinicalguide/guideline_index/Croup_Laryngotracheobronchitis/

Sin calculadora vinculada en este recorrido.

### Deshidratación y shock pediátricos / Desidratação e choque em pediatria

https://www.nice.org.uk/guidance/ng254/chapter/Antibiotic-therapy-intravenous-fluid-and-oxygen · https://www.nice.org.uk/guidance/ng29/chapter/Recommendations

Sin calculadora vinculada en este recorrido.

### Shock pediátrico / Choque pediátrico

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines

Sin calculadora vinculada en este recorrido.

### Arritmias pediátricas / Arritmias pediátricas

https://www.resus.org.uk/sites/default/files/2026-02/RCUK%20Paediatric%20emergency%20algorithms%20and%20resources%20Feb%2026%20V6.pdf

Sin calculadora vinculada en este recorrido.

### Parada cardiaca pediátrica / Paragem cardíaca pediátrica

https://www.erc.edu/media/03xnpjmj/gl2025-09-pls-e.pdf

Sin calculadora vinculada en este recorrido.

### Estado epiléptico pediátrico / Estado de mal epilético pediátrico

https://www2.healthservice.hse.ie/files/584/

Sin calculadora vinculada en este recorrido.

### Traumatismo y hemorragia grave / Trauma e hemorragia grave

https://link.springer.com/article/10.1186/s13054-023-04327-7

Escalas enlazadas glasgow-coma

### Grandes quemados / Grandes queimados

https://pubmed.ncbi.nlm.nih.gov/38051821/

Sin calculadora vinculada en este recorrido.

### Inhalación de humo y lesión tóxica / Inalação de fumo e lesão tóxica

https://www.cdc.gov/carbon-monoxide/hcp/clinical-guidance/index.html

Sin calculadora vinculada en este recorrido.

### Urgencias obstétricas / Urgências obstétricas

https://www.acog.org/community/districts-and-sections/district-ii/programs-and-resources/safe-motherhood-initiative/severe-hypertension

Sin calculadora vinculada en este recorrido.

### Emergencias hipertensivas / Emergências hipertensivas

https://doi.org/10.1161/CIR.0000000000001356

Sin calculadora vinculada en este recorrido.

### Selección de antihipertensivos IV / Seleção de anti-hipertensores IV

https://academic.oup.com/eurheartj/article/45/38/3912/7741010

Sin calculadora vinculada en este recorrido.

### Insuficiencia respiratoria aguda / Insuficiência respiratória aguda

https://doi.org/10.1093/ajrccm/aamag302

Escalas enlazadas news2

### Asma aguda grave / Asma aguda grave

https://ginasthma.org/wp-content/uploads/2026/05/GINA-2026-Strategy-Report-WMS.pdf

Sin calculadora vinculada en este recorrido.

### Agudización de EPOC / Exacerbação da DPOC

https://goldcopd.org/wp-content/uploads/2026/01/GOLD-REPORT-2026-v1.3-8Dec2025_WMV2.pdf

Sin calculadora vinculada en este recorrido.

### Hemoptisis de riesgo vital / Hemoptises com risco de vida

https://pmc.ncbi.nlm.nih.gov/articles/PMC10289864/

Sin calculadora vinculada en este recorrido.

### Oxigenoterapia en urgencias / Oxigenoterapia na urgência

https://www.brit-thoracic.org.uk/clinical-resources/clinical-information-by-subject/oxygen/

Sin calculadora vinculada en este recorrido.

### Oxígeno nasal de alto flujo / Oxigénio nasal de alto fluxo

https://academic.oup.com/ajrccm/article/212/9/2135/8721554 · https://publications.ersnet.org/lookup/pmid/34649974

Sin calculadora vinculada en este recorrido.

### Ventilación no invasiva / Ventilação não invasiva

https://academic.oup.com/ajrccm/article/212/9/2135/8721554 · https://member.thoracic.org/statements/resources/cc/niv-guidelines.pdf

Sin calculadora vinculada en este recorrido.

### Neumotórax a tensión / Pneumotórax hipertensivo

https://www.erc.edu/media/wwufbysp/gl2025-06-spec-circ-e.pdf

Sin calculadora vinculada en este recorrido.

### Observación y alta / Observação e alta

https://www.acep.org/siteassets/new-pdfs/policy-statements/emergency-department-observation-services.pdf

Sin calculadora vinculada en este recorrido.

### Estado epiléptico / Estado de mal epilético

https://www.nice.org.uk/guidance/ng217/chapter/treating-status-epilepticus-repeated-or-cluster-seizures-and-prolonged-seizures

Escalas enlazadas glasgow-coma

### Cefalea y hemorragia subaracnoidea / Cefaleia e hemorragia subaracnoideia

https://doi.org/10.1161/STR.0000000000000436

Escalas enlazadas glasgow-coma

### Infección del sistema nervioso central / Infeção do sistema nervoso central

https://www.who.int/publications/i/item/9789240108042

Escalas enlazadas glasgow-coma

### Efecto de masa intracraneal traumático / Efeito de massa intracraniano traumático

https://www.facs.org/media/vgfgjpfk/best-practices-guidelines-traumatic-brain-injury.pdf

Escalas enlazadas glasgow-coma

### Compresión medular aguda / Compressão medular aguda

https://www.nice.org.uk/guidance/ng234/resources/metastatic-spinal-cord-compression-initial-assessment-and-management-pdf-13134700768

Sin calculadora vinculada en este recorrido.

### Cola de caballo y cono medular / Cauda equina e cone medular

https://gettingitrightfirsttime.co.uk/wp-content/uploads/2026/04/National-Suspected-Cauda-Equina-Pathway-March-2026.pdf

Sin calculadora vinculada en este recorrido.

### Hemorragia digestiva alta / Hemorragia digestiva alta

https://www.esge.com/assets/downloads/pdfs/guidelines/2026_a-2863-8314.pdf

Escalas enlazadas glasgow-blatchford

### Hemorragia digestiva baja / Hemorragia digestiva baixa

https://www.esge.com/assets/downloads/pdfs/guidelines/2021_a_1496_8969.pdf

Sin calculadora vinculada en este recorrido.

### Isquemia mesentérica aguda / Isquemia mesentérica aguda

https://doi.org/10.1016/j.ejvs.2025.06.010

Sin calculadora vinculada en este recorrido.

### Abdomen agudo / Abdómen agudo

https://acsearch.acr.org/docs/69467/Narrative/

Sin calculadora vinculada en este recorrido.

### Aneurisma de aorta abdominal / Aneurisma da aorta abdominal

https://www.sciencedirect.com/science/article/pii/S1078588423008894 · https://esvs.org/guideline/2024-abdominal-aorto-iliac-artery-aneurysms-guidelines/

Sin calculadora vinculada en este recorrido.

### Urgencias urológicas / Urgências urológicas

https://uroweb.org/guidelines/urolithiasis/chapter/guidelines

Sin calculadora vinculada en este recorrido.

### Urgencias endocrinas y metabólicas / Urgências endócrinas e metabólicas

https://www.endocrinology.org/clinical-practice/clinical-guidance/adrenal-crisis/

Sin calculadora vinculada en este recorrido.

### Crisis suprarrenal / Crise suprarrenal

https://www.endocrinology.org/clinical-practice/clinical-guidance/adrenal-crisis/

Sin calculadora vinculada en este recorrido.

### Tormenta tiroidea / Tempestade tiroideia

https://doi.org/10.1530/ETJ-26-0043

Sin calculadora vinculada en este recorrido.

### Coma mixedematoso / Coma mixedematoso

https://doi.org/10.1530/ETJ-26-0044

Sin calculadora vinculada en este recorrido.

### Cetoacidosis diabética y estado hiperosmolar / Cetoacidose diabética e estado hiperosmolar

https://doi.org/10.2337/dc26-S016 · https://doi.org/10.2337/dci24-0032

Sin calculadora vinculada en este recorrido.

### Urgencias del equilibrio ácido-base / Urgências do equilíbrio ácido-base

https://pmc.ncbi.nlm.nih.gov/articles/PMC6695455/

Sin calculadora vinculada en este recorrido.

### Lesión renal aguda y nefrología / Lesão renal aguda e nefrologia

https://kdigo.org/guidelines/acute-kidney-injury/

Sin calculadora vinculada en este recorrido.

### Rabdomiólisis / Rabdomiólise

https://tsaco.bmj.com/content/7/1/e000836 · https://pmc.ncbi.nlm.nih.gov/articles/PMC8804685/

Sin calculadora vinculada en este recorrido.

### Insuficiencia hepática aguda / Insuficiência hepática aguda

https://doi.org/10.14309/ajg.0000000000002340

Escalas enlazadas glasgow-coma

### Pancreatitis / Pancreatite

https://journals.lww.com/ajg/fulltext/2024/03000/american_college_of_gastroenterology_guidelines_.14.aspx

Sin calculadora vinculada en este recorrido.

### Hematología y oncología / Hematologia e oncologia

https://www.nice.org.uk/guidance/cg151/resources/neutropenic-sepsis-prevention-and-management-in-people-with-cancer-pdf-35109626262469 · https://www.nice.org.uk/guidance/cg151/chapter/recommendations

Sin calculadora vinculada en este recorrido.

### Reversión de la anticoagulación / Reversão da anticoagulação

https://www.ema.europa.eu/en/documents/product-information/ondexxya-epar-product-information_en.pdf

Sin calculadora vinculada en este recorrido.

### Seguridad en la selección de medicamentos / Segurança na seleção de medicamentos

https://www.who.int/publications/i/item/9789240062764

Sin calculadora vinculada en este recorrido.

### Urgencias oftalmológicas / Urgências oftalmológicas

https://www.college-optometrists.org/clinical-guidance/clinical-management-guidelines/trauma_chemical

Sin calculadora vinculada en este recorrido.

### Urgencias de otorrinolaringología / Urgências de otorrinolaringologia

https://www.entuk.org/_userfiles/pages/files/resources/adult_sore_throat_clinical_guideline.pdf

Sin calculadora vinculada en este recorrido.

### Dermatología grave / Dermatologia grave

https://onlinelibrary.wiley.com/doi/full/10.1111/ddg.15515

Sin calculadora vinculada en este recorrido.

### Infecciones de tejidos blandos / Infeções dos tecidos moles

https://www.idsociety.org/practice-guideline/skin-and-soft-tissue-infections/

Sin calculadora vinculada en este recorrido.

### Urgencias ortopédicas / Urgências ortopédicas

https://www.nice.org.uk/guidance/ng38

Sin calculadora vinculada en este recorrido.

### Dolor musculoesquelético agudo / Dor musculoesquelética aguda

https://www.acponline.org/acp-newsroom/acp-aafp-release-new-guideline-for-treatment-of-non-low-back-pain-from-musculoskeletal-injuries-in

Sin calculadora vinculada en este recorrido.

### Procedimientos de urgencias / Procedimentos de urgência

https://www.who.int/publications/i/item/9789240121805

Sin calculadora vinculada en este recorrido.

### Urgencias geriátricas / Urgências geriátricas

https://www.bgs.org.uk/resources/silver-book-ii-holistic-assessment-of-older-people

Sin calculadora vinculada en este recorrido.

### Síndrome confusional agudo / Síndrome confusional aguda

https://www.nice.org.uk/guidance/cg103/chapter/Recommendations · https://www.nice.org.uk/guidance/cg103/chapter/Recommendations

Sin calculadora vinculada en este recorrido.

### Síncope, caídas y fragilidad / Síncope, quedas e fragilidade

https://www.nice.org.uk/guidance/cg109/chapter/Recommendations · https://www.nice.org.uk/guidance/CG109/chapter/recommendations

Sin calculadora vinculada en este recorrido.

### Urgencias psiquiátricas / Urgências psiquiátricas

https://www.acep.org/siteassets/new-pdfs/clinical-policies/severe-agitation-cp.pdf

Sin calculadora vinculada en este recorrido.

### Riesgo de suicidio / Risco de suicídio

https://www.nice.org.uk/guidance/ng225/chapter/recommendations

Sin calculadora vinculada en este recorrido.

### Abstinencia alcohólica / Abstinência alcoólica

https://www.asam.org/docs/default-source/quality-science/the_asam_clinical_practice_guideline_on_alcohol-1.pdf

Sin calculadora vinculada en este recorrido.

### Urgencias ambientales / Urgências ambientais

https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/special-circumstances-guidelines

Sin calculadora vinculada en este recorrido.

### Enfermedades infecciosas en urgencias / Doenças infecciosas na urgência

https://sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026

Escalas enlazadas curb65, news2

### Dolor torácico no coronario / Dor torácica não coronária

https://www.jacc.org/doi/full/10.1016/j.jacc.2021.07.053 · https://professional.heart.org/en/science-news/2021-guideline-for-the-evaluation-and-diagnosis-of-chest-pain

Escalas enlazadas heart

### Insuficiencia cardiaca aguda / Insuficiência cardíaca aguda

https://academic.oup.com/eurheartj/article/47/38/5346/8766302 · https://www.escardio.org/guidelines/clinical-practice-guidelines/all-esc-practice-guidelines/heart-failure

Sin calculadora vinculada en este recorrido.

### Shock cardiogénico / Choque cardiogénico

https://www.jacc.org/doi/10.1016/j.jacc.2025.02.018 · https://www.acc.org/about-acc/press-releases/2025/03/18/19/19/american-college-of-cardiology-issues-concise-clinical-guidance-on-evaluation-and-management-of-cardiogenic-shock

Sin calculadora vinculada en este recorrido.

### Perfusiones de vasoactivos e inotrópicos / Perfusões de vasoativos e inotrópicos

https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026

Sin calculadora vinculada en este recorrido.

### Síndrome aórtico agudo / Síndrome aórtica aguda

https://academic.oup.com/eurheartj/article/45/36/3538/7738955

Sin calculadora vinculada en este recorrido.

### Taponamiento cardiaco y urgencias pericárdicas / Tamponamento cardíaco e urgências pericárdicas

https://doi.org/10.1093/eurheartj/ehaf192

Sin calculadora vinculada en este recorrido.

### Valvulopatía crítica / Valvulopatia crítica

https://academic.oup.com/eurheartj/article/46/44/4635/8234488 · https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/All-ESC-Practice-Guidelines/Valvular-Heart-Disease

Sin calculadora vinculada en este recorrido.

### Endocarditis infecciosa / Endocardite infeciosa

https://academic.oup.com/eurheartj/article/44/39/3948/7243107

Sin calculadora vinculada en este recorrido.

### Trombosis venosa profunda / Trombose venosa profunda

https://www.nice.org.uk/guidance/ng158/chapter/recommendations

Escalas enlazadas wells-dvt

### Complicaciones de dispositivos / Complicações de dispositivos

https://www.heartrhythmjournal.com/article/S1547-5271%2826%2902264-2/fulltext · https://professional.heart.org/en/science-news/periprocedural-management-and-multidisciplinary-care-pathways-for-patients-with-cardiac-implantable

Sin calculadora vinculada en este recorrido.

### Integración de ECG y ecografía clínica / Integração de ECG e ecografia clínica

https://doi.org/10.1161/CIR.0000000000001106

Sin calculadora vinculada en este recorrido.

### Ecografía clínica a pie de cama / Ecografia à cabeceira do doente

https://www.acep.org/siteassets/new-pdfs/policy-statements/ultrasound-guidelines--emergency-point-of-care-and-clinical-ultrasound-guidelines-in-medicine.pdf

Sin calculadora vinculada en este recorrido.

### Escalas y calculadoras clínicas / Escalas e calculadoras clínicas

https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/

Escalas enlazadas news2, sofa, sofa-2, heart, grace-2, wells-pe, wells-dvt, perc, years-pe, glasgow-blatchford, curb65, nihss, glasgow-coma

### Apoyo diagnóstico en la nota clínica / Apoio ao diagnóstico na nota clínica

https://www.edpb.europa.eu/documents/guideline/guidelines-012025-on-pseudonymisation_en

Sin calculadora vinculada en este recorrido.

### Revisión humana final / Revisão humana final

https://github.com/JuanCopado/Emergency/blob/0d0fd3119bdd9a5cf75407849282d759353402c1/AGENTS.md

Sin calculadora vinculada en este recorrido.
