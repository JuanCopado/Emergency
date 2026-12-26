# Los 14 bolos pediátricos que calculaban solo con el peso

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Un bloqueo superado no equivale a aprobación clínica.

Encargo del Dr. Juan Copado Ceballos, 25/12/2026: «sigue con los 14 bolos pediátricos sin edad». Continúa `PEDIATRIC_BOLUS_GUARDS_20261223.md`. Dosis, máximos, vías y registro JSON sin cambios. La app no usa este motor.

**Decisión sobre los límites, PED-BOL-04 a 08:** el propietario respondió «Si» el 25/12/2026 en la sesión de trabajo a esta pregunta, sobre la versión `78f4f0e2` del PR #404:

> ¿Aceptas las cinco propuestas, PED-BOL-04 a 08, para el PR 404, que seguiría en borrador y sin fusionar? (SÍ/NO)

No cambia el estado clínico, no autoriza la fusión y no decide las discrepancias PED-BOL-09 a 12.

## Cuatro pasan a exigir la edad

| ID | Entrada | Límite aceptado | Motivo |
|---|---|---|---|
| PED-BOL-04 | `acute-asthma-ipratropium` (250 µg fijos) | 1 mes a 11 años | ERC 2025 (p. 9; 3J-EM06): 125–250 µg de 1 mes a 5 años, 250 µg de 6 a 11 y **500 µg de 12 a 17**. GINA 2026 mantiene 250 µg desde los 6 años (3M-AS05): en adolescentes las fuentes difieren |
| PED-BOL-05 | `rsi-succinylcholine` (1–2 mg/kg) | 1 a 11 años | La edad cambia la dosis. AEMPS 84088: **menos de 1 año, 2 mg/kg**; de 1 a 12 años, 1–2 mg/kg; **más de 12 años, 1 mg/kg**. FDA (Quelicin): 2 mg/kg en lactantes y niños pequeños, 1 mg/kg en mayores y adolescentes |
| PED-BOL-06 | `croup-dexamethasone-severe` | Desde 6 meses | RCH 2024 (3N-CR01): poco frecuente antes de los 6 meses y raro antes de los 3; pensar en otro diagnóstico y consultar. Es el mínimo que ya exige la entrada ambulatoria |
| PED-BOL-07 | `asthma-dexamethasone` | 1 a 11 años | Las edades de la entrada ambulatoria. En adolescentes el módulo da prednisolona (GINA 2026) |

- **Interpretación en succinilcolina:** los 12 años quedan fuera porque la ficha los cita en las dos bandas («de 1 a 12 años», «mayores de 12 años»).
- **Interpretación en laringitis:** RCH no prohíbe la dexametasona antes de los 6 meses. El bloqueo obliga a revisar el diagnóstico; no dice que esté contraindicada.
- «11 años» incluye el año completo, como en PED-ABX-02.

## Diez siguen sin límite de edad (PED-BOL-08)

Ninguna fuente consultada imprime una edad que cambie la dosis, y en la mayoría exigir fechas retrasaría un tratamiento de rescate.

| Entrada | Lo que dicen las fuentes sobre la edad |
|---|---|
| `anaphylaxis-epinephrine-im` | 0,01 mg/kg también por debajo de 6 meses, decisión del 16/11/2026 (`infection-respiratory.md`). RCUK usa 100–150 µg en esa edad. El neonato exige valoración individual |
| `hypoglycemia-dextrose10` | ERC 2025: lactantes y niños (3J-EM13) |
| `hyperkalemia-arrest-insulin`, `hyperkalemia-arrest-dextrose10` | ERC 2025: niños en parada (3J-EM15). Van siempre juntas |
| `severe-hypokalemia-potassium`, `hypomagnesemia-magnesium` | ERC 2025: niños (3J-EM17) |
| `rsi-ketamine` | AEMPS 47034: niños y adultos, sin mínimo. FDA: no establecida antes de los 16 años. RCH la contraindica antes de los 3 meses en **sedación para procedimientos**, no en intubación urgente |
| `rsi-rocuronium` | AEMPS 70315: desde el recién nacido a término; dura más en neonatos y lactantes |
| `opioid-toxicity-naloxone-initial` | AEMPS 69533 y FDA: 0,01 mg/kg también en el recién nacido |
| `opioid-toxicity-naloxone-escalation` | AEMPS y FDA dan 0,1 mg/kg en niños; en el recién nacido solo repiten 0,01 mg/kg. La reversión brusca puede causar convulsiones por abstinencia |

El motor sirve para niños después del periodo neonatal (alcance de `pediatric-emergency-medications`: desde 1 mes). Con estas diez no puede comprobarlo.

**Cambio que las acompaña:** el resultado muestra ahora la indicación, la administración, la repetición, la frecuencia, el límite diario y las precauciones que el registro ya guardaba. Antes, el potasio salía como «10 mmol IV/IO», sin su velocidad (2 mmol/min) ni su indicación. Vale para todas las entradas.

## Discrepancias de dosis halladas, sin tocar

Corregidas y aceptadas por el propietario después, el mismo día: `PEDIATRIC_BOLUS_DOSES_20261225.md`.

| ID | Entrada | Hallazgo |
|---|---|---|
| PED-BOL-09 | `rsi-succinylcholine` | Con el límite nuevo, los menores de 1 año y los de 12 o más no obtienen dosis. Haría falta una entrada de 2 mg/kg y otra de 1 mg/kg (AEMPS 84088) |
| PED-BOL-10 | `rsi-rocuronium` | Guarda 1–2 mg/kg (Malasia 2025); el módulo `pediatric-airway-rsi` eligió 1,2–1,6 mg/kg (RCH). Las fichas de AEMPS y FDA **no recomiendan** rocuronio en secuencia rápida pediátrica: es uso fuera de ficha |
| PED-BOL-11 | `rsi-ketamine` | Guarda 1–2 mg/kg; el módulo dice 0,5–2 mg/kg (RCH), con la parte baja en el shock. El mínimo del motor es el doble |
| PED-BOL-12 | `hypomagnesemia-magnesium` | Sin máximo: a 70 kg da 2100–3500 mg. ERC no imprime máximo; RCH pone 8 mmol, unos 1970 mg de sulfato heptahidratado, en 2–4 h |

También sin máximo: glucosa al 10 % en hipoglucemia (a 70 kg, 140 mL). ERC no lo imprime; la tabla de RCUK V6 se queda en 50 mL desde los 8 años.

## Fuentes y límites

- Leídas hoy en la web oficial, solo los apartados pediátricos. AEMPS (SHA-256 del HTML): 84088 suxametonio, mayo de 2025, `d001521dc9d37151bbb10348c5294370145667815e78c7621576d314a4dd082d`; 70315 rocuronio, febrero de 2026, `5920eadcfb2edf4134f4001f9ea55b211cf8463361898c342a514748e4ce178f`; 47034 Ketolar, noviembre de 2023, `5159097279f39d883d90ec57f07a17968ac408a9495efe861fd7e4c8384009bd`; 69533 naloxona, marzo de 2018, `54db142d479aad3e2b2f3264964eaca5310cc4a5631b9e290c1e88002ea1fe3a`.
- DailyMed: Quelicin `fb08161e-7711-406d-e7b3-ea4515c07983`, rocuronio `309aeb1b-8022-4df7-8194-ae6529e3395c`, ketamina `bb912318-2e22-4469-b0a2-774803ee1bb8` y naloxona `3d8813be-6d22-46f1-ac25-0d8a817a521c`.
- ERC, GINA, RCH y RCUK: por las líneas ya incorporadas al canon, no releídas hoy.
- **No verificado:** el protocolo de Malasia que citan ketamina, rocuronio y succinilcolina, y las fichas de INFARMED, que prevalecen en Portugal.
- Sin auditoría independiente ni revisión médica.
- Sin evaluar: contraindicaciones, función renal y dosis previas. La succinilcolina lleva además un aviso destacado de la FDA por parada hiperpotasémica en niños con miopatía no diagnosticada.
