# IMP-12 · Evaluación de referencias en PR267

13/12/2026, Bogotá · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

[P21](https://docs.google.com/document/d/1piEXUTzw_DF8_T91L7KPEHsqAFhxmxSJuw3L7tdVRi0/edit) recibió [PR266](https://github.com/JuanCopado/Emergency/pull/266) en `8fc3bea83fc76fdc39a5857f4fbefafec8250fef`, árbol `192987a0f305b0e58cd9928e42c1e6e79abace27`. El incremento de aplicación continúa [06b46095](https://github.com/JuanCopado/Emergency/commit/06b46095e838dd20e9036af2d335e25c5a147c4c). Se mantienen las decisiones C50 y la matriz única de Work/#209.

## Cotejo documental focal

Las fichas solo se consultan en el documento de referencia, también en A4. No alimentan el cálculo, la revisión por actuación ni las órdenes. Se exige cotejar la indicación, el producto y su disponibilidad local. El país del producto no se infiere del idioma.

- `hypertensive-emergencies` conserva CARDIO04 y el selector existente. [Trandate 5 mg/mL, AEMPS 55318](https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html), apartados 4.1–4.5. Se distinguen modalidades y límites. No se elige un agente universal ni se extrapola a embarazo, anestesia o posinfarto.
- `cns-infection` conserva los criterios C50 de cobertura y el circuito empírico. [Ceftriaxona Normon 2 g, AEMPS 62637](https://cima.aemps.es/cima/dochtml/ft/62637/FichaTecnica_62637.html), apartados 4.2–4.4 y 6.6. Intervalo de ficha para adultos de al menos 50 kg, sin selección de dosis individual.
- [Aciclovir Hikma, AEMPS 81361](https://cima.aemps.es/cima/dochtml/ft/81361/FT_81361.html), apartados 4.2–4.5 y 6.6, y [guía IDSA](https://academic.oup.com/cid/article/47/3/303/313455). La duración recogida en ficha difiere de la guía. Quedan sin selección automática la duración, los extremos compartidos del ajuste renal y la base de peso en obesidad. El [registro EAN/ESCMID](https://pubmed.ncbi.nlm.nih.gov/42854782/) no se usa como verificación de una pauta a texto completo.
- `potassium-emergencies` reutiliza el protocolo de hipopotasemia del adulto y la comprobación de valores de #209. La transcripción opcional se coteja con la rama y se invalida al editar. El dato no se extrae de la narración ni selecciona dosis.
- `upper-gi-bleeding` mantiene separados control varicoso y ulceroso. `cardiac-tamponade-pericardial-emergency`, `tension-pneumothorax` e infección del SNC incorporan a consulta las fichas existentes PROC-CV-006, PROC-THX-001, PROC-THX-003 y PROC-NEURO-001, todas YELLOW. No se cambia su estado.

## Límites

Los seis cuadros siguen pendientes. Las traducciones nuevas al español conservan las anclas del texto canónico y requieren revisión humana. En los demás idiomas rige la disponibilidad real del catálogo. El documento individual conserva la selección revisada y sus fuentes. No certifica administración. Quedan pendientes la adecuación por producto, protocolo, población y jurisdicción, la validación de las alternativas, los procedimientos y los recorridos lingüísticos no ensayados. Sin actualización de fechas de revisión global ni firma médica.
