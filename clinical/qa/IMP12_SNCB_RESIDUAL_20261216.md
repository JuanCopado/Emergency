# IMP-12 · SNC-B · residual de db09 · 16/12/2026

Base exacta: db09fed9181c7de0b565a60a16b8d41fbc578f4a. Un solo sucesor material, sin revertir cambios ajenos. Receptor work/c49-ev01-evidencia-0c66629b en8fc3bea83fc76fdc39a5857f4fbefafec8250fef; sin main, integración, despliegue ni shock.

## Autorización original recuperada

[Mensaje del propietario en Gemini](https://gemini.google.com/app/3be1a485e01b22af?hl=es-419), contenedor ae456a3e34e04f65, «Tú dijiste · Se respondieron3preguntas», leído directamente y expandido. La hora19:44:05Z corresponde al registro posterior, no a una hora expuesta del mensaje original.

- P1/P4: primera dosis manual adulta y redondeo determinista a múltiplos de250mg.
- P2: tope conservador de2000mg de carga, política del propietario; no máximo universal atribuido a ficha.
- P3: bloqueo duro y nota informativa no prescriptiva acotada a MBAC/valoración especialista.

[Transcripción focal](https://drive.google.com/file/d/1FXMUSs8iajaX-BmqkJTSLbMucT06GYHm/view),1191B, SHA2560d754918e15a5c2006035142eb0b067bf673fde9dd376015d9abd058bd8ee313. [Acta](https://drive.google.com/file/d/1SJoLdJZpOOiXfkj9K35uE0JyL5QpgBv8/view), [JSON](https://drive.google.com/file/d/11zOVoPZApbLa7uLYoP1mG51n-JvjSTAm/view) y [dossier rectificado](https://drive.google.com/file/d/108y4vH3uh3Wj3KMJDTV20f9LMFMbUVKO/view) cotejados por tamaño/hash. Esta recuperación no crea una decisión farmacológica nueva.

## Defectos reproducidos y reparación

B1: cuatro regresiones iniciales sobre db09 fallaron: dos por ausencia de aviso explícito con gentamicina en Normon/Sala y dos por cierre de alergia grave del plan con historia negativa. Se añade advertencia y vigilancia en UI y línea exportable, sin bloquear esos dos productos por la restricción numérica exclusiva de MIP.

B2: una declaración de alergia grave exige conciliación del literal positivo actual y confirmación explícita de reacción/gravedad. La revisión se invalida al editar la historia; una historia negativa, vacía o incierta no autentica la declaración. Cambiar de rama conserva la alerta, incluida HSV; se puede retirar explícitamente una declaración errónea de la propuesta, sin reescribir la historia. La base permanece visible para revisión.

D1: [Claude Code v53](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7785633467) emitió LIMITADO sobre db09: embarazo/TRR escritos podían contradecir las confirmaciones sin retención. Se añaden las variantes reproducidas, límites Unicode y terminología focal en los14idiomas activos, negaciones locales explícitas y conservación de positivos posteriores/incertidumbre. Esto no diagnostica ni garantiza comprensión universal de texto libre. Las confirmaciones clínicas siguen obligatorias. Las pruebas multilingües no acreditan equivalencia clínica de traducciones.

Se muestran cálculo bruto y mg/kg efectivos después del redondeo/tope para revisión; fórmula, rangos, redondeo y tope son idénticos a db09. Se conserva el umbral de elegibilidad de la base; el cálculo aislado40–49kg no amplía la base de ceftriaxona.

## Respaldo primario focal

- [Normon85651](https://cima.aemps.es/cima/dochtml/ft/85651/FT_85651.html), §§4.4–4.5: interacciones nefro/ototóxicas, concomitantes o secuenciales; precaución y supervisión.
- [Sala67282](https://cima.aemps.es/cima/dochtml/ft/67282/FT_67282.html), §§4.4–4.5: función renal seriada con aminoglucósidos/otros nefrotóxicos y vigilancia auditiva individualizada.
- [MIP78672](https://cima.aemps.es/cima/dochtml/ft/78672/FT_78672.html), §§4.2,4.5: individualización por niveles/función renal y restricción cuantitativa propia con aminoglucósidos. No extrapolarla a otros productos.

Identidades de fuentes y fechas last_checked intactas. No se atribuye lectura íntegra de PDF OMS/ESCMID ni nueva autorización de mantenimiento. Núcleo internacional, productos españoles elegidos expresamente; no se infiere país del idioma.

## Evidencia y límites

### Reparación tras Claude v55 (LIMITADO sobre01d88210)

[v55](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7786546649) confirma102/102regresiones de v54 y10626combinaciones aritméticas/B1/bruto con coma;1992pruebas propias del auditor,1skip/1todo, tipos/lintPASS. Detecta B2-X (retracciones en cláusulas que no repiten el fármaco), D1-R2 (compuestos/flexiones/clíticos) y D1-U2 (incertidumbre en cláusula contigua). El [TSV completo](https://drive.google.com/file/d/1aDddnGhG7TO0x6XPVxYq7iZO16D4zzUi/view),29392B SHA2564c2d63a6294fbd03e7626533a2a9fe45e78243302665905cd2d6c8ed15c878f1, se preserva en [266casos con procedencia](IMP12_SNCB_V55_CASES_20261216.json). Reproducción propia sobre módulo exacto01d:103FAIL+169PASS/272, incluidos seis controles adicionales; sonda temporal retirada. No se suman suites solapadas.

Reparación: no se descarta texto suplementario de la historia de alergias ni puntuación interrogativa. Una cláusula de otro agente solo puede separarse si es un registro explícito nombrado; calificadores/retracciones sin referente resuelto mantienen la conciliación. Las raíces reconocidas de embarazo/TRR aceptan flexiones/compuestos y clíticos reproducidos, con normalización solo de análisis. Las negaciones inequívocas con sujeto («Paciente no embarazada») se conservan; una cláusula contigua de verificación pendiente no se ignora. Se muestran también peso y mg/kg con coma, sin cambiar cantidades ni algoritmo. Son comprobaciones acotadas de contradicción y documentación; no diagnóstico, traducción clínica verificada, NLP universal ni una nueva contraindicación farmacológica.

[Paquete01d](https://drive.google.com/file/d/1TtWFrYhgV9ubvQkSXTox9LETMLm_a4Pm/view),23711491B SHA2568396b88c42b85dd054194163dfe23636e4d6b8180b93707dc1baa01a98db2053,853entradas verificadas:784documentos reales/14idiomas,210HTTP422,308Chrome,2072páginasA4no vacías. Conserva suSHA y pendientes de auditoría/CI al corte; no acredita esta reparación ni se reescribe. Resultado definitivo del sucesor porSHA en recibo/matriz comunes.

### Reparación tras Claude v54 (NO FAVORABLE sobre cdde4def)

[Dictamen v54](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7786212860), independiente: B1 y aritmética conformes; C1 tipos, B2-R recibo con menciones negadas/inciertas, D1-R terminología y D1-U alcance de negación pendientes. C1 se reparó en fca201a2 con una anotación Fields: `tsc -b --noEmit` PASS y JavaScript emitido idéntico32123B SHA256e4f5f606ab65d074724d68a0bec70a017a9b24084d095576c6b721f01487cd1d. El PASS anterior de `tsc --noEmit` de raíz no recorría proyectos; se rectifica y se conserva el falloTS2345 deCI, sin ocultarlo.

Las regresiones de v54 ejecutadas sobre el módulo exacto de fca reprodujeron57fallos y3controles correctos de60pruebas; sonda temporal retirada, log preservado. Reparación posterior: el recibo solo admite afirmaciones positivas específicas de vancomicina completas; todas sus menciones deben ser inequívocas. La mención de familia por F-VAN no autentica alergia positiva. Una negación, incertidumbre, antecedente familiar, mención mixta/contradictoria o texto no interpretable conserva la conciliación pendiente. No se interpreta alergia cruzada ni se reescribe la historia. La gramática es acotada, no un clasificador clínico universal.

Se incorporan las variantes terminológicas de v54 en14idiomas. Solo una exclusión local que ocupa íntegramente la cláusula puede descartar la señal textual. No se borra «no pregnancy» de «No pregnancy test performed», ni «sin gestación» de «Sin gestación conocida», ni se acepta «No hemodiálisis hoy, programada mañana». Así se conserva incertidumbre sin depender de una lista finita de adverbios. Los controles negativos inequívocos siguen permitidos. El cálculo bruto usa coma decimal en español, sin modificar aritmética.

[Paquete inmutable cdde/fca](https://drive.google.com/file/d/1rUSDB3-GbSeMYe_iwyalgTRmR_mhRyn4/view):23231378B SHA256b671a63c49804c5194a2e629904341f403a17af01575d5242feba1d53bd84e04,847entradas verificadas;784documentos reales (6variantes de primera dosis y2de alergia grave,14idiomas),210HTTP422. Cada run conserva suSHA; la equivalencia de la anotación de tipo está expresamente registrada. No certifica los defectos nuevos de v54 ni hereda verde. Las pruebas de su reparación, candidato definitivo, auditoría yCI se añaden externamente porSHA, sin crear commits meramente de estado.

El [paquete inmutable de db09](https://drive.google.com/file/d/115oRzbU_9J8u1tYD5gdDMWMrvs9Hprcp/view) contiene588 exportaciones reales y210 rechazosHTTP422; SHA25648d25f9a350e6baac07753e0737abe4797f6966e57e698370b3cdaeee14404a0. No certifica este sucesor ni elimina los defectos. Sus635 entradas de manifiesto fueron verificadas. Las pruebas y nuevas exportaciones del sucesor se registran por SHA en el [recibo común](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7784037699).

Regresiones nuevas: avisos Normon/Sala, conciliación inválida/vigente/obsoleta, persistencia de alerta y proyección coherente en14idiomas×2ramas, contradicciones embarazo/TRR, negaciones, incertidumbre, controles ignorables y positivos posteriores. Auditoría independiente y CI del sucesor pendientes al corte del código. db09 terminó9/11flujosSUCCESS: Semgrep no analizó por fallo de autenticación DockerHub, incluido un reintento push ajeno. No es PASS ni hallazgo de código.

Se mantiene41/42 hasta acreditación técnica completa. v52 favorable de F-VAN-03f corresponde exclusivamente a f2574015, no se hereda a SNC-B. Se conservan18planes previos, seisPARCIAL, G5 aceptada con IA, G7 físico NO APLICABLE, REG18 y56vigencias. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

### Suplemento v56 sobre 7526f614

El [dictamen v56](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7786983547) corresponde a fb41e2c6. Se repitió el [corpus de 396 filas](https://drive.google.com/file/d/1y4oKEHqY6cZhPVkjg2yiAwJk7oj5BAZ8/view) en 7526f614, hijo que ya corrige la incertidumbre «Unconfirmed» y la separación invisible de gentamicina para MIP. El fichero original tiene SHA-256 e60fe123b7f1e15eccd1089fecae7f6269a820fdb74755df8b24ad3918dccba8. Se reutilizan las 266 filas anteriores y se añaden los 65 pares nuevos en la misma prueba.

Se reprodujeron 58 discrepancias en las dos ramas. B2-Y admite junto al antecedente positivo únicamente otros agentes explícitos de la gramática acotada. Ante un nombre no reconocido, marca, clase o retracción, se requiere conciliación. Los controles K-B2-001/002 comprueban el recibo de vancomicina por separado. La mención de penicilina o amoxicilina sigue reteniendo la base por su propia guarda. D1-U3 y D1-R3 retienen la extensión ante contradicción, prueba pendiente o señal renal reconocida. Una aclaración local no cancela otras señales. Los controles no acreditan comprensión universal de texto libre.

Sin cambio de dosis ni mantenimiento, sin promoción clínica. CI y pruebas por SHA en PR267. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

La [adenda sobre 7526f614](https://drive.google.com/file/d/1s7CpPoOmdw5WfBrfuePw_e8aaglsjM1l/view) documenta además dos fallos de «IVgentamicina» en MIP. Se admite el prefijo IV pegado al principio del término, conservando el límite izquierdo y el análisis de ambas vistas Unicode. El bloqueo del producto y los avisos de las otras presentaciones se comprueban en ambas ramas. [Corpus ampliado](https://drive.google.com/file/d/1CKGpB7btvrtVFFPmpWaH8CoRCjL0YhzZ/view) con SHA-256 968ea7eb8f19361344078b0b8a2bbc9ae9b35ff41252449097767c8c4bd8b3e7.

El [suplemento de separadores invisibles](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7787390777) se verifica en ambas ramas. Tras la defensa del prefijo IV, persistían señales interrumpidas por marcas que también separaban palabras. Se comprueban fragmentos contiguos delimitados por las marcas sin cambiar el literal ni el resolvedor F-VAN. Solo se añaden términos de hasta 64 unidades UTF-16 a las vistas anteriores. Ante más de 256 variantes distintas se pide conciliación del texto para limitar el consumo de recursos. Estos son límites técnicos de la comprobación adicional.

### Auditoría [v57](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7788122608) de d08965a2

H1 se verifica por separado del TSV. Se conserva el detector betalactámico y se examinan también las lecturas con marcas invisibles separando palabras o fragmentando nombres. La confirmación de alergia grave a vancomicina no resuelve una segunda alergia. Se mantiene intacta la función de F-VAN-03f.

H2 retiene MIP ante EV/IM/INH pegados y amplía las grafías de gentamicina. Se prueban los literales de v57 y las formas de [Corea](https://kada.health.kr/result_drug_kpic?drug_code=A11A0850A0181&herbal=0), [India](https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadGazette_NotificationsFiles/GSR705E.pdf#page=102), [Egipto](https://www.itda.gov.eg/TMD/988/%D8%A7%D9%84%D9%86%D8%B4%D8%B1%20%D8%B9%D9%86%20%D9%82%D8%A8%D9%88%D9%84%20%D8%A7%D9%84%D8%B9%D9%84%D8%A7%D9%85%D8%A9%20-%20Copy%20%281%29.pdf#page=146) e [Indonesia](https://farmalkes.kemkes.go.id/wp-content/uploads/2024/09/Suplemen-III-Farmakope-Indonesia-Edisi-VI-final.pdf#page=198). Son señales de conciliación, sin validación lingüística general ni cambios de dosis. Normon y Sala conservan la advertencia.

Se retiene la señal interrumpida por U+3164 y se comprueban las cuatro exclusiones contextuales de v57 en ambas ramas con controles de contradicción. DOS-002 queda como control sin señal de riesgo conforme al dictamen corregido. El límite de 256 variantes distintas se conserva. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

### Ampliación H2 sobre 81faf577

Las seis entradas de V57B-MIP-013 a 018 (amikacina y tobramicina en cirílico, chino y japonés) dejaban pasar MIP en las dos ramas. Se cotejaron también términos de clase y nombres en otras escrituras. Procedencia léxica: Manual MSD, listas de aminoglucósidos [KO](https://www.msdmanuals.com/ko/home/감염/항생제/아미노글리코사이드계), [RU](https://www.msdmanuals.com/ru/professional/multimedia/table/аминогликозиды), [AR](https://www.msdmanuals.com/ar/home/حالات-العَدوى/المضادَّات-الحيوية/الأمينوغليكوزيدات-aminoglycosides), [JA](https://www.msdmanuals.com/ja-jp/home/16-感染症/抗菌薬/アミノグリコシド系), [HI](https://www.msdmanuals.com/hi/home/infections/antibiotics/aminoglycosides), [FR](https://www.msdmanuals.com/fr/professional/multimedia/table/aminosides), [DE](https://www.msdmanuals.com/de/heim/infektionen/antibiotika/aminoglykoside), [ZH](https://www.hnysfww.com/mobile/category.php?id=238), [TR](https://eczailab.com/sut/ek-4-e-4) e [ID](https://jdih.kemkes.go.id/storage/documents/pdfs/2026kepmenkes1451.pdf#page=34). Verificación limitada a grafías ensayadas. Esta lista complementa la conciliación manual y no acredita cobertura universal de nombres ni marcas. No se cambian órdenes, dosis, autoridad de la ficha ni condiciones clínicas de uso.
