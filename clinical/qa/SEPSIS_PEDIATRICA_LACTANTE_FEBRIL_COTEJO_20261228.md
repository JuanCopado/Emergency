# Sepsis pediátrica y lactante febril de 0 a 90 días · cotejo del registro español (PS-01 a PS-14)

28/12/2026 · lector único, sin validación clínica · perfil español, no se extrapola a Portugal · estado global CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## Punto de partida

`clinical/qa/INVENTARIO_PLANES_20261227.md` (líneas 42, 109 y 141) daba las dos secciones como SOLO GUÍA, con «ningún cuadro grave pediátrico tiene plan» y «fuera de desarrollo solo hay un esquema breve, sin algoritmo». Comprobado:

- El canon **ya tenía** el reloj del antimicrobiano (1 h en shock, 3 h en sepsis probable), la ceftriaxona de 80 mg/kg con máximo de 4 g, la alternativa neonatal con cefotaxima, los bolos de 10-20 mL/kg hasta 40-60 mL/kg, el límite por recursos de 40 mL/kg, los vasoactivos sin esperar a la vía central, el corticoide no rutinario, la frontera de los objetivos de oxígeno y, en el lactante febril, las tres franjas de edad con la observación obligatoria de 0-28 días.
- El canon **ya avisaba** de que «la etiqueta dispensada puede tener restricciones más estrictas de prematuridad, hiperbilirrubinemia o calcio» (`Neonatal product boundary`) y de que la ceftriaxona con lidocaína nunca es intravenosa. Ese aviso era **genérico, sin cifras**.
- La app **no mostraba ningún algoritmo** fuera del modo de desarrollo: tres pasos en `decisionPaths.json` y nada en producción.
- Ninguna de las dos secciones tenía una sola aparición de CIMA, AEMPS o número de registro.

## Fichas leídas

Ocho fármacos, 28/12/2026, un solo lector. Siete fichas técnicas con HTTP 200 y un prospecto; **la ampicilina inyectable no tiene ficha publicada**.

| Fármaco | Nº registro | Documento | Dato material |
| --- | --- | --- | --- |
| Ceftriaxona Normon 1 g | 62641 | Ficha 200 | Contraindicada en prematuros hasta **41 semanas** de edad posmenstrual; en el término ≤28 días con **ictericia o hiperbilirrubinemia** y en el **hipoalbuminémico o acidótico**; **0-14 días máximo 50 mg/kg/día**; 15 días-12 años, 50-100 y 80-100 mg/kg con máximo 4 g |
| Cefotaxima Normon 1 g | 57720 | Ficha 200 | **50-100 mg/kg/día, hasta 150**, en <12 años; **prematuro no más de 50 mg/kg/día**; con lidocaína no en <30 meses |
| Britapen 1 g (ampicilina) | 48325 | **Ficha 404**, prospecto 200 | Sin información de producto publicada; el prospecto dosifica desde **1 a 3 años, 125 mg/6 h**, sin pauta por kilo. Gobemicina 54341 no tiene ningún documento |
| Noradrenalina B. Braun | 62002 | Ficha 200 | Población pediátrica: **0,1 µg/kg/min**, ajustando hasta **1 µg/kg/min** |
| Empressin 20 UI/ml | 83405 | Ficha 200 | **No se recomienda en niños ni lactantes**: sin mejora de supervivencia y más acontecimientos adversos |
| Ringer Lactato Physan | 67843 | Ficha 200 | Solo mantenimiento: **100 ml/kg/día hasta 10 kg**; **ninguna dosis de bolo** |
| Aciclovir Altan 250 mg | 65238 | Ficha 200 | Herpes neonatal: **20 mg/kg IV cada 8 h, 21 días** en enfermedad diseminada y del SNC, por peso |
| Actocortina 373 mg | 52105 | Ficha 200 | Pediatría: **no descender por debajo de 25 mg diarios** |

## Las catorce decisiones

| ID | Contenido |
| --- | --- |
| PS-01 | Ceftriaxona contraindicada hasta las 41 semanas de edad posmenstrual: una semana más que el criterio de 40 |
| PS-02 | Contraindicada también en el término ≤28 días ictérico, hipoalbuminémico o acidótico, por encefalopatía bilirrubínica |
| PS-03 | Tope impreso de 50 mg/kg/día en el neonato de 0 a 14 días; los 80 mg/kg del canon caen dentro del rango de 15 días a 12 años |
| PS-04 | Cefotaxima: el 150 mg/kg/día **no es techo absoluto**, la ficha sube a 200 en riesgo vital; el límite real es el del prematuro (corregido en segunda lectura, 29/12/2026) |
| PS-05 | Cefotaxima no más de 50 mg/kg/día en el prematuro |
| PS-06 | Ampicilina inyectable sin ficha técnica publicada; prospecto desde 1 año en miligramos fijos |
| PS-07 | Noradrenalina con pauta pediátrica impresa de 0,1 a 1 µg/kg/min |
| PS-08 | Vasopresina no recomendada en niños ni lactantes |
| PS-09 | Ringer lactato sin dosis de bolo: solo mantenimiento |
| PS-10 | Aciclovir con la pauta impresa del herpes neonatal |
| PS-11 | Hidrocortisona con suelo pediátrico de 25 mg diarios |
| PS-12 | Algoritmo de sepsis pediátrica en siete pasos, siempre visible |
| PS-13 | Algoritmo del lactante febril en siete pasos, con las tres franjas de edad |
| PS-14 | Siete fichas enlazadas en la sepsis y cuatro en el lactante febril, sin mezclarlas |

## Discrepancias y huecos conservados

Cuatro discrepancias: 41 semanas frente a 40; techo de cefotaxima frente a la pauta cada 6 h; vasopresina desaconsejada frente a la opción de añadirla; y la contraindicación del término acidótico, que el canon solo anticipaba de forma genérica.

Tres huecos: ampicilina sin ficha publicada, Ringer lactato sin dosis de bolo y vasoactivo con pauta pediátrica solo en uno de los dos.

**Ninguna dosis, unidad, dilución, velocidad ni máximo del canon se modifica.** La sepsis pediátrica sí tiene catálogo de traducción, de modo que sus dos líneas nuevas pasan sus huecos declarados de 11 a 13 en los trece idiomas con borrador, mientras no se traduzcan todas a la vez; el lactante febril no tiene catálogo y no genera huecos parciales. Una indicación o una ficha ausentes son hechos regulatorios o documentales, no pruebas de daño, y en ningún caso autorizan retrasar el antimicrobiano de un niño con sospecha de sepsis.

## Comprobaciones

- `validate_modules.py`: 132 módulos.
- `src/test/ps-01-14.test.tsx`: 14 pruebas, una por decisión.
- `guideLanguage.test.tsx`: 423.
- Baterías completas: ver el acta de la misma fecha.

## Pendiente

Plan individual pediátrico con bloqueos focales (ningún cuadro grave pediátrico lo tiene); perfil portugués (INFARMED); segundo lector; resolución de las cuatro discrepancias por el propietario.

## Corrección de la segunda lectura · 29/12/2026

Al releer la ficha de cefotaxima desde la fuente se comprobó que el párrafo que imprime de 50 a 100 mg/kg al día, hasta 150, **continúa diciendo que en casos individuales, sobre todo en situaciones con riesgo vital, puede ser preciso subir la dosis diaria a 200 mg/kg**. Esa es exactamente la cifra que alcanza una pauta de 50 mg/kg cada 6 horas, y la sepsis sospechada es una de esas situaciones, de modo que la discrepancia declarada aquí el 28/12/2026 **no se sostiene tal como se escribió**. Lo que la ficha sí limita de forma absoluta es el prematuro, a no más de 50 mg/kg al día por su función renal inmadura, y ese sí es el límite que el canon y la guía deben registrar. Corregido en el canon, en la guía de la app y en la prueba PS-04, que ahora fija ambas cosas.
