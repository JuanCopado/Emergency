# Traducciones de `pancreatitis` · 22/12/2026

ID: PANCREATITIS-TRADUCCIONES-20261222 v1 · Base: `31605d47` · Petición literal del propietario: «Traducir PA-01 a PA-10 a los demás idiomas».
Estado: **borrador automático sin revisión médica** en los 13 idiomas. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Alcance

- Archivo: `app/src/clinical-guides/clinicalTranslations/pancreatitis.json`. Original: sección `pancreatitis` de `clinical/modules/trauma-surgical.md`, en inglés, sin cambios.
- La app solo admite guías traducidas por completo. Por eso se traducen los 15 bloques: las cinco líneas previas y PA-01 a PA-10.
- Idiomas: es, pt (Portugal), zh, fr, de, it, ru, ja, ko, hi, tr, id, ar.
- La app muestra el aviso de borrador sin revisión médica. Si el original o una cifra cambian, el borrador se bloquea.

## Decisiones de redacción que debe conocer quien revise

| Línea | Original | Traducción | Motivo |
| --- | --- | --- | --- |
| Cuarta línea previa | «Avoid routine prophylactic antibiotics or treatment of sterile necrosis» | «…y el tratamiento **antibiótico** de la necrosis estéril» | La frase admite leer que la necrosis estéril no se trata. PA-06, ya aceptada, aclara que se refiere a antibióticos |
| PA-02 | «rate strong / high» | «grado de la velocidad: fuerte / alta» | Podía leerse como «velocidad alta» |
| PA-03 | «BUN» | Nitrógeno ureico, con la sigla BUN | No es urea: las cifras no son intercambiables |
| PA-06 | «do not start antibiotics» | «no justifica iniciar antibióticos» o equivalente | Redacción natural con el mismo sentido |

En árabe se añade una marca de dirección invisible (U+200E) antes de cada valor, para que `>14 mg/dL` y `24-48` no se vean invertidos.

## Defecto corregido en la app

En árabe, una línea que empezaba por letras latinas (`PA-01`, `ESGE`) se ordenaba de izquierda a derecha y desordenaba las frases. Afectaba también a borradores de `upper-gi-bleeding`, `cns-infection`, `potassium-emergencies`, `cardiac-tamponade-pericardial-emergency` y `pediatric-cardiac-arrest`. Corregido en `ActiveLanguageTreatment.tsx`; sus textos no cambian.

## Comprobaciones

| Comprobación | Resultado |
| --- | --- |
| Cifras, unidades, operadores y rangos por bloque frente al original | 13 de 13 idiomas |
| Mismo orden de las cifras que en el original (detecta valores intercambiados) | 195 de 195 bloques |
| Texto de seguridad de PA-04 (salino, no Ringer lactato), PA-05 (ayuno 48 h), PA-06 (biomarcadores solos) y PA-10 (no es regla de alta) | 13 de 13 idiomas |
| Vista en navegador: 15 líneas, sin desbordamiento, aviso de borrador | 13 de 13 idiomas |
| Árabe: valores con operador o rango en orden visual correcto; líneas de derecha a izquierda | Correcto; medido en navegador |

## Límites

- Un solo lector, el mismo que tradujo. No hay segunda lectura ni revisión por hablante nativo.
- Las pruebas no acreditan equivalencia clínica. Cada idioma necesita revisión médica antes de marcarse como revisado.
- No se ha comprobado la impresión ni la exportación de esta guía por idioma.
