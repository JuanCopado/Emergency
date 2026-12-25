# NICE NG240 y NG232 en pediatría · decisiones 3, 4 y 11 · 25/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Borrador. No es validación clínica.

## Decisión

El propietario aceptó el 25/12/2026 las catorce preguntas de 3O y 3P («si», #209/8070248586). Tres esperaban a que se leyera NICE: contraindicaciones de punción lumbar y antibiótico antes de la imagen (3, parte NICE), dexametasona de NG240 junto a RCH (4) y plazos de TC de NG232 separados de RCH (11).

El mismo día respondió «Si» a esta pregunta:

> ¿Leo las guías NICE NG240 y NG232 y preparo esas tres decisiones en un PR nuevo en borrador, sin fusionar, avisando antes en el registro de decisiones (#209) para que la otra sesión no lo duplique? (SÍ/NO)

Reserva: #209/8073510372.

### Aceptación de las líneas · NICE-PED-01

El propietario respondió el 25/12/2026 «sí, acepto las cinco líneas y fusiona el 403» a esta pregunta:

> ¿Aceptas las cinco líneas de NICE y me autorizas a quitarle el borrador y fusionarlo en el tronco, después del 389 y con la CI en verde? (SÍ/NO)

Alcance: el texto de 3O-CN18, 3O-CN19 y 3P-HI13 a HI15 tal como está en el PR 403, commit `5729219e`, como referencia en borrador. No autoriza el uso asistencial ni cambia ninguna dosis.

## Fuentes

Páginas web oficiales, leídas el 25/12/2026. No se ha leído el PDF ni las revisiones de evidencia.

| Guía | Versión | Apartados leídos | SHA-256 del HTML de «Recommendations» |
|---|---|---|---|
| NICE NG240, meningitis bacteriana y enfermedad meningocócica | 19/03/2024; cambios menores en 06/2024 (1.6.16) y 11/2025 (enlaces) | 1.4.1, 1.4.6–1.4.13, 1.6.1–1.6.3, 1.8.1–1.8.7 y la justificación de corticoides | `a5e85354adf9f146e2d72dcfecf2591ba4472d00ab2f414041def2cf6e2c3c1a` |
| NICE NG232, traumatismo craneal | 18/05/2023; cambios menores hasta 03/2025 | 1.5.8–1.5.14 | `c7de39266b1cb7ea89448474495a3572ff05022c8521e2bc030bed5c763f5b12` |

Ningún cambio menor altera lo citado. El de agosto de 2023 aclara que las 4 h de observación (1.5.12) cuentan desde el traumatismo, y así se recoge.

## Líneas añadidas

| Línea | Módulo | Contenido |
|---|---|---|
| 3O-CN18 | `pediatric-cns-infection` | Antibiótico en 1 h desde la llegada; cuándo estabilizar, no puncionar o pedir imagen |
| 3O-CN19 | `pediatric-cns-infection` | Dexametasona por edad, plazo y germen; corticoides en enfermedad meningocócica |
| 3P-HI13 | `pediatric-head-injury` | Menores de 16 años: TC en 1 h con un solo factor |
| 3P-HI14 | `pediatric-head-injury` | Menores de 16 años: TC en 1 h con más de un factor; observación mínima de 4 h con uno |
| 3P-HI15 | `pediatric-head-injury` | Anticoagulantes y antiagregantes; desde los 16 años, remisión al módulo de adultos |

No cambia ninguna frase previa ni ninguna dosis.

## Diferencias entre guías, sin elegir

| Punto | RCH | NICE |
|---|---|---|
| Dexametasona, edad | Desde 2 meses | Más de 3 meses; de 28 días a 3 meses, consultar a infecciosas |
| Dexametasona, retraso | Ideal en 4 h, no más de 12 h | Menos de 12 h, darla cuanto antes; más de 12 h, consultar |
| Dexametasona, continuación | 4 días, revisando según el germen | Seguir si neumococo o *H. influenzae* b; suspender con otros |
| Convulsión postraumática | Factor relativo | TC en 1 h |
| Observación | Hasta 4 h | Mínimo 4 h |

## Límites

- **NICE no imprime dosis, máximo, intervalo ni duración de la dexametasona.** La línea se marca como no ejecutable. La dosis del módulo sigue siendo la de RCH.
- Las 12 h exactas no quedan cubiertas por el texto de NICE.
- La TC cervical de NG232 (1.6) no se incorpora: la decisión 11 no la nombra.
- NG240 no cubre inmunodeficiencia, hidrocefalia, derivación intracraneal, neurocirugía previa ni anomalías craneales o espinales conocidas, ni a menores de 28 días (edad corregida).
- Las cinco líneas están en inglés y sin traducir, como el resto de estos dos módulos.

## Auditoría

Un agente aparte, sin conocer la clave ni cuál era la copia de control, comparó las cinco líneas con el texto de NICE, junto a una copia de control con ocho errores puestos a propósito.

- Copia de control: ocho de ocho detectados.
- Líneas reales: ningún error grave ni mayor. Seis retoques menores de redacción, aplicados; no han tenido una segunda lectura aparte.
- Lo que no pudo comprobar, las exclusiones de NG240, consta en la página de resumen de la guía, leída el mismo día.
- Es una comprobación entre agentes, no una revisión médica.
