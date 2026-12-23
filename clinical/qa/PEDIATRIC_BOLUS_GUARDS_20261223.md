# Bloqueos de edad y peso en bolos pediátricos

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Un bloqueo superado no equivale a aprobación clínica.

`pediatric_bolus_calculator.py` calculaba 25 de sus 26 entradas solo con el peso, aunque 11 declaran una edad en su campo `indication`. Esas 11 exigen ahora las fechas de nacimiento y valoración, y solo calculan dentro del límite. Dosis, máximos, vías y registro JSON sin cambios. La app no usa este motor.

Autorizado por el Dr. Juan Copado Ceballos el 23/12/2026 como PR en borrador: «si a los bolos pediátricos y a los módulos de imagen». Esa respuesta no acepta los límites ni autoriza la fusión.

| ID | Entradas | Límite exigido | Texto de la entrada | Respuesta |
|---|---|---|---|---|
| PED-BOL-01 | `acute-asthma-magnesium` | Desde 2 años | «>=2 y» | Pendiente |
| PED-BOL-01 | `asthma-discharge-salbutamol-pmdi` | Hasta 5 años (menos de 6) | «<=5 y» | Pendiente |
| PED-BOL-01 | `gastroenteritis-ors-rehydration` | Menos de 5 años | «under 5» | Pendiente |
| PED-BOL-01 | `asthma-prednisolone-lt2` | Menos de 2 años | «age <2 years» | Pendiente |
| PED-BOL-01 | `asthma-prednisolone-2to5` | 2 a 5 años (menos de 6) | «age 2-5 years» | Pendiente |
| PED-BOL-01 | `asthma-prednisolone-6to11` | 6 a 11 años (menos de 12) | «age 6-11 years» | Pendiente |
| PED-BOL-01 | `urticaria-cetirizine-6to11mo` | 6 a 11 meses (menos de 12) | «age 6-11 months» | Pendiente |
| PED-BOL-01 | `gastroenteritis-ondansetron-single-dose` | Desde 6 meses | «age >=6 months» | Pendiente |
| PED-BOL-02 | `pain-paracetamol-po` | Más de 1 mes | «child >1 month» | Pendiente |
| PED-BOL-02 | `pain-ibuprofen-po` | Más de 3 meses | «child >3 months» | Pendiente |
| PED-BOL-03 | `pain-fentanyl-intranasal` | Desde 1 año y desde 10 kg | «age >=1 y / weight >=10 kg» | Pendiente |

- **Hecho:** los límites son los que ya constan en `pediatric-bolus-medications.json`. Las guías que cita (GINA 2026, RCH, NHSGGC y NICE CG84) no se han vuelto a leer para este cambio.
- **Interpretación:** «5 años» y «11 meses» incluyen el año o el mes completo, como en PED-ABX-02. «Más de 1 mes» y «más de 3 meses» excluyen el día en que se cumplen. Se cuentan meses de calendario.
- **Interpretación en fentanilo:** la barra de «age >=1 y / weight >=10 kg» se lee como «y», la opción más restrictiva.
- **Sin edad mínima declarada:** salbutamol, rehidratación oral y prednisolona en menores de 2 años. No se añade ninguna.
- **Sin edad máxima declarada:** magnesio, paracetamol, ibuprofeno, fentanilo y ondansetrón. No se añade ninguna.
- **Calculan solo con el peso porque su entrada no declara edad (14):** adrenalina en anafilaxia, glucosa al 10 % en hipoglucemia, insulina y glucosa en parada por hiperpotasemia, potasio, magnesio en hipomagnesemia, ipratropio, ketamina, rocuronio, succinilcolina, las dos de naloxona, dexametasona en laringitis grave y dexametasona en asma.
- **No calcula nada:** `urticaria-cetirizine-age-bands` guarda texto por edades y sigue rechazándose.
- **Sin evaluar:** contraindicaciones y precauciones de cada entrada, función renal, dosis previas y límite diario.

## Diferencias con el registro ambulatorio, sin resolver

| Fármaco | Bolos | Ambulatorio |
|---|---|---|
| Paracetamol | Más de 1 mes | Desde 3 meses |
| Prednisolona, menores de 2 años | Sin mínimo | Desde 1 mes |
| Dexametasona en asma | Sin edad | 1 a 11 años |
| Dexametasona en laringitis | Grave, 0,6 mg/kg, sin edad | Leve o moderada, 0,15 mg/kg, desde 6 meses |
