# Cola de protocolos pendientes para Gemini — 2026-11-30

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Derivada de `clinical/references/protocol-coverage-catalog-20261130.json` (se regenera con `python3 clinical/scripts/protocol_coverage_catalog.py`). 132 módulos canónicos: 8 de procedimientos, 59 solo de referencia, 3 con proyección de flujo, 13 con perfil candidato de revisión y **63 sin protocolo**.

Para cada módulo, reutilizar el contenido canónico, las calculadoras admitidas y los fármacos del repositorio (columna de reutilizables); no duplicar calculadoras ni tratamientos existentes; separar núcleo internacional y adaptadores nacionales (INTL-01..07); fuentes primarias; sin inventar dosis ni disponibilidad. Los resultados entran en revisión, no en runtime.

## Adultos (43)
- `abdominal-aortic-aneurysm`
- `acute-abdomen`
- `acute-aortic-syndrome`
- `acute-ischemic-stroke` — calculadoras: nihss, mgkg-dose
- `acute-liver-failure`
- `acute-mesenteric-ischemia`
- `acute-respiratory-failure`
- `acute-spinal-cord-compression` — calculadoras: map
- `adrenal-crisis`
- `adult-cardiac-arrest`
- `alcohol-withdrawal` — calculadoras: ciwa-ar, rass — fármacos canónicos: dexmedetomidine
- `altered-consciousness` — calculadoras: avpu
- `anaphylaxis` — fármacos canónicos: epinephrine
- `cardiac-tamponade-pericardial-emergency` — fármacos canónicos: norepinephrine
- `cardiogenic-shock` — calculadoras: map — fármacos canónicos: dobutamine, dopamine, epinephrine, milrinone, norepinephrine
- `cauda-equina-conus-emergency`
- `cns-infection`
- `delirium` — calculadoras: cam, cam-icu — fármacos canónicos: dexmedetomidine
- `diabetic-ketoacidosis-hhs` — calculadoras: heart, anion-gap, effective-osmolality
- `ent-emergencies:bell-palsy`
- `headache-sah`
- `high-flow-nasal-oxygen` — calculadoras: rox
- `infective-endocarditis` — calculadoras: heart
- `life-threatening-hemoptysis`
- `lower-gi-bleeding`
- `major-burns` — calculadoras: lund-browder
- `myxedema-coma` — calculadoras: heart
- `noninvasive-ventilation`
- `observation-discharge`
- `oxygen-therapy-emergency`
- `pancreatitis`
- `rhabdomyolysis`
- `sepsis-shock` — calculadoras: map — fármacos canónicos: norepinephrine
- `smoke-inhalation-toxic-injury` — calculadoras: do2
- `spontaneous-intracerebral-hemorrhage` — calculadoras: heart
- `status-epilepticus` — fármacos canónicos: midazolam, propofol
- `suicide-risk`
- `tension-pneumothorax` — calculadoras: heart
- `thyroid-storm` — calculadoras: heart
- `trauma-major-hemorrhage`
- `traumatic-intracranial-mass-effect` — calculadoras: map
- `undifferentiated-shock`
- `upper-gi-bleeding` — fármacos canónicos: epinephrine

## Pediatría (20)
- `bronchiolitis` — calculadoras: heart — fármacos canónicos: epinephrine
- `febrile-infant-0-90-days`
- `pediatric-acute-asthma`
- `pediatric-acute-respiratory-support` — calculadoras: heart
- `pediatric-adrenal-crisis`
- `pediatric-blood-transfusion-major-hemorrhage` — calculadoras: heart
- `pediatric-burns` — calculadoras: lund-browder, parkland
- `pediatric-cardiac-arrest`
- `pediatric-cns-infection`
- `pediatric-dehydration-shock` — calculadoras: heart
- `pediatric-dka`
- `pediatric-drowning-hypothermia`
- `pediatric-head-injury`
- `pediatric-hypertensive-emergency` — calculadoras: heart
- `pediatric-iv-fluid-therapy` — calculadoras: holliday-segar
- `pediatric-major-trauma` — calculadoras: avpu
- `pediatric-procedural-sedation` — fármacos canónicos: fentanyl, ketamine, midazolam
- `pediatric-sepsis` — fármacos canónicos: epinephrine, norepinephrine, vasopressin
- `pediatric-shock` — calculadoras: heart, map — fármacos canónicos: epinephrine, milrinone, norepinephrine
- `pediatric-status-epilepticus` — fármacos canónicos: midazolam

Prioridad sugerida por impacto en urgencias: anafilaxia, sepsis/shock séptico, ictus agudo, status epiléptico, cetoacidosis/crisis hiperglucémicas, hemorragia digestiva, cefalea/HSA, parada cardiaca, shock indiferenciado, trauma mayor.
