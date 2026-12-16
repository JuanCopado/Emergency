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

El [paquete inmutable de db09](https://drive.google.com/file/d/115oRzbU_9J8u1tYD5gdDMWMrvs9Hprcp/view) contiene588 exportaciones reales y210 rechazosHTTP422; SHA25648d25f9a350e6baac07753e0737abe4797f6966e57e698370b3cdaeee14404a0. No certifica este sucesor ni elimina los defectos. Sus635 entradas de manifiesto fueron verificadas. Las pruebas y nuevas exportaciones del sucesor se registran por SHA en el [recibo común](https://github.com/JuanCopado/Emergency/pull/267#issuecomment-7784037699).

Regresiones nuevas: avisos Normon/Sala, conciliación inválida/vigente/obsoleta, persistencia de alerta y proyección coherente en14idiomas×2ramas, contradicciones embarazo/TRR, negaciones, incertidumbre, controles ignorables y positivos posteriores. Auditoría independiente y CI del sucesor pendientes al corte del código. db09 terminó9/11flujosSUCCESS: Semgrep no analizó por fallo de autenticación DockerHub, incluido un reintento push ajeno. No es PASS ni hallazgo de código.

Se mantiene41/42 hasta acreditación técnica completa. v52 favorable de F-VAN-03f corresponde exclusivamente a f2574015, no se hereda a SNC-B. Se conservan18planes previos, seisPARCIAL, G5 aceptada con IA, G7 físico NO APLICABLE, REG18 y56vigencias. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
