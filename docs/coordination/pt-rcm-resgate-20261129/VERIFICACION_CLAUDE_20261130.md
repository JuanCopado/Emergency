# Verificación de la auditoría de Gemini sobre los RCM portugueses (30/11/2026)

Estado: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**. Solo revisión documental: nada de esta carpeta está conectado a `app/` ni a `clinical/`, y no modifica reglas, perfiles, decisiones ni `last_checked`.

## Archivos

- `sources/*.pdf` y `MANIFESTO_RCM_PT.json`: entrega saneada de OpenCode `d0f741a5`, idénticos byte a byte a `Emergency_RCM_PT.zip`.
- `GEMINI_AUDIT_AND_CONTRACTS_20261130.json` (SHA-256 `8f420b45f931841ae50e12780d3391e67355c0dc5e8f1849a6c999a286ad1318`): auditoría y contratos nacionales PT propuestos por Gemini. Es autorrevisión de un modelo, no validación clínica independiente.

## Contraste con el texto de los PDF (pdftotext)

Confirmado en el texto de los RCM:

- Furadantina MC: §10 `09-2025`; §7 titular único Amdipharm Limited (Dublín), sin Lusomedicamenta; §8 `9281626`; §4.2 `100 mg, 3-4 vezes por dia`; §4.3 `eGFR inferior a 45 ml/min`; §4.6 contraindicada en la lactancia; antagonismo con quinolonas; errata «menos de três meses» / «menos de três anos» en §4.6.
- Actilyse: §10 `24 de junho de 2026`; AIM `2275881` (10 mg), `8734301` (20 mg), `8734319` (50 mg); 1.ª autorización `14.02.1990`, renovación `15.11.2016`; **0** menciones de gentamicina en 24 páginas; INR > 1,3 (EAM/EP) e INR > 1,7 (AVC) en §4.3; prohibida la mezcla en el mismo frasco o catéter, «nem mesmo com heparina»; dilución hasta un mínimo de 0,2 mg/mL; no se recomienda diluir más con agua para inyectables ni con soluciones de hidratos de carbono (dextrosa), por turbidez.
- Colchicine 1 mg: sello `APROVADO EM 30-09-2022 INFARMED`; AIM `9949610` (20), `9949602` (40), `5998281` (60); §4.2 `1 mg` + `0,5 mg` una hora después; ClCr < 50 mL/min → mitad de dosis, < 10 mL/min → alternativa; §4.3 «Insuficiência renal grave» sin cifra; §4.4 frase histórica sobre antidiarreicos; macrólidos excepto espiramicina y pristinamicina no recomendados; contiene lactosa y sacarosa.

Matices de redacción en la auditoría (los datos se mantienen):

1. Colchicina §3: la cita «verbatim» añade «(0,5 mg por metade)», que no está en §3. El RCM dice «O comprimido pode ser dividido em doses iguais»; la equivalencia 0,5 mg = media pastilla sí figura en §4.2.
2. Furadantina §4.2: «com alimentos» y «c/6–8 h» no están en la posología literal. §4.5 dice que los alimentos aumentan la absorción.
3. Actilyse 2 mg: el RCM dice «Os frascos de 2 mg de alteplase não são indicados para utilização nesta indicação». La auditoría lo eleva a «PROHIBIDOS», con la infradosificación como motivo.

No verificado aquí: el RCM de Gtn (Pfizer, AIM 2585081) no se descargó de Infomed; se conserva su bloqueo.

## Cambios clínicos que propone la auditoría (no aplicados)

Cada uno requiere una decisión SÍ/NO del propietario clínico según `AGENTS.md`:

- Levantar en Portugal el `not_evaluable` de Actilyse en `ALR-ALLERGY-GENTAMICIN-METALYSE-ONLY` (0 menciones de gentamicina).
- Furadantina MC PT: contraindicación dura con eGFR < 45 mL/min en lugar de `not_evaluable` entre 30 y 45.
- Colchicina PT: bloqueo duro con ClCr < 30 mL/min (Cockcroft-Gault), armonizado con CIMA 78947, pese a que el RCM PT no fija cifra para la insuficiencia renal grave; y no recomendar nunca antidiarreicos ante diarrea por colchicina, frente a la frase histórica de §4.4.
