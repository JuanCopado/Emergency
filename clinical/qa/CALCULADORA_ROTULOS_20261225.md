# Calculadora de perfusiones: rótulos en los diez idiomas en borrador · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 25/12/2026, 11:36 (Bogotá): preparar los rótulos de la calculadora que seguían en inglés en francés, alemán, italiano, ruso, japonés, coreano, hindi, turco, indonesio y árabe.

- 81 textos por idioma: rótulos, ayudas, pasos del cálculo, tabla de titulación, los 17 nombres de fármaco y las dos categorías. Son traducciones automáticas sin revisión médica; el aviso de borrador sigue visible.
- Los nombres de fármaco y las categorías se ven también en el buscador, la lista y las fichas.
- Árabe: las flechas de «dosis → mL/h» y «mL/h → dosis» siguen el sentido de lectura, y cada cifra queda junto a su unidad. Sin ese ajuste, los dos botones se leían igual o al revés.
- Español, portugués, inglés y chino no cambian. No cambian dosis, cálculos, unidades, canon ni textos clínicos.
- Una prueba comprueba que ninguna clave de la calculadora recurre al inglés en esos diez idiomas, con peso y sin él, en cálculo inverso, con concentración propia y con dosis fija.

Primera auditoría, Gemini Hydrogen High, 25/12/2026, 11:51 y 11:53 (Bogotá), sobre `b0522e8b`: favorable con salvedades; 10 de 10 errores de control detectados y las otras 800 traducciones, sin errores de sentido. Se corrigen aquí la mayor (pruebas que no cubrían todos los estados) y los términos equívocos o poco naturales con efecto en la lectura. Segunda auditoría, 12:01, sobre `32f2934e`: favorable con salvedades; 4 de 4 errores de control detectados y las otras 28 traducciones, fieles. Pedía que la prueba incluyera las alertas de plausibilidad; se añaden. Quedan sin comprobar en pantalla los mensajes de error y de alerta, que ya estaban traducidos y tienen su propia prueba de textos; y el sufijo «UCI» del midazolam, igual en todos los idiomas. Fusión: no autorizada.
