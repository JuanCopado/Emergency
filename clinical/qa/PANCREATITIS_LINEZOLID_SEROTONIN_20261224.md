# Linezolid con serotoninérgicos y opioides en el perfil de pancreatitis · 24/12/2026

ID: PANCREATITIS-LINEZOLID-SEROTONIN-20261224 v1 · Decisión LZD-01 · Perfil `tx-acute-pancreatitis-and-cholangitis-adult` v10 (deriva de v9, SHA-256 `2a903811…`; v9 se conserva byte a byte).
Respuesta literal del propietario a «¿añado al perfil de pancreatitis la contraindicación de linezolid con serotoninérgicos y opioides?», 24/12/2026: «Si». No activa nada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Qué estaba mal

v9 permitía linezolid con serotoninérgicos si se controlaba la tensión arterial y no nombraba los opioides. El mismo perfil recomienda opioides IV como analgesia. Se detectó al preparar la meningitis por SARM.

## Decisión aceptada

**LZD-01.** Linezolid está contraindicado con serotoninérgicos, incluidos ISRS y opioides, salvo que sea absolutamente necesario; entonces, con vigilancia del síndrome serotoninérgico.

## Qué dicen las fichas

| Ficha | Serotoninérgicos y opioides | Apartado |
| --- | --- | --- |
| España, [CIMA 80679](https://cima.aemps.es/cima/dochtml/ft/80679/FT_80679.html) y [79295](https://cima.aemps.es/cima/dochtml/ft/79295/FT_79295.html) | Contraindicado, salvo que sea absolutamente necesario. Nombra ISRS y opioides | §4.4 y §4.5 |
| Portugal, [Infomed 31785](https://extranet.infarmed.pt/INFOMED-fo/download-ficheiro.xhtml?med_id=31785&tipo_doc=rcm) | Contraindicado, salvo cuando sea esencial. Nombra ISRS y opioides | §4.4 y §4.5 |
| Estados Unidos, ANDA219558 (Caplin) | No es contraindicación: no administrar salvo que sea clínicamente apropiado y con vigilancia estrecha. Incluye los opioides | §5.3 |
| Estados Unidos, ANDA204764 (Hp Halden) | Igual, pero entre los opioides solo nombra meperidina | §5.3 |

- En las fichas de España y Portugal, §4.3 admite ISRS, tricíclicos, triptanes, petidina y buspirona con control de la tensión arterial, y §4.4 es más estricto. El perfil aplica §4.4.
- Signos que vigilar (§4.4): disfunción cognitiva, hiperpirexia, hiperreflexia y descoordinación. Si aparecen, valorar suspender uno o los dos fármacos.
- Textos descargados entre el 22 y el 24/12/2026 y contrastados el 24/12/2026.

## Qué cambia

- Perfil v10: dato requerido, analgesia, opción C de necrosis infectada, interacción, vigilancia, productos de España, Portugal y Estados Unidos, y tres casos nuevos.
- Ninguna dosis cambia. El bloqueo con IMAO y la regla de vasopresores se mantienen. Una prueba comprueba que el resto es igual a v9.
- La app no usa linezolid en pancreatitis: no cambia.

## Alcance y límites

- Cubre LZD-01 en este perfil. No autoriza la activación, la liberación clínica ni la fusión de la PR.
- **Inferencia:** revisar la analgesia opioide antes de indicar linezolid y decidirlo con Enfermedades Infecciosas.
- **Sin pauta:** alternativa a linezolid si hay enterococo resistente a vancomicina y el opioide no puede retirarse.
- **No verificado:** riesgo de cada opioide por separado. Las fichas de España y Portugal no los distinguen en §4.4.
- El perfil de fascitis necrosante y Fournier (v3, entrega de Gemini) nombra ISRS, IRSN y tramadol, no el resto de opioides. No se ha tocado.
