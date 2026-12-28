# Estado epiléptico del adulto y pediátrico · SE-01 a SE-14 · 28/12/2026

Quinto cuadro del orden `PLAN-INV-01`. Un solo lector (Claude Code). Registro y fichas técnicas de la AEMPS consultados el 28/12/2026 por la API de CIMA. Las guías se toman del canon, cotejado el 25 y el 26/12/2026; no se reabre ninguna.

## Decisión del propietario

Pregunta presentada el 28/12/2026: «¿Acepto SE-01 a SE-14 para aplicarlas en canon y app en la PR en borrador, sin fusionar ni activar nada?». Respuesta: «Si». No autoriza fusión, activación de perfiles ni uso asistencial.

## Estado previo comprobado

| Elemento | Hecho |
| --- | --- |
| Canon del adulto | `neurologic.md`: 18 viñetas y un bloque extenso de referencias IMP-12 2E marcadas «REFERENCE / NOT SELECTED». |
| Canon pediátrico | `special-populations.md`: 11 viñetas de la vía HSE 2025 y 13 entradas 3P-SE01 a 3P-SE13. |
| App, adulto | Plan con formulario y aviso de fenitoína; sin algoritmo secuenciado en tarjetas. |
| App, pediatría | `PediatricPriorities`: seis filas hasta el levetiracetam; sin fenitoína, fenobarbital, valproato, lacosamida, límite de 40 minutos ni exclusiones. |
| Producto | **Ninguna nota AEMPS/CIMA en ninguna de las dos secciones.** |

## Registro español verificado

| Fármaco | Registro | ¿Indicación de estado epiléptico? |
| --- | --- | --- |
| Lorazepam Macure 4 mg/mL | 88360 | **Sí, explícita, desde 1 mes** |
| Valium 5 mg/mL | 39943 | Sí (tratamiento agudo) |
| Stesolid 5 y 10 mg rectal | 58001, 58000 | Sí (convulsiones), **no por debajo de 10 kg** |
| Buccolam y Oroxelam bucal | 11709001-4, 85756-9 | Sí |
| Midazolam inyectable (seis registros) | 65796, 63936, 68898, 68903, 65318, 65314 | **No** |
| Fenitoína Rubio y Altan 50 mg/mL | 56245, 65372 | Sí (tónico-clónico) |
| Fosfenitoína | **sin registro** | — |
| Keppra IV y nueve genéricos | 100146033 y otros | **No** |
| Ácido valproico IV (tres registros) | 90007, 68033, 60352 | Parcial: carga rápida en emergencia |
| Vimpat IV y seis genéricos | 08470016 y otros | Carga de 200 mg, **no estudiada en el estado epiléptico** |
| Luminal 200 mg/mL | 3905 | Epilepsia, **sin carga** |

## Decisiones aplicadas

| Id | Qué se aplicó | Dónde |
| --- | --- | --- |
| SE-01 | Lorazepam inyectable español con su indicación desde 1 mes, velocidad máxima de 2 mg/min, dilución obligatoria para la vía IV y prohibición de mezclar en la misma jeringa | canon de ambas secciones, tarjeta 9 y panel pediátrico |
| SE-02 | Los 4 mg fijos del adulto junto a los 0,1 mg/kg hasta 4 mg del texto, ambos impresos, sin elegir ni promediar | canon del adulto, discrepancia `lorazepam-adult-dose` |
| SE-03 | El intervalo de 10-15 minutos de las fichas frente a los 5-10 de las guías, con el máximo común de 2 dosis y el aviso de que la ficha no retrasa la secuencia elegida | canon de ambas secciones, discrepancia `second-dose-interval` |
| SE-04 | Avisos de excipientes por debajo de 5 años y contraindicaciones por edad de lorazepam y diazepam | canon de ambas secciones, aviso `excipients` |
| SE-05 | Diazepam IV: 0,15-0,25 mg/kg, máximo de 3 mg/kg en 24 h sin tope por dosis, 0,5-1 mL/min y adsorción al PVC de al menos el 50 % | canon de ambas secciones, discrepancia `diazepam-ceiling` |
| SE-06 | Diazepam rectal español: no indicado por debajo de 10 kg ni del año, solo 5 y 10 mg fijos, con la vía bucal o IV como salida sin retrasar la benzodiacepina | canon pediátrico y panel |
| SE-07 | Ninguna presentación inyectable española de midazolam tiene indicación anticonvulsiva; la bucal sí, y es otra presentación | canon de ambas secciones, hueco `midazolam-injection-offlabel` |
| SE-08 | La fosfenitoína no figura en el registro español: su opción no es ejecutable en España, sin volverla intercambiable con la fenitoína | canon del adulto, hueco `no-fosphenytoin` |
| SE-09 | Fenitoína española: 18 mg/kg a ≤50 mg/min sin máximo impreso, 1-3 mg/kg/min en niños, 25 o 5-10 mg/min en debilitados, dilución solo en salino a 1-10 mg/mL y lavado antes y después | canon de ambas secciones, discrepancia `phenytoin-load` |
| SE-10 | Levetiracetam IV: estado epiléptico fuera de ficha; 100 mL como mínimo en 15 minutos y máximo de 1500 mg dos veces al día frente a los 60 mg/kg hasta 4500 mg | canon de ambas secciones, hueco `levetiracetam-offlabel` |
| SE-11 | Valproato 10 mg/kg con máximo de 25 mg/kg/día; lacosamida sin estudio de carga en el estado epiléptico; fenobarbital sin carga impresa | canon de ambas secciones |
| SE-12 | Guía secuenciada del adulto, siempre visible en español y portugués, nueve tarjetas, doce fuentes y sin formulario | `app/src/clinical-guides/AdultStatusEpilepticus.tsx`, `GuideReader.tsx` |
| SE-13 | Panel pediátrico completado: fenitoína y fenobarbital, alternativas de consultor, límite de 40 minutos, exclusiones y perfil español, en español, portugués y francés | `app/src/clinical-guides/PediatricPriorities.tsx` |
| SE-14 | Recuento de huecos de traducción de 13 a 16, declarados en su sitio en los trece idiomas con borrador | `app/src/clinical-guides/guideLanguage.test.tsx` |

## Discrepancias conservadas, sin elegir entre ellas

1. Lorazepam del adulto: 4 mg fijos (ficha) frente a 0,1 mg/kg hasta 4 mg (canon).
2. Intervalo de la segunda benzodiacepina: 5 min (HSE), 5-10 min (ERC, RCUK, NICE, ICS) y 10-15 min (fichas).
3. Tope por dosis de diazepam: 10 mg (canon) frente a 3 mg/kg/24 h sin tope por dosis (ficha).
4. Diazepam rectal en el lactante: banda HSE de 5 mg desde 1 mes frente a la no indicación por debajo de 10 kg.
5. Carga de fenitoína: 18 mg/kg (ficha), 20 mg/kg con máximo de 2 g (decisión del propietario) y 15-20 mg/kg con 2000 mg (ICS).
6. Levetiracetam: 60 mg/kg hasta 4500 mg en 10 min (ESETT), 40 mg/kg hasta 3 g en 5 min a 50 mg/mL (HSE) y 100 mL en 15 min con 3000 mg/día (ficha).
7. Valproato: 40 mg/kg hasta 3 g (ESETT) y 20 mg/kg (HSE) frente a 10 mg/kg y 25 mg/kg/día (ficha).
8. Fenobarbital: 20 mg/kg hasta 1 g (HSE, ERC, RCUK) frente a 50-100 mg/día en adultos y 3-5 mg/kg/día en niños (ficha).
9. Las dos discrepancias de ICS 2025 ya declaradas en el canon (máximo de lorazepam expresado como `0.1mg/kg` y fila conjunta de fenitoína/fosfenitoína en mg sin PE) siguen abiertas y esperando decisión del propietario.

## Comprobaciones

- `validate_modules.py`: 132 módulos resueltos.
- Derivados regenerados y huellas repinadas tras editar los módulos y `STATE.md`.
- `app/src/test/se-01-14.test.tsx`: 15 casos nuevos, uno por decisión y dos para SE-12.
- `guideLanguage.test.tsx`: 395 casos; recuento de huecos actualizado de 13 a 16 a propósito.
- Batería clínica completa y batería de la app en cuatro particiones, más `npm run build`.

## Límites

- Un solo lector; sin segundo revisor independiente.
- Fichas españolas: no valen para Portugal. El perfil portugués (INFARMED) queda pendiente.
- No se leyó la ficha de Oroxelam ni las de los genéricos; se citan como presentaciones del registro.
- No se añade ninguna dosis anestésica del estado refractario.
- Sin propuesta individual con bloqueos focales.
- `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`.

Informe de evidencia: `CLAUDE_estado-epileptico-cotejo_20261228_v1.md`, SHA-256 `115344772ed7bc54f985925c2ca991aa064c8f8aee8981148d7c60aff0ce53ab`.
