# 3Q: menores de la auditoría de #443 · 27/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Continúa `PEDIATRIA_3Q_IDIOMAS_20261227.md`. Texto M1 a M5 aprobado por el propietario el 27/12/2026 a las 02:04 (Bogotá; #209/8114447910), en borrador y sin fusionar. Ninguna dosis ni cifra cambia.

Fuente de M1 a M3: RCH, drepanocitosis, `3Q_H08_RCH_DREPANOCITOSIS_2026.pdf`, PDF p. 3 y 5, cotejadas en imagen por Claude.

| | Dónde | Cambio |
|---|---|---|
| M1 | 3Q-HO13 | RCH remite a las guías antimicrobianas locales para las dos indicaciones de antibiótico |
| M2 | 3Q-HO13 | Tratar los problemas concomitantes, como una crisis de asma |
| M3 | «Acute chest syndrome» | Evitar el exceso de líquidos porque puede precipitar el síndrome (3Q-HO13); el motivo anterior no tenía fuente citada |
| M4 | Hindi, `pediatric-hematology-oncology-emergencies`, dos textos | «systemic compromise»: deja de usarse una palabra que significa «acuerdo»; texto final en N1 |
| M5 | Hindi, `pediatric-major-trauma`, dos textos | «haemodynamic compromise»: inestabilidad hemodinámica, por el mismo motivo |

RCH da el motivo de M3 para la drepanocitosis en general, no solo para el síndrome ya establecido.

Traducción de M1 a M3 a 13 idiomas: Codex. Control: Claude. En 3Q-HO13 el texto anterior se conserva íntegro en los 13; solo hay añadidos. Cifras y códigos coinciden (control automático; no acredita equivalencia clínica).

## Auditoría de `90d3f392` y correcciones N1 a N4

Auditor: OpenCode (deepseek-v4.1-flash-free); 40 de 40 errores de control detectados. Ningún bloqueante; diez mayores de traducción, dos de este cambio y ocho anteriores. Correcciones aprobadas por el propietario el 27/12/2026 a las 12:24 (Bogotá), sin cambios de cifras ni del texto inglés. 31 textos.

| | Idioma | Corrección |
|---|---|---|
| N1 | hi, dos textos | «systemic compromise»: «afectación sistémica», con el inglés al lado; «inestabilidad» (M4) era más estrecho y podía retrasar el antibiótico |
| N2 | ru, 3Q-HO13 y 3Q-HO14 | «respiratory distress»: distrés, no insuficiencia respiratoria |
| N3 | fr, 3Q-HO11 y 3Q-HO13 | «acute transfusion»: transfusión aguda, no urgente |
| N4 | fr, it, de, ja, ko, ar, tr, ru, zh; 3Q-HO11, HO13 y HO15 | «not selected»: no elegida, en lugar de no preferida; en zh, también en la línea «Acute chest syndrome» |

## Pendiente

1. Reauditoría de N1 a N4, por quien no redactó, tradujo ni controló. Dictamen, en #209 y en la PR.
2. Revisión médica de las traducciones. Ningún médico hablante nativo ha verificado M4, M5 ni N1 a N4.
