# C47 · Auditoría de seguridad e integridad clínica de PR232

**Dictamen técnico P1.** En el HEAD publicado de [PR232](https://github.com/JuanCopado/Emergency/pull/232), una observación antigua o con unidad incompatible puede entrar en el contexto numérico del plan sin conflicto. Además, al pulsar «Aplicar», la nota acepta demografía que el propio texto declara incierta o contradictoria. La revisión de versión sigue funcionando en los controles ensayados. No corrige por sí sola estos errores de extracción.

| Identidad verificada | SHA |
|---|---|
| PR232 auditada en un checkout independiente | `8d2a23a54e36ff34c5157fe779c6c36d6d1aa9d3` |
| Base del diff F2/F3/F4 | `f5578c730ce76814768fd1315066bd98f5767ec9` |
| Auditoría C46 utilizada solo como fuente de pruebas | `53419e57b327042b8c969a48f01453be94f3e185` |
| main observado sin modificar | `4f37263f581c41874fd3253147e6679b0b0685d8` |

La rama de evidencia es `codex/c47-seguridad-pr232`. Los resultados corresponden al candidato de Claude, sin incorporar correcciones de otras ramas. Se usaron datos ficticios. Las prioridades califican el riesgo técnico del flujo observado. No se observó uso en pacientes.

## Hallazgos reproducidos

| ID y prioridad | Observación en el candidato e impacto | Corrección mínima propuesta |
|---|---|---|
| F2-01 · P1 · fuente distinta de la revisada | Con una pauta revisada y el ID NHS válido, cambiar el contenido resuelto del catálogo en memoria mantiene exportables JSON, PDF y DOCX. El JSON contiene la nueva URL con estado `verified`. Un mismo recibo puede amparar una referencia distinta. [Prueba y salidas](evidence/c47/export-probe.jsonl). | Incluir en el digest revisado la identidad, versión y contenido resuelto de cada fuente. Tras un cambio, exigir regeneración y revisión. Mantener intactos el detector y el tratamiento de IDs desconocidos. |
| F3-01 · P1 · fecha inferida | Sin fecha explícita de episodio, peso de enero 80 kg y de diciembre 62 kg dejan `weight=80`. Dos PA fechadas dejan la de enero. Se reproduce igualmente con ClCr, NIHSS y edad. En los cinco ejemplos el adaptador entrega el primer valor sin conflicto ni bloqueo por este motivo. Un valor antiguo queda disponible para adaptar el plan. [Salidas literales](evidence/c47/probe.jsonl). | Comprobar las fechas de cada campo antes de filtrar por la fecha inferida, incluidos los campos extraídos fuera de `item.facts`. Retener el campo ambiguo también después de conciliar y limpiar su copia local. Con fecha explícita, mantener la selección del episodio. |
| F3-02 · P1 · unidad incompatible | Tanto `PA 16/10 kPa` como `SpO2 92 % basal, PA 16/10 kPa` dejan `sbp=16, dbp=10` sin conflicto. El patrón de PA solo reconoce el sufijo mmHg y admite que falte. Ignora kPa y aplica la unidad implícita. Así pasan las cifras sin conversión al contexto que espera mmHg. El patrón ya existía en la base y también afecta a la selección por cláusula de F3. [Contraejemplo](evidence/c47/additional.test.tsx.txt). | Distinguir unidad ausente de unidad escrita no compatible. En el segundo caso conservar el literal y bloquear PAS/PAD y los valores locales derivados. No introducir una conversión clínica automática. |
| F4-01 · P1 · contradicción o duda dentro de una frase | Tras pulsar «Aplicar» en la UI real, tanto «Paciente de 52 años o de 60 años» como «Paciente de 52 años (edad no confirmada)» completan edad 52. «Varón de 52 años y mujer de 60 años» deja edad 52 y sexo masculino. El primer literal se trata como suficiente y oculta la ambigüedad del sujeto o valor. [Aserciones de UI](evidence/c47/frontend.txt). | Retener el campo si el mismo fragmento contiene una alternativa, una segunda identidad sin atribución inequívoca o un calificador de duda sobre el dato. Conservar la frase completa para revisión y mantener la regla de no sobrescribir. |
| F4-02 · P1 · fragmento corregido | Tras editar «Varón de 52 años» a «Mujer de 60 años», el extractor todavía ofrece datos del original. Con otra fuente concordante con el original tampoco computa correctamente el conflicto. Puede volver a proponer información ya rectificada. [Regresiones de edición](evidence/c47/frontend.txt). | Excluir del completado los metadatos de la versión anterior. Contar las contradicciones del texto efectivo y exigir que la cita corresponda a la versión ofrecida. |
| F4-03 · P2 · cita caducada en el borrador | Cambiar el texto fuente después de completar los campos mantiene la cita original de 52 años. El serializador compara únicamente el escalar ocupado y permite conservar la atribución antigua. El test del proveedor observa la cita que debería haberse retirado. | Invalidar la procedencia al cambiar la fuente de integración o el texto original. Conservar los campos ocupados para revisión. |
| F4-04 · P2 · discrepancia aceptada por el servidor | Una nota sintética con edad estructurada 45 y procedencia de 60 años se exporta en los tres formatos. El JSON conserva ambos valores incompatibles. No existe una comprobación equivalente al validar el valor de procedencia contra el encuentro. [Salida del servidor](evidence/c47/export-probe.jsonl). | Añadir un STOP compartido por revisión y exportación cuando el valor o la unidad de edad, o el sexo, no concuerden con el encuentro. Revalidar los tres formatos. |

Las correcciones de fuente, PA/peso fechados, fragmento editado, caducidad de la cita y correspondencia en servidor ya tienen trabajo separado en C46. [Su auditoría](https://github.com/JuanCopado/Emergency/blob/53419e57b327042b8c969a48f01453be94f3e185/CODEX_C46_AUDITORIA_FINAL_61BAE7D0.md) documenta el residuo de ClCr, NIHSS y edad. La unidad kPa y el completado en una frase ambigua se comprobaron aquí en PR232. No se atribuye su cierre o persistencia al HEAD de otra rama.

## Controles que pasaron y alcance

- **F2.** El contrato exige catálogo e ID y rechaza título, URL y hash adicionales. El servidor resuelve contra los tres catálogos locales. Los IDs desconocidos permanecen sin título ni URL verificados. La referencia NHS estructurada exportó correctamente con pauta revisada. Su copia en texto libre y los identificadores sintéticos etiquetados continuaron activando el detector. La política completa de privacidad tiene el mismo blob Git en la base y en PR232, `e4135459662c10bddb166ee58110ef86ca5f6830`. El cambio del catálogo en la prueba de F2-01 simula una recarga de fuente controlada por el servidor. No demuestra suplantación desde el cliente.
- **F3.** En una sola línea se conservan PA 124/76 y peso 80 kg y se excluye la SpO₂ basal. Dos pesos discordantes sin fecha bloquean el plan. Peso sin unidad o en libras no aporta valor numérico. El control con fecha explícita selecciona la PA correspondiente. Las pruebas de revisión por versión bloquean el uso de recibos obsoletos tras editar el caso.
- **F4.** Pasan la extracción única con cita y fuente, los campos ausentes, el respeto de destinos ya ocupados y los conflictos separados en frases reconocidas. Pasan las comprobaciones existentes de procedencia en documentos, sin que ello certifique que el contenido citado sea correcto.
- **Separación de etapas.** Las pruebas de UI comprueban el gesto de aplicar y leen los campos resultantes. Para F3 se midieron `episodePlanFacts`, `contextForPlan` y `episodeActionBlocks`. [CompleteFourPlan](app/src/treatment-plans/CompleteFourPlan.tsx) pasa ese contexto al constructor del plan antes de la revisión por acción. No se infiere de ello que todo caso produzca una dosis o una exportación. Las pruebas del servidor verifican por separado el recibo y la salida efectiva de bytes. Pasó el bloqueo de tratamiento legado sin pauta revisada y de ediciones posteriores de una pauta revisada.

## Reproducción y resultados

Desde un checkout de la PR con las dependencias de `app` instaladas, copiar `evidence/c47` desde la rama de auditoría. El arnés también necesita el objeto Git de la auditoría C46 indicado en la tabla. El comando de repetición materializa temporalmente solo los tests y su configuración y devuelve un código de error cuando se reproducen las regresiones.

```sh
python evidence/c47/replay.py
node evidence/c47/probe.mjs
python evidence/c47/export_probe.py
```

| Batería dirigida | Pasan | Fallan |
|---|---:|---:|
| [Frontend](evidence/c47/frontend.txt) | 76 | 13 |
| [Backend](evidence/c47/backend.txt) | 49 | 2 |
| Total | **125** | **15** |

Las 15 aserciones de test fallidas se agrupan en los siete hallazgos anteriores. Las sondas JSON son evidencia complementaria y no se suman al total. Los cuatro contraejemplos adicionales ejercitan PA con unidad incompatible y tres variantes de demografía al aplicar. Las advertencias de React en el arnés de UI están en el registro. Las aserciones fallan por el valor de los campos. No se repitió la CI completa ni se cambiaron fórmulas, fuentes clínicas, configuración de runtime o código de producción.

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Sin fusión ni despliegue.
