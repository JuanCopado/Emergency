# Correcciones publicadas de las guías de bradicardia y arritmias ventriculares, `COR-02`

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Continúa `COR-01` ([lote 7](ADULT_GENERAL_REFERENCE_REVIEW_20261225.md)). Ninguna dosis cambia.

**Fecha:** 25/12/2026. **Estado:** texto aceptado por el propietario y aplicado. Fusión autorizada el 25/12/2026, con toda la CI en verde.

## Qué se ha leído

| | F02, bradicardia, ACC/AHA/HRS 2018 | F04, arritmias ventriculares, AHA/ACC/HRS 2017 |
|---|---|---|
| Guía | [10.1161/CIR.0000000000000628](https://doi.org/10.1161/CIR.0000000000000628) | [10.1161/CIR.0000000000000549](https://doi.org/10.1161/CIR.0000000000000549) |
| Corrección | [10.1161/CIR.0000000000000721](https://doi.org/10.1161/CIR.0000000000000721), PMID 31424988, Circulation 2019;140:e506–e508 | [10.1161/CIR.0000000000000614](https://doi.org/10.1161/CIR.0000000000000614), PMID 30354425, Circulation 2018;138:e419–e420 |
| Puntos corregidos | 22 | 17 |
| Tabla de dosis citada en el módulo | Tabla 8: no figura entre los cambios | Tabla 7: no figura entre los cambios |

Las dos páginas de la editorial constan como de acceso libre. La herramienta de lectura web de la sesión (Firecrawl, conexión básica) devolvió su texto completo. La revisión del lote 7 no había podido abrirlas por un reto antirrobots.

## Cambios con significado clínico

El módulo `arrhythmias-cardiac-arrest` no recoge ninguna de estas frases, así que no hay texto clínico que corregir.

| Guía | Punto | Antes | Corregido |
|---|---|---|---|
| F02 | 11, §6.4.4, p. e428 | En el paciente asintomático «there is specific pause duration that warrants permanent pacing» | «there is **no** specific pause duration that warrants permanent pacing» |
| F02 | 4, §5.3.2.3, p. e409 | Digoxina: «hyperkalemia or life-threatening» | «hyperkalemia or arrhythmias» |
| F04 | 5 y 7, §7.1.1 y §7.2.1 | «stable VT», en prevención secundaria | «stable sustained VT» |
| F04 | 6, §7.1.3 | «VT or VF storm» | «VT storm» |
| F04 | 14 y 15, §7.9.1.4 y §10.8 | Desfibrilador implantable, sin condición de supervivencia | Se añade «if meaningful survival greater than 1 year is expected» |

El resto son figuras, remisiones entre apartados, redacción, autoría y referencias.

## Qué sigue abierto

- **Anomalías impresas que las correcciones no mencionan:** en F04, diltiazem «qd 15-30 min» y magnesio «≥2.0 mmol/L»; en F02, la frase incompleta del bolo de isoproterenol. Siguen en el módulo como no ejecutables o sin resolver.
- **Copias usadas en el proyecto:** no consta si la de F02 ya incluye la corrección. La de F04 es el manuscrito aceptado.
- **Límite:** un solo lector. No se han cotejado las tablas de la versión actual en línea.
- **Sin leer, ocho de las diez correcciones de `COR-01`:** taquicardia supraventricular 2015 y 2019, fibrilación auricular 2023 (tres) y 2024, marcapasos 2021 y primeros auxilios ERC.

## Decisión del propietario

Se le presentó el texto y la pregunta literal: «¿Aceptas COR-02 y preparo el cambio en una PR en borrador, sin fusionar?». Respuesta literal del Dr. Juan Copado Ceballos, 25/12/2026: «SÍ a COR-02».

**Fusión.** Después se le preguntó: «¿autorizas quitar el borrador de la PR 393, fusionarla en el tronco cuando toda la CI esté en verde y depositar el acta en Drive?». Respuesta literal: «Fusionar y depositar». Ninguna de las dos respuestas autoriza el uso asistencial.

| ID | Alcance | Efecto |
|---|---|---|
| `COR-02` | F02 y F04 salen del aviso «content not verified» y se añade la constancia de lectura | Un párrafo de `arrhythmias-cardiac-arrest`; ninguna dosis |

El texto aprobado va en el mismo párrafo del aviso, a continuación, y no en una línea aparte: una línea nueva desplazaría las citas por número de línea de la referencia de parada de la app.

**Continuación, 25/12/2026:** las otras ocho correcciones se leyeron después, con `COR-03` ([acta](CORRECCIONES_COR03_20261225.md)).
