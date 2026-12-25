# Levosimendán: resto de precauciones de la ficha técnica · 24/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 24/12/2026, 19:16 (Bogotá): añadir al canon y a la app, en una sola PR, los puntos de los apartados 4.2 y 4.4 de la ficha técnica (Simdax, AEMPS 64154, SHA-256 `efc8a382bcc6…`) que las auditorías anteriores señalaron como ausentes.

| Apartado | Texto añadido |
| --- | --- |
| 4.2 y 4.4 | «do not use in children or adolescents under 18 years» |
| 4.2 | «during treatment, monitor ECG, blood pressure, heart rate and urine output» |
| 4.2 | «the infusion rate may be raised to 0.2 micrograms/kg/min if the initial dose is tolerated and a greater hemodynamic effect is needed» |
| 4.4 | «no information is available on use in restrictive cardiomyopathy, hypertrophic cardiomyopathy, severe mitral valve insufficiency, myocardial rupture, cardiac tamponade or right ventricular infarction» |
| 4.4 | «hemoglobin and hematocrit may fall; use with special caution in patients with ischemic cardiovascular disease and concurrent anemia» |
| 4.4 | «each 5 mL vial contains 3925 mg of ethanol (about 98% v/v), which is harmful in alcohol addiction; take it into account in pregnancy, breastfeeding and high-risk groups such as patients with liver disease or epilepsy; it may alter the effect of other medicines, and the effects of the alcohol may be reduced because the infusion is usually given slowly over 24 hours» |

Dosis, intervalo, preparación, cálculos y plazos de vigilancia no cambian: 0,2 µg/kg/min ya era el límite superior del intervalo. La ficha cita también a los niños en la advertencia sobre el etanol; se omite porque el fármaco no se debe usar en menores de 18 años. En la app son seis precauciones más, en 14 idiomas, como borrador sin revisión médica.

No se añaden, porque no se pidieron: la experiencia limitada con administración repetida, con otros vasoactivos y en espera de trasplante; ni la vía periférica o central.

## Auditoría independiente

Gemini Hydrogen High, 24/12/2026, solo por lectura:

- 19:34 (Bogotá), sobre `f1deda77`: **FAVORABLE CON SALVEDADES**, solo menores por este cambio; 10 de 10 errores de control detectados y las otras 68 traducciones, fieles. Señaló que «its effects», en la frase del etanol, era ambiguo; se cambia por «the effects of the alcohol» en los 14 idiomas.
- 19:45, sobre `d251d4ba`, frase del etanol: **FAVORABLE CON SALVEDADES**; 13 traducciones fieles y 3 de 3 controles. La salvedad que clasifica como mayor (frase del canon cortada en «section 4.») era del extracto entregado al auditor: en el canon está completa.

Las 78 traducciones del repositorio coinciden con las que el auditor dio por fieles. Después solo cambia este registro.

Previo y sin decidir: experiencia limitada con administración repetida y con otros vasoactivos salvo digoxina (4.2 y 4.4), que clasifica como mayor. La pauta más conservadora con presión arterial basal baja ya figura en la app, en el texto de la dosis de carga.

Fusión: no autorizada.
