# Emergency · PR191 · 03/12/2026 · revisión técnica v4
Simulación local en http://127.0.0.1:5190/insulin-uci. Sin modificación del paquete firmado.
Inicio IV y conversión de bolo requieren potasio. Umbral conservador del simulador >3,5 mmol/L. ADA 2026 https://doi.org/10.2337/dc26-S016 y consenso de crisis https://doi.org/10.2337/dci24-0032. En UCI general solo se convierte el ritmo prescrito. CAD, EHH y cuadro mixto usan contratos específicos.
Caso ficticio de 800 mg/dL en Edge. Bloqueo con K ausente y 3,5. Con 4 se solicita diagnóstico. Tras seleccionar EHH se abre insulin-hhs con glucemia y potasio transferidos. Sin validar una dosis clínica. 165 pruebas técnicas superadas y TypeScript correcto. Pendiente de validación clínica.
