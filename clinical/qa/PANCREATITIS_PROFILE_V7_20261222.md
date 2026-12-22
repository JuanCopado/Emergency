# Perfil de pancreatitis y colangitis, versión v7 · 22/12/2026

ID: PANCREATITIS-PROFILE-V7-20261222 v2 · Perfil: `tx-acute-pancreatitis-and-cholangitis-adult` · Deriva de v6 (SHA-256 `dba35876…`), que se conserva byte a byte.
Petición literal del propietario, 22/12/2026: «ficha nacional de ciprofloxacino IV.» Respuesta literal a NEC-09 y NEC-10, 22/12/2026: «Si». No activada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Resultado

La ficha nacional de ciprofloxacino IV está comprobada en España, Portugal y Estados Unidos. Las tres incluyen la infección intraabdominal y son compatibles con la pauta de NEC-04: 400 mg IV cada 12 h + metronidazol.

| | España | Portugal | Estados Unidos |
| --- | --- | --- | --- |
| Producto con 400 mg/200 mL | Kabi (CIMA 68095, 03/2025), Altan (67554, 12/2025), Normon (62646, 09/2026); los tres comercializados | Quinox (Infomed 29430, §10 en blanco), comercializado. Hikma (35373, 05/2026) y Basi (707224, §8 y §10 en blanco): solo frascos de 200 mg | Hospira (11/2025) y Sagent (08/2026), ANDA078252 |
| Dosis intraabdominal | 400 mg cada 12 h a cada 8 h, 5–14 días | Igual | 400 mg cada 12 h, con metronidazol, 7–14 días |
| Perfusión de 400 mg | 60 min | 60 min (Quinox y Basi); Hikma: 30 min por frasco de 200 mg | 60 min |
| Función renal | ClCr 30–60: 200–400 mg cada 12 h; < 30 o diálisis: cada 24 h | Igual | ClCr 5–29: 200–400 mg cada 18–24 h; > 30: habitual |
| Contraindicado | Tizanidina; hipersensibilidad a quinolonas | Igual | Igual |
| Miastenia gravis | Precaución | Precaución | Evitar (recuadro de advertencia) |

## Decisiones aceptadas: SÍ a las dos

| ID | Propuesta | Fuente |
| --- | --- | --- |
| NEC-09 | Desbloquear la opción C: ciprofloxacino 400 mg IV en 60 min cada 12 h + metronidazol 500 mg IV cada 8 h. Bloqueada con tizanidina o hipersensibilidad a quinolonas; evitar en miastenia gravis; ajuste renal según el país | Fichas de la tabla, §4.2–4.5 |
| NEC-10 | En shock séptico, o con sospecha o cultivo de grampositivos, la opción C no basta: decidir de inmediato con Enfermedades Infecciosas qué cobertura añadir | Fichas ES y PT §4.4: no idóneo en monoterapia en infecciones graves o por grampositivos o anaerobios; no recomendado en estreptococos. CIMA 62224: metronidazol, activo en anaerobios |

## Otros cambios incluidos

- El bloqueo con tizanidina y el aviso en miastenia gravis valen para todo el perfil. Usan identificadores que ya existían en el repositorio.
- Productos de los tres países, tres casos de prueba y una entrada previa sobre tizanidina, quinolonas y miastenia.
- Sin cambios: dosis, productos y alertas previas. Una prueba lo comprueba frente a v6.

## Alcance de la respuesta

- Cubre NEC-09 y NEC-10. NEC-04 deja de estar bloqueada por falta de ficha, con las condiciones de NEC-09 y el aviso de NEC-10.
- No autoriza la activación, la liberación clínica ni la fusión de la PR.

## Límites

- **No verificado:** fármaco y dosis para cubrir grampositivos con la opción C.
- **No verificado:** envase disponible en cada hospital portugués y disponibilidad en Estados Unidos.
- Las fichas de España y Portugal advierten de datos limitados en infección intraabdominal posquirúrgica. Ninguna menciona la necrosis pancreática infectada: la indicación viene de la guía noruega.
- La pancreatitis figura entre las reacciones adversas del ciprofloxacino en las tres fichas españolas.
- La AEMPS mantiene restricciones de uso de las fluoroquinolonas (MUH(FV) 07/2023). Aquí se reservan para la alergia grave a betalactámicos.
- **Inferencias:** 200 mL/h (200 mL en 60 min); sodio por 200 mL de Kabi y Normon, calculado del contenido por 100 mL; consulta a Enfermedades Infecciosas como forma de aplicar §4.4.

## Fuentes

- CIMA: [68095](https://cima.aemps.es/cima/pdfs/ft/68095/FT_68095.pdf), [67554](https://cima.aemps.es/cima/pdfs/ft/67554/FT_67554.pdf), [62646](https://cima.aemps.es/cima/pdfs/ft/62646/FT_62646.pdf), [62224](https://cima.aemps.es/cima/pdfs/ft/62224/FT_62224.pdf)
- Infomed: [buscador oficial](https://extranet.infarmed.pt/INFOMED-fo/), id 29430, 35373 y 707224
- DailyMed: [Hospira](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cbbbf939-3219-4515-a48e-ca264daa4d07), [Sagent](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f406e796-17d9-4465-b8a7-00d966a4ba74); texto leído en openFDA
- SHA-256 de los PDF leídos: 68095 `2833a79b…`, 67554 `c70e066a…`, 62646 `bcd565c5…`, Quinox `ed2dec0a…`, Hikma `6fdd7b04…`, Basi `7b928a79…`
