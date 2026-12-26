# NICE NG143 y NG217 en pediatría · 26/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Borrador. No es validación clínica.

## Decisión

El propietario respondió «Si» el 25/12/2026 (Bogotá) a esta pregunta:

> ¿Autorizas que reserve NICE NG143 (fiebre en menores de 5 años) y NG217 (estado epiléptico) en la incidencia 209, las lea y prepare las decisiones en un PR nuevo en borrador, sin fusionar? (SÍ/NO)

Reserva: #209/8081883586. No autoriza fusionar ni aprobar ninguna dosis.

## Fuentes

Páginas web oficiales, leídas el 26/12/2026 (UTC). No se ha leído el PDF ni las revisiones de evidencia.

| Guía | Versión | Apartados citados | SHA-256 del HTML |
|---|---|---|---|
| NICE NG143, fiebre en menores de 5 años | 07/11/2019; actualizada el 26/11/2021; cambios menores hasta 11/2025 | 1.1.1–1.1.3, 1.2.2, 1.2.12, 1.2.21, 1.5.2–1.5.7, 1.5.15–1.5.21, 1.5.23, 1.5.27 y tabla 2 | `996ef2c227e079f0ddd137c1599e41c0473d1003246562291ed96540bc8d676d` |
| NICE NG217, epilepsias | 27/04/2022; actualizada el 05/08/2026 | 7.1.1–7.1.12, 7.2.1–7.2.4, 7.3.1–7.3.4 | `918ac97060c3654aaf849e1262ed946abd6db1d2742d21f79dcdf29784aa72d0` |
| NICE NG217, recuadro 2 (valproato) | Enero de 2025 | Medidas de la MHRA | `b9e81854f30b352f1ac54bd71ea33e54ec4f6874642b42b6b070f14021dbb2a9` |

- **NG143 es antigua.** NICE la revisó el 30/04/2025 y decidió no actualizar el apartado de riesgo. Los criterios de punción lumbar y antibiótico tuvieron su última revisión de evidencia en 2007. En octubre de 2022 bajó el bolo de 20 a 10 mL/kg.
- **Listeria:** la calculadora de antibióticos pediátricos ya cita NICE NG254 (11/2025), que también exige cobertura por debajo de 3 meses. En ese punto NG143 coincide con una guía más reciente.
- **NG217:** el cambio de agosto de 2026 no afecta al estado epiléptico; el de enero de 2025 (valproato) sí.

## Líneas añadidas

| Línea | Módulo | Contenido |
|---|---|---|
| 3O-FI11 | `febrile-infant-0-90-days` | Vía de la temperatura, pruebas y punción lumbar en menores de 3 meses |
| 3O-FI12 | `febrile-infant-0-90-days` | Antibiótico parenteral, aciclovir y choque |
| 3P-SE11 | `pediatric-status-epilepticus` | Primera línea y segunda dosis |
| 3P-SE12 | `pediatric-status-epilepticus` | Segunda y tercera línea; restricciones del valproato |
| 3P-SE13 | `pediatric-status-epilepticus` | Crisis repetidas, en racimo y prolongadas; plan posterior |

No cambia ninguna frase previa ni ninguna dosis. CPS 2026 y HSE 2025 siguen siendo las vías de base.

## Diferencias entre guías, sin elegir

| Punto | Vía de base del módulo | NICE |
|---|---|---|
| Temperatura | CPS: rectal | Axilar o timpánica, según la edad; no usar la rectal de rutina |
| Punción lumbar, primer mes | CPS: no exigida si el riesgo es bajo | A todos los menores de 1 mes, salvo contraindicación |
| Antibiótico, primer mes | CPS: puede observarse sin antibiótico si el riesgo es bajo | A todos los menores de 1 mes |
| Cobertura de Listeria | CPS: hasta los 28 días (ampicilina) | Hasta los 3 meses |
| Criterio de riesgo de 1 a 3 meses | CPS: procalcitonina y reglas validadas | Mal aspecto, o leucocitos < 5 o > 15 × 10⁹/L |
| Segunda benzodiacepina | HSE: a los 5 min | A los 5–10 min |
| Fenobarbital | HSE: tras la fenitoína. ERC y RCUK: alternativa de segunda línea | Tercera línea, junto con la anestesia general |
| Límite para la anestesia | ERC y RCUK: 40 min | No impreso |
| Valproato | HSE: opción tras consultar a neurología | Opción de segunda línea, con las medidas de la MHRA |

## Límites

- **Ninguna de las dos guías imprime dosis de antibiótico, aciclovir ni anticonvulsivo.** Esas líneas se marcan como no ejecutables. La única cantidad por kilo es el bolo de 10 mL/kg de NG143.
- Las medidas del valproato son de la MHRA (Reino Unido). No se han cotejado con INFARMED ni con la EMA: **No verificado**.
- El módulo de adultos `status-epilepticus` queda fuera de esta reserva.
- Las cinco líneas están en inglés y sin traducir, como el resto de estos dos módulos.

## Hueco encontrado

Ningún módulo cubre la fiebre sin foco de 3 meses a 5 años: ni el semáforo de riesgo de NG143 ni la enfermedad de Kawasaki (fiebre de 5 días o más). No se añade aquí.

## Auditoría

Un agente aparte, sin conocer la clave ni cuál era la copia de control, comparó las cinco líneas con el texto de NICE, junto a una copia de control con ocho errores puestos a propósito.

- **Copia de control:** ocho de ocho detectados.
- **Líneas reales, primera lectura:** ninguna cifra, fármaco, vía ni «y/o» equivocados. Dos observaciones mayores (población demasiado estrecha en 3O-FI11 y clobazam sin alternativa en 3P-SE13), cinco menores y varias omisiones. Aplicadas.
- **Segunda lectura de lo cambiado:** ningún problema crítico. Una observación mayor (recomendar fenitoína sin recordar sus contraindicaciones, en la nota de 3P-SE12) y cuatro menores. Aplicadas; estos últimos cinco retoques no han tenido una tercera lectura.
- Es una comprobación entre agentes, no una revisión médica.

## Preguntas al propietario

1. **NICE-PED-02.** ¿Aceptas las líneas 3O-FI11 y 3O-FI12 (fiebre en menores de 3 meses, NICE NG143) como referencia separada, con CPS 2026 como vía de base? Recomendación: SÍ.
2. **NICE-PED-03.** ¿Aceptas las líneas 3P-SE11 a 3P-SE13 (estado epiléptico y crisis repetidas, NICE NG217) como referencia separada, con HSE 2025 como vía de base? Recomendación: SÍ.
3. **NICE-PED-04.** ¿Preparo, en otro PR en borrador, la fiebre sin foco de 3 meses a 5 años, con el semáforo de NG143 y la sospecha de Kawasaki? Recomendación: SÍ.

## Respuesta

El propietario respondió «Si» el 26/12/2026 (Bogotá) a esta pregunta, precedida de la recomendación «sí a todas»:

> ¿Aceptas las líneas de fiebre y de estado epiléptico del PR 421, y que prepare en otro PR en borrador la fiebre sin foco de 3 meses a 5 años con la sospecha de Kawasaki? Puedes responder «sí a todo» o indicar cuáles no.

| ID | Versión | Alcance | Respuesta |
|---|---|---|---|
| NICE-PED-02 | v1 | 3O-FI11 y 3O-FI12, referencia separada; CPS 2026, vía de base | Aceptada |
| NICE-PED-03 | v1 | 3P-SE11 a 3P-SE13, referencia separada; HSE 2025, vía de base | Aceptada |
| NICE-PED-04 | v1 | Preparar en otro PR en borrador la fiebre sin foco de 3 meses a 5 años y la sospecha de Kawasaki | Encargada |

No autoriza fusionar el PR 421, activar perfiles ni el uso asistencial.
