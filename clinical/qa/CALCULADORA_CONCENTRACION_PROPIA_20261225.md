# Calculadora: los datos escritos a mano no pasan de un fármaco a otro · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisiones del propietario, 25/12/2026: 13:00 (Bogotá), concentración personalizada; 13:51, dosis de carga a medio escribir.

- Defecto: al cambiar de fármaco se conservaban la cantidad y el volumen escritos para el anterior. Al elegir otra vez «Concentración personalizada», aparecían ya rellenos y la calculadora daba una velocidad con ellos.
- Cambio: al cambiar de fármaco se borran los dos campos. El peso del paciente se conserva, y también la cantidad y el volumen si solo se cambia de preparación.
- Segundo defecto: en «Comprobar una dosis de carga», la parte entera de un decimal a medio escribir pasaba al fármaco siguiente si ambos comparten unidad de carga: levosimendán y milrinona, midazolam y ketamina. No cambiaba la velocidad calculada; podía falsear esa comprobación. Ahora el campo se crea de nuevo con cada fármaco, como ya hacían los de dosis, velocidad y titulación.
- Pruebas nuevas: las de ambos defectos fallan con el código anterior y pasan con este.
- No cambian dosis, fórmulas, unidades ni textos.

Auditoría independiente: su resultado se anota en la PR. Fusión: autorizada por el propietario el 25/12/2026, 13:51 (Bogotá), después de la #395, si la auditoría no deja salvedades mayores causadas por el cambio y la CI acaba en verde.
