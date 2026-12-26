# Diazepam IV (Valium 5 mg/mL, CIMA 39943): excipientes por ampolla · 24/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Perfil `tx-alcohol-withdrawal-delirium-tremens-and-wernicke-adult` (lote 9): `v4_claude` → `v5_claude`. Cambio de contenido, no de formato. La `v4_claude` queda byte a byte.

## Decisión del propietario (médico) · R-26
24/12/2026, 10:51 de Bogotá.
- Pregunta: «El perfil dice 1656 mg de propilenglicol y 62,8 mg de alcohol bencílico por ampolla de 2 mL; la ficha CIMA 39943 da 828 mg y 31,4 mg. ¿Lo corrijo a las cifras de la ficha?»
- Respuesta literal: «2 si»

## Fuente
Ficha técnica CIMA 39943 (Valium 5 mg/ml solución inyectable; cada ampolla de 2 ml contiene 10 mg de diazepam), leída en HTML el 24/12/2026: <https://cima.aemps.es/cima/dochtml/ft/39943/FT_39943.html>

- §2: 31,4 mg de alcohol bencílico y 828 mg de propilenglicol.
- §4.4, «Advertencias sobre excipientes»: 31,4 mg de alcohol bencílico en cada ampolla de 2 ml, equivalente a 15,7 mg/1 ml; 828 mg de propilenglicol en cada ampolla de 2 ml, equivalente a 414 mg/1 ml.
- §4.4, subapartados «Propilenglicol» y «Alcohol bencílico»: la misma ficha imprime «828 mg de propilenglicol en cada ampolla equivalente a 828 mg/ml» y «31.4 mg de alcohol bencílico en cada ampolla, equivalente a 31.4 mg/ml».

**Incoherencia interna de la ficha:** el perfil tomó ese «por ml» y lo multiplicó por 2. La cantidad por ampolla es 828 mg y 31,4 mg en todos los pasajes. La cifra incoherente se cita literalmente, rotulada NO EJECUTABLE, sin corregir ni convertir.

## Cambios (antes → después)
| Pasaje | Antes | Después |
|---|---|---|
| Fuente `CIMA-39943-85969-DIAZEPAM`, `product` | **`31,4 mg/mL` alcohol bencílico y `828 mg/mL` propilenglicol** | **`31,4 mg` de alcohol bencílico y `828 mg` de propilenglicol por ampolla de `2 mL`** (§4.4: `15,7 mg/mL` y `414 mg/mL`; otro pasaje de la misma ficha imprime «31.4 mg/ml» y «828 mg/ml»: cita literal, incoherente, NO EJECUTABLE) |
| Régimen, ALERTA EXCIPIENTES | **`1656 mg` de propilenglicol** y `62,8 mg` alcohol bencílico | **`828 mg` de propilenglicol** y `31,4 mg` alcohol bencílico |
| `resolution` | aporta `828 mg/mL` de propilenglicol | aporta `828 mg` de propilenglicol por ampolla de `2 mL` (`414 mg/mL`) |
| Lista de productos, línea de Valium | `828 mg/mL` propilenglicol, `31,4 mg/mL` alcohol bencílico | `828 mg` propilenglicol y `31,4 mg` alcohol bencílico por ampolla de `2 mL` |

## Lo que no se cambia
- Dosis, vía, velocidad, frecuencia y resto del texto clínico: fuera de la decisión.
- Diazepam Basi (PT): el perfil ya da `31,4 mg` y `828 mg` por ampolla.
- `936 mg/mL` de propilenglicol: es de fenobarbital Labesfal, otro producto.
- Versiones `v2`, `v3` y `v4_claude`: histórico, byte a byte.
- Copias históricas en `clinical/references/closure-pack-20261130/` con la cifra antigua (la app no las consume):
  - `reusable_national_adapters_p1_batch9_v1.json` (`828 mg/mL PG`)
  - `MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json` (`828 mg/mL PG`)
  - `p1_batch9_new_clinical_alerts_v1.json` (`828 mg/mL`)
  - `UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json` (`828 mg/mL`)

## Segunda lectura · 24/12/2026
- **Extracción literal por guion** de la ficha oficial en HTML, sin transcripción a mano (SHA-256 del HTML: `a67ad8b5260e7b044a3d607b76920522bddb4370125fe46768ddc4a75d82da05`; revisión del texto: septiembre de 2025). Frases con cifra de estos dos excipientes: una en §2 (31,4 mg y 828 mg, tras «Cada ampolla de 2 ml contiene 10 mg de diazepam») y cuatro en §4.4 (31,4 mg en cada ampolla de 2 ml, 15,7 mg/1 ml; 828 mg en cada ampolla de 2 ml, 414 mg/1 ml; «equivalente a 828 mg/ml»; «equivalente a 31.4 mg/ml»).
- **Lectura independiente** de esas frases y de las líneas del perfil por Antigravity (`agy` 1.6.4, `gemini-4-hydrogen-high`, aislado y sin internet): la ficha se contradice en §4.4; los cuatro pasajes del perfil coinciden con la ficha; la cita incoherente está rotulada NO EJECUTABLE; `1656 mg` y `62,8 mg` solo quedan en el registro de la decisión. Dictamen: conforme con la ficha.
- **Auditoría del cambio** con la misma herramienta y copia de control: favorable, sin hallazgos; el control detectó los diez defectos puestos a propósito, incluidos los dos de este perfil.

## Límite
Leída en HTML, no en el PDF ni en imagen. El lector independiente es un modelo, no una persona. No es validación clínica: CLINICALLY_PENDING.
