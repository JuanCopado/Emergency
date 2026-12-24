# Levosimendán · hipersensibilidad y precauciones del apartado 4.4 · 24/12/2026

ID: LEVOSIMENDAN-FICHA-44-20261224 v1. Decisión del propietario: «2 Si» (24/12/2026, 14:45, Bogotá) a añadir al canon y a la app cuatro puntos de la ficha técnica que faltaban.
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

Fuente: Simdax, AEMPS/CIMA 64154, revisión 9/2025, SHA-256 `efc8a382bcc62f80156e3d26c732fd80438e4259a37515754013bcbbf50e142d`, apartados 4.3 y 4.4, cotejados con el texto del PDF.

| Punto | Apartado | Dónde entra |
| --- | --- | --- |
| Contraindicado con hipersensibilidad al levosimendán o a los excipientes | 4.3 | Contraindicaciones |
| Corregir antes la hipovolemia grave y el potasio bajo; vigilar el potasio | 4.4 | Precauciones |
| Precaución y ECG estricto con isquemia coronaria en curso, QT largo o fármacos que lo prolongan; precaución con FA rápida o arritmias potencialmente mortales | 4.4 | Precauciones |
| No estudiado en shock cardiogénico | 4.4 | Precauciones |

El 4.4 pide además precaución con taquicardia, pero el 4.3 la contraindica. El canon lo explica; la app la muestra solo como contraindicación, que es lo más restrictivo.

No cambian dosis, preparación ni cálculos. En la app, cuatro textos en 14 idiomas, como borrador sin revisión médica.

## Auditoría independiente

Gemini Hydrogen High, 24/12/2026, sobre `ee4792f7`, solo por lectura y con el texto de la ficha: **FAVORABLE CON SALVEDADES**. Las adiciones son fieles, no cambia ninguna cifra y las 52 traducciones son correctas; detectó los siete errores de control. Salvedad principal: la misma línea del canon habla de la vía `cardiogenic-shock` y dice que el levosimendán no se ha estudiado en shock cardiogénico, sin conciliar ambas cosas.

## Conciliación con el shock cardiogénico

Primera frase (decisión del propietario, 24/12/2026, 16:39, Bogotá), en `b57a45f3`: «Any use in cardiogenic shock rests on guideline tables (ACC 2025, 2I-V044), not on the SmPC». Auditoría de Gemini Hydrogen High: **DESFAVORABLE**. La línea daba para la vía `cardiogenic-shock` 0,1 µg/kg/min y 24 h, que son de la ficha, y «guideline tables» daba más rango del debido a una sola tabla descriptiva y sin graduar. Se retira.

Texto actual (decisión del propietario, 24/12/2026, 16:47): la ficha no respalda el uso en shock cardiogénico; la tabla 2 de ACC 2025 (2I-V044) solo lo enumera, sin recomendarlo; los 0,1 µg/kg/min y las 24 h son del apartado 4.2 de la ficha. La pauta de la ficha queda en una oración separada de la vía `cardiogenic-shock`. Solo canon; ninguna cifra cambia.

Auditoría de ese texto en `e843b835`: favorable con salvedades, una mayor causada por el cambio (la vía `cardiogenic-shock` y el ejemplo de 70 kg no decían a qué uso corresponden). Se corrige: la línea dice que cualquier uso en esa vía queda fuera de la ficha, da la indicación junto a la pauta y rotula el ejemplo como aritmética de la ficha.

Auditoría en `420a9bb9`: favorable con salvedades, una mayor: faltaban la regla de menor dosis y duración y el efecto hipotensor.

Texto añadido (decisión del propietario, 24/12/2026, 17:07): ACC 2025 (p. 11) aconseja usar los vasoactivos a la menor dosis que mantenga la perfusión y durante el menor tiempo posible; su tabla 2 recoge descenso de la resistencia vascular y de la presión arterial con levosimendán; la ficha lo contraindica con hipotensión grave (4.3).

Auditoría del texto final, Gemini Hydrogen High, 24/12/2026, 17:11 (Bogotá), sobre `b52141b0`: **FAVORABLE CON SALVEDADES**, ninguna bloqueante ni mayor causada por el cambio. Menores: resumir todos los límites de 2I-V044 y la falta de evidencia de superioridad. Previa y sin tocar, clasificada como mayor: la línea no dice que los efectos hemodinámicos duran de 7 a 10 días (4.4); 2I-V054 sí recoge la semivida del metabolito. Después de la auditoría solo cambia este registro.

Autorización del propietario, 24/12/2026, 17:07: fusionar en la rama de trabajo con esta auditoría y la CI en verde.
