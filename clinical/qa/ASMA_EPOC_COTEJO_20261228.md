# Asma aguda grave y agudización de EPOC · cotejo del registro español (AE-01 a AE-14)

28/12/2026 · lector único, sin validación clínica · perfil español, no se extrapola a Portugal · estado global CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## Punto de partida

`clinical/qa/INVENTARIO_PLANES_20261227.md` (líneas 41, 56, 57, 85 y 101) daba las dos secciones como PENDIENTE: «plan solo para crisis moderada o grave; falta rescate de riesgo vital y ventilación; fuera de desarrollo solo hay un esquema breve, sin algoritmo» y lo equivalente para la EPOC. Comprobado antes de intervenir:

- El canon **ya tenía** la rama de riesgo vital del asma (agotamiento, tórax silente, bradicardia, hipoxemia refractaria, intubación por el operador más experto), la ventilación no invasiva de la EPOC con el umbral de pH, el magnesio, la monitorización horaria y el riesgo cardiovascular posterior de GOLD 2027.
- La app, en cambio, **no mostraba ningún algoritmo** fuera del modo de desarrollo: `decisionPaths.json` tiene para cada una un esquema de tres pasos, y `GuideReader.tsx` solo lo pinta bajo `import.meta.env.DEV`. En producción el lector mostraba el texto canónico y un esquema de estudio, sin secuencia.
- Ninguna de las dos secciones tenía una sola aparición de CIMA, AEMPS o número de registro: cero perfil español de producto.
- Lo que los planes individuales `asma-adulto` y `epoc-agudizado` siguen sin cubrir es el rescate de riesgo vital y la ventilación. El contrato lo permite con bloqueos focales; ese trabajo queda pendiente.

## Fichas leídas (nueve, todas HTTP 200)

| Fármaco | Nº registro | Comercializado | Dato material |
| --- | --- | --- | --- |
| Ventolin 5 mg/ml nebulizador | 55147 | Sí | Broncoespasmo; 2,5-5 mg diluidos a 2,0-2,5 ml, o 2 ml sin diluir = 10 mg; intermitente **hasta 4 veces al día** |
| Atrovent Monodosis 250 mcg | 61185 | Sí | Broncoespasmo de EPOC u obstrucción reversible, **>12 años**; 1 envase 3-4 veces al día |
| Atrovent Monodosis 500 mcg | 61184 | Sí | Igual, al doble de dosis; en agudo un envase repetible hasta estabilizar; **>2 mg/día solo bajo supervisión médica** |
| Dacortin 30 mg (prednisona) | 57819 | Sí | **Asma bronquial** entre las indicaciones; inicial adulto **20-90 mg/día**; niños **0,5-2 mg/kg/día** |
| Urbason 40 mg inyectable | 34023 | Sí | Exacerbación aguda de asma **30-90 mg/día**; **status asthmaticus 250-500 mg**; **sin indicación de EPOC** |
| Sulfato de Magnesio Altan | 78350 | Sí | Indicaciones: torsade de pointes, hipomagnesemia, hipopotasemia asociada, nutrición parenteral, eclampsia. **Ninguna de asma** |
| Eufilina Venosa 200 mg | 1891 | **No** | Aminofilina IV autorizada y **no comercializada** |
| Symbicort Turbuhaler 160/4,5 | 63958 | Sí | Mantenimiento y a demanda: **≤6 inhalaciones de una vez**, habitualmente **≤8/día**, hasta **12/día** por tiempo limitado |
| Conoxia gas medicinal | 67166 | Sí | Objetivo impreso **PaO₂ > 60 mmHg o SpO₂ ≥ 90 %**; **0,5-2 l/min** en insuficiencia respiratoria crónica |

## Las catorce decisiones

| ID | Contenido | Dónde queda |
| --- | --- | --- |
| AE-01 | El salbutamol nebulizado imprime 2,5-5 mg o 10 mg sin diluir y hasta 4 veces al día, frente a tres ciclos en la primera hora | Discrepancia `salbutamol-frequency` |
| AE-02 | Los 0,25 mg de ipratropio son el envase de 250 µg; el de 500 es el doble | Discrepancia `ipratropium-vial` |
| AE-03 | El ipratropio nebulizado se limita a mayores de 12 años y pone la supervisión por encima de 2 mg al día | Canon y paso `bronchodilators` |
| AE-04 | La prednisona española recoge el asma bronquial con 20-90 mg/día en el adulto, que cubre los 40-50 mg del canon | Paso `corticosteroid` |
| AE-05 | La metilprednisolona imprime 250-500 mg en el status asthmaticus, frente a «las dosis IV altas no son rutinariamente superiores» | Discrepancia `methylprednisolone-status` |
| AE-06 | El sulfato de magnesio no tiene indicación de asma en España: uso fuera de ficha, sin retrasar el magnesio | Hueco `magnesium-offlabel` |
| AE-07 | La aminofilina IV está autorizada y no comercializada: coincide con la prohibición del canon | Hueco `aminophylline-unavailable` |
| AE-08 | El control de mantenimiento y a demanda imprime 6 de una vez, 8 al día y hasta 12 por tiempo limitado | Paso `discharge` |
| AE-09 | El gas medicinal imprime un suelo del 90 % sin techo, que no sustituye al 92-95 % ni al 88-92 % | Discrepancia `oxygen-target`, en ambas guías |
| AE-10 | La metilprednisolona no imprime la agudización de EPOC; la dosis IV equivalente es decisión de formulario | Hueco `iv-corticosteroid-copd` |
| AE-11 | El asma muestra ocho pasos secuenciados, siempre visibles, sin formulario ni desplegables | `AdultAsthmaCopd.tsx` |
| AE-12 | La EPOC muestra siete pasos con la rama de ventilación no invasiva y el riesgo de los días 1 a 7 | `AdultAsthmaCopd.tsx` |
| AE-13 | Cada guía enlaza solo sus fichas: nueve el asma, siete la EPOC | `evidenceLinks.json` |
| AE-14 | El perfil se muestra en español y portugués y no en los idiomas sin catálogo | `AdultAsthmaCopd.tsx` |

## Discrepancias y huecos conservados

Cinco discrepancias, con las dos lecturas impresas una junto a otra y sin elegir entre ellas:

1. Frecuencia del broncodilatador nebulizado: hasta 4 veces al día frente a tres ciclos en la primera hora (asma) y dosis horarias seguidas de cada 2-4 horas (EPOC).
2. Envase del anticolinérgico: 250 µg frente a 500 µg para una misma pauta de 0,25 mg.
3. Corticoide inyectable en el estado asmático: 250-500 mg frente a la equivalencia oral de 40-50 mg y la regla de que las dosis altas no son superiores de rutina.
4. Objetivo de oxígeno: suelo del 90 % sin techo frente al 92-95 % del asma y al 88-92 % del paciente con riesgo de hipercapnia.
5. Límites de inhalaciones del control de mantenimiento y a demanda, que son de alta y no de fase aguda.

Tres huecos declarados: magnesio sin indicación de asma, aminofilina IV no comercializada y corticoide inyectable sin indicación de EPOC.

**Ninguna dosis, unidad, dilución, velocidad ni máximo del canon se modifica.** Las tres líneas nuevas están en inglés, como el resto del canon, y las dos guías no tienen catálogo de traducción, de modo que no generan huecos de traducción parciales.

## Comprobaciones

- `validate_modules.py`: 132 módulos.
- `test_plan_inventory`: 8/8.
- `src/test/ae-01-14.test.tsx`: 14 pruebas, una por decisión.
- Baterías completas de `clinical` y de la app: ver el acta de la misma fecha.

## Pendiente

Propuesta individual de riesgo vital y ventilación con bloqueos focales; perfil portugués (INFARMED); segundo lector independiente; resolución de las cinco discrepancias por el propietario.
