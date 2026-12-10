# C46 · auditoría final independiente del SHA 61bae7d0

**10/12/2026 · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.**

**Dictamen: NO se acredita el cierre completo de los cinco defectos.** C46-01, C46-03, C46-04 y C46-05 quedan verificados en su alcance. C46-02 corrige PA/peso, pero conserva un **residuo P1 de temporalidad en ClCr, NIHSS y edad**, reproducido en el canal de hechos que alimenta los planes. Las guardas de revisión/exportación ensayadas siguen bloqueando recibos y versiones inválidos; no sustituyen la detección del dato temporalmente ambiguo.

## Identidad y método

- SHA auditado, completo: `61bae7d0b47278b9a78ec7d8414c3e1d4a0f1c22`, remoto `codex/c46-pr232-audit`, verificado antes de empezar. Checkout nuevo desde ese objeto, sin modificaciones de producción.
- Base de comparación: `8d2a23a54e36ff34c5157fe779c6c36d6d1aa9d3`. Las tres nuevas expectativas temporales se ejecutaron también en un checkout separado de esta base.
- Rama de documentación/pruebas de auditoría: `codex/c46-final-audit-61bae7d0`. No modifica la rama auditada ni main.
- main observado: `4f37263f581c41874fd3253147e6679b0b0685d8`.
- Se revisaron los cinco diffs de producción, sus consumidores, las rutas de revisión/exportación y los tests. Se verificaron los hashes de los blobs Git del manifest anterior y se repitieron las pruebas dirigidas, añadiendo contraejemplos propios. No se toma el informe anterior como prueba suficiente de cierre.
- Esta es una comprobación técnica independiente de la evidencia previa en otro checkout; no se presenta como firma de un segundo auditor humano ni como validación médica.

## Cierre por defecto

| Defecto | Resultado | Comprobación final |
|---|---|---|
| C46-01 · snapshot canónico y revisión | **CERRADO en el flujo de pauta auditado** | El digest incluye la resolución del servidor. Cambiar una URL del snapshot, incluso manteniendo los hashes simulados, invalida la versión y bloquea los tres formatos por API y exportadores directos. La prueba anterior de recarga con título/hash también pasa. La pauta revisada vigente con NHS sigue exportando. |
| C46-02 · selección temporal | **PARCIAL · P1 residual** | PA y peso de distintas fechas quedan retenidos y limpian el contexto local, incluso invirtiendo el orden. La misma protección no alcanza ClCr/NIHSS/edad: se conserva el primer valor fechado, sin conflicto ni bloqueo del plan. Ver F-A01. |
| C46-03 · demografía de fragmentos editados | **CERRADO** | No se reaplica la demografía original del fragmento corregido. El texto efectivo editado cuenta para detectar contradicción con otra fuente no editada. No se completa ni sobrescribe por inferencia. |
| C46-04 · procedencia después de editar el caso | **CERRADO en el alcance de las fuentes del borrador** | Cambiar el texto del caso revoca la cita y conserva los campos ocupados. El código también invalida por cambios de documentos/overrides y mantiene la invalidación de revisiones/contextos por edición. El test del proveedor real y las regresiones de revisiones obsoletas pasan. |
| C46-05 · correspondencia demográfica en servidor | **CERRADO** | `DEMOGRAPHICS_PROVENANCE_MISMATCH` es STOP y bloquea edad o sexo incompatibles con el encuentro en las seis entradas de salida comprobadas. La comprobación está en `validate_for_analysis`, compartida por revisión y exportación. No autentica la verdad externa de la cita. |

## F-A01 · P1 · temporalidad incompleta en el canal de planes

Sin `integration.episodeDate`, se reproducen estos casos sintéticos en el SHA auditado:

| Texto original | Resultado observado | Resultado exigido por la guarda temporal |
|---|---|---|
| `ClCr 40 mL/min (2026-01-01). ClCr 80 mL/min (2026-12-10).` | `values.crcl="40"`; contexto de plan `crcl="40"` | Retener el valor hasta aclarar fecha/procedencia; no seleccionar enero automáticamente. |
| `NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).` | `values.nihss="5"`; contexto de plan `nihss="5"` | Retener el dato temporalmente ambiguo. |
| `Varón de 52 años (2026-01-01). Varón de 60 años (2026-12-10).` | `values.age="52"`; contexto de plan `age="52"` | Bloquear el dato contradictorio; no inferir cuál corresponde al episodio. |

En los tres casos: **`conflicts=[]`, `blocking=false` y ningún bloqueo de plan por `episodeActionBlocks`**. El contexto local inicial para el campo estaba vacío: los valores proceden de la extracción, no de un dato manual mantenido por el arnés.

Causa localizada: [episodePlanFacts.ts](app/src/treatment-plans/episodePlanFacts.ts), mapa `FACT_FIELDS` en línea 66 y censo de fechas en líneas 229–240. La reparación recorre exclusivamente `item.facts` y sus claves `bp/spo2/weight/glu`. La edad y los campos reconocidos por `explicit` se incorporan por otras vías y no quedan en ese censo. La primera fecha inferida del documento filtra los datos posteriores antes de la selección; el residuo no genera un conflicto compensatorio.

Alcance del riesgo: [CompleteFourPlan.tsx](app/src/treatment-plans/CompleteFourPlan.tsx), líneas 15–17, pasa ese contexto a `verifiedFourPlan` antes de la revisión por acción. [verifiedFourPlan.ts](app/src/treatment-plans/verifiedFourPlan.ts), líneas 28 y 158, consume ClCr y NIHSS. Por tanto, la guarda no garantiza que el contexto de adaptación/cálculo excluya observaciones antiguas. No se ejecutó una prescripción real ni se habilitó ninguna función en runtime para demostrarlo. La protección demográfica de `demographicFill` no protege por sí sola esta extracción independiente de edad del adaptador.

**Reproducción:** [test negativo](app/src/treatment-plans/episodePlanFacts.c46-final.test.ts), tres FAIL; [log del SHA auditado](evidence/c46-final/residual-tests.txt); [log de la base](evidence/c46-final/residual-tests-base-8d2a23a.txt), también tres FAIL. [Probe literal con salida JSON](evidence/c46-final/temporal-probe.jsonl). Es un residuo preexistente de la base, no una regresión introducida por los cambios de procedencia o el nuevo digest.

Reparación propuesta, **NO implementada en esta auditoría**: extender la comprobación contextual de temporalidad a todos los campos incorporados al contexto, conservando literal, unidad y procedencia y aplicando la retención después de la conciliación. Mantener el caso con fecha explícita y las decisiones clínicas aprobadas; no elegir automáticamente la fecha más reciente ni usar el reloj del sistema. Los nuevos tests dejan verificable el defecto para una tarea de corrección aislada.

## Revisión y exportación

Se confirmó la cadena `validate_for_analysis → validate_for_export → export_note_bytes / export_json / export_pdf / export_docx`. Para las pautas, `export_findings` comprueba generación, contenido, contexto, fuentes, confirmaciones y recibo firmado de esta versión.

Los seis tests adicionales de [audit_export_guards.py](evidence/c46-final/audit_export_guards.py) verifican:

- Positivo vigente: JSON con URL resuelta del catálogo, PDF con cabecera `%PDF` y DOCX con firma ZIP.
- Recibo de revisión ausente o falsificado: las tres salidas por API y sus tres exportadores directos rechazan con `export blocked`.
- Cambio posterior del caso o de una sección de la pauta: mismas seis entradas bloqueadas.
- Cambio de la URL canónica tras revisar: mismas seis entradas bloqueadas.
- Edad o sexo incompatibles con su procedencia: STOP y mismas seis entradas bloqueadas.
- Omisión de la pauta conservando tratamiento en el canal legado: exportación bloqueada.

También pasan las regresiones existentes de recibo copiado, cambio de caso/idioma, privacidad en texto editado, confirmaciones falsas, borrador incompleto, respuestas tardías y salida obsoleta. No se encontró un bypass de estas guardas en los casos ensayados. **No significa que detecten F-A01:** un contexto extraído erróneamente puede presentarse para revisión sin que se haya señalado su ambigüedad temporal.

## Resultados y evidencia

| Ejecución en esta auditoría | Resultado |
|---|---|
| Nueve archivos dirigidos de frontend del candidato | **82 PASS** |
| Seis módulos dirigidos de backend del candidato | **58 PASS** |
| Nuevas comprobaciones independientes de exportación | **6 PASS** |
| Nuevos contraejemplos temporales | **3 FAIL**, intencionadamente conservados como evidencia del P1 |
| Typecheck del SHA auditado, `tsc -b app --noEmit` | PASS, exit 0 |
| Hashes de evidencia previa e igualdad de política de privacidad/catálogos/orquestación | PASS |

Total de pruebas en el candidato: **146 PASS / 3 FAIL**. La ejecución separada de los tres negativos en la base no se suma a ese total. No se repitió la suite completa: no aporta cierre de este P1, y la entrega anterior ya declaraba el intento incompleto y el fallo ajeno de dermatología. No se acredita un CI global verde.

El detector `labelled_identifier` y la política completa de privacidad permanecen idénticos a `8d2a23a`; siguen pasando los negativos de identificadores sintéticos y suplantación por título/URL/hash. IDs desconocidos conservan `not_verifiable`, sin fuentes inventadas. No cambian catálogos canónicos, aritmética ni ORQUESTACION.json.

Los registros nuevos están en [evidence/c46-final](evidence/c46-final/README.md); el manifest identifica SHA auditado, tamaño y SHA-256 de los blobs Git depositados. El informe anterior se conserva como histórico, sin sustituir sus resultados ni ocultar el límite hallado.

## Estado final

Auditoría terminada; **cierre técnico global rechazado por F-A01**. No se corrige código de producción en una tarea de auditoría ni se reabren decisiones médicas previas. La revisión individual y la autorización de liberación clínica siguen siendo necesarias. El SHA auditado permanece intacto; esta rama contiene solo documentación y tests/evidencias. Sin cambios en main, sin habilitar cálculos, sin fusión y sin despliegue. **runtime_allowed=false.**
