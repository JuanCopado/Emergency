# Levosimendán: valorar la respuesta y bajar o suspender la perfusión · 24/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 24/12/2026, 16:47 (Bogotá): añadir al canon y a la app la regla del apartado 4.2 de la ficha técnica (Simdax, AEMPS 64154, SHA-256 `efc8a382bcc6…`). La carencia la señaló la auditoría de la PR #371.

| Ficha técnica, 4.2 | Texto añadido |
| --- | --- |
| Evaluar la respuesta a la dosis de carga o a los 30–60 minutos del ajuste de dosis, y según indicación clínica | «assess the response with the loading dose or within 30–60 minutes of a dose adjustment, and as clinically indicated» |
| Si la respuesta es excesiva (hipotensión, taquicardia), bajar a 0,05 µg/kg/min o suspender | «if the response is excessive (hypotension, tachycardia), lower the infusion rate to 0.05 micrograms/kg/min or stop the infusion» |

No cambian dosis, intervalo, preparación ni cálculos: 0,05 µg/kg/min ya era el límite inferior del intervalo. En la app es una precaución más, en 14 idiomas, como borrador sin revisión médica. No se añade la subida a 0,2 µg/kg/min del mismo apartado, porque no se pidió.

Auditoría independiente, Gemini Hydrogen High, 24/12/2026, 17:02 (Bogotá), sobre `2c09e369`: **FAVORABLE CON SALVEDADES**, solo menores por este cambio; 13 traducciones fieles y 5 de 5 errores de control detectados. Después solo se integra la PR #371 y se actualiza este registro.

Autorización del propietario, 24/12/2026, 17:07: fusionar en la rama de trabajo después de la #371, con la CI en verde.
