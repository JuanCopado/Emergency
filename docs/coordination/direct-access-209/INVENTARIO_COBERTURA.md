# #209 · Inventario de cobertura para acceso directo (primer incremento)

Base: `73208693` (rama de PR224, sin modificarla). Rama: `claude/acceso-directo-209`. Generado desde `app/src/direct-access/catalog.ts` (misma fuente que el buscador; `inventario_cobertura_209.json`).

`CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. Inventario de navegación: no evalúa completitud clínica (issue #207) ni aprueba planes.

## Conciliación 131 / 18 / 196

| Fuente | N | Naturaleza |
|---|---|---|
| Guías canónicas (`generatedClinicalGuides.json`) | 131 | 98 cuadros clínicos · 17 soporte/terapia transversal · 10 imagen · 5 procedimiento · 1 puerta de revisión |
| Planes preestructurados del adulto | 18 | 6 candidatos de perfil (`adultPlanSources.json`) + 12 frecuentes (`frequentCatalog.ts`); evaluación sintética local, visor solo en compilación local |
| Fichas de procedimiento (`generatedProcedures.json`) | 196 | Técnicas; no se cuentan como patologías |

- Cuadros clínicos con plan: **14** de 98 (varios planes por módulo: `urologic-emergencies` 3, `emergency-infectious-diseases` 2).
- Cuadros solo con guía (sin plan interactivo): **84** (25 pediátricos).
- Plan sin módulo canónico declarado en su perfil: `neumonia-grave` (no se inventa vínculo).
- Planes con guía inexistente: ninguno. Cuadros realmente ausentes del catálogo: no determinables sin la matriz priorizada de #209 (no se afirma).

## Planes → guía canónica

| Plan | Título | Módulo canónico |
|---|---|---|
| `edema-agudo-pulmon` | Edema agudo de pulmón | `acute-heart-failure` · Insuficiencia cardiaca aguda |
| `embolia-pulmonar` | Embolia pulmonar | `pulmonary-embolism` · Embolia pulmonar |
| `neumonia-grave` | Neumonía adquirida en la comunidad | — |
| `sepsis-shock` | Sepsis y shock séptico | `sepsis-shock` · Sepsis y shock |
| `bradicardia` | Bradicardia sintomática | `adult-arrhythmias` · Arritmias en adultos |
| `ictus-isquemico` | Ictus isquémico agudo | `acute-ischemic-stroke` · Ictus isquémico agudo |
| `asma-adulto` | Crisis asmática del adulto | `acute-severe-asthma` · Asma aguda grave |
| `epoc-agudizado` | EPOC agudizado | `copd-exacerbation` · Agudización de EPOC |
| `nac-no-grave` | Neumonía comunitaria no grave | `emergency-infectious-diseases` · Enfermedades infecciosas en urgencias |
| `cistitis-no-complicada` | Cistitis no complicada | `urologic-emergencies` · Urgencias urológicas |
| `pielonefritis-estable` | Pielonefritis estable · vía oral | `urologic-emergencies` · Urgencias urológicas |
| `colico-renal` | Cólico renal · analgesia inicial | `urologic-emergencies` · Urgencias urológicas |
| `lumbalgia-aguda` | Lumbalgia aguda no específica | `acute-musculoskeletal-pain` · Dolor musculoesquelético agudo |
| `migrana-aguda` | Migraña aguda conocida | `headache-sah` · Cefalea y hemorragia subaracnoidea |
| `urticaria-aguda` | Urticaria aguda sin anafilaxia | `dermatology-severe` · Dermatología grave |
| `anafilaxia-adulto` | Anafilaxia del adulto · primera línea | `anaphylaxis` · Anafilaxia |
| `hipoglucemia-adulto` | Hipoglucemia en adulto con diabetes | `endocrine-metabolic` · Urgencias endocrinas y metabólicas |
| `gastroenteritis-adulto` | Gastroenteritis/diarrea aguda acuosa | `emergency-infectious-diseases` · Enfermedades infecciosas en urgencias |

## Cuadros con guía y sin plan (candidatos a conectar sin duplicar módulo)

**General/adulto (59):** `spontaneous-intracerebral-hemorrhage`, `acute-coronary-syndrome`, `arrhythmias-cardiac-arrest`, `adult-cardiac-arrest`, `undifferentiated-shock`, `electrolytes`, `sodium-emergencies`, `potassium-emergencies`, `calcium-magnesium-emergencies`, `toxicology`, `trauma-major-hemorrhage`, `major-burns`, `smoke-inhalation-toxic-injury`, `obstetric-emergencies`, `hypertensive-emergencies`, `acute-respiratory-failure`, `life-threatening-hemoptysis`, `tension-pneumothorax`, `status-epilepticus`, `altered-consciousness`, `cns-infection`, `traumatic-intracranial-mass-effect`, `acute-spinal-cord-compression`, `cauda-equina-conus-emergency`, `upper-gi-bleeding`, `lower-gi-bleeding`, `acute-mesenteric-ischemia`, `acute-abdomen`, `abdominal-aortic-aneurysm`, `adrenal-crisis`, `thyroid-storm`, `myxedema-coma`, `diabetic-ketoacidosis-hhs`, `acid-base-emergencies`, `aki-nephrology`, `rhabdomyolysis`, `acute-liver-failure`, `pancreatitis`, `hematology-oncology`, `anticoagulation-reversal`, `ophthalmology-emergencies`, `ent-emergencies`, `soft-tissue-infections`, `orthopedic-emergencies`, `geriatric-emergencies`, `delirium`, `syncope-falls-frailty`, `psychiatric-emergencies`, `suicide-risk`, `alcohol-withdrawal`, `environmental-emergencies`, `non-coronary-chest-pain`, `cardiogenic-shock`, `acute-aortic-syndrome`, `cardiac-tamponade-pericardial-emergency`, `critical-valvular-disease`, `infective-endocarditis`, `dvt`, `device-complications`

**Pediatría (25):** `pediatric-emergencies`, `pediatric-cns-infection`, `pediatric-dka`, `pediatric-sepsis`, `pediatric-hematology-oncology-emergencies`, `pediatric-drowning-hypothermia`, `pediatric-foreign-body-emergencies`, `pediatric-hypertensive-emergency`, `pediatric-major-trauma`, `pediatric-head-injury`, `pediatric-abdominal-surgical-emergencies`, `pediatric-adrenal-crisis`, `pediatric-burns`, `pediatric-toxicology`, `pediatric-acute-asthma`, `pediatric-electrolyte-emergencies`, `pediatric-blood-transfusion-major-hemorrhage`, `febrile-infant-0-90-days`, `bronchiolitis`, `croup`, `pediatric-dehydration-shock`, `pediatric-shock`, `pediatric-arrhythmias`, `pediatric-cardiac-arrest`, `pediatric-status-epilepticus`

## Guías no contadas como patología

- soporte: `icu-sedation-analgesia-infusions`, `empiric-antibiotics`, `pediatric-acute-respiratory-support`, `pediatric-emergency-medications`, `pediatric-outpatient-medications`, `pediatric-iv-fluid-therapy`, `iv-antihypertensive-selection`, `oxygen-therapy-emergency`, `high-flow-nasal-oxygen`, `noninvasive-ventilation`, `observation-discharge`, `medication-selection-safety`, `vasoactive-inotrope-infusions`, `ecg-pocus-integration`, `pocus`, `clinical-scores-calculators`, `clinical-note-diagnostic-support`
- imagen: `clinical-image-interpretation`, `musculoskeletal-xray`, `chest-xray`, `pocus-image`, `ecg-image`, `blood-gas-image`, `skin-wound-image`, `ct-mri-screenshot`, `ophthalmology-image`, `other-clinical-image`
- procedimiento: `airway-rsi`, `pediatric-airway-rsi`, `sedoanalgesia`, `pediatric-procedural-sedation`, `emergency-procedures`
- puerta: `final-human-review-gate`

## Límites
- Clasificación cuadro/soporte/imagen/procedimiento: metadatos de navegación del incremento, revisables; no cambia módulos ni evidencia.
- Alias de síntomas (es/pt): orientativos y no exhaustivos; no constituyen diagnóstico diferencial validado.
- Interfaz del buscador solo en español en este incremento; títulos de guías en español desde `titles.json`.
