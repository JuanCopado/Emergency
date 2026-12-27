# Crisis suprarrenal y urgencias hematooncológicas pediátricas · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `pediatric-adrenal-crisis` y `pediatric-hematology-oncology-emergencies`. Decisiones de alcance 3Q-D1 a D9 (25/12/2026, #209/8070696834) y aprobación del texto exacto (25/12/2026, 11:42, Bogotá, #209/8071401256). **+14 líneas; ninguna línea ni dosis anterior cambia.** Los textos se insertaron literalmente desde el documento aprobado (SHA-256 `2636bfda0c7cc2b8e30daecb233b99c7d44fe802c4e06f42ee95f6a7bc149cfe`). Cinco se corrigieron después de la auditoría independiente, con otra aprobación del propietario (ver «Auditoría»).

## Qué se añade

| Línea | Contenido | Por qué |
|---|---|---|
| 3Q-AD01, AD02 | BSPED 2023 junto a RCH, sin elegirla: hidrocortisona por edad y por peso, glucosa y líquidos | BSPED dobla a RCH a los 1-2 años (50 frente a 25 mg) y a los 6-12 (100 frente a 50 mg); el canon no lo mostraba |
| 3Q-AD03 | Tramos de RCH a los 2 años: 25 mg si se leen en años cumplidos, sin cubrir si se leen por cumpleaños. No ejecutable para esa edad hasta comprobar el original, sin retrasar la hidrocortisona | Los rótulos admiten dos lecturas |
| 3Q-AD04 | Aviso español: Actocortina 75 mg contiene 74,53 mg de hidrocortisona | Solo constaba en el módulo de adultos |
| 3Q-HO01, HO02 | Guía internacional de neutropenia febril 2023: inicio y suspensión | Solo se mostraba RCH; difieren en la amikacina |
| 3Q-HO03 a HO05 | BSH 2025 y alerta NatPSA/2025/005: lisis tumoral en niños | No había pauta pediátrica |
| 3Q-HO06 a HO08 | Guía francesa 2025: crisis de dolor, síndrome torácico agudo, transfusión, secuestro esplénico, ictus y priapismo | El secuestro esplénico no figuraba |
| 3Q-HO09 | McMaster 2026: hemorragia crítica en trombocitopenia inmune | El módulo ya declaraba este alcance, pero antes de esta línea no tenía contenido |
| 3Q-HO10 | Compresión medular maligna pediátrica: hueco declarado | No se localizó guía |

## No ejecutable, y declarado en el texto

- Tramo de 2 a 3 años de RCH; fármaco antifúngico, analgésicos, volumen de transfusión y alfa-adrenérgico, sin dosis impresa en las páginas leídas.
- Dosis renal de alopurinol, sin cifra impresa.
- «1.5 and 7.5 mg/mL» de rasburicasa: anómalo, como en 2W-HO40.
- McMaster, en niños: mantenimiento de aminocaproico. Los días de metilprednisolona y la dosis de plaquetas salen del resumen común a adultos y niños (p. 5559), no de las recomendaciones infantiles, y así consta.

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control | SHA-256 (inicio) |
|---|---|---|---|---|
| `3Q_A01_BSPED_2023.pdf` | 3-6 | 20 de 20 | 6 de 6 | `87131d2d` |
| `3Q_H02_IPFNG_2023.pdf` | 4, 5, 8, 10 | 15 de 15 | 6 de 6 | `dee0683e` |
| `2W_W02_BSH_TLS_2025.pdf` | 2, 4-8 | 23 de 23, con la alerta | 6 de 6 | `d037b76c` |
| `3Q_H05_NHS_ALERTA_RASBURICASA_2025.pdf` | 1, 2 | | | `4fdb97cd` |
| `3Q_H09_DREPANOCITOSIS_FRANCIA_2025.pdf` | 3-7, 11, 12 | 21 de 21 | 6 de 6 | `b521757e` |
| `3Q_H12_MCMASTER_PTI_2026.pdf` | 2, 9-12 | 14 de 14 | 6 de 6 | `6b2f094b` |
| Complementaria, 15 de esas páginas | | 26 de 26 | 6 de 6 | |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son cifras alteradas a propósito que debía copiar tal como estaban.

**Lectura única (Claude), a comprobar por el auditor:** ventana de 3 días antes a 7 después en la definición de lisis tumoral; grados de cada recomendación, salvo los preguntados; preferencia por el recambio automatizado en el ictus; aumento doloroso del bazo; hemólisis y coagulación intravascular con anti-D; indicaciones de los fármacos en la tabla 3 de BSH.

## Traducciones

Borradores automáticos de Claude, sin revisión médica, en los 13 idiomas distintos del inglés.

- **Las 14 líneas nuevas**, en los 13 idiomas.
- **Crisis suprarrenal:** además, sus nueve líneas anteriores en los 11 idiomas que no las tenían. Sin ellas, esos idiomas habrían mostrado traducida la dosis de BSPED y en inglés la de RCH, que es la elegida.
- **Hematooncología:** sus 20 líneas anteriores siguen sin traducción en ningún idioma. La app señala cada hueco. Varias cambiarán al llegar RCH 2026.

## Auditoría

OpenCode (DeepSeek V4.1 Flash), solo lectura, 25/12/2026, sobre `c65958de`. **Resultado: DESFAVORABLE hasta corregir**, con un hallazgo bloqueante. Detectó los 104 errores puestos a propósito en las copias de control. Dosis, máximos e intervalos coincidían con las fuentes, y las 29 líneas anteriores no habían cambiado. Correcciones aprobadas por el propietario el 25/12/2026 a las 15:31 (Bogotá):

| N.º | Línea | Corrección |
|---|---|---|
| C1, bloqueante | 3Q-HO02 | El antifúngico empírico exige neutropenia febril de 96 h o más que no responde a antibacterianos de amplio espectro; el texto decía «fiebre de 96 h o más» |
| C2 | 3Q-HO02 | Ampliar la cobertura si el niño se inestabiliza; las 48 h son del hemocultivo inicial |
| C3, C4 | 3Q-HO03 | El 25 % es aumento en ácido úrico, potasio y fosfato, y descenso en calcio; condición de edad de la creatinina; rasburicasa en riesgo intermedio |
| C5 | 3Q-HO08 | Ictus hemorrágico |
| C6, C7 | 3Q-HO09 | Días de metilprednisolona y dosis de plaquetas del resumen común; de qué es alternativa cada fármaco; advertencia del anti-D |
| C8 | 3Q-AD03 | Las dos lecturas de los tramos de RCH |
| C9 | Traducciones | Italiano (estrategia pre-emptive), chino (límites de edad) y coreano (nombre de hematología) |

Ninguna dosis cambia.

**Reauditoría** de las cinco líneas y de sus traducciones, mismo auditor, 25/12/2026, sobre `025535e5`: **FAVORABLE CON SALVEDADES, sin bloqueantes**. Detectó los 50 errores puestos a propósito. Dos hallazgos «mayores» se deben a que el encargo no avisó a cada parte de las líneas que cotejaba la otra. El tercero es una omisión anterior, sin corregir: en el priapismo, la guía francesa (R19.5) también indica transfundir si fracasan los tratamientos o a partir de 4 h.

## Pendiente

**26/12/2026:** los puntos 1, 2 y 3 se resuelven en la segunda tanda, `PEDIATRIA_3Q_RCH_20261226.md`.

1. Añadir a 3Q-HO08 la transfusión en el priapismo persistente (R19.5), si el propietario lo aprueba.
2. Originales de RCH: masa mediastínica (sin contenido todavía en el canon), drepanocitosis de septiembre de 2026 con su diagrama, crisis suprarrenal y neutropenia febril. Irán en otra PR.
3. Saturación en el síndrome torácico agudo: el canon conserva >96 % hasta leer el original de RCH.
4. Traducir las 20 líneas anteriores de hematooncología, después del punto 2.
5. Revisión médica de las traducciones.
6. Licencias: BSPED es CC BY-NC y McMaster, CC BY-NC-ND. Aquí se resumen; revisar antes de cualquier uso comercial.
7. `last_checked` no se toca: no es una renovación de evidencia. Vence el 24/01/2027.
