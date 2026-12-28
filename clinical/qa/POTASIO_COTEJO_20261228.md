# Urgencias del potasio, adulto y pediátrico · HK-01 a HK-14 · cotejo de evidencia · 28/12/2026

Sexto cuadro del orden `PLAN-INV-01`. Un solo lector (Claude Code). Registro y fichas técnicas de la AEMPS consultados el 28/12/2026 por la API de CIMA. Las guías se toman del canon (UKKA julio 2026, RCH, NICE NG29, ensayo JAMA Intern Med 2026); no se reabre ninguna. Nada aplicado todavía: este documento es la evidencia para la decisión del propietario.

## Estado previo comprobado

| Elemento | Hecho |
| --- | --- |
| Canon del adulto | `renal-metabolic.md`, `potassium-emergencies`: 11 viñetas, UKKA julio 2026 completo. Marcado **PENDIENTE** en el inventario. |
| Canon pediátrico | `special-populations.md`, `pediatric-electrolyte-emergencies`: 17 viñetas con hiperpotasemia, hipopotasemia, magnesio, calcio, sodio y glucosa. **SOLO GUÍA**. |
| Producto, lo que ya hay | Solo las dos notas de calcio: cloruro cálcico Braun (CIMA 49072) y Suplecal gluconato (CIMA 69465), con sus mmol recalculados. |
| Producto, lo que falta | **Insulina, glucosa hipertónica, salbutamol nebulizado, ciclosilicato, patiromer, resinas, bicarbonato, cloruro potásico y sulfato de magnesio: ninguna nota española.** |
| App | `PotassiumCheckPanel.tsx`: todo el contenido vive dentro de `result &&`. El algoritmo de la hipopotasemia (`ProtocolSteps`) solo aparece con `result.kind === 'hypo'`, y los bloques canónicos solo tras introducir valor, unidad y, en pediatría, peso. **La hiperpotasemia no tiene algoritmo en tarjetas en ninguna de las dos secciones.** |

## Registro español verificado el 28/12/2026

| Fármaco | Registro | ¿Indicación de hiper/hipopotasemia? | Datos clave impresos |
| --- | --- | --- | --- |
| Actrapid 100 UI/ml vial | 02230003 | **No**: «tratamiento de la diabetes mellitus» | la palabra potasio no aparece en 4.2 |
| Humulina Regular 100 UI/ml | 80664 | **No**: diabetes mellitus | idem |
| Ventolin 5 mg/ml nebulizador | 55147 | **No**: broncoespasmo grave | adultos 2,5-5 mg diluidos a 2-2,5 ml, o 2 ml sin diluir = 10 mg; «algunos pacientes pueden necesitar dosis superiores de salbutamol, **hasta 10 mg**»; hasta 4 veces al día; <12 años 2,5 mg y hasta 5 mg por encima de 18 meses; eficacia incierta por debajo de 18 meses; otras formas más apropiadas por debajo de 4 años |
| Lokelma 10 g | 1171173004 | Sí, **solo adultos** | corrección 10 g tres veces al día; normopotasemia «dentro de las siguientes 24 a 48 horas»; si no se alcanza a las 72 h, valorar otras opciones |
| Veltassa 16,8 g | 1171179004 | Sí, adultos y 12-17 años | «el inicio de los efectos tiene lugar entre 4 y 7 horas»; «**no debe reemplazar el tratamiento de emergencia para la hiperpotasemia potencialmente mortal**» |
| Resincalcio polvo | 46726 | Sí, tratamiento y prevención | adultos 15 g tres o cuatro veces al día; **hiperpotasemia aguda pediátrica hasta 1 g/kg/día** repartida en varias tomas; mantenimiento 500 mg/kg/día; no suspender en zumos por su potasio |
| Glucosa Physan 20% | 67797 | **No**: deshidratación hipertónica, hipoglucemia, aporte energético | 250-1500 ml/día a 20-40 gotas/min, **sin exceder 100 gotas/min**; «las soluciones hipertónicas deben administrarse preferentemente a través de una **vía central**»; la excepción periférica impresa es solo «para el tratamiento de emergencia de la hipoglucemia» |
| Bicarbonato sódico 1M Grifols | 60324 | **No**: acidosis metabólica aguda grave y alcalinización urinaria | parada del adulto 1 mEq/kg; pediatría 1 mEq/kg IV lenta |
| Cloruro de potasio Braun 2 mEq/ml | 60354 | Sí | «ADMINISTRACIÓN INTRAVENOSA SOLAMENTE TRAS LA DILUCIÓN»; concentración máxima **50 mmol/l**; «una velocidad de 10 mmol/h se considera segura normalmente. Como norma general, la velocidad **no debe sobrepasar nunca los 15 mmol/h**»; máximo **150 mmol/día** en adultos; pediatría: «no se ha establecido del todo la seguridad y efectividad», concentración máxima 3 mmol/kg o 40 mmol/m² |
| Potasio Grifols 0,02 mEq/ml en glucosa 5% | 60785 | Sí, hipopotasemias | 500-1000 ml/día a 20-30 gotas/min; máximo 2000 ml/día a 60-80 gotas/min |
| Potasión 600 mg cápsulas | 59805 | Sí, hipopotasemias | preventivo 2-3 cápsulas/día (16-24 mEq); **curativo 5-12 cápsulas/día en 2-3 tomas (40-96 mEq/día)**; con comida |
| Sulfato de magnesio Altan 150 mg/ml | 78350 | Sí, **«hipopotasemia aguda asociada a una hipomagnesemia»** | 1 ampolla de 10 ml = 1,5 g = 6 mmol = 12 mEq; hipomagnesemia grave sin peligro vital 1-2 g/h durante 3-6 h y después 0,5-1 g/h; mantenimiento 30-60 mg/kg/24 h = 0,25-0,5 mEq/kg/24 h |

## Decisiones presentadas

| Id | Qué se propone | Dónde |
| --- | --- | --- |
| HK-01 | La insulina rápida española no tiene indicación de hiperpotasemia: uso fuera de ficha, con el aviso de que eso no retrasa el régimen insulina-glucosa | canon del adulto y pediátrico |
| HK-02 | Salbutamol nebulizado: fuera de ficha en la hiperpotasemia y **tope impreso de 10 mg**, frente a los 10-20 mg del canon adulto; preparación y máximo de 4 veces al día | canon del adulto |
| HK-03 | Salbutamol pediátrico por edad (2,5 mg por debajo de 12 años, hasta 5 mg por encima de 18 meses, eficacia incierta por debajo de 18 meses) frente a las bandas por peso del canon | canon pediátrico |
| HK-04 | Glucosa hipertónica: sin indicación de hiperpotasemia, **vía central preferente** y excepción periférica impresa solo para la hipoglucemia, con el máximo de 100 gotas/min | canon del adulto |
| HK-05 | Ciclosilicato: indicado **solo en adultos**, con normopotasemia a las 24-48 h, de modo que no es un rescate inmediato | canon del adulto |
| HK-06 | Patiromer: inicio a las 4-7 h y la frase literal de que no sustituye al tratamiento de emergencia; indicado desde los 12 años | canon del adulto |
| HK-07 | Resincalcio: único quelante con **pauta pediátrica aguda** en España, frente al «no de rutina» del canon, y la advertencia de los zumos | canon del adulto y pediátrico |
| HK-08 | Bicarbonato: sin indicación de hiperpotasemia, lo que confirma la regla del canon de reservarlo a la acidosis | canon del adulto y pediátrico |
| HK-09 | **Cloruro de potasio: máximo impreso de 15 mmol/h**, con 10 mmol/h como velocidad segura, frente a los 20 mmol/h de emergencia del canon adulto y a los 20 mmol/h de críticos del pediátrico | canon del adulto y pediátrico |
| HK-10 | Concentración máxima de 50 mmol/l, máximo de 150 mmol/día en adultos y la mayúscula de que solo se administra tras dilución | canon del adulto |
| HK-11 | Pediatría del cloruro de potasio: seguridad y eficacia **no establecidas del todo**, con el máximo de 3 mmol/kg o 40 mmol/m² | canon pediátrico |
| HK-12 | Soluciones prediluidas españolas y vía oral: 0,02 y 0,04 mEq/ml con su máximo diario, y Potasión 40-96 mEq/día en el tratamiento curativo | canon del adulto |
| HK-13 | Sulfato de magnesio: indicación expresa de la hipopotasemia aguda con hipomagnesemia y la equivalencia de la ampolla | canon del adulto y pediátrico |
| HK-14 | Guía secuenciada de las urgencias del potasio **siempre visible y sin formulario** en el adulto, y ampliación del panel pediátrico, porque hoy todo el contenido está detrás del formulario | app |

## Discrepancias a conservar, sin elegir entre ellas

1. Velocidad máxima del potasio intravenoso: 20 mmol/h de emergencia (canon adulto) y 20 mmol/h de críticos (canon pediátrico) frente a los **15 mmol/h** que la ficha española dice no sobrepasar nunca.
2. Salbutamol del adulto: 10-20 mg (canon) frente al tope de 10 mg impreso.
3. Salbutamol del niño: bandas por peso de 2,5 y 5 mg (canon) frente a las bandas por edad de la ficha.
4. Ciclosilicato en la urgencia: el canon lo sitúa en el manejo de la hiperpotasemia grave; la ficha solo promete normopotasemia a las 24-48 h y no cubre a los niños.
5. Resinas: el canon desaconseja el resincalcio de rutina; la ficha española lo indica, y es el único quelante con pauta pediátrica aguda.
6. Vía de la glucosa hipertónica: el canon ofrece 125 ml de glucosa al 20% o 50 ml al 50% sin nombrar la vía; la ficha pide vía central preferente para las hipertónicas.
7. Magnesio del niño: 0,4 mmol/kg en una dosis (canon) frente al mantenimiento diario de 0,25-0,5 mEq/kg/24 h de la ficha.

## Cálculos que se marcarían como calculados, no impresos

- 100 gotas/min equivalen a unos 5 ml/min, es decir 300 ml/h: los 125 ml de glucosa al 20% en 15-30 minutos del canon equivalen a 250-500 ml/h, por encima de ese máximo en el extremo rápido.
- Las prediluidas de 0,02 mEq/ml dan 4,8 mEq/h a 80 gotas/min, de modo que no alcanzan los 10 mmol/h del canon dentro de su máximo impreso.
- 0,4 mmol/kg de magnesio equivalen a 0,8 mEq/kg, por encima del mantenimiento diario impreso.

Ninguno de estos cálculos cambia ninguna dosis ni autoriza un volumen mayor.

## Límites

- Un solo lector; sin segundo revisor independiente.
- Fichas españolas: no valen para Portugal. El perfil portugués (INFARMED) queda pendiente.
- No se leyeron las fichas de los genéricos de insulina, salbutamol, glucosa ni potasio; se citan los registros representativos.
- No se revisa la pauta de diálisis ni la hemofiltración, que son recursos, no producto.
- `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`.
