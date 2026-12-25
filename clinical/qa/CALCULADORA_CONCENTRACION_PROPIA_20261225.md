# Calculadora: la concentración personalizada no pasa de un fármaco a otro · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 25/12/2026, 13:00 (Bogotá).

- Defecto: al cambiar de fármaco se conservaban la cantidad y el volumen escritos para el anterior. Al elegir otra vez «Concentración personalizada», aparecían ya rellenos y la calculadora daba una velocidad con ellos.
- Cambio: al cambiar de fármaco se borran los dos campos. El peso del paciente se conserva, y también la cantidad y el volumen si solo se cambia de preparación.
- Prueba nueva: falla con el código anterior y pasa con este.
- No cambian dosis, fórmulas, unidades ni textos.

Auditoría independiente: su resultado se anota en la PR. Fusión: no autorizada.
