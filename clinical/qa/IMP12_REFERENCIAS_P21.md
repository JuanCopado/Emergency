# IMP-12 · Evaluación de referencias en PR267

## SNC-B · P1–P4 · candidato aislado desde f2574015

El propietario confirmó directamente las cuatro decisiones del [acta SNC-B](https://drive.google.com/file/d/1SJoLdJZpOOiXfkj9K35uE0JyL5QpgBv8/view). La rama `work/imp12-snc-b-20261216` parte de `f2574015ae1858ba6b7f58a296a2dc91ed5ba460`. Evaluación exclusivamente sintética.

La primera dosis requiere selección manual de cobertura de base compatible, fase, dosis por peso, diluyente y presentación de AEMPS. P2 limita la propuesta a 2.000 mg como política del propietario. P4 redondea a 250 mg. Los empates positivos suben al múltiplo siguiente antes de aplicar el tope. P3 bloquea la vancomicina ante alergia grave y dirige a revisión especializada. Se conservan las guardas de conciliación de glucopéptidos. Una extensión retenida conserva la línea de base admisible. Se exige confirmar el lavado de vía.

Fuentes vinculadas por presentación: [Normon 85651](https://cima.aemps.es/cima/dochtml/ft/85651/FT_85651.html), [Sala 67282](https://cima.aemps.es/cima/dochtml/ft/67282/FichaTecnica_67282.html), [MIP 78672](https://cima.aemps.es/cima/dochtml/ft/78672/FT_78672.html) y [OMS 2025 B.2.2](https://www.who.int/publications/i/item/9789240108042). El seguimiento de ficha es orientativo. ClCr por sí solo no confirma función renal normal.

Los cambios del episodio o de selección invalidan la revisión. Las traducciones pendientes conservan la consulta voluntaria del original identificado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

### Respuesta a los bloqueantes de Claude Code sobre 9f263326

Con Normon y Sala, una mención de aminoglucósidos retiene la propuesta hasta documentar conciliación y vigilancia renal y de niveles. La advertencia viaja con la propuesta revisada. Para MIP se conserva la retención con aminoglucósido concomitante. Cambiar la presentación borra la confirmación correspondiente.

La alergia grave seleccionada se conserva al cambiar de rama y obliga a conciliar la historia. La proyección comprueba el texto de alergias que realmente se exportará. Una historia con alergia grave conciliada conserva la base admisible y la nota de valoración especializada. Las afirmaciones incompatibles requieren nueva revisión.

## F-VAN-03g · grafías francesas y límites de marcas ignorables · 16/12/2026

El [dictamen estático externo sobre944afd1f](https://docs.google.com/document/d/1KzcBnbqksozT6__VpSrqQ5oApaZ0ATSs/edit) considera corregido03f pero deja un P2 preexistente: dalbavancine, oritavancine y télavancine sin señal, y pérdida de límite con U+034F. Se reproduce en el resolvedor y en construcción forzada de ambas ramas bacterianas. La regresión final antes de corregir da 23 fallos y ocho controles correctos (622 pruebas anteriores excluidas por el filtro). No se considera cerrado ese residual por los dictámenes de alcance más estrecho v49/v50.

Se admite únicamente la terminación francesa completa -e de la familia que ya reconocía el motor, conservando la distinción entre nombres exactos y stems. Nomenclatura cotejada en extractos indexados de [EMA Xydalba (dalbavancine)](https://www.ema.europa.eu/fr/documents/overview/xydalba-epar-medicine-overview_fr.pdf), [HAS Tenkasi (oritavancine)](https://www.has-sante.fr/jcms/p_3542196/fr/tenkasi-oritavancine) y [EMA, documento histórico con INN télavancine](https://www.ema.europa.eu/fr/documents/medicine-qa/questions-and-answers-withdrawal-marketing-application-vibativ_fr.pdf). No se atribuye lectura íntegra de los PDFs: el acceso directo no estuvo disponible (EMA devolvió429). Solo se coteja la grafía, sin deducir autorización actual, disponibilidad, indicación, jurisdicción, pauta ni alergia cruzada. No cambia ningún criterio clínico.

U+034F es una marca que el análisis retiraba antes de conservar las fronteras. La misma pérdida se reproduce con selectores de variación U+180B, U+FE00, U+FE0F y U+E0100. El análisis segmenta ahora Cf y marcas Default_Ignorable_Code_Point antes de retirar acentos, conserva ambos extremos y retira esos controles para la expresión localizada. Los acentos ordinarios permanecen dentro del segmento; no son fronteras nuevas. El texto original permanece íntegro. No se amplía el alcance a espacios ni Braille.

864/864 entre guideCase.test.ts y GuideEpisode.test.tsx, TypeScript y lint focal correctos. Once antecedentes en dos ramas, ocho negativos y una regresión de cinco marcas en todas las posiciones de ocho nombres, con inicio/interior/final combinados y acento NFD. Se comprueban conciliación, base y selección forzada. Chrome159.0.8154.59 sobre código final: 532/532 comprobaciones nuevas, 19 antecedentes/controles por dos ramas y14 idiomas; revisión base conservada, bloqueo selectivo, original voluntario y dirección LTR/RTL. Sin errores JavaScript ni caída de página observados. No se presenta esta ejecución propia como auditoría independiente.

Se conservan los intentos del arnés: un pretest no arrancó por faltar la mitigación de dependencias tras npm ci --ignore-scripts; se aplicó y verificó el procedimiento de CI (15 pruebas de mitigación correctas). Un lint detectó un salto de línea en el nuevo test, corregido. El primer navegador se interrumpió al manejar beforeunload; el arnés temporal acepta ese aviso al cambiar de caso, conserva todas las aserciones y rechaza diálogos inesperados. El pase completo final532 y la regresión final864 corresponden al código final, sin sumar los pases intermedios.

Sin cambios de dosis, pautas, exportadores, contrato documental, traducciones o vigencias. Los [98 documentos SNC/14 idiomas en944 y nueve DOCX Word de OpenCode](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7783557467) conservan su SHA/alcance y no se atribuyen como una nueva ejecución aquí. Los productores y el caso de control sin estos antecedentes no cambian. Conservar G, REG-18, 18 planes anteriores y seis PARCIAL; no repetir Word o papel sin impacto. El nuevo SHA requiere su CI y dictamen independiente, sin heredar verde. SNC-B sigue bloqueado por protocolo individual y decisión clínica. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-03f · límite final del nombre · 16/12/2026

[Claude v48](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7782470811) acredita los casos originales en 2858a188. La [prueba complementaria en Chrome](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7782604930) reprodujo ocho omisiones cuando el control de formato separaba el final del nombre de la palabra siguiente. El análisis conserva los límites iniciales y finales en el texto normalizado y permite los sufijos que ya admitía el contrato. Los casos incluyen controles antes, dentro y después del nombre. Los términos sin separación se prueban también como controles negativos.

La [auditoría independiente Claude v49 publicada](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7783255581) audita `84a814c05a82cc3a597a8561cda1b22d18bed546`: reproduce el defecto en el padre `2858a1885aafd7b9486e785042fcca548a7d9869` y confirma la corrección en el sucesor. Aquí se registra el residual de límite final como F-VAN-03f. Se añade también la variante interior ZWJ `x\u200dori\u200dtavancina\u2060grave`, conservando la variante interior ZWSP del recibo y dictamen publicados; la variante adicional no se atribuye como cita literal del auditor. Regresión parametrizada: ocho Cf × nueve nombres × dos ramas, con tres disposiciones por combinación (final, inicio+final e inicio+interior+final). Verifica conciliación específica, base conservada y selección forzada bloqueada. Controles negativos previos y términos concatenados sin Cf conservados. Pruebas específicas: 906/906; TypeScript correcto; lint completo sin errores (12 advertencias). Suite completa, CI y entrega independiente del nuevo SHA se registran en el recibo externo. No se crea otra matriz de coordinación ni otro lote.

La conciliación afecta a la opción adicional de ambas ramas bacterianas. Se mantienen las guardas independientes, incluida la de betalactámicos. Sin inferir alergia cruzada ni cambiar el texto clínico. SNC-B sigue pendiente.

## F-VAN-03e · fronteras y nombres con controles de formato · 16/12/2026

[Claude v47](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7782253082) cierra F-VAN-03d sobre 5d36fe49 con 661 pruebas propias y conserva F-VAN-03b/03c. Reproduce una regresión: retirar Cf entre una palabra y un nombre elimina la frontera. Se reprodujo antes de corregir. Una primera solución con vistas sin Cf y Cf como espacios tampoco reconoce el caso combinado «alergia»+ZWSP+«van»+ZWSP+«comycin»; no se publicó. La solución conserva los posibles inicios originales (principio, carácter no letra o control Cf), los traslada al texto normalizado y comprueba el patrón latino con índice fijo. Los Cf interiores pueden retirarse sin perder las fronteras. El texto original no cambia.

670/670 pruebas guideCase/GuideEpisode, tipos y lint focal correctos. Tres entradas de v47 más el caso combinado en ambas ramas; bucle de ocho Cf ante cinco nombres y simultáneamente dentro de ellos. Conservadas las regresiones de 03d, selección forzada y controles negativos. Un intento previo falló por esperar base vacía en una historia que contiene Penicilina: se corrigió la expectativa y se conserva expresamente su bloqueo independiente de betalactámicos.

Chrome 159.0.8154.59: 364/364 comprobaciones sobre código final (diez antecedentes y tres controles × dos ramas × 14 idiomas), con bloqueo esperado, revisión base conservada, acceso por historia/Guías, original voluntario y dirección LTR/RTL. Sin errores JS observados. La revisión de Codex no se atribuye a auditoría independiente. La observación no bloqueante de v47 sobre espacios reales/Braille interiores queda documentada; no se amplía el reconocimiento para concatenar palabras separadas por espacios.

Sin dosis, pautas, criterios clínicos, exportadores o vigencias nuevos. Se conserva G acreditado, 18 planes y seis PARCIAL; SNC-B sigue pendiente de protocolo individual validado. CI exacta y auditoría independiente del nuevo SHA se acreditarán mediante recibos, sin heredar el verde del padre. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-03d · controles de formato dentro de nombres · 16/12/2026

[Claude v46](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7782022292) cierra F-VAN-03b y F-VAN-03c sobre 07e0cdd8, con 646 pruebas propias y comprobaciones de selección forzada. Reproduce seis entradas latinas con ZWSP o guion discrecional sin señal de conciliación. Se verificaron las seis antes de corregir. La normalización NFKC y eliminación de caracteres Cf se realiza ahora en el análisis común, antes de las expresiones latina y localizada. La historia original permanece íntegra; no se reescriben unidades ni documentos.

661/661 pruebas guideCase/GuideEpisode, incluidos los seis antecedentes en ambas ramas, controles latinos con Cf y regresión de inserción de ocho controles de formato en cada posición interior de seis nombres latinos, chino y japonés. TypeScript y lint focal correctos. Chrome 159.0.8154.59: 252/252 comprobaciones nuevas (seis antecedentes y tres controles, dos ramas, 14 idiomas), con base conservada, bloqueo selectivo, original voluntario y dirección LTR/RTL. Sin errores JavaScript observados. No se atribuye esta ejecución a auditoría independiente.

No cambian dosis, pautas, criterios clínicos, exportadores o vigencias. Se preservan los cierres documentales G acreditados, los 18 planes y los seis PARCIAL. La revisión independiente de este delta se solicita con su SHA exacto. SNC-B conserva pendiente su protocolo individual validado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-03c · símbolos clínicos en texto latino · 16/12/2026

[Claude v45](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7781661523) revisó el bundle de 0da7048b, confirmó 615/615 y la aplicación de la decisión F-VAN-03b, y reprodujo cuatro retenciones excesivas: β-lactámicos y los marcadores µg/μg dentro de texto latino. Se reprodujeron además βlactámicos sin guion, μL y μmol/L. El respaldo reconoce ahora esos símbolos en contexto latino sin confundirlos con escritura desconocida. La normalización es interna al análisis: no reescribe la historia, las unidades visibles ni ningún documento.

La excepción no elimina el control de homógrafos incrustados ni de palabras griegas o caracteres CJK desconocidos, incluso de un solo carácter. Los controles de formato invisibles no pueden fabricar límites de símbolo: se reprodujeron y corrigieron tres evasiones con ZWSP, ZWNJ y RLO. Se mantienen las 26 señales F-VAN-02/03 y la retención de las seis negaciones no reconocidas. La propuesta base y las guardas de betalactámicos conservan sus criterios propios.

646/646 pruebas guideCase/GuideEpisode, tipos y lint focal correctos. Chrome 159.0.8154.59: 672 comprobaciones sobre 24 entradas sin Cf y 84 sobre tres entradas con controles de formato, en dos ramas y 14 idiomas. La última variación solo elimina Cf del análisis; se acreditó que las 672 entradas previas no contienen Cf tras NFKC y se reutilizan en ese alcance. Las 84 nuevas se ejecutaron sobre el código final. Total: 756 combinaciones distintas, sin errores JavaScript observados.

No se infiere alergia cruzada ni se modifican dosis, pautas, umbrales, exportadores o vigencias. Juan confirmó también directamente en Codex «Sí, autorizar el respaldo conservador»; registro actualizado. SNC-B sigue pendiente de protocolo individual validado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-03b · respaldo conservador autorizado · 16/12/2026

[Decisión expresa de Juan](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7781435556), respuesta literal observada en su sesión de Claude Code: «Sí respaldo conservador». [Registro acotado](IMP12_FVAN03B_OWNER_DECISION_20261216.json). Sustituye el pendiente de decisión de los cortes anteriores únicamente en este alcance. El resolvedor común conserva las señales ya existentes y exige conciliación de las líneas con letras no latinas no reconocidas, sin inferir alergia ni reacción cruzada y conservando la propuesta base. Reutiliza la negación estricta del contrato canónico; una negación no reconocida también queda retenida. No se cambia ese contrato ni se inventa traducción clínica.

615/615 pruebas entre guideCase y GuideEpisode, tipos y lint focal correctos. Se comprueba selección forzada y base en las dos ramas, las 26 entradas de F-VAN-02/03, texto desconocido y las seis negaciones sintéticas zh/ja/ko/hi/ru/ar. Estas seis no están reconocidas en el contrato actual y se retienen para conciliación; no se interpretan como ausencia de alergia. Mezclar una negación latina reconocida con texto desconocido no elude el control. Los controles latinos, cifras y símbolos no activan este respaldo por sí solos.

Chrome 159.0.8154.59: 560/560 comprobaciones, 14 antecedentes/negaciones/mezclas y seis controles por dos ramas y 14 idiomas, con bloqueo esperado, base conservada, original voluntario y dirección LTR/RTL. Sin errores JavaScript observados.

Sin cambios de dosis, pautas, umbrales, exportadores, vigencias, otros cuadros o estados clínicos. Se conserva el cierre F-VAN-03 de [Claude v44 sobre 278909ee](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7781400972) en su alcance. SNC-B sigue pendiente de protocolo individual validado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-03 · variantes reproducidas de v43 · 16/12/2026

[Claude v43](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7781202666) acredita ccdaa72a: CI 33/33, F-VAN-02 cerrado y los cierres anteriores conservados. Reproduce ocho entradas adicionales sin señal, incluida la grafía dudosa Targocide. Se añaden las siete variantes indicadas de clase/fármaco y se amplían los stems latinos de glikopeptit y Targocid. Targocide solo exige conciliación como texto ambiguo: no se identifica como producto verificado ni se infiere reacción cruzada. No cambian dosis, pautas o decisiones clínicas.

Vitest: 583/583 entre guideCase y GuideEpisode, incluidos los ocho antecedentes en ambas ramas y seis controles negativos del helper. Tipos y lint focal correctos. Chrome 159.0.8154.59: 392/392 comprobaciones, ocho entradas y seis controles por dos ramas y 14 idiomas, con propuesta base conservada, bloqueo selectivo y dirección LTR/RTL. Un intento del arnés esperaba incorrectamente bloquear Penicilina mediante la señal de glucopéptidos; se corrigió esa expectativa, sin cambiar producto, y pasó el recorrido completo. La regla general propuesta por Claude para texto no latino no reconocido requiere decisión expresa del propietario; se ha solicitado sin detener la corrección de las entradas reproducidas. Esta entrega no la activa. SNC-B sigue pendiente de protocolo individual validado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## F-VAN-02 · conciliación de antecedentes · 16/12/2026

[Hallazgo independiente de Claude sobre b987ff82](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7780311696). Se reprodujeron los 18 literales sin señal de conciliación. El mismo resolvedor compartido por interfaz y constructor reconoce ahora las grafías indicadas de vancomicina, glucopéptidos y teicoplanina, incluida la marca rusa. La señal exige conciliación conservadora; no diagnostica alergia ni reacción cruzada. Las dos ramas bacterianas conservan la propuesta base y bloquean la cobertura adicional incluso ante selección forzada. Sin cambios de dosis, pautas, fechas de revisión o decisiones médicas.

Vitest: 565/565 pruebas entre guideCase y GuideEpisode, incluidos 36 casos nuevos de construcción (18 antecedentes por dos ramas) y cuatro controles negativos. TypeScript y lint focal correctos. Los accesos desde Guías y episodio, los exportadores, los 18 planes anteriores y los otros cinco cuadros no cambian. Se conservan los cierres acreditados, incluido G de Claude v41 en su alcance y las excepciones G5/G7 del propietario. La equivalencia clínica humana no se atribuye a estas pruebas.

Chrome 159.0.8154.59: 616/616 comprobaciones (18 antecedentes y cuatro controles, dos ramas, 14 idiomas). Acceso real desde la historia a Guías y propuesta; cobertura adicional bloqueada para los 18 antecedentes, propuesta base conservada y dirección LTR/RTL concordante. El original pendiente se abre voluntariamente. Sin errores JavaScript observados. No se repiten PDF/DOCX/Word porque no hay cambios en el contrato documental ni en sus exportadores; se conserva G en su alcance acreditado.

SNC-B sigue pendiente de protocolo individual validado y del cotejo independiente del nuevo delta. El intento local de Claude Code falló por sesión OAuth vencida; ese intento no constituye auditoría. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Sin integración, shock ni despliegue.

13/12/2026, Bogotá · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

[P21](https://docs.google.com/document/d/1piEXUTzw_DF8_T91L7KPEHsqAFhxmxSJuw3L7tdVRi0/edit) recibió [PR266](https://github.com/JuanCopado/Emergency/pull/266) en `8fc3bea83fc76fdc39a5857f4fbefafec8250fef`, árbol `192987a0f305b0e58cd9928e42c1e6e79abace27`. El incremento de aplicación continúa [06b46095](https://github.com/JuanCopado/Emergency/commit/06b46095e838dd20e9036af2d335e25c5a147c4c). Se mantienen las decisiones C50 y la matriz única de Work/#209.

## Cotejo documental focal

Las fichas solo se consultan en el documento de referencia, también en A4. No alimentan el cálculo, la revisión por actuación ni las órdenes. Se exige cotejar la indicación, el producto y su disponibilidad local. El país del producto no se infiere del idioma.

- `hypertensive-emergencies` conserva CARDIO04 y el selector existente. [Trandate 5 mg/mL, AEMPS 55318](https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html), apartados 4.1–4.5. Se distinguen modalidades y límites. No se elige un agente universal ni se extrapola a embarazo, anestesia o posinfarto.
- `cns-infection` conserva los criterios C50 de cobertura y el circuito empírico. [Ceftriaxona Normon 2 g, AEMPS 62637](https://cima.aemps.es/cima/dochtml/ft/62637/FichaTecnica_62637.html), apartados 4.2–4.4 y 6.6. Intervalo de ficha para adultos de al menos 50 kg, sin selección de dosis individual.
- [Aciclovir Hikma, AEMPS 81361](https://cima.aemps.es/cima/dochtml/ft/81361/FT_81361.html), apartados 4.2–4.5 y 6.6, y [guía IDSA](https://academic.oup.com/cid/article/47/3/303/313455). La duración recogida en ficha difiere de la guía. Quedan sin selección automática la duración, los extremos compartidos del ajuste renal y la base de peso en obesidad. El [registro EAN/ESCMID](https://pubmed.ncbi.nlm.nih.gov/42854782/) no se usa como verificación de una pauta a texto completo.
- `potassium-emergencies` reutiliza el protocolo de hipopotasemia del adulto y la comprobación de valores de #209. La transcripción opcional se coteja con la rama y se invalida al editar. El dato no se extrae de la narración ni selecciona dosis.
- `upper-gi-bleeding` mantiene separados control varicoso y ulceroso. `cardiac-tamponade-pericardial-emergency`, `tension-pneumothorax` e infección del SNC incorporan a consulta las fichas existentes PROC-CV-006, PROC-THX-001, PROC-THX-003 y PROC-NEURO-001, todas YELLOW. No se cambia su estado.

## PR267 · revisión de aplicación del 14/12/2026

Se conserva el [corte previo de Claude](https://docs.google.com/document/d/1nujY5QtLHytepyLLc8lPGXaI2DDFL-xB/edit) y el [informe de Gemini](https://docs.google.com/document/d/14cxmmw8b6STBRBCrJNJWKxSNGThHvPJweinr68y5Y4M/edit). El episodio admite alternativas explícitas por actuación. Los datos de la historia solo sirven para cotejar discrepancias y nunca eligen una opción. Las cifras de potasio con fuente conservan fecha y hora si se aportan. El control temporal impide reutilizar una revisión vencida en una nueva exportación.

- Potasio. [UKKA julio de 2026](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf), §16.2–16.4 y apéndices 4A, 4B y 7. PDF SHA-256 `6910acb34f04d145e7828e9bf3c9a55f182def8764caf2a91fbac667215c0eb3`. Se leyó el algoritmo hospitalario de la página 176. La hoja interna conserva fecha anterior. La administración en RCP del apéndice 4A se distingue de periparada con pulso. No se traslada pauta de RCP. [SPS, adultos](https://sps.nhs.uk/articles/hypokalaemia/), apartados de reposición oral e IV. No se convierte una concentración en una dosis.
- Hipertensión. [AHA/ACC 2025 §6.2](https://doi.org/10.1161/CIR.0000000000001356). Se separan los síndromes con objetivo propio. [Onesource, inyección repetida](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509) respalda el ejemplo internacional. No identifica el producto original de la fuente compuesta ni sustituye a Trandate 55318. Sin conversión entre etiquetas.
- SNC. Se separan las contraindicaciones de 62637 §4.3 de las precauciones. IMP12-SNC-01 se proyecta por selección manual en simulación con controles de producto, peso y ClCr. No hay elección empírica automática ni umbral automático de Listeria.
- HDA. [ESGE 2026](https://www.esge.com/assets/downloads/pdfs/guidelines/2026_a-2863-8314.pdf), recomendaciones 2–4, y [Baveno VII §6.17](https://pmc.ncbi.nlm.nih.gov/articles/PMC11090185/). No aplicar la ventana ulcerosa a varices. Sin selección automática de IBP ni vasoactivo. IMP12-HDA-01 y 02 resueltas para selección manual según el alcance descrito al final.
- Taponamiento. [ESC, aspectos prácticos](https://www.escardio.org/communities/councils/cardiology-practice/scientific-documents-and-publications/ejournal/volume-15/Pericardiocentesis-in-cardiac-tamponade-indications-and-practical-aspects), soporte transitorio ante hipotensión e hipovolemia. Se conserva el límite inferior del canon. Sin incorporar puntuación ni atribuir una lectura completa de ESC 2025 §11.8.3.
- Neumotórax. [ERC 2025](https://www.erc.edu/media/wwufbysp/gl2025-06-spec-circ-e.pdf) y módulo canónico de neumotórax a tensión. Lado, sitio y material previstos se documentan únicamente si se declaran. Las fichas YELLOW siguen en consulta. La revisión no acredita una intervención realizada.

## Cotejo de las reservas de Claude · 14/12/2026

[Dictamen sobre 1d653e45](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7701756315). El cambio conserva los identificadores, URL y vigencias existentes.

- R1. [Canon cardiovascular, taponamiento](../modules/cardiovascular.md#L172). Se conserva la clase de solución que documenta el módulo, sin imponer una formulación concreta. Sin cambios de cantidad ni repetición.
- R2. La referencia de seguridad renal [AEMPS 81361](https://cima.aemps.es/cima/dochtml/ft/81361/FT_81361.html) se identifica como española en el catálogo, incluidas las citas impresas y resueltas por servidor. La consulta del producto sigue exigiendo elegir país. No se deduce la jurisdicción del episodio.
- R3. [AEMPS 62637 §4.3](https://cima.aemps.es/cima/dochtml/ft/62637/FichaTecnica_62637.html). La prohibición IV se refiere a la solución de ceftriaxona que contiene lidocaína. Se sitúa en contraindicaciones. La advertencia de clase en la rama bacteriana remite a la OMS, sin elegir un antibiótico.
- R4. [OMS 2025, recomendaciones sobre meningitis](https://www.ncbi.nlm.nih.gov/books/NBK614844/), B.2.2 para alergia grave a betalactámicos y cobertura según riesgo de Listeria, sección C y C.4 para secuelas y seguimiento auditivo. Se limita ese seguimiento a meningitis (la reserva inicial sobre IMP12-SNC-01 quedó superada en el alcance manual descrito al final). No se extrapola una pauta de meningitis a encefalitis aislada.

## Límites

Los seis cuadros siguen pendientes. Las traducciones nuevas al español conservan las anclas del texto canónico y requieren revisión humana. En los demás idiomas rige la disponibilidad real del catálogo. El documento individual conserva la selección revisada y sus fuentes. No certifica administración. Quedan pendientes la adecuación por producto, protocolo, población y jurisdicción, la validación de las alternativas, los procedimientos y los recorridos lingüísticos no ensayados. Sin actualización de fechas de revisión global ni firma médica.

## R4 · Conciliación posterior a 870b38d4 · 14/12/2026

[Dictamen previo](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7702549401). Se sincroniza la referencia de meningitis comunitaria con [OMS, B.2.2 y C.4](https://www.ncbi.nlm.nih.gov/books/NBK614844/). El canon distingue alergia potencialmente mortal, riesgo de Listeria y resistencias. El embarazo se cita como factor de riesgo de la guía general. La simulación de adulto no gestante conserva su exclusión. Las dos ramas bacterianas documentan el plazo de la evaluación audiológica y el seguimiento, sin extrapolarlos a la encefalitis aislada. ES y PT siguen como borradores sin revisión humana.

El [acta de Gemini](https://docs.google.com/document/d/1VIogMOtWfMYBoY2-ImF1YbU_OVy-Eb36cMzMqJh7e-Q/edit) atribuye a Juan «si a las 3» a las 09:01 de Bogotá. El [dossier, sección 7](https://docs.google.com/document/d/1z1qh3XnbfIVlf4tHtA388_5DOKPTm7zYb9Wp5ZdINs8/edit) planteaba alternativas para IMP12-HDA-01 y 02 y una pregunta abierta para IMP12-SNC-01. Se conserva el acta histórica. Las tres decisiones se resolvieron para selección manual en el alcance indicado más abajo. Sin el intercambio original, no se infiere de la respuesta abreviada una preferencia individual de fármaco ni una orden de tratamiento. El cambio de referencia es independiente de esos valores predeterminados.

Pruebas locales en Windows sobre el cambio de aplicación frente a 870b38d4. Vitest 337/337 en guideLanguage, GuideEpisode, guideReference, guideCase y GuidePlanLink. Se verifica la proyección documental y la retirada al editar. OpenCode ejecutó Chrome sobre la guía de SNC y el enlace a la referencia en ES/PT/EN, con 390 px en PT y 1280 px en ES/EN. Se buscaron el término local de inmunodepresión y C.4 en ambos destinos. No acredita traducción integral ni inspección de PDF, DOCX o impresión del nuevo candidato. Pendiente auditoría independiente.

## IMP-12 · 14/12/2026 · control por rama tras 4bcaad4b

Se conservan D1 de PR272 y las guardas D2/L1 de 4bcaad4b. La confirmación de fármaco, como la del foco, requiere el booleano verdadero. Sin selección automática. Las propuestas se limitan a simulación en adulto no gestante y siguen parciales.

- Potasio con toxicidad eléctrica. UKKA 2026 §17.1.2 y §17.2, pp. 15 y 113 del PDF enlazado arriba. La vigilancia de glucemia es condicional al tratamiento con insulina y glucosa. Los tiempos de potasio corresponden a hiperpotasemia moderada o grave tratada.
- Emergencia hipertensiva. Control de perfusión previo a titulación según el canon cardiovascular, sección hypertensive-emergencies. No se calcula la velocidad.
- Meningitis con punción diferida. [OMS 2025, recomendaciones de diagnóstico y B.2.2](https://www.ncbi.nlm.nih.gov/books/NBK614844/). Reevaluación de seguridad tras estabilizar, sin retrasar la terapia.
- HDA. ESGE 2026, recomendaciones sobre H. pylori, p. 21 del PDF y Baveno VII §6.20. Seguimiento de erradicación en úlcera y destino de la hemorragia varicosa aguda separados.
- Taponamiento y neumotórax. Recuperación de las condiciones de estudio del líquido y soporte transitorio de los módulos cardiac-tamponade-pericardial-emergency y tension-pneumothorax. No se infiere realización ni se amplía a otros perfiles.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

### Hiperpotasemia · escalada renal condicionada

UK Kidney Association, Management of Hyperkalaemia in Adults, julio de 2026, [§§18.1–18.3 y 19.6, pp. 15–16](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf#page=15). Las dos ramas de hiperpotasemia distinguen el supuesto de hemodiálisis previa y la decisión urgente del especialista ante riesgo vital. La protección miocárdica se mantiene en la rama con toxicidad eléctrica. No se infieren antecedentes ni se genera una orden. Continúan pendientes la individualización y la revisión clínica.

### KCl IV · España · revisión de presentación y función renal

- [Braun 2 mEq/ml, AEMPS 60354 §4.3](https://cima.aemps.es/cima/dochtml/ft/60354). La disminución de la función renal y la oliguria postoperatoria son contraindicaciones independientes.
- [Meinsol 2 mEq/ml, AEMPS 61371 §§4.2–4.4](https://cima.aemps.es/cima/dochtml/ft/61371/FT_61371.htm). Ante alteración renal la ficha exige reducir la dosis sin especificar un porcentaje fijo. Requiere diuresis garantizada y monitorizada.
- Las concentraciones identifican los envases. La simulación bloquea la alternativa general con bomba si falta la revisión renal, se requiere ajuste o la diuresis es incierta. El bloqueo de la pauta general no atribuye una contraindicación a otra ficha. La elección de otra jurisdicción bloquea la alternativa hasta que exista una ficha propia vinculada. Sin cálculo individual, selección automática ni orden de administración.
- La revisión separa función renal y diuresis. Para Braun se excluye la presentación afectada, sin extender esa contraindicación a toda la vía IV. Para Meinsol la oliguria postoperatoria figura como precaución (§4.4). Cambiar de presentación invalida ambas comprobaciones y modificar la función renal obliga a revisar de nuevo la diuresis. Una confirmación antigua sin estos datos no basta para generar la propuesta.

### Revisión por fases de las propuestas parciales

- Potasio con toxicidad eléctrica. UKKA §§16.3 y 18–19. Separación de protección, redistribución y eliminación. Sin cálculos nuevos.
- Hipertensión. [AEMPS 55318](https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html) y [DailyMed](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509). Comparación condicionada de exclusiones de labetalol IV. No intercambiar pautas.
- SNC. AEMPS 81361 §4.2, tabla de encefalitis en adultos y hemodiálisis. Sin resolver por inferencia límites de intervalos solapados.
- HDA. Baveno VII §§6.5–6.9, revisión de duración y profilaxis por separado. Sin selección automática.
- Taponamiento. ESC, Equipment, Patient preparation y Post-procedure, junto con PROC-CV-006. Separar recursos, trayecto, parada de seguridad y comprobación posterior. Sin volumen universal.
- Neumotórax. [ERC 2025 p. 32](https://www.erc.edu/media/wwufbysp/gl2025-06-spec-circ-e.pdf#page=32) y [BTS, procedimientos pleurales](https://www.brit-thoracic.org.uk/document-library/clinical-statements/pleural-procedures/clinical-statement-on-pleural-procedures). No aplicar una propuesta unilateral en parada traumática. El control posterior previsto no demuestra una intervención realizada.

## PR267 · O1 y F1 · 14/12/2026

- [Braun ES 60354 §4.3](https://cima.aemps.es/cima/dochtml/ft/60354). Las siete contraindicaciones restantes se revisan además de función renal y diuresis. Una presente excluye la presentación. La incertidumbre retiene la propuesta. La conjunción de digitálicos con bloqueo grave o completo y la condición de shock se conservan. Sin extrapolar a Meinsol.
- [UKKA 2026 §§18.1–18.3 y 19.6](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf#page=15) · renal-metabolic, potassium-emergencies. Hemodiálisis urgente, toxicidad eléctrica, demora de diálisis y decisión especializada de sustitución renal.
- [OMS 2025 A.1, A.2.3, A.2.4 y B.2.1](https://www.ncbi.nlm.nih.gov/sites/books/NBK614844/) · neurologic, cns-infection. Reevaluación tras diferir la punción, cultivo y antibiograma con PCR complementaria, sin demorar terapia.
- [Baveno VII §6.20](https://pmc.ncbi.nlm.nih.gov/articles/PMC11090185/) · trauma-surgical, upper-gi-bleeding. Cuidados intensivos o intermedios para hemorragia varicosa aguda. Sin extensión a la rama péptica.
- Se conservan los idiomas ya disponibles por guía, con bloques nuevos en estado machine_draft_unreviewed. El cotejo de localizadores, unidades y ramas no certifica equivalencia clínica.
## PR267 · conciliación de alcance tras auditoría v7

IMP12-SNC-01 permite revisar la base de ceftriaxona y el adyuvante por separado. Listeria y resistencia requieren confirmaciones independientes. No asignar a Noridem el intervalo de la OMS sin conciliar su ficha adulta. IMP12-HDA-01 distingue la pauta continua posthemostasia y la consulta intermitente sin prescripción. IMP12-HDA-02 permite comparar tres presentaciones y exige selección manual. Foco y profilaxis se revisan aparte. Sin automatismos ni promoción clínica.

- TAP-1. [ESC 2025 Fig. 12, §§6.3.2.1 y 11.8.3](https://academic.oup.com/eurheartj/article/46/40/3952/8234483). Habitualmente <500 mL si es posible. El límite inicial de [1 L](https://academic.oup.com/eurheartj/article/35/34/2279/524762) no es una meta ni acredita seguridad. [450 mL](https://pubmed.ncbi.nlm.nih.gov/25178691/) es un caso comunicado, sin umbral diagnóstico.
- K-2. Verificar el diluyente retenido, volumen final y cantidad del concentrado de 2 mEq/mL. Los límites de ficha no amplían la simulación periférica de 40 mmol/L y 10 mmol/h. [Potasion 59805](https://cima.aemps.es/cima/dochtml/ft/59805/FT_59805.html) solo de consulta.
- HTA. [ESC, objetivos por síndrome](https://academic.oup.com/ehjcvp/article/5/1/37/5079054) y [guía brasileña 2020, disección](https://www.scielo.br/j/abc/a/Z6m5gGNQCvrW3WLV7csqbqh/?format=html&lang=en). El plazo de 20 minutos se refiere a PAS. No unificar objetivos, jurisdicciones o preparados.
- SNC. [OMS, tabla de antibióticos](https://cdn.who.int/media/docs/default-source/crs-crr/epiwin_bacterial-meningitis-toolkit.pdf#page=31) y [vancomicina 85651 §§4.1–4.2](https://cima.aemps.es/cima/dochtml/ft/85651/FT_85651.html) solo para contraste. La ficha no enumera meningitis como indicación. Se mantiene D-SNC.
- HDA. [Harrison 20.ª Fig. 43-1](https://learn.mheducation.com/rs/303-FKF-702/images/413696846_Harrison%27s_Manual_Sample_Chapter_FINAL.pdf#page=3) ofrece un ejemplo de clase. [ACG 2021, Fig. 3](https://socgastro.org.br/novo/wp-content/uploads/2021/08/ACG_Clinical_Guideline__Upper_Gastrointestinal_and.14-1.pdf#page=14) recoge incertidumbre sobre la pauta óptima. Ensayos de esomeprazol [IV](https://pubmed.ncbi.nlm.nih.gov/21402254/) y [oral](https://pubmed.ncbi.nlm.nih.gov/24777150/) y [pantoprazol oral](https://pubmed.ncbi.nlm.nih.gov/31049171/). No avalan un rango intercambiable de 40–80 mg cada 12 h para cualquier vía o producto. La continuación de ficha 81798 tras prevención IV no se extrapola a inducción oral.

El catálogo de fuentes de la guía enlaza la ficha 57127 para edema pulmonar, la ficha 60975 y la referencia de esmolol 72608. El esquema general no se traslada al circuito neurológico. Se incorpora el localizador [ESC 2025 · Pericardiocentesis](https://academic.oup.com/eurheartj/article/46/40/3952/8234483?login=false) para el riesgo de descompresión y la revisión de retirada del drenaje. No sustituye la acreditación médica del procedimiento.

## PR267 · decisiones manuales de 14/12/2026

[Decisiones de Juan trasladadas por Claude](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7713628227), solo en simulación y con revisión independiente.

- D-HTA · [Trandate 55318 §4.2](https://cima.aemps.es/cima/dochtml/ft/55318/FT_55318.html). Reutilizar exclusivamente el bolo español en control del impulso aórtico con objetivos de FC y PA confirmados. Excluir esmolol simultáneo. No habilitar perfusión aórtica ni pauta de esmolol.
- D-SNC · [Ampicilina Noridem 91126 §§4.2–4.3](https://cima.aemps.es/cima/dochtml/ft/91126/FT_91126.html). Pauta adulta manual con base Normon confirmada y cobertura de Listeria revisada independientemente. Verificar pauta habitual, número de dosis, ClCr y transcripción ajustada sin redondeo automático. Retener ante incompatibilidad con los límites renales. No importar intervalos pediátricos ni de otro protocolo. Sin pauta de vancomicina.
- [Auditoría v9](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7715011651). S-1 · antecedentes escritos, incluidas marcas [Augmentine](https://cima.aemps.es/cima/dochtml/ft/59515/FT_59515.html) y [Clamoxyl](https://cima.aemps.es/cima/dochtml/ft/59133/FichaTecnica_59133.html), y [Zinnat](https://cima.aemps.es/cima/dochtml/ft/58305/FichaTecnica_58305.html), así como la familia [J01DH](https://atcddd.fhi.no/atc_ddd_index/?code=J01DH), motivan conciliación, sin presumir reacción cruzada. S-2 · decisión directa de Juan, 14/12/2026, opción 2. Solo en simulación, aplicar también a todo el intervalo de ClCr 20–30 mL/min inclusive el límite de 1 g cada 8 h. Dos tercios incluso del mínimo habitual de esta pauta adulta superan el límite. Retener y conciliar con farmacia, sin truncar ni proponer una dosis alternativa. Es una decisión del propietario, no una definición de gravedad atribuible a la ficha. O-1 · la advertencia sobre mejoría consta en 91126 §4.2, párrafo «En caso de meningitis» tras la tabla de profilaxis de endocarditis. No anula la revisión renal.
- HDA-1 · [Ficha IV 76898](https://cima.aemps.es/cima/dochtml/ft/76898/FichaTecnica_76898.html) y [continuación oral 81798](https://cima.aemps.es/cima/dochtml/ft/81798/FT_81798.html) §§4.1–4.5. La continuación oral queda en consulta. Ninguna ficha respalda trasladar su posología a la alternativa intermitente inicial de ESGE.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
