# Levosimendán · la app se alinea con el canon · 24/12/2026

ID: CALCULADORA-LEVOSIMENDAN-20261224 v1. Decisión del propietario: OP-02, «si» (23/12/2026, 21:54, Bogotá; #209, comentario 8018631813), confirmada el 24/12/2026 a las 13:11. Solo frases de la ficha técnica (OP-08a): no se añade texto nuevo de ESC.
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Cambio

| Tema | Antes | Ahora |
| --- | --- | --- |
| Contraindicaciones (4.3) | Faltaban dos | Se añaden obstrucción mecánica significativa del llenado o vaciado ventricular y antecedente de torsades de pointes |
| Omitir la carga | Se atribuía a la ficha | La ficha da 6 µg/kg con inotrópicos o vasodilatadores IV (4.2) y una pauta más prudente con presión basal baja (4.4). Se dice que omitirla no es recomendación de la ficha |
| Vigilancia | 3 días, o 5 | Se mantiene, con sus condiciones (4.2), y se añaden los 4–5 días de monitorización no invasiva del 4.4, con las suyas |

No cambian dosis, intervalos, preparación, ejemplos ni cálculos. El aviso de ESC 2026 sobre el bolo queda igual. Cuatro textos en los 14 idiomas, como borrador sin revisión médica.

## Comprobaciones

- El contenido procede de la línea de levosimendán de `vasoactive-inotrope-infusions`, leída en imagen contra la ficha (Simdax, AEMPS/CIMA 64154, `efc8a382bcc6`).
- Prueba nueva de paridad entre canon y app: `levosimendan-canon.test.ts`.

## Auditoría independiente

Gemini Hydrogen High, 24/12/2026, sobre `32c11238`, solo por lectura y con el texto de los apartados 4.2 a 4.4 de la ficha: **FAVORABLE CON SALVEDADES**. Los cuatro textos son fieles a la ficha y al canon, sin cambios de dosis ni texto nuevo de ESC, y las 52 traducciones son correctas; detectó los seis errores de control. Salvedades: la ficha contraindica además la hipersensibilidad, que ni el canon ni la app recogen, y la prueba de paridad era incompleta (ampliada después).

## Pendiente

- Decisión del propietario sobre lo que la ficha dice y no recogen ni el canon ni la app: hipersensibilidad (4.3); corregir antes la hipovolemia grave y la hipopotasemia; precaución con isquemia coronaria, QT largo y arritmias; no estudiado en shock cardiogénico (4.4).
- Autorización para fusionar.
