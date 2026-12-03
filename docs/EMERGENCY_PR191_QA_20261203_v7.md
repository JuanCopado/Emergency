# Emergency · Revisión técnica de escalas y fórmulas · 03/12/2026

Rama local fix/idioma-pr191 sobre d2f45fe1. No publicado, sin cambios en el paquete firmado. CLINICALLY_PENDING. Solo casos ficticios. La revisión técnica no autoriza asistencia clínica.

## Alcance

135 escalas y 45 fórmulas. Los 13 formularios previos se conservan y el perfil de revisión añade 167 entradas al servicio local. Se mantienen las reglas aritméticas del motor. Las fichas pueden exigir puntuaciones adjudicadas previamente. GRACE 2.0 y C-SSRS remiten al instrumento oficial. SAPS 3, mMRC, gravedad de intoxicación, Wong-Baker, fragilidad clínica y Barthel tienen condiciones específicas de acceso o introducción de resultados. No se reproducen instrumentos restringidos.

## Reproducción

En Windows, usar el entorno Python y modelo OCR de la instalación de revisión. Definir EMERGENCY_SCORE_REVIEW=1 solo en el proceso de revisión y ejecutar scripts/run_local_review.py con --ui-port 5191 y --ocr-model seguido de la ruta local verificada. El perfil alternativo usa 8775–8777. Abrir http://127.0.0.1:5191/scores?reviewLang=es. El perfil anterior conserva los 13 formularios.

## QA

66 pruebas Python y 52 de interfaz correctas. Los 45 ejemplos de referencia se compararon con cifras y unidades. Las 122 escalas añadidas se compararon con el mismo motor mediante entradas sintéticas. Esto permite comprobar la conexión, sin constituir una validación independiente de las reglas. Se probaron 720 recorridos en Edge, 180 por idioma en español, portugués, inglés y chino simplificado. Diez idiomas parciales no tienen traducción clínica completa. La prueba de apertura verifica que aparece el resultado o el enlace oficial. No certifica fidelidad lingüística ni validez clínica. La categoría solo se muestra si existe en el motor o si está documentada expresamente. Otros cálculos muestran contexto de uso y limitaciones. Persisten textos de origen y traducciones automáticas por revisar. Hay que comprobar todos los casos límite, las variantes de las reglas y la adecuación de los campos antes de la prueba humana.

## Referencias complementarias

- [NIHSS · NINDS, marzo de 2025](https://www.ninds.nih.gov/sites/default/files/2025-03/KnowStroke_NIHStrokeScale_March2025_508c.pdf)
- [NEWS2 · Royal College of Physicians](https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/)
- [C-SSRS · traducciones oficiales](https://cssrs.columbia.edu/the-columbia-scale-c-ssrs/translations/)
- [Fragilidad · Dalhousie](https://www.dal.ca/sites/gmr/our-tools/translations.html)
- [CKD-EPI 2021 · NKF](https://www.kidney.org/professionals/ckd-epi-creatinine-equation-2021)
- [Categorías de filtrado · NKF](https://www.kidney.org/how-to-classify-ckd)
- [Cockcroft-Gault · NKF](https://www.kidney.org/professionals/kdoqi/cockcroft-gault-equation-estimating-creatinine-clearance)
- [MELD · HRSA](https://www.hrsa.gov/optn/data-calculators/allocation-calculators/meld-calculator)

## Registro de revisión documental

154 enlaces distintos. Las coincidencias automáticas de URL en la consulta web no acreditan vigencia, correspondencia ni lectura del texto íntegro. Ninguna referencia recibe aprobación automática. Cada fila requiere contraste médico de la versión, población, umbrales e interpretación.

| Instrumento | Fuente del registro | Consulta web preliminar |
|---|---|---|
| NIHSS | [nihss](https://www.ninds.nih.gov/sites/default/files/documents/NIH-Stroke-Scale_updatedFeb2024_508.pdf) | Pendiente de acceso o comprobación |
| ABCD2 | [abcd2](https://pubmed.ncbi.nlm.nih.gov/17258668/) | Pendiente de acceso o comprobación |
| Canadian TIA Score | [canadian-tia-score](https://www.bmj.com/content/372/bmj.n49) | Pendiente de acceso o comprobación |
| ASPECTS | [aspects](https://pubmed.ncbi.nlm.nih.gov/10905241/) | Coincidencia de URL |
| pc-ASPECTS | [pc-aspects](https://pmc.ncbi.nlm.nih.gov/articles/PMC7051302/) | Pendiente de acceso o comprobación |
| Modified Rankin Scale (mRS) | [modified-rankin](https://manual.jointcommission.org/releases/TJC2026B/DataElem0569.html) | Coincidencia de URL |
| Glasgow Coma Scale | [glasgow-coma](https://www.glasgowcomascale.org/) | Coincidencia de URL |
| Pediatric Glasgow Coma Scale | [pediatric-gcs](https://www.rch.org.au/clinicalguide/guideline_index/Altered_conscious_state/) | Coincidencia de URL |
| FOUR Score | [four-score](https://pubmed.ncbi.nlm.nih.gov/16178024/) | Coincidencia de URL |
| AVPU | [avpu](https://hlh.who.int/docs/librariesprovider4/clinical-care/who-icrc-basic-emergency-care.pdf) | Coincidencia de URL |
| ICH Score | [ich-score](https://pubmed.ncbi.nlm.nih.gov/11283388/) | Pendiente de acceso o comprobación |
| Modified Fisher Scale | [modified-fisher](https://pubmed.ncbi.nlm.nih.gov/16823296/) | Coincidencia de URL |
| Hunt-Hess | [hunt-hess](https://pmc.ncbi.nlm.nih.gov/articles/PMC6404699/) | Coincidencia de URL |
| WFNS SAH Grade | [wfns-sah](https://pmc.ncbi.nlm.nih.gov/articles/PMC4794735/) | Pendiente de acceso o comprobación |
| STESS | [stess](https://pmc.ncbi.nlm.nih.gov/articles/PMC10839336/) | Pendiente de acceso o comprobación |
| Bacterial Meningitis Score | [bacterial-meningitis-score](https://pmc.ncbi.nlm.nih.gov/articles/PMC4543184/) | Pendiente de acceso o comprobación |
| Cincinnati Prehospital Stroke Scale | [cincinnati-stroke](https://www.stroke.org/en/professionals/stroke-resource-library/pre-hospitalems) | Coincidencia de URL |
| RACE | [race-stroke](https://racescale.org/how-to-use/table/) | Pendiente de acceso o comprobación |
| FAST-ED | [fast-ed](https://pmc.ncbi.nlm.nih.gov/articles/PMC4961538/) | Pendiente de acceso o comprobación |
| HEART Score | [heart](https://pmc.ncbi.nlm.nih.gov/articles/PMC6005932/) | Pendiente de acceso o comprobación |
| GRACE 2.0 | [grace-2](https://www.gracescore.org/website.html) | Pendiente de acceso o comprobación |
| TIMI UA/NSTEMI | [timi-ua-nstemi](https://pubmed.ncbi.nlm.nih.gov/10938172/) | Pendiente de acceso o comprobación |
| EDACS | [edacs](https://pmc.ncbi.nlm.nih.gov/articles/PMC10691881/) | Coincidencia de URL |
| CHA2DS2-VASc | [cha2ds2-vasc](https://www.escardio.org/static-file/Escardio/Guidelines/ehw128_Addenda.pdf) | Pendiente de acceso o comprobación |
| CHA2DS2-VA | [cha2ds2-va](https://www.escardio.org/static-file/Escardio/Guidelines/Products/Essential%20Messages/2024%20EM/Essential%20Messages_2024_AFib.pdf) | Pendiente de acceso o comprobación |
| HAS-BLED | [has-bled](https://pubmed.ncbi.nlm.nih.gov/21111555/) | Coincidencia de URL |
| ORBIT Bleeding | [orbit-bleeding](https://pmc.ncbi.nlm.nih.gov/articles/PMC4670965/) | Pendiente de acceso o comprobación |
| Canadian Syncope Risk Score | [canadian-syncope](https://pubmed.ncbi.nlm.nih.gov/27378464/) | Pendiente de acceso o comprobación |
| SCAI Shock Stage | [scai-shock](https://www.jacc.org/doi/10.1016/j.jacc.2022.01.018) | Pendiente de acceso o comprobación |
| Killip-Kimball | [killip-kimball](https://academic.oup.com/eurheartj/article/26/4/384/2888056) | Pendiente de acceso o comprobación |
| Duke-ISCVID Criteria | [duke-iscvid](https://academic.oup.com/cid/article/77/4/518/7151107) | Pendiente de acceso o comprobación |
| Tisdale QT Risk Score | [tisdale-qt](https://pmc.ncbi.nlm.nih.gov/articles/PMC11765673/) | Pendiente de acceso o comprobación |
| Wells PE | [wells-pe](https://www.jacc.org/doi/10.1016/j.jacc.2025.11.005) | Pendiente de acceso o comprobación |
| Revised Geneva | [revised-geneva](https://www.jacc.org/doi/10.1016/j.jacc.2025.11.005) | Pendiente de acceso o comprobación |
| PERC | [perc](https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001415) | Pendiente de acceso o comprobación |
| YEARS | [years-pe](https://pubmed.ncbi.nlm.nih.gov/28549662/) | Pendiente de acceso o comprobación |
| PESI | [pesi](https://www.jacc.org/doi/10.1016/j.jacc.2025.11.005) | Pendiente de acceso o comprobación |
| sPESI | [spesi](https://www.jacc.org/doi/10.1016/j.jacc.2025.11.005) | Pendiente de acceso o comprobación |
| Hestia Criteria | [hestia](https://www.jacc.org/doi/10.1016/j.jacc.2025.11.005) | Pendiente de acceso o comprobación |
| Bova Score | [bova](https://pmc.ncbi.nlm.nih.gov/articles/PMC6421363/) | Pendiente de acceso o comprobación |
| Wells DVT | [wells-dvt](https://www.nice.org.uk/guidance/ng158/chapter/Recommendations) | Pendiente de acceso o comprobación |
| ISTH DIC Score | [isth-dic](https://www.isth.org/resource/resmgr/Workshops/Chinthammitr_DIC.pdf) | Pendiente de acceso o comprobación |
| Sepsis-Induced Coagulopathy | [sic](https://pmc.ncbi.nlm.nih.gov/articles/PMC11415329/) | Pendiente de acceso o comprobación |
| SOFA | [sofa](https://jamanetwork.com/journals/jama/fullarticle/2492881) | Coincidencia de URL |
| SOFA-2 | [sofa-2](https://jamanetwork.com/journals/jama/fullarticle/2840822) | Pendiente de acceso o comprobación |
| qSOFA | [qsofa](https://jamanetwork.com/journals/jama/fullarticle/2492881) | Coincidencia de URL |
| NEWS2 | [news2](https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/) | Pendiente de acceso o comprobación |
| MEWS | [mews](https://www.ncbi.nlm.nih.gov/books/NBK543670/table/ch10.Tab1/) | Pendiente de acceso o comprobación |
| SIRS | [sirs](https://www.clevelandclinicmeded.com/medicalpubs/pharmacy/janfeb2002/table1.htm) | Coincidencia de URL |
| APACHE II | [apache2](https://www.msdmanuals.com/professional/multimedia/table/acute-physiologic-assessment-and-chronic-health-evaluation-apache-ii-scoring-system) | Coincidencia de URL |
| SAPS 3 | [saps3](https://pubmed.ncbi.nlm.nih.gov/16450055/) | Coincidencia de URL |
| Shock Index | [shock-index](https://pmc.ncbi.nlm.nih.gov/articles/PMC6698590/) | Pendiente de acceso o comprobación |
| Modified Shock Index | [modified-shock-index](https://pmc.ncbi.nlm.nih.gov/articles/PMC6698590/) | Pendiente de acceso o comprobación |
| Age Shock Index | [age-shock-index](https://pmc.ncbi.nlm.nih.gov/articles/PMC6698590/) | Pendiente de acceso o comprobación |
| CURB-65 | [curb65](https://thorax.bmj.com/content/58/5/377) | Pendiente de acceso o comprobación |
| CRB-65 | [crb65](https://thorax.bmj.com/content/58/5/377) | Pendiente de acceso o comprobación |
| PSI/PORT | [psi-port](https://pmc.ncbi.nlm.nih.gov/articles/PMC7135093/) | Pendiente de acceso o comprobación |
| SMART-COP | [smart-cop](https://pmc.ncbi.nlm.nih.gov/articles/PMC7147127/) | Pendiente de acceso o comprobación |
| DECAF | [decaf](https://pubmed.ncbi.nlm.nih.gov/22895999/) | Coincidencia de URL |
| mMRC Dyspnea | [mmrc](https://goldcopd.org/) | Coincidencia de URL |
| ROX Index | [rox-index](https://pubmed.ncbi.nlm.nih.gov/30576221/) | Pendiente de acceso o comprobación |
| HACOR | [hacor](https://pmc.ncbi.nlm.nih.gov/articles/PMC9225644/) | Pendiente de acceso o comprobación |
| Berlin ARDS Classification | [berlin-ards](https://pubmed.ncbi.nlm.nih.gov/22797452/) | Pendiente de acceso o comprobación |
| Revised Trauma Score | [rts](https://pmc.ncbi.nlm.nih.gov/articles/PMC5496419/) | Pendiente de acceso o comprobación |
| Injury Severity Score | [iss](https://pmc.ncbi.nlm.nih.gov/articles/PMC2568949/) | Coincidencia de URL |
| New Injury Severity Score | [niss](https://pmc.ncbi.nlm.nih.gov/articles/PMC8858478/) | Pendiente de acceso o comprobación |
| TRISS | [triss](https://pubmed.ncbi.nlm.nih.gov/3106646/) | Coincidencia de URL |
| ABC Massive Transfusion Score | [abc-massive-transfusion](https://pubmed.ncbi.nlm.nih.gov/19204506/) | Coincidencia de URL |
| Canadian CT Head Rule | [canadian-ct-head](https://pubmed.ncbi.nlm.nih.gov/11356436/) | Pendiente de acceso o comprobación |
| NEXUS Head CT | [nexus-head-ct](https://pmc.ncbi.nlm.nih.gov/articles/PMC5507397/) | Coincidencia de URL |
| Canadian C-Spine Rule | [canadian-cspine](https://jamanetwork.com/journals/jama/fullarticle/194296) | Pendiente de acceso o comprobación |
| NEXUS C-Spine | [nexus-cspine](https://pmc.ncbi.nlm.nih.gov/articles/PMC5994619/) | Pendiente de acceso o comprobación |
| Glasgow-Blatchford Score | [glasgow-blatchford](https://pubmed.ncbi.nlm.nih.gov/11073021/) | Pendiente de acceso o comprobación |
| Rockall Score | [rockall](https://pmc.ncbi.nlm.nih.gov/articles/PMC2660506/) | Pendiente de acceso o comprobación |
| AIMS65 | [aims65](https://pubmed.ncbi.nlm.nih.gov/21907980/) | Coincidencia de URL |
| Oakland Score | [oakland](https://pmc.ncbi.nlm.nih.gov/articles/PMC7341175/) | Pendiente de acceso o comprobación |
| BISAP | [bisap](https://pubmed.ncbi.nlm.nih.gov/18519429/) | Pendiente de acceso o comprobación |
| Ranson | [ranson](https://www.ncbi.nlm.nih.gov/books/NBK482345/) | Pendiente de acceso o comprobación |
| Alvarado | [alvarado](https://pubmed.ncbi.nlm.nih.gov/3963537/) | Pendiente de acceso o comprobación |
| AIR Score | [air-appendicitis](https://pmc.ncbi.nlm.nih.gov/articles/PMC8154764/) | Pendiente de acceso o comprobación |
| Tokyo Guidelines Severity | [tokyo-biliary](https://pmc.ncbi.nlm.nih.gov/articles/PMC3429782/) | Pendiente de acceso o comprobación |
| Child-Pugh | [child-pugh](https://www.ncbi.nlm.nih.gov/books/NBK598240/table/table4/) | Pendiente de acceso o comprobación |
| MELD-Na | [meld-na](https://pmc.ncbi.nlm.nih.gov/articles/PMC6448637/) | Pendiente de acceso o comprobación |
| MELD 3.0 | [meld-3](https://pmc.ncbi.nlm.nih.gov/articles/PMC8608337/) | Pendiente de acceso o comprobación |
| Maddrey Discriminant Function | [maddrey](https://www.aasld.org/liver-fellow-network/core-series/why-series/why-do-we-use-steroids-maddreys-discriminant-function) | Coincidencia de URL |
| Lille Score | [lille](https://pmc.ncbi.nlm.nih.gov/articles/PMC6448617/) | Pendiente de acceso o comprobación |
| King's College Criteria | [kings-college](https://easl.eu/wp-content/uploads/2018/10/LiverFailure-English-report.pdf) | Pendiente de acceso o comprobación |
| KDIGO AKI Classification | [kdigo-aki](https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf) | Pendiente de acceso o comprobación |
| McMahon Score | [mcmahon-rhabdo](https://pmc.ncbi.nlm.nih.gov/articles/PMC8804685/) | Coincidencia de URL |
| Rumack-Matthew Nomogram | [rumack-matthew](https://www.merckmanuals.com/professional/injuries-poisoning/poisoning/acetaminophen-poisoning) | Coincidencia de URL |
| Poisoning Severity Score | [poisoning-severity](https://www.who.int/publications/m/item/poisoning-severity-score) | Coincidencia de URL |
| Hunter Serotonin Toxicity Criteria | [hunter-serotonin](https://pubmed.ncbi.nlm.nih.gov/12925718/) | Coincidencia de URL |
| CIWA-Ar | [ciwa-ar](https://pubmed.ncbi.nlm.nih.gov/2597811/) | Coincidencia de URL |
| PAWSS | [pawss](https://pmc.ncbi.nlm.nih.gov/articles/PMC6905615/) | Pendiente de acceso o comprobación |
| COWS | [cows](https://nida.nih.gov/sites/default/files/ClinicalOpiateWithdrawalScale.pdf) | Coincidencia de URL |
| C-SSRS | [cssrs](https://cssrs.columbia.edu/documents/screening/) | Coincidencia de URL |
| PHQ-9 | [phq9](https://pubmed.ncbi.nlm.nih.gov/11556941/) | Pendiente de acceso o comprobación |
| GAD-7 | [gad7](https://pubmed.ncbi.nlm.nih.gov/16717171/) | Pendiente de acceso o comprobación |
| 4AT | [four-at](https://www.the4at.com/userguide) | Coincidencia de URL |
| CAM | [cam](https://www.icudelirium.org/medical-professionals/downloads/resources-by-category) | Coincidencia de URL |
| CAM-ICU | [cam-icu](https://www.icudelirium.org/medical-professionals/downloads/resources-by-category) | Coincidencia de URL |
| RASS | [rass](https://www.icudelirium.org/medical-professionals/downloads/resources-by-category) | Coincidencia de URL |
| CPOT | [cpot](https://pmc.ncbi.nlm.nih.gov/articles/PMC9222682/) | Coincidencia de URL |
| Behavioral Pain Scale | [bps](https://pmc.ncbi.nlm.nih.gov/articles/PMC2391268/) | Coincidencia de URL |
| MASCC Risk Index | [mascc](https://pmc.ncbi.nlm.nih.gov/articles/PMC4500479/) | Pendiente de acceso o comprobación |
| CISNE | [cisne](https://pmc.ncbi.nlm.nih.gov/articles/PMC6404710/) | Coincidencia de URL |
| LRINEC | [lrinec](https://pmc.ncbi.nlm.nih.gov/articles/PMC5449710/) | Coincidencia de URL |
| Bishop Score | [bishop](https://www.ncbi.nlm.nih.gov/books/NBK615337/table/ch10.tab8/) | Pendiente de acceso o comprobación |
| MEOWS | [meows](https://www.nnuh.nhs.uk/publication/download/modified-early-obstetric-warning-score-meows-mid33-ao13-v7/) | Coincidencia de URL |
| Obstetric Shock Index | [obstetric-shock-index](https://pubmed.ncbi.nlm.nih.gov/31345740/) | Coincidencia de URL |
| PUQE | [puqe](https://www.rcog.org.uk/media/5quba1n4/nvpandhyperemesisvpeer_review.pdf) | Coincidencia de URL |
| fullPIERS | [fullpiers](https://pmc.ncbi.nlm.nih.gov/articles/PMC7643272/) | Coincidencia de URL |
| Rule of Nines | [rule-of-nines](https://www.ncbi.nlm.nih.gov/sites/books/NBK609553/) | Coincidencia de URL |
| Lund-Browder | [lund-browder](https://pmc.ncbi.nlm.nih.gov/articles/PMC8690712/) | Coincidencia de URL |
| Revised Baux | [revised-baux](https://pubmed.ncbi.nlm.nih.gov/20038856/) | Pendiente de acceso o comprobación |
| PEWS | [pews](https://pmc.ncbi.nlm.nih.gov/articles/PMC3387627/) | Pendiente de acceso o comprobación |
| Phoenix Sepsis Score | [phoenix-sepsis](https://doi.org/10.1001/jama.2024.0196) | Coincidencia de URL |
| pSOFA | [psofa](https://jamanetwork.com/journals/jamapediatrics/fullarticle/2646857) | Pendiente de acceso o comprobación |
| PELOD-2 | [pelod2](https://pmc.ncbi.nlm.nih.gov/articles/PMC11554295/) | Coincidencia de URL |
| Pediatric Trauma Score | [pediatric-trauma-score](https://pmc.ncbi.nlm.nih.gov/articles/PMC11065969/) | Pendiente de acceso o comprobación |
| SIPA | [sipa](https://pubmed.ncbi.nlm.nih.gov/27814956/) | Coincidencia de URL |
| FLACC | [flacc](https://pmc.ncbi.nlm.nih.gov/articles/PMC9689143/) | Coincidencia de URL |
| Wong-Baker FACES | [wong-baker](https://wongbakerfaces.org/) | Coincidencia de URL |
| PRAM | [pram](https://pubmed.ncbi.nlm.nih.gov/18346499/) | Coincidencia de URL |
| Westley Croup Score | [westley-croup](https://www.ncbi.nlm.nih.gov/sites/books/NBK431070/table/article-20142.table1/) | Coincidencia de URL |
| Clinical Dehydration Scale | [clinical-dehydration](https://pubmed.ncbi.nlm.nih.gov/15289767/) | Coincidencia de URL |
| Pediatric Appendicitis Score | [pediatric-appendicitis](https://pubmed.ncbi.nlm.nih.gov/12037754/) | Pendiente de acceso o comprobación |
| pARC | [parc](https://pmc.ncbi.nlm.nih.gov/articles/PMC5869337/) | Pendiente de acceso o comprobación |
| PECARN Head Injury | [pecarn-head-injury](https://pubmed.ncbi.nlm.nih.gov/19758692/) | Coincidencia de URL |
| PECARN Febrile Infant Rule | [pecarn-febrile-infant](https://pubmed.ncbi.nlm.nih.gov/30776077/) | Coincidencia de URL |
| Step-by-Step Febrile Infant | [step-by-step-infant](https://pubmed.ncbi.nlm.nih.gov/27382134/) | Coincidencia de URL |
| APGAR | [apgar](https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2015/10/the-apgar-score) | Pendiente de acceso o comprobación |
| Clinical Frailty Scale | [clinical-frailty](https://www.dal.ca/sites/gmr/our-tools/clinical-frailty-scale.html) | Coincidencia de URL |
| Charlson Comorbidity Index | [charlson](https://pmc.ncbi.nlm.nih.gov/articles/PMC3677715/) | Pendiente de acceso o comprobación |
| Barthel Index | [barthel](https://www.sralab.org/rehabilitation-measures/barthel-index) | Coincidencia de URL |
| Mean Arterial Pressure | [map](https://pubmed.ncbi.nlm.nih.gov/17351365/) | Coincidencia de URL |
| Shock Index | [shock-index-formula](https://pubmed.ncbi.nlm.nih.gov/25215048/) | Pendiente de acceso o comprobación |
| Modified Shock Index | [modified-shock-index-formula](https://pubmed.ncbi.nlm.nih.gov/25215048/) | Pendiente de acceso o comprobación |
| Anion Gap | [anion-gap](https://aspenjournals.onlinelibrary.wiley.com/doi/full/10.1002/ncp.11328) | Coincidencia de URL |
| Albumin-corrected Anion Gap | [albumin-corrected-anion-gap](https://pubmed.ncbi.nlm.nih.gov/9824071/) | Pendiente de acceso o comprobación |
| Delta Ratio | [delta-ratio](https://aspenjournals.onlinelibrary.wiley.com/doi/full/10.1002/ncp.11328) | Coincidencia de URL |
| Winter Expected PCO2 | [winter-pco2](https://aspenjournals.onlinelibrary.wiley.com/doi/full/10.1002/ncp.11328) | Coincidencia de URL |
| Corrected Sodium for Hyperglycemia | [corrected-sodium-glucose](https://pubmed.ncbi.nlm.nih.gov/10225241/) | Coincidencia de URL |
| Calculated Serum Osmolality | [calculated-osmolality](https://pubmed.ncbi.nlm.nih.gov/38907161/) | Pendiente de acceso o comprobación |
| Effective Osmolality | [effective-osmolality](https://pubmed.ncbi.nlm.nih.gov/38907161/) | Pendiente de acceso o comprobación |
| Free Water Deficit | [free-water-deficit](https://pmc.ncbi.nlm.nih.gov/articles/PMC10175862/) | Coincidencia de URL |
| Albumin-corrected Calcium | [corrected-calcium](https://pmc.ncbi.nlm.nih.gov/articles/PMC11751745/) | Pendiente de acceso o comprobación |
| Cockcroft-Gault CrCl | [cockcroft-gault](https://www.drugtnt.com/ref/RenalDosing/Cockcroft_1976.pdf) | Coincidencia de URL |
| CKD-EPI 2021 eGFR | [ckd-epi-2021](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults) | Coincidencia de URL |
| Bedside Schwartz | [bedside-schwartz](https://pubmed.ncbi.nlm.nih.gov/19158356/) | Coincidencia de URL |
| Fractional Excretion of Sodium | [fena](https://pubmed.ncbi.nlm.nih.gov/947239/) | Coincidencia de URL |
| Fractional Excretion of Urea | [feurea](https://pubmed.ncbi.nlm.nih.gov/12427149/) | Coincidencia de URL |
| PaO2/FiO2 ratio | [pao2-fio2](https://pubmed.ncbi.nlm.nih.gov/17573487/) | Pendiente de acceso o comprobación |
| SpO2/FiO2 ratio | [spo2-fio2](https://pubmed.ncbi.nlm.nih.gov/17573487/) | Pendiente de acceso o comprobación |
| ROX Index | [rox](https://pubmed.ncbi.nlm.nih.gov/30576221/) | Pendiente de acceso o comprobación |
| A-a Oxygen Gradient | [aa-gradient](https://www.ncbi.nlm.nih.gov/books/NBK482268/) | Pendiente de acceso o comprobación |
| Alveolar Gas Equation PAO2 | [alveolar-o2](https://www.ncbi.nlm.nih.gov/books/NBK482268/) | Pendiente de acceso o comprobación |
| Static Respiratory Compliance | [static-compliance](https://jts.health.mil/assets/docs/cpgs/Mechnical_Ventilation_Basics_09_Apr_2025_ID92_v1.1.pdf) | Pendiente de acceso o comprobación |
| Driving Pressure | [driving-pressure](https://jts.health.mil/assets/docs/cpgs/Mechnical_Ventilation_Basics_09_Apr_2025_ID92_v1.1.pdf) | Pendiente de acceso o comprobación |
| Minute Ventilation | [minute-ventilation](https://jts.health.mil/assets/docs/cpgs/Mechnical_Ventilation_Basics_09_Apr_2025_ID92_v1.1.pdf) | Pendiente de acceso o comprobación |
| Ideal Body Weight (Devine) | [ibw-devine](https://www.accessdata.fda.gov/cdrh_docs/pdf16/P160013c.pdf) | Pendiente de acceso o comprobación |
| Body Surface Area Mosteller | [bsa-mosteller](https://pubmed.ncbi.nlm.nih.gov/3657876/) | Coincidencia de URL |
| Body Mass Index | [bmi](https://cdn.who.int/media/docs/default-source/cardiovascular-diseases/booklet-know-your-cardiovascular-disease-risk-take-action.pdf) | Coincidencia de URL |
| Holliday-Segar Maintenance | [holliday-segar](https://doi.org/10.1542/peds.19.5.823) | Pendiente de acceso o comprobación |
| 4-2-1 Maintenance Rate | [four-two-one](https://anesthesia.utoronto.ca/sites/default/files/assets/files/anesthesia-medical-students-handbook4rd-edition01sept.pdf) | Pendiente de acceso o comprobación |
| Dehydration Fluid Deficit | [dehydration-deficit](https://www.rch.org.au/uploadedFiles/Main/Content/educationhub/180270-ViCTOR-Fluid-Chart-Paeds-web-WM.pdf) | Coincidencia de URL |
| Parkland Burn Formula | [parkland](https://pubmed.ncbi.nlm.nih.gov/38051821/) | Pendiente de acceso o comprobación |
| Weight-based Dose | [mgkg-dose](https://www.ismp.org/system/files/resources/2020-10/ISMP176C-Smart%20Infusion%20Pumps-100620.pdf) | Coincidencia de URL |
| mcg/kg/min to mL/h | [mcgkgmin-to-mlh](https://www.sort.nhs.uk/Media/Guidelines/Infusion-calculations.pdf) | Coincidencia de URL |
| mg/kg/h to mL/h | [mgkgh-to-mlh](https://www.ismp.org/system/files/resources/2020-10/ISMP176C-Smart%20Infusion%20Pumps-100620.pdf) | Coincidencia de URL |
| units/kg/h to mL/h | [unitskgh-to-mlh](https://www.ismp.org/system/files/resources/2020-10/ISMP176C-Smart%20Infusion%20Pumps-100620.pdf) | Coincidencia de URL |
| Final Drug Concentration | [final-concentration](https://www.ismp.org/system/files/resources/2020-10/ISMP176C-Smart%20Infusion%20Pumps-100620.pdf) | Coincidencia de URL |
| QTc Bazett | [qtc-bazett](https://www.jacc.org/doi/10.1016/j.jacc.2008.12.014) | Pendiente de acceso o comprobación |
| QTc Fridericia | [qtc-fridericia](https://www.jacc.org/doi/10.1016/j.jacc.2008.12.014) | Pendiente de acceso o comprobación |
| Arterial Oxygen Content | [cao2](https://www.uptodate.com/contents/oxygen-delivery-and-consumption) | Pendiente de acceso o comprobación |
| Oxygen Delivery | [do2](https://www.glowm.com/resources/glowm/cd/pages/v3/v3c079.html) | Coincidencia de URL |
| Cardiac Index | [cardiac-index](https://www.glowm.com/resources/glowm/cd/pages/v3/v3c079.html) | Coincidencia de URL |
| Systemic Vascular Resistance | [svr](https://www.glowm.com/resources/glowm/cd/pages/v3/v3c079.html) | Coincidencia de URL |
| MELD-Na (legacy equation) | [meld-na-formula](https://www.hrsa.gov/sites/default/files/hrsa/optn/optn_policy_notice_07-24-2014.pdf) | Coincidencia de URL |
| Maddrey DF | [maddrey-formula](https://www.aasld.org/liver-fellow-network/core-series/why-series/why-do-we-use-steroids-maddreys-discriminant-function) | Coincidencia de URL |
