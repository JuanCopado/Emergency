# Milrinona · volumen de la dosis de carga en la app · 23/12/2026

ID: CALCULADORA-MILRINONA-CARGA-20261223 v1. Decisión del propietario: OP-01, «si» (23/12/2026, 21:54, Bogotá; #209, comentario 8018631813), confirmada a las 22:44. Rama apilada sobre la PR #326.
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Problema

La app calculaba el volumen de la carga con la concentración de la perfusión: 70 kg, 3500 µg = 17,5 mL a 200 µg/mL. La ficha da la carga desde el vial de 1 mg/mL (3,5 mL). Extraer 17,5 mL del vial serían 17,5 mg, cinco veces la dosis. El canon ya se corrigió (`vasoactive-inotrope-infusions`, línea de milrinona).

## Cambio

- La dosis no cambia: 50 µg/kg en 10 min, opcional. Tampoco la perfusión de mantenimiento.
- El volumen de carga se calcula con el vial de 1 mg/mL y no depende de la perfusión elegida ni de una concentración personalizada.
- Aviso visible en la calculadora y en la ficha del fármaco, con el texto del canon: sin diluir, o diluido hasta 10 o 20 mL; no extraer 17,5 mL del vial; la bolsa lista para usar no es para la carga.
- Dos textos nuevos en los 14 idiomas, como borrador sin revisión médica.
- Los dos ejemplos de cálculo de milrinona se escriben sin separador de millares (3500, 1575), según OP-06.
- Solo afecta a la milrinona. Los demás fármacos con carga siguen usando la concentración en pantalla.

## Comprobaciones

- Aritmética: 50 × 70 = 3500 µg = 3,5 mg; 3,5 mg / 1 mg/mL = 3,5 mL; 17,5 / 3,5 = 5.
- Suite completa de la app: 7709 pruebas superadas. Casos nuevos: volumen de 3,5 mL, concentración personalizada que no lo altera y levosimendán sin cambios.
- Pantalla a 390 px en español y árabe.

## Auditoría independiente

Gemini Hydrogen High, 24/12/2026, sobre `c86202b8`, solo por lectura: **FAVORABLE CON SALVEDADES**. Contenido igual al canon, aritmética correcta para 50, 70 y 100 kg, y dosis, perfusión, límites y alertas sin cambios. En las 26 traducciones nuevas no halló errores y detectó los cuatro de control. Salvedades: no ejecutó pruebas ni vio toda la app. El escritor comprobó después que «17,5 mL» solo queda dentro del aviso, y añadió la prueba de la ficha del fármaco.

## Pendiente

Fusionar después de #326 y con autorización del propietario. Sin revisión médica de las traducciones.
