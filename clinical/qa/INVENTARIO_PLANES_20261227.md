# Inventario de cuadros y procedimientos · 27/12/2026

Punto 6 del contrato clínico global de `AGENTS.md`. Documento generado por `clinical/scripts/plan_inventory.py`; no editar a mano.
`CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. No cambia canon, dosis, app ni estados de evidencia.

**La prioridad es una propuesta. La decide el propietario.** El orden de la primera tanda ya está aceptado.

## Resultado

| Grupo | Total | PLAN COMPLETO | PENDIENTE | SOLO GUÍA | NO APLICA PLAN |
|---|---|---|---|---|---|
| Secciones canónicas | 133 | 2 | 25 | 87 | 19 |
| Fichas de procedimiento | 196 | 0 | 0 | 196 | 0 |
| Cuadros sin sección propia | 56 | 0 | 56 | 0 | 0 |

Prioridad propuesta: secciones sin plan completo, P1 86, P2 24, P3 2; procedimientos, P1 53, P2 118, P3 25; cuadros sin sección, P1 31, P2 23, P3 2.

## Cómo leerlo

- **PLAN COMPLETO:** solo la estructura acreditada en la matriz C22 (09/12/2026), y solo si el plan cubre toda la sección en adulto. No significa validado.
- **PENDIENTE:** hay plan para una parte de la sección o un plan de referencia en simulación sin cierre; o el cuadro no tiene sección propia.
- **SOLO GUÍA:** hay texto canónico o ficha técnica, pero no plan.
- **NO APLICA PLAN:** escala, herramienta, marco o interpretación de imagen. El contrato pide no llamarlas planes.
- **Hechos:** se leen del repositorio en cada ejecución. **Juicio:** tipo, riesgo, prioridad y alcance de cada plan (`clinical/references/plan-inventory-judgements.json`), sin segundo lector.
- Los déficits son señales mecánicas. «Sin cifras de dosis propias» puede ser correcto si la sección remite a otra. No sustituyen la lectura clínica de cada cuadro.
- Los planes y el esquema de decisión de tres pasos solo se muestran en la versión de desarrollo. Cuatro secciones tienen flujo propio también fuera de ella: `adult-cardiac-arrest`, `altered-consciousness`, `anaphylaxis` y `sedoanalgesia`.

## Primera tanda, orden aceptado

Decisión `PLAN-INV-01` del propietario, 2026-12-27: «Acepto el orden propuesto de los diez primeros cuadros». Alcance: orden de trabajo de la primera tanda de diez cuadros. No cubre: contenido clínico, dosis o validación de ningún plan; prioridad propuesta del resto de filas; fusión; uso asistencial.

| Orden | Cuadro | Motivo |
|---|---|---|
| 1 | `acute-ischemic-stroke`: cotejar el plan con el canon actual | el plan deja fuera la ventana extendida y del despertar; el canon se ha ampliado mucho desde que se acreditó |
| 2 | `adult-arrhythmias`: actualizar bradicardia | el plan excluía la atropina en trasplantados, pero no recogía la aminofilina ni la percusión precordial del canon; cotejado y aplicado el 27/12/2026 (BRA-01 a BRA-10), queda pendiente el bloque de taquiarritmias |
| 3 | Hemorragia posparto, dentro de `obstetric-emergencies` | solo había fichas técnicas y un perfil candidato; muerte materna evitable. Cotejado y aplicado el 27/12/2026 (HPP-01 a HPP-13): el canon recoge ya el algoritmo secuenciado completo y la app muestra su guía de consulta. Queda pendiente la propuesta individual con bloqueos focales, el perfil portugués y el segundo lector |
| 4 | `adult-cardiac-arrest` y `pediatric-cardiac-arrest` | máxima urgencia; el adulto ya tiene plan de referencia en simulación |
| 5 | `status-epilepticus` y `pediatric-status-epilepticus` | tiempo-dependiente; canon con dosis y perfil candidato |
| 6 | `potassium-emergencies` | arritmia letal; ya tiene plan de referencia en simulación |
| 7 | `anaphylaxis`: forma refractaria y pediatría | el plan solo cubre la primera línea del adulto |
| 8 | `acute-severe-asthma` y `copd-exacerbation`: rama de riesgo vital | los planes excluyen el rescate y la ventilación |
| 9 | `pediatric-sepsis` y `febrile-infant-0-90-days` | ningún cuadro grave pediátrico tiene plan; solo hay planes ambulatorios en simulación |
| 10 | Cuadros sin sección con perfil candidato: isquemia aguda de extremidad y Guillain-Barré o crisis miasténica | ya hay investigación depositada; falta el canon |

## Los 18 planes acreditados el 09/12/2026

Su acreditación de estructura no se reabre. La tabla dice qué queda fuera en la sección a la que pertenecen.

| Plan | Sección | Alcance dentro de la sección | Queda fuera o pendiente |
|---|---|---|---|
| `embolia-pulmonar` | `pulmonary-embolism` | embolia pulmonar del adulto | fondaparinux no se genera sin datos del caso |
| `sepsis-shock` | `sepsis-shock` | sepsis y shock séptico del adulto | antimicrobianos por foco sin auditar por opción |
| `ictus-isquemico` | `acute-ischemic-stroke` | trombólisis estándar, antiagregación, control tensional por fase y guía visible de trombectomía, complicaciones y edema | dosis en ventana extendida y del despertar, por decisión del propietario; técnica de trombectomía y segundo lector de lo añadido (ICT-01 a ICT-12) |
| `edema-agudo-pulmon` | `acute-heart-failure` | edema agudo de pulmón | insuficiencia cardiaca sin edema y cotejo de la pauta con ESC 2026 |
| `bradicardia` | `adult-arrhythmias` | bradicardia sintomática | taquiarritmias; la bradicardia se cotejó el 27/12/2026 (BRA-01 a BRA-10): ya recoge la aminofilina de la denervación, el glucagón, el riesgo de asistolia, la percusión y las notas de producto españolas |
| `asma-adulto` | `acute-severe-asthma` | crisis moderada o grave | rescate de riesgo vital y ventilación |
| `epoc-agudizado` | `copd-exacerbation` | agudización sin ventilación inmediata | hipercapnia y ventilación |
| `anafilaxia-adulto` | `anaphylaxis` | primera línea del adulto | forma refractaria y pediatría |
| `nac-no-grave` | `emergency-infectious-diseases` | neumonía comunitaria y gastroenteritis | el resto de infecciones |
| `neumonia-grave` | `emergency-infectious-diseases` | neumonía comunitaria y gastroenteritis | el resto de infecciones |
| `gastroenteritis-adulto` | `emergency-infectious-diseases` | neumonía comunitaria y gastroenteritis | el resto de infecciones |
| `cistitis-no-complicada` | `urologic-emergencies` | cistitis, pielonefritis estable y cólico renal | torsión, obstrucción infectada, retención, priapismo y hematuria con coágulos |
| `pielonefritis-estable` | `urologic-emergencies` | cistitis, pielonefritis estable y cólico renal | torsión, obstrucción infectada, retención, priapismo y hematuria con coágulos |
| `colico-renal` | `urologic-emergencies` | cistitis, pielonefritis estable y cólico renal | torsión, obstrucción infectada, retención, priapismo y hematuria con coágulos |
| `lumbalgia-aguda` | `acute-musculoskeletal-pain` | lumbalgia aguda no específica | otros dolores agudos |
| `migrana-aguda` | `headache-sah` | migraña conocida | hemorragia subaracnoidea y cefalea secundaria |
| `urticaria-aguda` | `dermatology-severe` | urticaria sin anafilaxia | SJS/NET, DRESS y púrpura fulminante |
| `hipoglucemia-adulto` | `endocrine-metabolic` | hipoglucemia en diabetes | hipoglucemia de otra causa y apoplejía hipofisaria |

Aparte, la app tiene 40 planes pediátricos ambulatorios por patología, solo en simulación y fuera de esa acreditación: Otitis media aguda; Otitis externa; Dolor o fiebre; Urticaria sin anafilaxia; Faringitis estreptocócica; Neumonía ambulatoria; Cistitis; Celulitis ambulatoria; Impétigo; Crup ambulatorio; Gripe; Asma o sibilancias · plan tras valoración; Asma · revisión de mantenimiento; Gastroenteritis · rehidratación; Estreñimiento funcional; Eccema; Rinitis alérgica; Migraña; Herpes simple mucocutáneo; Varicela con indicación antiviral; Oxiuriasis; Ascariasis; Estrongiloidiasis; Esquistosomiasis; Mordedura · profilaxis indicada; Celulitis orbitaria · transición oral supervisada; Absceso dental; Linfadenitis cervical leve; Celulitis preseptal leve; Pielonefritis · pauta oral tras valoración; Conjuntivitis bacteriana; Conjuntivitis alérgica; Tos ferina; Sinusitis con indicación antibiótica; Infección cutánea por SARM; Candidiasis cutánea; Tiña corporal o crural; Pediculosis; Sarna; Anafilaxia · plan después de estabilización.

## Secciones canónicas

| Prioridad | ID | Título | Tipo | Población | Estado | Evidencia | Riesgo principal | Déficits | Fuente |
|---|---|---|---|---|---|---|---|---|---|
| P1 | `abdominal-aortic-aneurysm` | Aneurisma de aorta abdominal | cuadro clínico | adulto | SOLO GUÍA | green | rotura | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `trauma-surgical.md` |
| P1 | `acute-abdomen` | Abdomen agudo | cuadro clínico | adulto | SOLO GUÍA | green | perforación, sepsis y retraso quirúrgico | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `acute-aortic-syndrome` | Síndrome aórtico agudo | cuadro clínico | adulto | SOLO GUÍA | green | rotura; antitrombótico erróneo | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `acute-coronary-syndrome` | Síndrome coronario agudo | cuadro clínico | adulto | PENDIENTE | green | retraso de la reperfusión y arritmia letal | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `acute-heart-failure` | Insuficiencia cardiaca aguda | cuadro clínico | adulto | PENDIENTE | green | fracaso respiratorio y shock | plan solo para edema agudo de pulmón; falta insuficiencia cardiaca sin edema y cotejo de la pauta con ESC 2026; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias; sección breve | `cardiovascular.md` |
| P1 | `acute-ischemic-stroke` | Ictus isquémico agudo | cuadro clínico | adulto | PENDIENTE | green | pérdida de la ventana de reperfusión y hemorragia | plan solo para trombólisis estándar, antiagregación, control tensional por fase y guía visible de trombectomía, complicaciones y edema; falta dosis en ventana extendida y del despertar, por decisión del propietario; técnica de trombectomía y segundo lector de lo añadido (ICT-01 a ICT-12); fuera de desarrollo solo hay un esquema breve, sin algoritmo; copia del canon desactualizada en `adultPlanSources.json`; la vista actual no la muestra | `neurologic.md` |
| P1 | `acute-liver-failure` | Insuficiencia hepática aguda | cuadro clínico | adulto | SOLO GUÍA | green | edema cerebral y retraso de antídoto o traslado | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `acute-mesenteric-ischemia` | Isquemia mesentérica aguda | cuadro clínico | adulto | SOLO GUÍA | green | necrosis intestinal | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `acute-respiratory-failure` | Insuficiencia respiratoria aguda | cuadro clínico | adulto | SOLO GUÍA | green | hipoxemia y escalada tardía | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P1 | `acute-severe-asthma` | Asma aguda grave | cuadro clínico | adulto | PENDIENTE | green | agotamiento y parada respiratoria | plan solo para crisis moderada o grave; falta rescate de riesgo vital y ventilación; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P1 | `acute-spinal-cord-compression` | Compresión medular aguda | cuadro clínico | adulto | SOLO GUÍA | green | paraplejia por retraso | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `adrenal-crisis` | Crisis suprarrenal | cuadro clínico | adulto | PENDIENTE | green | shock por retraso del corticoide | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `adult-arrhythmias` | Arritmias en adultos | cuadro clínico | adulto | PENDIENTE | green | inestabilidad y fármaco contraindicado para el ritmo | plan solo para bradicardia sintomática; falta taquiarritmias; la bradicardia se cotejó el 27/12/2026 (BRA-01 a BRA-10): ya recoge la aminofilina de la denervación, el glucagón, el riesgo de asistolia, la percusión y las notas de producto españolas; plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo; copia del canon desactualizada en `adultPlanSources.json`; la vista actual no la muestra | `cardiovascular.md` |
| P1 | `adult-cardiac-arrest` | Parada cardiaca en adultos | cuadro clínico | adulto | PENDIENTE | green | retraso de compresiones, desfibrilación o causa reversible | plan de referencia en simulación, sin cierre | `cardiovascular.md` |
| P1 | `airway-rsi` | Vía aérea e intubación de secuencia rápida | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | hipoxemia, colapso hemodinámico o intubación fallida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `procedures-pharmacology.md` |
| P1 | `alcohol-withdrawal` | Abstinencia alcohólica | cuadro clínico | adulto | SOLO GUÍA | green | convulsión, delirium tremens y Wernicke | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `altered-consciousness` | Alteración de la consciencia | cuadro clínico | adulto | SOLO GUÍA | green | causa reversible no tratada | — | `neurologic.md` |
| P1 | `anaphylaxis` | Anafilaxia | cuadro clínico | adulto y pediatría | PENDIENTE | green | retraso de la adrenalina; formas refractarias | plan solo para primera línea del adulto; falta forma refractaria y pediatría | `infection-respiratory.md` |
| P1 | `anticoagulation-reversal` | Reversión de la anticoagulación | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | hemorragia crítica o trombosis tras revertir | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `procedures-pharmacology.md` |
| P1 | `arrhythmias-cardiac-arrest` | Arritmias y parada cardiaca | cuadro clínico | adulto | SOLO GUÍA | green | ritmo inestable o desfibrilable no tratado | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `calcium-magnesium-emergencies` | Urgencias del calcio y el magnesio | cuadro clínico | adulto | SOLO GUÍA | green | arritmia, convulsión y confusión entre sales | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `cardiac-tamponade-pericardial-emergency` | Taponamiento cardiaco y urgencias pericárdicas | cuadro clínico | adulto | PENDIENTE | green | parada por retraso del drenaje | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `cardiogenic-shock` | Shock cardiogénico | cuadro clínico | adulto | PENDIENTE | green | hipoperfusión y retraso de reperfusión | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `cauda-equina-conus-emergency` | Cola de caballo y cono medular | cuadro clínico | adulto | SOLO GUÍA | green | daño esfinteriano permanente | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `cns-infection` | Infección del sistema nervioso central | cuadro clínico | adulto | PENDIENTE | green | retraso del antimicrobiano | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `neurologic.md` |
| P1 | `copd-exacerbation` | Agudización de EPOC | cuadro clínico | adulto | PENDIENTE | green | hipercapnia y fracaso ventilatorio | plan solo para agudización sin ventilación inmediata; falta hipercapnia y ventilación; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P1 | `critical-valvular-disease` | Valvulopatía crítica | cuadro clínico | adulto | SOLO GUÍA | green | colapso por vasodilatador inadecuado | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `device-complications` | Complicaciones de dispositivos | cuadro clínico | adulto | SOLO GUÍA | green | estimulación fallida o descargas repetidas | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `diabetic-ketoacidosis-hhs` | Cetoacidosis diabética y estado hiperosmolar | cuadro clínico | adulto | SOLO GUÍA | green | hipopotasemia y edema cerebral | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `empiric-antibiotics` | Antibioterapia empírica | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | retraso o cobertura inadecuada; alergia y función renal | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `procedures-pharmacology.md` |
| P1 | `endocrine-metabolic` | Urgencias endocrinas y metabólicas | cuadro clínico | adulto | PENDIENTE | green | hipoglucemia y crisis no reconocidas | plan solo para hipoglucemia en diabetes; falta hipoglucemia de otra causa y apoplejía hipofisaria; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `renal-metabolic.md` |
| P1 | `ent-emergencies` | Urgencias de otorrinolaringología | cuadro clínico | adulto | SOLO GUÍA | green | obstrucción de vía aérea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `disposition-crosscutting.md` |
| P1 | `environmental-emergencies` | Urgencias ambientales | cuadro clínico | adulto | SOLO GUÍA | green | hipertermia o hipotermia extremas | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `disposition-crosscutting.md` |
| P1 | `febrile-infant-0-90-days` | Lactante febril de 0 a 90 días | cuadro clínico | pediatría | SOLO GUÍA | green | infección bacteriana invasiva no reconocida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `guillain-barre-and-myasthenic-crisis` | Guillain-Barré y crisis miasténica | cuadro clínico | adulto | SOLO GUÍA | yellow | fallo ventilatorio no detectado en debilidad neuromuscular aguda | fuera de desarrollo solo hay un esquema breve, sin algoritmo; evidencia en yellow | `neurologic.md` |
| P1 | `headache-sah` | Cefalea y hemorragia subaracnoidea | cuadro clínico | adulto | PENDIENTE | green | resangrado e hidrocefalia | plan solo para migraña conocida; falta hemorragia subaracnoidea y cefalea secundaria; plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `hematology-oncology` | Hematología y oncología | cuadro clínico | adulto | SOLO GUÍA | green | neutropenia febril y lisis tumoral | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `disposition-crosscutting.md` |
| P1 | `hypertensive-emergencies` | Emergencias hipertensivas | cuadro clínico | adulto | PENDIENTE | green | isquemia por descenso excesivo; objetivo distinto por síndrome | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias; sección breve | `cardiovascular.md` |
| P1 | `iv-antihypertensive-selection` | Selección de antihipertensivos IV | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | descenso excesivo de la presión arterial | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P1 | `life-threatening-hemoptysis` | Hemoptisis de riesgo vital | cuadro clínico | adulto | SOLO GUÍA | green | asfixia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P1 | `major-burns` | Grandes quemados | cuadro clínico | adulto | SOLO GUÍA | green | vía aérea, fluidos y síndrome compartimental | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `myxedema-coma` | Coma mixedematoso | cuadro clínico | adulto | SOLO GUÍA | green | hipoventilación; corticoide antes que tiroxina | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `obstetric-emergencies` | Urgencias obstétricas | cuadro clínico | adulto | SOLO GUÍA | green | muerte materna por hemorragia, eclampsia o sepsis | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `ophthalmology-emergencies` | Urgencias oftalmológicas | cuadro clínico | adulto | SOLO GUÍA | green | pérdida visual irreversible | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `disposition-crosscutting.md` |
| P1 | `orthopedic-emergencies` | Urgencias ortopédicas | cuadro clínico | adulto | SOLO GUÍA | green | pérdida de extremidad e infección articular | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `pediatric-abdominal-surgical-emergencies` | Urgencias quirúrgicas abdominales pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | pérdida de intestino, testículo u ovario | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-acute-asthma` | Asma aguda pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | fracaso respiratorio | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-acute-respiratory-support` | Soporte respiratorio agudo pediátrico | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | fracaso respiratorio y escalada tardía | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-adrenal-crisis` | Crisis suprarrenal pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | shock e hipoglucemia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-airway-rsi` | Vía aérea e intubación rápida pediátrica | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | hipoxemia y error de tamaño o dosis por peso | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `procedures-pharmacology.md` |
| P1 | `pediatric-arrhythmias` | Arritmias pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | ritmo inestable y energía o dosis por peso | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-blood-transfusion-major-hemorrhage` | Transfusión y hemorragia grave pediátricas | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | exanguinación, hipocalcemia e hiperpotasemia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-burns` | Quemaduras pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | vía aérea, fluidos e intoxicación por humo | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-cardiac-arrest` | Parada cardiaca pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | hipoxia no corregida y retraso de adrenalina | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-cns-infection` | Infección del SNC en pediatría | cuadro clínico | pediatría | SOLO GUÍA | green | retraso del antimicrobiano y herniación | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-dehydration-shock` | Deshidratación y shock pediátricos | cuadro clínico | pediatría | SOLO GUÍA | green | shock hipovolémico e hipoglucemia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-dka` | Cetoacidosis diabética pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | edema cerebral e hipopotasemia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-drowning-hypothermia` | Ahogamiento e hipotermia pediátricos | cuadro clínico | pediatría | SOLO GUÍA | green | hipoxemia y arritmia por hipotermia | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-electrolyte-emergencies` | Urgencias electrolíticas pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | arritmia, convulsión y corrección rápida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-emergency-medications` | Medicación de urgencias pediátricas | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | error de dosis por peso | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-foreign-body-emergencies` | Cuerpos extraños en pediatría | cuadro clínico | pediatría | SOLO GUÍA | green | asfixia y perforación por pila de botón | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-head-injury` | Traumatismo craneal pediátrico | cuadro clínico | pediatría | SOLO GUÍA | green | herniación; maltrato no reconocido | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-hematology-oncology-emergencies` | Urgencias hematooncológicas pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | sepsis neutropénica, lisis tumoral y crisis falciforme | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-hypertensive-emergency` | Emergencia hipertensiva pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | encefalopatía e isquemia por descenso rápido | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-major-trauma` | Trauma grave pediátrico | cuadro clínico | pediatría | SOLO GUÍA | green | exanguinación y vía aérea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-procedural-sedation` | Sedación pediátrica para procedimientos | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | apnea y pérdida de vía aérea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-sepsis` | Sepsis pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | retraso del antimicrobiano y sobrecarga | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-shock` | Shock pediátrico | cuadro clínico | pediatría | SOLO GUÍA | green | shock no reconocido antes de la hipotensión | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-status-epilepticus` | Estado epiléptico pediátrico | cuadro clínico | pediatría | SOLO GUÍA | green | retraso de la segunda línea y apnea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `pediatric-toxicology` | Toxicología pediátrica | cuadro clínico | pediatría | SOLO GUÍA | green | dosis letal pequeña y antídoto por peso | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P1 | `potassium-emergencies` | Urgencias del potasio | cuadro clínico | adulto | PENDIENTE | green | arritmia letal e hipoglucemia por insulina | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `sedoanalgesia` | Sedoanalgesia | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | depresión respiratoria e hipotensión | — | `procedures-pharmacology.md` |
| P1 | `smoke-inhalation-toxic-injury` | Inhalación de humo y lesión tóxica | cuadro clínico | adulto | SOLO GUÍA | green | monóxido de carbono, cianuro y edema de vía aérea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `sodium-emergencies` | Urgencias del sodio | cuadro clínico | adulto | SOLO GUÍA | green | herniación y desmielinización por corrección rápida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `soft-tissue-infections` | Infecciones de tejidos blandos | cuadro clínico | adulto | SOLO GUÍA | green | retraso quirúrgico en infección necrosante | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P1 | `spontaneous-intracerebral-hemorrhage` | Hemorragia intracerebral espontánea | cuadro clínico | adulto | SOLO GUÍA | green | expansión del hematoma y herniación | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `status-epilepticus` | Estado epiléptico | cuadro clínico | adulto | SOLO GUÍA | green | retraso de la segunda línea y vía aérea | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `tension-pneumothorax` | Neumotórax a tensión | cuadro clínico | adulto | PENDIENTE | green | parada por retraso de la descompresión | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias; sección breve | `infection-respiratory.md` |
| P1 | `thyroid-storm` | Tormenta tiroidea | cuadro clínico | adulto | SOLO GUÍA | green | fracaso cardiaco y orden erróneo de fármacos | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `toxicology` | Toxicología | cuadro clínico | adulto | SOLO GUÍA | green | antídoto tardío o contraindicado | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P1 | `trauma-major-hemorrhage` | Traumatismo y hemorragia grave | cuadro clínico | adulto | PENDIENTE | green | exanguinación y coagulopatía | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `traumatic-intracranial-mass-effect` | Efecto de masa intracraneal traumático | cuadro clínico | adulto | SOLO GUÍA | green | herniación | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `neurologic.md` |
| P1 | `undifferentiated-shock` | Shock indiferenciado | cuadro clínico | adulto | PENDIENTE | green | tratar el mecanismo de shock equivocado | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `cardiovascular.md` |
| P1 | `upper-gi-bleeding` | Hemorragia digestiva alta | cuadro clínico | adulto | PENDIENTE | green | exanguinación y aspiración | plan de referencia en simulación, sin cierre; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P1 | `urologic-emergencies` | Urgencias urológicas | cuadro clínico | adulto | PENDIENTE | green | pérdida testicular y obstrucción infectada | plan solo para cistitis, pielonefritis estable y cólico renal; falta torsión, obstrucción infectada, retención, priapismo y hematuria con coágulos; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias; sección breve | `renal-metabolic.md` |
| P1 | `vasoactive-inotrope-infusions` | Perfusiones de vasoactivos e inotrópicos | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | error de concentración o ritmo; extravasación | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P2 | `acid-base-emergencies` | Urgencias del equilibrio ácido-base | cuadro clínico | adulto | SOLO GUÍA | green | causa tóxica o ventilatoria no reconocida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P2 | `aki-nephrology` | Lesión renal aguda y nefrología | cuadro clínico | adulto | SOLO GUÍA | green | hiperpotasemia y sobrecarga | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P2 | `bronchiolitis` | Bronquiolitis | cuadro clínico | pediatría | SOLO GUÍA | green | apnea y agotamiento | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `special-populations.md` |
| P2 | `croup` | Crup | cuadro clínico | pediatría | SOLO GUÍA | green | obstrucción de vía aérea alta | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `delirium` | Síndrome confusional agudo | cuadro clínico | adulto | SOLO GUÍA | green | causa grave no buscada | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `dermatology-severe` | Dermatología grave | cuadro clínico | adulto | PENDIENTE | green | fracaso cutáneo y sepsis | plan solo para urticaria sin anafilaxia; falta SJS/NET, DRESS y púrpura fulminante; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias; sección breve | `infection-respiratory.md` |
| P2 | `dvt` | Trombosis venosa profunda | cuadro clínico | adulto | SOLO GUÍA | green | embolia pulmonar y extremidad amenazada | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P2 | `emergency-infectious-diseases` | Enfermedades infecciosas en urgencias | cuadro clínico | adulto | PENDIENTE | green | sepsis o aislamiento tardíos | plan solo para neumonía comunitaria y gastroenteritis; falta el resto de infecciones; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `infection-respiratory.md` |
| P2 | `geriatric-emergencies` | Urgencias geriátricas | cuadro clínico | adulto | SOLO GUÍA | green | presentación atípica y yatrogenia | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `special-populations.md` |
| P2 | `high-flow-nasal-oxygen` | Oxígeno nasal de alto flujo | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | retraso de la intubación | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `infection-respiratory.md` |
| P2 | `icu-sedation-analgesia-infusions` | Perfusiones de sedoanalgesia en UCI | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | sobresedación y error de perfusión | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `procedures-pharmacology.md` |
| P2 | `infective-endocarditis` | Endocarditis infecciosa | cuadro clínico | adulto | SOLO GUÍA | green | embolia y fracaso valvular | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `cardiovascular.md` |
| P2 | `lower-gi-bleeding` | Hemorragia digestiva baja | cuadro clínico | adulto | SOLO GUÍA | green | shock hemorrágico | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P2 | `non-coronary-chest-pain` | Dolor torácico no coronario | cuadro clínico | adulto | SOLO GUÍA | green | rotura esofágica o miocarditis no reconocidas | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `cardiovascular.md` |
| P2 | `noninvasive-ventilation` | Ventilación no invasiva | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | retraso de la intubación y aspiración | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P2 | `oxygen-therapy-emergency` | Oxigenoterapia en urgencias | tratamiento o técnica transversal | adulto | SOLO GUÍA | green | hipoxemia o hipercapnia inducida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `infection-respiratory.md` |
| P2 | `pancreatitis` | Pancreatitis | cuadro clínico | adulto | SOLO GUÍA | green | fracaso orgánico y sepsis biliar | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `trauma-surgical.md` |
| P2 | `pediatric-emergencies` | Urgencias pediátricas | cuadro clínico | pediatría | SOLO GUÍA | green | no reconocer al niño grave | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `special-populations.md` |
| P2 | `pediatric-fever-3-months-5-years` | Fiebre de 3 meses a 5 años | cuadro clínico | pediatría | SOLO GUÍA | green | infección grave no reconocida | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `pediatric-iv-fluid-therapy` | Fluidoterapia IV pediátrica | tratamiento o técnica transversal | pediatría | SOLO GUÍA | green | hiponatremia y sobrecarga | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `psychiatric-emergencies` | Urgencias psiquiátricas | cuadro clínico | adulto | SOLO GUÍA | green | causa orgánica no buscada y sobresedación | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `rhabdomyolysis` | Rabdomiólisis | cuadro clínico | adulto | SOLO GUÍA | green | hiperpotasemia y fracaso renal | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `renal-metabolic.md` |
| P2 | `suicide-risk` | Riesgo de suicidio | cuadro clínico | adulto | SOLO GUÍA | green | alta insegura | fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| P2 | `syncope-falls-frailty` | Síncope, caídas y fragilidad | cuadro clínico | adulto | SOLO GUÍA | green | causa cardiaca no reconocida | fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `special-populations.md` |
| P3 | `acute-musculoskeletal-pain` | Dolor musculoesquelético agudo | cuadro clínico | adulto | PENDIENTE | green | bandera roja no reconocida | plan solo para lumbalgia aguda no específica; falta otros dolores agudos; fuera de desarrollo solo hay un esquema breve, sin algoritmo; sección sin cifras de dosis propias | `trauma-surgical.md` |
| P3 | `pediatric-outpatient-medications` | Medicación ambulatoria pediátrica | tratamiento o técnica transversal | pediatría | PENDIENTE | green | error de dosis al alta | 40 planes ambulatorios por patología, en simulación, fuera de la acreditación C22; fuera de desarrollo solo hay un esquema breve, sin algoritmo | `special-populations.md` |
| — | `blood-gas-image` | Imagen de gasometría | interpretación de imagen | adulto | NO APLICA PLAN | green | valor o unidad mal leídos | — | `image-modalities.md` |
| — | `chest-xray` | Radiografía de tórax | interpretación de imagen | adulto | NO APLICA PLAN | green | neumotórax o malposición de dispositivo no reconocidos | — | `image-modalities.md` |
| — | `clinical-image-interpretation` | Interpretación de imágenes clínicas | interpretación de imagen | adulto | NO APLICA PLAN | yellow | conclusión clínica a partir de una imagen aislada | evidencia en yellow | `clinical-images.md` |
| — | `clinical-note-diagnostic-support` | Apoyo diagnóstico en la nota clínica | escala, herramienta o marco | adulto | NO APLICA PLAN | yellow | dato desconocido leído como negativo | evidencia en yellow | `documentation-governance.md` |
| — | `clinical-scores-calculators` | Escalas y calculadoras clínicas | escala, herramienta o marco | adulto | NO APLICA PLAN | green | escala usada fuera de su población | — | `clinical-scores-calculators.md` |
| — | `ct-mri-screenshot` | Capturas de TC y RM | interpretación de imagen | adulto | NO APLICA PLAN | green | captura parcial tomada como estudio completo | — | `image-modalities.md` |
| — | `ecg-image` | Imagen de ECG | interpretación de imagen | adulto | NO APLICA PLAN | green | isquemia o arritmia no reconocida | — | `image-modalities.md` |
| — | `ecg-pocus-integration` | Integración de ECG y ecografía clínica | escala, herramienta o marco | adulto | NO APLICA PLAN | green | hallazgo aislado que cierra el diagnóstico | — | `disposition-crosscutting.md` |
| — | `electrolytes` | Electrolitos | escala, herramienta o marco | adulto | NO APLICA PLAN | green | derivación al ion equivocado | — | `renal-metabolic.md` |
| — | `emergency-procedures` | Procedimientos de urgencias | escala, herramienta o marco | adulto | NO APLICA PLAN | green | elección o indicación errónea de la técnica | — | `procedures-pharmacology.md` |
| — | `final-human-review-gate` | Revisión humana final | escala, herramienta o marco | adulto | NO APLICA PLAN | green | salida sin revisión humana | — | `documentation-governance.md` |
| — | `medication-selection-safety` | Seguridad en la selección de medicamentos | escala, herramienta o marco | adulto | NO APLICA PLAN | green | producto, concentración o interacción no comprobados | — | `procedures-pharmacology.md` |
| — | `musculoskeletal-xray` | Radiografía musculoesquelética | interpretación de imagen | adulto | NO APLICA PLAN | green | fractura o luxación no reconocida | — | `image-modalities.md` |
| — | `observation-discharge` | Observación y alta | escala, herramienta o marco | adulto | NO APLICA PLAN | green | alta insegura | — | `disposition-crosscutting.md` |
| — | `ophthalmology-image` | Imágenes oftalmológicas | interpretación de imagen | adulto | NO APLICA PLAN | green | amenaza visual no reconocida | — | `image-modalities.md` |
| — | `other-clinical-image` | Otras imágenes clínicas | interpretación de imagen | adulto | NO APLICA PLAN | green | interpretación fuera de alcance | — | `image-modalities.md` |
| — | `pocus` | Ecografía clínica a pie de cama | escala, herramienta o marco | adulto | NO APLICA PLAN | green | estudio negativo que descarta en falso | — | `disposition-crosscutting.md` |
| — | `pocus-image` | Ecografía clínica en imágenes | interpretación de imagen | adulto | NO APLICA PLAN | green | falso negativo en shock o trauma | — | `image-modalities.md` |
| — | `pulmonary-embolism` | Embolia pulmonar | cuadro clínico | adulto | PLAN COMPLETO | green | shock obstructivo y hemorragia por fibrinólisis | fondaparinux no se genera sin datos del caso | `cardiovascular.md` |
| — | `sepsis-shock` | Sepsis y shock | cuadro clínico | adulto | PLAN COMPLETO | green | retraso del antimicrobiano, de la perfusión o del control del foco | antimicrobianos por foco sin auditar por opción; copia del canon desactualizada en `adultPlanSources.json`; la vista actual no la muestra | `infection-respiratory.md` |
| — | `skin-wound-image` | Imágenes de piel y heridas | interpretación de imagen | adulto | NO APLICA PLAN | green | infección necrosante no reconocida | — | `image-modalities.md` |

## Cuadros sin sección propia

Menciones: secciones o fichas donde aparece el término buscado, de más a menos. Una mención no es una pauta. La búsqueda usa términos concretos: puede dejar fuera sinónimos.

| Prioridad | Cuadro | Población | Menciones | Perfil candidato, solo revisión | Sección o ubicación sugerida | Riesgo principal |
|---|---|---|---|---|---|---|
| P1 | Accidente isquémico transitorio | adulto | `acute-ischemic-stroke`, `acute-coronary-syndrome`, `infective-endocarditis` | — | `acute-ischemic-stroke`, ampliar | ictus precoz |
| P1 | Agresión sexual | adulto y pediatría | `pediatric-major-trauma` | — | sección nueva | profilaxis a tiempo, prueba forense y seguridad |
| P1 | Angioedema hereditario o por IECA | adulto y pediatría | `acute-ischemic-stroke` | — | `anaphylaxis` o sección nueva | asfixia; no responde como la anafilaxia |
| P1 | Cirrosis descompensada, peritonitis bacteriana espontánea y encefalopatía | adulto | `acute-abdomen`, `acute-liver-failure`, `upper-gi-bleeding`, `cns-infection` y 2 más | `tx-cirrhosis-decompensation-sbp-he-and-hrs-aki-adult` | sección nueva | sepsis y fracaso renal |
| P1 | Crisis falciforme del adulto | adulto | `pediatric-hematology-oncology-emergencies`, `acute-ischemic-stroke`, `oxygen-therapy-emergency`, `non-coronary-chest-pain` y 4 más | — | `hematology-oncology`, ampliar | síndrome torácico agudo |
| P1 | Cuerpo extraño en la vía aérea del adulto | adulto | `pediatric-foreign-body-emergencies`, `croup`, `pediatric-cardiac-arrest`, `pediatric-emergencies` y 1 más | — | sección nueva | asfixia |
| P1 | Embarazo ectópico | gestación | `acute-abdomen`, `obstetric-emergencies` | — | `obstetric-emergencies` | hemorragia interna |
| P1 | Epiglotitis e infección cervical profunda | adulto y pediatría | `ent-emergencies`, `croup` | — | `ent-emergencies`, ampliar | obstrucción de vía aérea |
| P1 | Estimulantes y otras drogas recreativas | adulto | `iv-antihypertensive-selection`, `thyroid-storm`, `toxicology`, `adult-cardiac-arrest` y 2 más | — | `toxicology`, ampliar | hipertermia, isquemia y arritmia |
| P1 | Hemofilia y otros trastornos hemorrágicos | adulto y pediatría | `medication-selection-safety`, `anticoagulation-reversal`, `toxicology`, `trauma-major-hemorrhage` | — | `hematology-oncology`, ampliar | hemorragia sin factor |
| P1 | Hemorragia posparto | gestación | `obstetric-emergencies`, `PROC-OBS-005`, `PROC-OBS-009`, `oxygen-therapy-emergency` | `tx-obstetric-emergencies-preeclampsia-eclampsia-pph` | `obstetric-emergencies` | exanguinación |
| P1 | Ingestión de cáusticos | adulto y pediatría | `ent-emergencies`, `non-coronary-chest-pain` | — | `toxicology`, ampliar | perforación y vía aérea |
| P1 | Isquemia aguda de extremidad | adulto | `hematology-oncology` | `tx-acute-limb-ischemia-and-acute-mesenteric-ischemia-adult` | sección nueva | pérdida de extremidad |
| P1 | Lesión medular traumática | adulto | `acute-spinal-cord-compression`, `undifferentiated-shock`, `acute-ischemic-stroke` | `tx-open-fracture-compartment-syndrome-and-acute-spinal-cord-injury-adult` | `acute-spinal-cord-compression`, ampliar | hipoventilación y shock neurogénico |
| P1 | Malaria grave | adulto y pediatría | `emergency-infectious-diseases` | — | `emergency-infectious-diseases` o sección nueva | retraso del tratamiento |
| P1 | Neonato grave: cardiopatía ductal o error metabólico | neonato | `toxicology` | — | sección nueva | colapso por cierre ductal |
| P1 | Neumotórax sin tensión y hemotórax | adulto | `acute-aortic-syndrome`, `anticoagulation-reversal`, `non-coronary-chest-pain`, `pediatric-major-trauma` | — | sección nueva | progresión a tensión |
| P1 | Obstrucción intestinal y hernia incarcerada del adulto | adulto | `acute-abdomen`, `pediatric-abdominal-surgical-emergencies`, `pediatric-foreign-body-emergencies`, `pediatric-procedural-sedation` | — | `acute-abdomen`, ampliar | estrangulación |
| P1 | Parto inminente y complicaciones | gestación y neonato | `PROC-OBS-001`, `PROC-OBS-003`, `PROC-OBS-004` | — | `obstetric-emergencies`; hay fichas PROC-OBS | hipoxia fetal y hemorragia materna |
| P1 | Púrpura fulminante y meningococemia del adulto | adulto | `dermatology-severe` | — | `sepsis-shock` o `cns-infection` | muerte en horas |
| P1 | Púrpura trombótica trombocitopénica y otras microangiopatías | adulto | `aki-nephrology`, `iv-antihypertensive-selection` | — | `hematology-oncology` | retraso del recambio plasmático |
| P1 | Reanimación neonatal al nacer | neonato | `PROC-PED-011`, `PROC-OBS-001`, `arrhythmias-cardiac-arrest`, `pediatric-cardiac-arrest` y 5 más | — | sección nueva | hipoxia |
| P1 | Sepsis materna y puerperal | gestación | `PROC-OBS-007`, `obstetric-emergencies` | — | `obstetric-emergencies` | muerte materna |
| P1 | Shock tóxico | adulto y pediatría | `pediatric-burns` | — | `sepsis-shock` o `soft-tissue-infections` | control del foco tardío |
| P1 | Síndrome de Guillain-Barré y crisis miasténica | adulto | `guillain-barre-and-myasthenic-crisis` | `tx-guillain-barre-syndrome-and-myasthenic-crisis-adult` | sección nueva | fracaso ventilatorio y fármacos que agravan |
| P1 | Torsión ovárica del adulto | adulto | `pediatric-abdominal-surgical-emergencies`, `pediatric-emergencies` | — | `acute-abdomen`, ampliar | pérdida ovárica |
| P1 | Transfusión: reacciones graves | adulto y pediatría | `pediatric-hematology-oncology-emergencies` | — | sección nueva | hemólisis y fracaso respiratorio |
| P1 | Traumatismo en la embarazada | gestación | `PROC-OBS-008`, `alcohol-withdrawal`, `oxygen-therapy-emergency` | — | sección nueva | desprendimiento de placenta |
| P1 | Traumatismo torácico y abdominal del adulto | adulto | `pediatric-major-trauma`, `non-coronary-chest-pain`, `pediatric-head-injury` | — | `trauma-major-hemorrhage`, ampliar | hemorragia oculta |
| P1 | Trombosis venosa cerebral y arteritis de células gigantes | adulto | `ophthalmology-emergencies` | `tx-high-risk-acute-headache-gca-and-cvt-adult` | `headache-sah` o sección nueva | infarto venoso y ceguera |
| P1 | Tóxicos colinérgicos y agentes químicos | adulto | `adult-cardiac-arrest`, `pediatric-cardiac-arrest` | — | `toxicology`, ampliar | broncorrea y contaminación del equipo |
| P2 | Absceso periamigdalino | adulto | `PROC-ENT-010` | — | `ent-emergencies`, ampliar | obstrucción y extensión |
| P2 | Abstinencia de opioides | adulto | `pediatric-toxicology` | — | `psychiatric-emergencies` o sección nueva | recaída y sobredosis |
| P2 | BRUE | pediatría | ninguna | — | sección nueva | causa grave no reconocida |
| P2 | Cojera infantil y cadera aguda | pediatría | ninguna | — | sección nueva | artritis séptica no reconocida |
| P2 | Congelación | adulto | ninguna | — | `environmental-emergencies`, ampliar | amputación |
| P2 | Convulsión febril | pediatría | `pediatric-fever-3-months-5-years` | — | `pediatric-status-epilepticus` o sección nueva | infección del SNC no reconocida |
| P2 | Cuidados al final de la vida en urgencias | adulto y pediatría | `noninvasive-ventilation`, `geriatric-emergencies`, `oxygen-therapy-emergency`, `aki-nephrology` y 5 más | — | sección nueva | síntomas sin tratar y medidas desproporcionadas |
| P2 | Electrocución y fulguración | adulto y pediatría | `pediatric-burns`, `major-burns`, `environmental-emergencies` | — | `environmental-emergencies`, ampliar | arritmia y lesión profunda |
| P2 | Enfermedad de Kawasaki | pediatría | `pediatric-fever-3-months-5-years` | — | `pediatric-fever-3-months-5-years`, ampliar | aneurisma coronario |
| P2 | Enfermedad inflamatoria pélvica | adulto | ninguna | — | `acute-abdomen` o sección nueva | absceso y sepsis |
| P2 | Enfermedad por descompresión | adulto | `oxygen-therapy-emergency` | — | `environmental-emergencies`, ampliar | retraso de la cámara hiperbárica |
| P2 | Exposición química, biológica, radiológica o nuclear | adulto y pediatría | ninguna | — | sección nueva | contaminación secundaria |
| P2 | Ictericia neonatal grave | neonato | `pediatric-sepsis`, `febrile-infant-0-90-days` | — | sección nueva | encefalopatía bilirrubínica |
| P2 | Impactación alimentaria esofágica del adulto | adulto | `pediatric-foreign-body-emergencies` | — | `acute-abdomen` o sección nueva | perforación |
| P2 | Incidente con múltiples víctimas | adulto y pediatría | ninguna | — | sección nueva | clasificación errónea |
| P2 | Mal de altura | adulto | `environmental-emergencies` | — | `environmental-emergencies`, ampliar | edema cerebral o pulmonar |
| P2 | Paciente en diálisis | adulto | `acute-abdomen`, `potassium-emergencies`, `toxicology` | — | `aki-nephrology`, ampliar | hiperpotasemia y sangrado del acceso |
| P2 | Profilaxis postexposición a VIH y virus hepáticos | adulto y pediatría | `soft-tissue-infections` | — | sección nueva | pérdida de la ventana |
| P2 | Retención urinaria aguda | adulto | `PROC-GU-001`, `PROC-GU-006`, `acute-spinal-cord-compression`, `cauda-equina-conus-emergency` y 2 más | `tx-testicular-torsion-and-acute-urinary-retention-adult-pediatric` | `urologic-emergencies`, ampliar | fracaso renal y compresión medular no reconocida |
| P2 | Tétanos, botulismo y rabia | adulto y pediatría | `toxicology`, `PROC-SP-005`, `skin-wound-image`, `soft-tissue-infections` y 5 más | — | `emergency-infectious-diseases`, ampliar | profilaxis omitida y fracaso respiratorio |
| P2 | Violencia de pareja | adulto | ninguna | — | sección nueva | alta insegura |
| P2 | Virus de alta consecuencia | adulto y pediatría | ninguna | — | `emergency-infectious-diseases`, ampliar | contagio del equipo |
| P2 | Vértigo agudo | adulto | `empiric-antibiotics`, `pediatric-head-injury`, `syncope-falls-frailty` | — | sección nueva | ictus de fosa posterior no reconocido |
| P3 | Gota aguda | adulto | ninguna | `tx-acute-gout-flare-adult` | sección nueva | confundirla con artritis séptica |
| P3 | Vasculitis por IgA | pediatría | ninguna | — | sección nueva | afectación renal e intestinal |

## Procedimientos

Las 196 fichas tienen los 14 apartados técnicos y están en amarillo. Ninguna tiene plan. Población: la que declara la ficha.

| Prioridad | ID | Procedimiento | Nivel | Población | Estado | Riesgo de la familia | Déficits | Fuente |
|---|---|---|---|---|---|---|---|---|
| P1 | `PROC-AIR-001` | Posicionamiento y apertura de vía aérea | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-005` | Ventilación bolsa-válvula-mascarilla a un operador | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-006` | Ventilación bolsa-válvula-mascarilla a dos operadores | CORE | sin declarar | SOLO GUÍA | hipoxemia | no menciona monitorización | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-007` | Dispositivo supraglótico | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-008` | Intubación orotraqueal con laringoscopia directa | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-009` | Videolaringoscopia | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-010` | Secuencia rápida de intubación (RSI) | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-012` | Algoritmo de vía aérea difícil / fracaso de intubación | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-013` | Confirmación del tubo endotraqueal por capnografía | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-015` | Cricotiroidotomía quirúrgica | SPECIALIST | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-016` | Cricotiroidotomía por técnica de aguja/catéter | SPECIALIST | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-AIR-017` | Manejo urgente de traqueostomía obstruida o desplazada | ADVANCED | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P1 | `PROC-CV-001` | Cardioversión eléctrica sincronizada | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-002` | Desfibrilación manual | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-003` | Desfibrilación con DEA | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-004` | Marcapasos transcutáneo | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | — | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-006` | Pericardiocentesis ecoguiada | SPECIALIST/POCUS | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-007` | RCP manual de alta calidad | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-009` | Acceso vascular durante PCR | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | — | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-CV-010` | Capnografía durante RCP | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | — | `procedures/04-cardiovascular-resuscitation.md` |
| P1 | `PROC-EYE-001` | Irrigación ocular en exposición química | CORE | sin declarar | SOLO GUÍA | pérdida visual | sin apartado de rescate | `procedures/12-ophthalmology.md` |
| P1 | `PROC-EYE-008` | Descompresión lateral cantotomía/cantólisis | SPECIALIST | sin declarar | SOLO GUÍA | pérdida visual | — | `procedures/12-ophthalmology.md` |
| P1 | `PROC-OBS-001` | Parto vaginal inminente no complicado | CORE | sin declarar | SOLO GUÍA | muerte materna o fetal | sin apartado de rescate | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-003` | Manejo inicial de distocia de hombros | CORE | sin declarar | SOLO GUÍA | muerte materna o fetal | — | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-004` | Prolapso de cordón: medidas de rescate inmediatas | CORE | sin declarar | SOLO GUÍA | muerte materna o fetal | sin apartado de rescate | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-005` | Hemorragia posparto: masaje uterino y medidas iniciales | CORE | sin declarar | SOLO GUÍA | muerte materna o fetal | — | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-007` | Inversión uterina: maniobra inicial de reposición | ADVANCED | sin declarar | SOLO GUÍA | muerte materna o fetal | sin apartado de rescate | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-008` | Histerotomía resucitativa | SPECIALIST | sin declarar | SOLO GUÍA | muerte materna o fetal | no menciona monitorización; sin apartado de rescate | `procedures/14-obstetrics.md` |
| P1 | `PROC-OBS-009` | Taponamiento uterino con balón en hemorragia posparto | ADVANCED | sin declarar | SOLO GUÍA | muerte materna o fetal | sin apartado de rescate | `procedures/14-obstetrics.md` |
| P1 | `PROC-PED-001` | Apertura y posicionamiento de vía aérea pediátrica | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | — | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-002` | BVM pediátrica | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | — | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-003` | Intubación pediátrica | ADVANCED/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | — | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-004` | Dispositivo supraglótico pediátrico | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | sin apartado de rescate | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-005` | Acceso intraóseo pediátrico | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | sin apartado de rescate | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-010` | Cardioversión/desfibrilación pediátrica | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | sin apartado de rescate | `procedures/13-pediatrics.md` |
| P1 | `PROC-PED-011` | Catéter venoso umbilical de emergencia en reanimación neonatal | ADVANCED/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | no menciona monitorización; sin apartado de rescate | `procedures/13-pediatrics.md` |
| P1 | `PROC-SP-004` | Extracción de empalamiento: principios de no retirada y control | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | no menciona monitorización; sin apartado de rescate | `procedures/16-special-rescue.md` |
| P1 | `PROC-SP-008` | Carbón activado: administración segura | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P1 | `PROC-SP-009` | Descontaminación cutánea química | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P1 | `PROC-SP-011` | Manejo de hipotermia: recalentamiento externo activo | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P1 | `PROC-THX-001` | Descompresión inmediata de neumotórax a tensión | CORE | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | — | `procedures/03-thorax-pleura.md` |
| P1 | `PROC-THX-002` | Toracostomía digital | ADVANCED | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | no menciona monitorización; sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P1 | `PROC-THX-003` | Tubo de toracostomía / drenaje pleural | ADVANCED | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P1 | `PROC-THX-009` | Toracotomía de resucitación | SPECIALIST | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P1 | `PROC-THX-010` | Control inicial de herida torácica abierta | CORE | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | no menciona monitorización | `procedures/03-thorax-pleura.md` |
| P1 | `PROC-TRA-001` | Control de hemorragia externa por compresión directa | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | no menciona monitorización | `procedures/05-trauma-hemorrhage.md` |
| P1 | `PROC-TRA-002` | Packing hemostático de heridas | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P1 | `PROC-TRA-003` | Torniquete de extremidad | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | — | `procedures/05-trauma-hemorrhage.md` |
| P1 | `PROC-TRA-004` | Binder pélvico | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P1 | `PROC-VASC-003` | Acceso intraóseo tibial proximal | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P1 | `PROC-VASC-004` | Acceso intraóseo humeral proximal | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P1 | `PROC-VASC-005` | Acceso intraóseo pediátrico | CORE/PED | pediatría | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P1 | `PROC-WND-019` | Escharotomía | SPECIALIST | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | — | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-AIR-002` | Aspiración de secreciones de vía aérea | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-003` | Cánula orofaríngea | CORE | sin declarar | SOLO GUÍA | hipoxemia | no menciona monitorización | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-004` | Cánula nasofaríngea | CORE | sin declarar | SOLO GUÍA | hipoxemia | no menciona monitorización; sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-011` | Intubación despierto seleccionada | ADVANCED | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-014` | Fijación y cuidados inmediatos del tubo endotraqueal | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-018` | Oxigenoterapia convencional | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-019` | Cánula nasal de alto flujo | CORE | sin declarar | SOLO GUÍA | hipoxemia | sin apartado de rescate | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-020` | Ventilación no invasiva CPAP/BiPAP | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-AIR-021` | Ventilación mecánica invasiva inicial | CORE | sin declarar | SOLO GUÍA | hipoxemia | — | `procedures/01-airway-ventilation.md` |
| P2 | `PROC-CV-005` | Marcapasos transvenoso temporal | SPECIALIST | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P2 | `PROC-CV-008` | Colocación de parches de desfibrilación | CORE | sin declarar | SOLO GUÍA | parada o ritmo no tratado | sin apartado de rescate | `procedures/04-cardiovascular-resuscitation.md` |
| P2 | `PROC-ENT-001` | Epistaxis: compresión y vasoconstrictor tópico | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-002` | Cauterización nasal anterior | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-003` | Taponamiento nasal anterior | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-004` | Taponamiento nasal posterior / balón | ADVANCED | sin declarar | SOLO GUÍA | sangrado o vía aérea | sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-005` | Extracción de cuerpo extraño nasal | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-006` | Extracción de cuerpo extraño del oído | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-009` | Drenaje de hematoma auricular | ADVANCED | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-010` | Drenaje de absceso periamigdalino | ADVANCED | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-012` | Reimplante urgente de diente permanente avulsionado | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-013` | Ferulización flexible de traumatismo dentoalveolar | ADVANCED | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P2 | `PROC-ENT-014` | Bloqueo del nervio alveolar inferior | ADVANCED | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización | `procedures/11-ent.md` |
| P2 | `PROC-EYE-002` | Medición de pH ocular | CORE | sin declarar | SOLO GUÍA | pérdida visual | sin apartado de rescate | `procedures/12-ophthalmology.md` |
| P2 | `PROC-EYE-004` | Extracción de cuerpo extraño corneal superficial | CORE | sin declarar | SOLO GUÍA | pérdida visual | no menciona monitorización | `procedures/12-ophthalmology.md` |
| P2 | `PROC-EYE-006` | Tonometría | CORE | sin declarar | SOLO GUÍA | pérdida visual | sin apartado de rescate | `procedures/12-ophthalmology.md` |
| P2 | `PROC-EYE-007` | Parche/protección ocular rígida | CORE | sin declarar | SOLO GUÍA | pérdida visual | sin apartado de rescate | `procedures/12-ophthalmology.md` |
| P2 | `PROC-GI-001` | Sonda nasogástrica | CORE | sin declarar | SOLO GUÍA | perforación o aspiración | sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GI-002` | Sonda orogástrica | CORE | sin declarar | SOLO GUÍA | perforación o aspiración | sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GI-003` | Paracentesis diagnóstica | ADVANCED/POCUS | sin declarar | SOLO GUÍA | perforación o aspiración | no menciona monitorización; sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GI-004` | Paracentesis terapéutica | ADVANCED/POCUS | sin declarar | SOLO GUÍA | perforación o aspiración | sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GI-008` | Manejo inicial de gastrostomía desplazada | ADVANCED | sin declarar | SOLO GUÍA | perforación o aspiración | sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GI-009` | Extracción de cuerpo extraño rectal | ADVANCED | sin declarar | SOLO GUÍA | perforación o aspiración | no menciona monitorización; sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P2 | `PROC-GU-001` | Sondaje vesical masculino | CORE | sin declarar | SOLO GUÍA | lesión uretral o isquemia | sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-002` | Sondaje vesical femenino | CORE | sin declarar | SOLO GUÍA | lesión uretral o isquemia | no menciona monitorización | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-003` | Sondaje vesical con sonda coudé | ADVANCED | sin declarar | SOLO GUÍA | lesión uretral o isquemia | no menciona monitorización | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-004` | Irrigación vesical manual | CORE | sin declarar | SOLO GUÍA | lesión uretral o isquemia | sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-005` | Sonda de tres vías e irrigación continua | ADVANCED | sin declarar | SOLO GUÍA | lesión uretral o isquemia | no menciona monitorización; sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-006` | Catéter suprapúbico | SPECIALIST | sin declarar | SOLO GUÍA | lesión uretral o isquemia | sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-007` | Reducción manual de parafimosis | CORE | sin declarar | SOLO GUÍA | lesión uretral o isquemia | no menciona monitorización; sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-008` | Descompresión inicial de priapismo isquémico | ADVANCED | sin declarar | SOLO GUÍA | lesión uretral o isquemia | sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-GU-009` | Extracción de cuerpo extraño vaginal | ADVANCED | sin declarar | SOLO GUÍA | lesión uretral o isquemia | sin apartado de rescate | `procedures/10-genitourinary.md` |
| P2 | `PROC-NEURO-001` | Punción lumbar | CORE | sin declarar | SOLO GUÍA | herniación o infección | sin apartado de rescate | `procedures/08-neurology.md` |
| P2 | `PROC-NEURO-002` | Medición de presión de apertura de LCR | CORE | sin declarar | SOLO GUÍA | herniación o infección | no menciona monitorización | `procedures/08-neurology.md` |
| P2 | `PROC-NEURO-003` | Manejo urgente de derivación ventricular externa | SPECIALIST | sin declarar | SOLO GUÍA | herniación o infección | — | `procedures/08-neurology.md` |
| P2 | `PROC-NEURO-004` | Analgesia regional seleccionada en cefalea/occipital | ADVANCED | sin declarar | SOLO GUÍA | herniación o infección | — | `procedures/08-neurology.md` |
| P2 | `PROC-NEURO-005` | Monitorización de presión intracraneal (PIC) y presión de perfusión cerebral (PPC) | SPECIALIST | sin declarar | SOLO GUÍA | herniación o infección | — | `procedures/08-neurology.md` |
| P2 | `PROC-OBS-002` | Pinzamiento/cuidado inicial del cordón | CORE | sin declarar | SOLO GUÍA | muerte materna o fetal | sin apartado de rescate | `procedures/14-obstetrics.md` |
| P2 | `PROC-OBS-006` | Extracción manual de coágulos seleccionada | ADVANCED | sin declarar | SOLO GUÍA | muerte materna o fetal | no menciona monitorización; sin apartado de rescate | `procedures/14-obstetrics.md` |
| P2 | `PROC-ORTHO-001` | Reducción de luxación anterior de hombro | CORE | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-002` | Reducción de luxación posterior de hombro | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-003` | Reducción de luxación de codo | CORE | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-004` | Reducción de pronación dolorosa / subluxación de cabeza radial | CORE/PED | pediatría | SOLO GUÍA | daño neurovascular | — | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-005` | Reducción de luxación de rótula | CORE | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-006` | Reducción de luxaciones de dedos | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-007` | Reducción de luxación de pulgar | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-008` | Reducción de luxación de muñeca/carpiana seleccionada | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-009` | Reducción de luxación de tobillo | CORE | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-010` | Reducción urgente de fractura desplazada seleccionada | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-011` | Tracción y alineación temporal de extremidad | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-019` | Valoración neurovascular pre/post reducción | CORE | sin declarar | SOLO GUÍA | daño neurovascular | — | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-020` | Artrocentesis de rodilla | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-021` | Artrocentesis de otras articulaciones seleccionadas | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-ORTHO-022` | Reducción de luxación mandibular | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P2 | `PROC-PED-006` | Punción lumbar pediátrica | ADVANCED/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | no menciona monitorización; sin apartado de rescate | `procedures/13-pediatrics.md` |
| P2 | `PROC-PED-007` | Sondaje vesical pediátrico | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | sin apartado de rescate | `procedures/13-pediatrics.md` |
| P2 | `PROC-PED-009` | Inmovilización pediátrica de extremidades | CORE/PED | pediatría | SOLO GUÍA | hipoxemia y tamaño o dosis por peso | no menciona monitorización; sin apartado de rescate | `procedures/13-pediatrics.md` |
| P2 | `PROC-SP-001` | Fasciotomía/escisión de emergencia: reconocimiento y preparación | SPECIALIST | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-002` | Medición de presión compartimental | ADVANCED | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-003` | Amputación: conservación de segmento | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | no menciona monitorización; sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-005` | Manejo inicial de mordeduras y heridas contaminadas complejas | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | no menciona monitorización; sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-007` | Lavado gástrico en indicaciones excepcionales | SPECIALIST | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-010` | Descontaminación en exposición a opioides/polvos tóxicos | CORE | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | — | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-012` | Recalentamiento invasivo seleccionado | SPECIALIST | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | — | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-013` | REBOA (oclusión endovascular resucitativa de la aorta) | SPECIALIST | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | — | `procedures/16-special-rescue.md` |
| P2 | `PROC-SP-014` | ECPR / canulación VA-ECMO durante parada refractaria | SPECIALIST | sin declarar | SOLO GUÍA | pérdida de extremidad o toxicidad | sin apartado de rescate | `procedures/16-special-rescue.md` |
| P2 | `PROC-THX-004` | Catéter pleural tipo pigtail | ADVANCED | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P2 | `PROC-THX-005` | Toracocentesis diagnóstica | ADVANCED/POCUS | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | no menciona monitorización; sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P2 | `PROC-THX-006` | Toracocentesis terapéutica | ADVANCED/POCUS | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P2 | `PROC-THX-007` | Conexión y comprobación de sistema de sello de agua | CORE | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P2 | `PROC-THX-008` | Retirada de drenaje torácico | ADVANCED | sin declarar | SOLO GUÍA | colapso cardiorrespiratorio | no menciona monitorización; sin apartado de rescate | `procedures/03-thorax-pleura.md` |
| P2 | `PROC-TRA-005` | Inmovilización espinal selectiva | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-TRA-006` | Collar cervical: selección y colocación | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | no menciona monitorización; sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-TRA-007` | Log-roll / movilización coordinada del politraumatizado | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-TRA-008` | Extricación básica de emergencia | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-TRA-009` | Retirada de casco en trauma | CORE | sin declarar | SOLO GUÍA | exanguinación o lesión medular | no menciona monitorización | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-TRA-010` | eFAST | CORE/POCUS | sin declarar | SOLO GUÍA | exanguinación o lesión medular | no menciona monitorización; sin apartado de rescate | `procedures/05-trauma-hemorrhage.md` |
| P2 | `PROC-US-001` | Ecografía para acceso venoso periférico | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-002` | Ecografía para CVC | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-003` | Ecografía para línea arterial | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-004` | Ecografía para toracocentesis | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-005` | Ecografía para drenaje pleural | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-006` | Ecografía para paracentesis | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-008` | Ecografía para bloqueos nerviosos | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-009` | Ecografía para artrocentesis | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | no menciona monitorización; sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-US-010` | Confirmación ecográfica de complicaciones postprocedimiento | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción errónea | sin apartado de rescate | `procedures/15-pocus-procedural.md` |
| P2 | `PROC-VASC-001` | Vía venosa periférica | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | no menciona monitorización | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-002` | Vía venosa periférica ecoguiada | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | no menciona monitorización; sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-006` | Catéter venoso central yugular interna ecoguiado | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-007` | Catéter venoso central femoral ecoguiado | ADVANCED/POCUS | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-008` | Catéter venoso central subclavio/axilar | ADVANCED | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-009` | Técnica de Seldinger | ADVANCED | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-010` | Línea arterial radial | ADVANCED | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-011` | Línea arterial femoral | ADVANCED | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-012` | Punción arterial / gasometría arterial | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-013` | Toma de hemocultivos | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-014` | Retirada segura de CVC | CORE | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | sin apartado de rescate | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-VASC-015` | Manejo inicial de complicaciones mecánicas del CVC | ADVANCED | sin declarar | SOLO GUÍA | punción arterial, infección o extravasación | — | `procedures/02-vascular-monitoring.md` |
| P2 | `PROC-WND-001` | Anestesia local por infiltración | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-002` | Bloqueo digital | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-003` | Bloqueo hematoma de fractura | ADVANCED | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-004` | Bloqueo femoral ecoguiado | ADVANCED/POCUS | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-005` | Bloqueo fascia iliaca | ADVANCED/POCUS | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-006` | Bloqueo interescalénico/selectivo de miembro superior | SPECIALIST/POCUS | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-007` | Irrigación de heridas | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-008` | Exploración de heridas | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-015` | Incisión y drenaje de absceso | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-017` | Extracción de anillo | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización | `procedures/07-wounds-regional-anesthesia.md` |
| P2 | `PROC-WND-020` | Manejo inicial de ampollas/quemaduras | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-ENT-007` | Irrigación de conducto auditivo | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P3 | `PROC-ENT-008` | Extracción de cerumen impactado | CORE | sin declarar | SOLO GUÍA | sangrado o vía aérea | no menciona monitorización; sin apartado de rescate | `procedures/11-ent.md` |
| P3 | `PROC-EYE-003` | Eversión palpebral | CORE | sin declarar | SOLO GUÍA | pérdida visual | no menciona monitorización; sin apartado de rescate | `procedures/12-ophthalmology.md` |
| P3 | `PROC-EYE-005` | Tinción con fluoresceína | CORE | sin declarar | SOLO GUÍA | pérdida visual | no menciona monitorización | `procedures/12-ophthalmology.md` |
| P3 | `PROC-GI-005` | Anoscopia | CORE | sin declarar | SOLO GUÍA | perforación o aspiración | no menciona monitorización; sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P3 | `PROC-GI-006` | Desimpactación fecal | CORE | sin declarar | SOLO GUÍA | perforación o aspiración | no menciona monitorización; sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P3 | `PROC-GI-007` | Reducción manual de prolapso rectal seleccionado | ADVANCED | sin declarar | SOLO GUÍA | perforación o aspiración | no menciona monitorización; sin apartado de rescate | `procedures/09-gi-abdomen.md` |
| P3 | `PROC-ORTHO-012` | Férula braquiopalmar | CORE | sin declarar | SOLO GUÍA | daño neurovascular | sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-013` | Férula antebraquiopalmar | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-014` | Férula cubital / gutter | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-015` | Férula posterior de pierna | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-016` | Férula en U de tobillo | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-017` | Inmovilización de rodilla | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-018` | Cabestrillo e inmovilización de hombro | CORE | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-ORTHO-023` | Reducción de luxación temporomandibular recurrente seleccionada | ADVANCED | sin declarar | SOLO GUÍA | daño neurovascular | no menciona monitorización; sin apartado de rescate | `procedures/06-orthopedics-reductions.md` |
| P3 | `PROC-WND-009` | Sutura simple interrumpida | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-010` | Sutura continua | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-011` | Punto colchonero vertical/horizontal | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-012` | Grapas cutáneas | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-013` | Adhesivo tisular | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-014` | Tiras de aproximación | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-016` | Extracción de cuerpo extraño superficial | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-018` | Trepanación de hematoma subungueal | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-021` | Extracción de anzuelo superficial | CORE | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
| P3 | `PROC-WND-022` | Reparación de lecho ungueal | ADVANCED | sin declarar | SOLO GUÍA | toxicidad anestésica o lesión oculta | no menciona monitorización; sin apartado de rescate | `procedures/07-wounds-regional-anesthesia.md` |
