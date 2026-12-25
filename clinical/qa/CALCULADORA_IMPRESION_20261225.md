# Hoja de impresión de la calculadora y aviso en las pantallas sin hoja · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 25/12/2026, 15:21 (Bogotá): preparar una PR en borrador con las dos cosas. Fusión autorizada por el propietario el 25/12/2026, 16:42 (Bogotá), y hecha a las 16:43 (PR #408, `fe0bce89`).

- Defecto: al imprimir la calculadora (Ctrl+P) con levosimendán salían 7 páginas en blanco. También salían en blanco otras 12 pantallas comprobadas, como fármacos, scores, procedimientos o nota clínica.
- Hoja nueva, con el botón «Imprimir / PDF» o desde el menú del navegador: fármaco, preparación, peso, dosis, velocidad, pasos del cálculo, avisos de plausibilidad, contraindicaciones y todas las precauciones. Cada página repite el aviso de borrador, el fármaco y la fecha y hora de impresión.
- Las alertas de la pantalla se imprimen también cuando no hay velocidad, por ejemplo una dosis excesiva sin peso. La primera versión las omitía; lo detectó la auditoría independiente.
- La hoja no calcula nada: recibe las cifras que ya muestra la pantalla. Existe solo mientras se imprime.
- Si falta el peso o hay un dato ausente o no válido, no imprime velocidad ni dosis administrada: lo dice e indica el motivo.
- No lleva datos que identifiquen al paciente, y lo advierte.
- No incluye la dosis de carga ni la tabla de titulación, ni sus avisos. La calculadora abierta dentro de otra pantalla no ofrece imprimir.
- Resto de pantallas sin hoja propia: imprimen una sola página con «Esta pantalla no está preparada para imprimir. Si tiene su propio botón de imprimir o PDF, úselo.».
- Cinco textos nuevos de interfaz en 14 idiomas. Las traducciones son borradores automáticos sin revisión médica (`machine_draft_unreviewed`).
- No cambian dosis, fórmulas, unidades, límites ni textos clínicos.
- Pruebas: unitarias en `calculator-print.test.tsx` y PDF de un navegador real en `check-clinical-guide-print.mjs`. En local se revisaron a la vista los PDF en español y árabe.

Son pruebas técnicas; no equivalen a una aprobación médica.
