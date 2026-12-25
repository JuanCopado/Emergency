# Textos de la calculadora de perfusiones sin separador de millares · 24/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Solo formato. **Ningún valor cambia.**

Continúa OP-06 (decisión del propietario del 23/12/2026; #209, comentario 8018631813) en los textos que la app muestra en la calculadora de perfusiones. La milrinona ya se había cambiado antes (`05d4cf2`).

## Qué cambia

| Archivo | Qué | Cuánto |
|---|---|---|
| `app/src/data/drugs.json` | Texto inglés de origen: `21,000 micrograms/h` → `21000 micrograms/h` | 14 cadenas, 21 cifras |
| `app/src/i18n/infusionReferences.json` | Las mismas 14 cadenas, que son la clave de cada traducción | 14 claves |
| `app/src/i18n/infusionReferences.json` | Español y portugués: `21 000 µg/h` → `21000 µg/h` | 16 valores, 30 cifras |
| `app/src/i18n/infusionTexts/*.json` (11 idiomas) | Solo la clave inglesa. Sus valores ya estaban sin separador | 14 claves por archivo |

Cifras afectadas: 1000, 1200, 1250, 1600, 2500, 4200, 5000, 10000, 10500, 21000 y 84000. Son concentraciones y pasos de los ejemplos de cálculo de siete fármacos: dopamina (2 cadenas), dobutamina (4), fenilefrina (1), angiotensina II (3), fentanilo (1), propofol (2) y ketamina (1). La lista sale de comparar `drugs.json` con su versión anterior; la primera versión de esta acta citaba fármacos que no cambian, y lo señaló la auditoría independiente.

## Por qué también el español y el portugués

Usaban un espacio normal (`21 000`). No se confunde con un decimal, pero la cifra puede partirse entre dos líneas en pantalla. Los otros 11 idiomas ya la escribían junta. **Supuesto tomado sin consultar:** se unifican los 14 idiomas sin separador de ningún tipo.

## Qué no cambia

- Ningún decimal (`13.1`, `0,005`), ninguna cifra sin separador, ninguna unidad ni palabra.
- Ningún número de `drugs.json` que no sea texto (dosis, concentraciones y límites de la calculadora).
- Los valores de los 11 idiomas de `infusionTexts`.
- El canon (`clinical/modules/*.md`), que sigue pendiente.

## Comprobación

- **Guion independiente del que aplica el cambio:** compara cada archivo con su versión anterior, cadena a cadena. Cada cadena cambiada es la anterior sin las comas (o sin los espacios) de los grupos de millares, con los mismos dígitos en el mismo orden. El resto de cada archivo es idéntico, con el mismo orden de claves.
- **Prueba de la app reforzada** (`app/src/test/infusion-coverage.test.ts`): ningún texto de ningún idioma, inglés incluido, escribe millares con punto, coma ni espacio. Antes solo miraba las traducciones y solo punto y coma. Dos mutaciones (un espacio en español, una coma en inglés): detectadas.
- La prueba que exige a cada traducción los mismos números, unidades y orden que el inglés sigue pasando en los 13 idiomas.

Es prueba técnica. No es validación clínica.
