# Clinical Scores & Calculators — central registry

## clinical-scores-calculators

### Objetivo
Registro único reutilizable de escalas clínicas y fórmulas médicas para urgencias, emergencias, UCI, adultos y pediatría. **Ninguna escala o fórmula debe duplicarse en módulos de enfermedad**: los módulos clínicos deben llamar al ID canónico de este registro.

### Comportamiento obligatorio
- Cada herramienta muestra: **nombre, qué mide, para qué se usa, variables necesarias, resultado y breve interpretación**.
- Todos los campos introducidos manualmente son **editables** y el resultado se recalcula al cambiar un dato.
- Autocompletar solo datos explícitamente presentes en el caso/EHR/contexto; marcar su procedencia.
- Nunca inventar un dato faltante. Si falta un campo obligatorio, devolver `incomplete` y listar los campos pendientes.
- Conservar componentes además del total: por ejemplo GCS debe mostrarse como `GCS 10/15 = E3 V3 M4`.
- Respetar la naturaleza de cada herramienta: una regla como PECARN o Duke-ISCVID devuelve criterios/categoría, no una puntuación artificial.
- Mostrar unidad y versión/variante cuando importe (p. ej., QTc Bazett vs Fridericia, MELD-Na vs MELD 3.0).
- No interpretar una escala fuera de su población/indicación validada.
- Una escala apoya decisiones; no sustituye diagnóstico, imagen, juicio clínico ni protocolo local.

### Niveles
- **CORE**: accesible directamente y sugerible automáticamente desde el síndrome.
- **SPECIALIST**: disponible cuando el módulo específico la requiere.
- **LEGACY**: no activa; solo referencia histórica. Las herramientas legacy no forman parte del registro activo.

### Ejemplos de enrutamiento
- Ictus -> `nihss`, `aspects`, `modified-rankin`.
- AIT -> `abcd2` y, cuando se prefiera una estrategia contemporánea local, `canadian-tia-score`.
- Dolor torácico/SCA -> `heart`, `grace-2`, `timi-ua-nstemi`.
- FA -> `cha2ds2-vasc` o `cha2ds2-va` según guía + `has-bled`/alternativa seleccionada.
- TEP -> `wells-pe`, `perc`, `years-pe`, `pesi`/`spesi`, `hestia`.
- Sepsis adulto -> `sofa`, `news2`; `qsofa` solo como señal pronóstica/contextual, no como cribado único.
- **4F | Original SOFA** — The ESICM working group designed the Sepsis-related Organ Failure Assessment to describe how dysfunction in each organ evolves over time. The original report distinguishes that purpose from predicting outcomes and leaves the criteria open to revision as data accumulate. [Vincent et al., Intensive Care Medicine, 1996](https://doi.org/10.1007/BF01709751), meeting report, printed pp. 707–708 and 710, PDF pp. 1–2 and 4, consensus objectives, Table 2 and conclusion.
- Sepsis pediátrica -> `phoenix-sepsis` como criterio contemporáneo; `psofa`/`pelod2` como complementos UCI.
- TCE pediátrico -> `pecarn-head-injury`.
- HDA -> `glasgow-blatchford`, `aims65`, `rockall`.
- Neumonía -> `curb65`/`crb65`, `psi-port`.
- Pancreatitis -> `bisap`.
- Toxicología -> `rumack-matthew`, `hunter-serotonin`, `ciwa-ar`, `cows` según escenario.

### Salida estándar
```
Nombre: ABCD2
Qué mide: riesgo temprano de ictus después de AIT
Uso: estratificación de riesgo tras sospecha de AIT
Datos: edad, TA inicial, clínica, duración, diabetes
Resultado: 5/7
Interpretación: mostrar categoría/riesgo según la versión validada, con advertencia de que no sustituye imagen/etiología/protocolo
Procedencia: edad/TA/DM autocompletados; clínica/duración introducidos manualmente
```

### Registro y motor
- Catálogo canónico: `calculators/registry.json`.
- Motor determinista: `scripts/clinical_calculator.py`.
- Los módulos de enfermedad referencian IDs; no copian fórmulas ni tablas.
- Cualquier cambio de puntuación, umbral, población o versión debe modificar el registro/motor **una sola vez** y actualizar evidencia/QA.

### Seguridad de implementación
- NEWS2 debe reproducirse sin modificar la tabla oficial RCP.
- GCS debe conservar E/V/M por separado además del total.
- Phoenix Sepsis Score se aplica en niños con sospecha de infección; >=2 identifica sepsis según criterios Phoenix 2024.
- Escalas con componentes subjetivos (NIHSS, RASS, CPOT, C-SSRS, mRS, etc.) requieren entrada clínica explícita; no inferir componentes a partir de texto ambiguo.
- Fórmulas renales deben indicar ecuación y unidades. Cockcroft-Gault y eGFR CKD-EPI no son intercambiables para todos los fármacos.
- Fórmulas de infusión solo calculan aritmética con una dosis ya seleccionada/validada; no eligen por sí mismas el tratamiento.


### Estado de ejecución v1.36
- **45/45 fórmulas** del registro están implementadas en `scripts/clinical_calculator.py`.
- Las escalas `component_sum` pueden sumar **componentes ya puntuados explícitamente** y conservan el desglose; el motor genérico **no convierte hallazgos clínicos crudos en puntos** hasta que la tabla/regla específica haya sido codificada y validada contra su fuente.
- Herramientas `criteria`, `rule`, `official_table`, `formula_external`, `ordinal` y `nomogram` permanecen fail-closed como metadatos/reglas externas salvo que exista una implementación específica validada o se aporte un resultado explícito con procedencia.
- CKD-EPI 2021 se implementa como ecuación de creatinina sin coeficiente racial para adultos.
- `meld-na-formula` se conserva únicamente como **MELD-Na legado** y exige confirmación explícita; no debe presentarse como el score OPTN vigente, que actualmente usa MELD 3.0.
- La siguiente rama debe validar/codificar las escalas CORE fuente-a-fuente; no promover este módulo a green por el mero número de herramientas registradas.
- **Revisión del 20/11/2026.** El registro contiene 135 escalas y 45 fórmulas con referencias individuales. El médico propietario aprobó los 13 formularios interactivos con entrada manual o importación revisada. Las 122 escalas restantes están en el catálogo. Decisión SCORE-REF-20261120; Los PDF escaneados requieren transcripción. La precisión en informes reales por centro sigue sin cuantificar. El alcance excluye la validación clínica prospectiva.

### Revisión del 20/11/2026
Las 45 fórmulas disponen de referencia individual y de un caso aritmético. El expediente `qa/CALCULATOR_AUDIT_20261120.json` recoge la revisión de las 135 escalas y el alcance de sus resultados. MELD-Na histórico ajusta por sodio solo con un MELD inicial redondeado superior a 11. Parkland conserva la ecuación clásica para consulta. Decisión médica del módulo pendiente.
