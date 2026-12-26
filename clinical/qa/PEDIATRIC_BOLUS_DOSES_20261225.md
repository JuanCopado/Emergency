# Cuatro correcciones de dosis en los bolos pediátricos

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Un bloqueo superado no equivale a aprobación clínica.

Encargo del Dr. Juan Copado Ceballos, 25/12/2026: «sí, prepara las cuatro correcciones de dosis en un PR en borrador». Continúa `PEDIATRIC_BOLUS_WEIGHT_ONLY_20261225.md`. La app no usa este motor.

**Decisión, PED-BOL-09 a 12:** el propietario respondió «1 si 2 si» el 25/12/2026 en la sesión de trabajo. La pregunta 1, sobre la versión `38e1ffc2` del PR #406, era:

> ¿Aceptas las cuatro dosis propuestas, PED-BOL-09 (succinilcolina), 10 (rocuronio), 11 (ketamina) y 12 (magnesio), para el PR 406, que seguiría en borrador y sin fusionar? (SÍ/NO)

La pregunta 2 trataba del límite de tiempo de la CI. La aceptación no cambia el estado clínico ni autoriza la fusión o el uso asistencial.

## Dosis aceptadas

| ID | Entrada | Antes | Ahora |
|---|---|---|---|
| PED-BOL-09 | Succinilcolina IV | 1–2 mg/kg de 1 a 11 años; sin dosis en el resto | **1 a 11 meses: 2 mg/kg.** 1 a 11 años: 1–2 mg/kg, igual. **12 a 17 años: 1 mg/kg** |
| PED-BOL-10 | Rocuronio IV | 1–2 mg/kg | **1,2–1,6 mg/kg** |
| PED-BOL-11 | Ketamina IV, inducción | 1–2 mg/kg | **0,5–2 mg/kg** |
| PED-BOL-12 | Sulfato de magnesio IV, hipomagnesemia | 30–50 mg/kg, sin máximo | 30–50 mg/kg, **máximo 2 g**, en 2–4 h; más rápido solo con síntomas graves y nunca a más de 10 mg/kg/min |

Ejemplos: succinilcolina a 8 kg y 6 meses, 16 mg; a 50 kg y 14 años, 50 mg. A 20 kg, rocuronio 24–32 mg (antes 20–40) y ketamina 10–40 mg (antes 20–40). Magnesio a 41 kg, 1230–2000 mg; a 70 kg, 2000 mg (antes 2100–3500).

Las cuatro muestran además sus precauciones junto a la dosis.

## En qué se apoya cada una

- **PED-BOL-09.** AEMPS 84088: 2 mg/kg antes del año, 1–2 mg/kg de 1 a 12 años y 1 mg/kg después de los 12. FDA (Quelicin): 2 mg/kg en lactantes y niños pequeños, 1 mg/kg en mayores y adolescentes. INFARMED (Aguettant): por encima de los 12 años, como el adulto, 1 mg/kg; **esa jeringa precargada no debe usarse antes de los 12 años**, porque su graduación no permite medir la dosis. **Interpretación:** a los 12 años justos se da 1 mg/kg, que cumple las dos bandas de la AEMPS.
- **PED-BOL-10.** RCH, vía aérea urgente: 1,2–1,6 mg/kg, el rango que ya eligió `pediatric-airway-rsi`. **Es uso fuera de ficha:** AEMPS 70315, INFARMED (Aguettant) y FDA no recomiendan rocuronio en la secuencia rápida pediátrica.
- **PED-BOL-11.** RCH, vía aérea urgente: 0,5–2 mg/kg, y pide reducir mucho la dosis en el niño inestable. Las fichas de AEMPS 47034 e INFARMED (Hikma) empiezan en 1 mg/kg para anestesia: la parte de 0,5 a 1 mg/kg sale solo de RCH.
- **PED-BOL-12.** Rango: ERC 2025. Máximo de 2 g por dosis: AEMPS 78350 y 23622, en hipomagnesemia pediátrica, con 25–50 mg/kg. RCH pone 8 mmol, unos 1970 mg, en 2–4 h y antes si los síntomas son graves. Velocidad máxima: AEMPS 89749 e INFARMED (Basi).

## Lo que se expuso antes de decidir

- **Cita sustituida:** la succinilcolina, el rocuronio y la ketamina citaban un protocolo de Malasia que nadie pudo comprobar aquí. Ahora citan las fuentes de arriba.
- **Ketamina, velocidad:** las fichas piden ponerla en 60 segundos porque más rápido puede deprimir la respiración. RCH no da velocidad en intubación urgente. No se ha añadido.
- **Magnesio y función renal:** las fichas lo contraindican en insuficiencia renal grave y piden reducir la dosis en la menos grave, pero no coinciden en cuánto: la AEMPS 78350 resta un 25–50 % e INFARMED (Basi) deja la dosis en un 25–50 %. La calculadora no pregunta la función renal; solo avisa. AEMPS 78350 y 23622 lo contraindican también en insuficiencia hepática o cardiaca, taquicardia, lesión miocárdica, infarto y uso de derivados de la quinidina; las otras dos no.
- **Sin máximo impreso** para succinilcolina IV, rocuronio y ketamina en las fuentes leídas. No se ha inventado ninguno. En obesidad, la AEMPS e INFARMED piden ajustar el rocuronio al peso ideal o magro.
- El rocuronio y la ketamina siguen sin exigir la edad (PED-BOL-08). El rocuronio dura más en lactantes.
- El motor no comprueba contraindicaciones. En succinilcolina avisa de la parada por hiperpotasemia en miopatía no diagnosticada, aviso destacado de la FDA.

## Fuentes

Leídas el 25/12/2026 en la web oficial, solo los apartados citados; SHA-256 del archivo descargado.

- RCH, *Emergency airway management*, marzo de 2021, `9557c4cad4502e5bf64b5ff331d788b154b7c57de2cbae0cc0e4ff1d4d6a8434`; *Hypomagnesaemia*, noviembre de 2021, `a76a760e17b34baa2f8de4d9243e91882e79dcd497e10554bd27d0ab5475ac8d`. **La de vía aérea tiene más de cinco años.**
- INFARMED, RCM: Suxametónio Aguettant, 02/08/2019, `240c5b0654a868a208726a569ef31b6caa2e37fe9f0a77c5ab23b7b901a3a03d`; Brometo de Rocurónio Aguettant, 30/03/2026, `c09901aa52af933b739775c1666dd255509b012237dee76874878c813dbb65b0`; Cetamina Hikma, 18/02/2022, `d1db62c46d6aae74f3cee435e61030c43894e1ae2ad17b27b72e961db772e7ed`; Sulfato de Magnésio Basi, 28/11/2024, `d5dc934b90b9c89279d5f6b3f26545370e17fd76bb5a85bba30de0ff73c3abfd`.
- AEMPS, magnesio: 78350 `1b854449eb3636eb381294f1404b2d1048dc360594efd2851da41f03796554e7`; 23622 `01e632e319fba7a1965a4fe129b05d7137d657752dd4f94d51091b227bac7235`; 89749 `22487336c0803df4df52e6bb96091e5d7ec258bf771c3dad87b262b0c74c2da5`.
- AEMPS 84088, 70315 y 47034 y FDA: las del acta anterior, con sus huellas.
- ERC 2025: por la línea ya incorporada al canon (3J-EM17), no releída hoy.

Sin auditoría independiente ni revisión médica.
