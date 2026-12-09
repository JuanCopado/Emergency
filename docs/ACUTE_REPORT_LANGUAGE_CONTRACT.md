# Contrato técnico · idioma del informe de farmacología aguda (v0.1-draft)

Estado: **BORRADOR DE CONTRATO · NO IMPLEMENTADO**. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
Ninguna traducción automática queda validada por este documento.

## 1. Situación de partida (verificada en código)
- **Origen del informe.** El informe humano de `clinical/scripts/acute_medication_api.py` (`_human_report`) existe en la rama de PR229. Reproduce `monitoring_and_warnings`, que es `row['source']['body']`: el cuerpo íntegro de la sección `## <module>` del bundle canónico (`_section`). Sale en el idioma del original, con `REPORT_LANGUAGE_NOTICE` («TRADUCCIÓN CLÍNICA PENDIENTE») en vista previa, impresión, JSON, PDF y DOCX.
- **Borradores de traducción.** Están en la rama de PR230, en `app/src/clinical-guides/clinicalTranslations/<guideId>.json`, con el contrato de `guideLanguage.ts`:
  - `canonicalBlocks(sectionBody)`;
  - hash FNV-1a 32 bits por bloque;
  - `protectedTokens` 1:1;
  - `review: machine_draft_unreviewed`, `reviewedBy: null`.
- **Coincidencia de identificadores.** `guideId` coincide con `source.module`, y el `sectionBody` de la guía es el mismo cuerpo de sección. Los dos lados ya comparten la unidad de texto.
- **Separación actual.** La interfaz aguda (`AcuteMedications.tsx`) no consulta `translationCatalog`. Las dos piezas viven en bases distintas.

| Módulo fuente del informe agudo | Pautas | Borrador es | Borrador pt-PT |
|---|---|---|---|
| anticoagulation-reversal (canónico en español) | 22 | no aplica (original) | no |
| status-epilepticus | 8 | sí | sí |
| anaphylaxis | 6 | sí | sí |
| diabetic-ketoacidosis-hhs | 4 | no | no |
| adult-arrhythmias | 2 | no | no |
| adult-cardiac-arrest | 2 | sí | sí |
| sodium-emergencies | 1 | no | no |
| traumatic-intracranial-mass-effect | 1 | no | no |

## 2. Invariantes (no negociables)
1. **Registro íntegro intacto.** El `snapshot` (entradas, resultado y fuente) y su huella SHA-256 se calculan siempre sobre el original y no cambian por el idioma.
2. **Original siempre presente.** La exportación JSON conserva siempre `source.body` original completo. La traducción se añade como un campo aparte; nunca sustituye el original.
3. **Nada traducido que no sea prosa de la fuente.** Dosis, unidades, resultado calculado, guardas, avisos del motor, `next_actions` y `limitations` no se traducen en este contrato. Solo cubre la prosa de la fuente: `monitoring_and_warnings` y, opcionalmente, el preámbulo.
4. **Coincidencia exacta por bloque.** Un bloque se muestra traducido solo si se cumplen tres condiciones:
   - el hash FNV-1a del bloque original es igual a `blocks[].source`;
   - los `protectedTokens` del borrador coinciden con los del original;
   - el idioma pedido existe en `locales`.
5. **Todo o nada por sección.** Si un solo bloque de la sección no cumple el punto 4, la sección entera se emite en el original con `REPORT_LANGUAGE_NOTICE`. No se mezclan bloques traducidos y originales dentro de una sección.
6. **Estado visible y persistente.** Una sección traducida lleva este rótulo en todas las salidas: «BORRADOR DE TRADUCCIÓN AUTOMÁTICA · SIN REVISIÓN CLÍNICA · `machine_draft_unreviewed`». Solo un borrador `clinically_reviewed` con `reviewedBy` no nulo puede omitir el aviso de pendiente.
7. **Original a un paso.** En pantalla, el original es accesible con una acción explícita del usuario. En PDF y DOCX se indica que el original íntegro está en el JSON, con la huella.
8. **Sin inferencia de idioma.** El idioma lo pide la petición; no se deduce de la interfaz, el país ni el hospital. Por defecto se emite el original.

## 3. Interfaz propuesta
- **Petición** (`calculate_request`): campo opcional `report_language` (BCP-47: `es`, `pt-PT`…). Si falta o es el idioma del original, el comportamiento es el actual.
- **Respuesta** (`report`), añadido sin romper nada:
  ```json
  "language": {
    "requested": "pt-PT",
    "source_language": "en",
    "sections": [{"key": "monitoring_and_warnings", "module": "status-epilepticus",
                  "status": "machine_draft_unreviewed" | "original_pending" | "original",
                  "reason": "hash_mismatch" | "token_mismatch" | "locale_missing" | null,
                  "draft_file": "app/src/clinical-guides/clinicalTranslations/status-epilepticus.json",
                  "draft_sha256": "<sha256 del archivo de borrador>"}]
  }
  ```
- **Fuente única de borradores.** El backend lee el mismo JSON que la PWA. No hay copias divergentes, y `draft_sha256` liga el informe al borrador concreto.
- **Implementación prevista.** Un comparador Python de bloques y tokens equivalente a `guideLanguage.ts`, con pruebas cruzadas sobre los mismos casos en TypeScript y en Python.

## 4. Pruebas de aceptación (antes de implementar en runtime)
1. Hay borrador válido es/pt-PT para `status-epilepticus`: la sección se traduce y lleva el rótulo; el JSON contiene el original íntegro; la huella es idéntica a la de la petición sin idioma.
2. Se altera un bloque canónico (cambia el hash): la sección vuelve al original con el aviso y `reason: hash_mismatch`.
3. Se altera una cifra del borrador: `token_mismatch` y vuelta al original.
4. Módulo sin borrador (por ejemplo `sodium-emergencies`): `locale_missing` y salida idéntica a la actual.
5. El rótulo es el mismo en vista previa, impresión, JSON, PDF y DOCX.
6. Dosis, unidades, resultado y guardas son idénticos byte a byte con y sin `report_language`.

## 5. Dependencias y decisiones del propietario
- **Integración.** La implementación necesita a la vez el informe humano (PR229) y los borradores (PR230). El orden de integración de las bases lo decide el propietario; no se mezclan automáticamente.
- **D1.** Confirmar el alcance: solo `monitoring_and_warnings`, o también el preámbulo.
- **D2.** Confirmar «todo o nada por sección» frente a «por bloque».
- **D3.** Confirmar el rótulo bilingüe de la sección traducida.
- **D4.** `anticoagulation-reversal` (22 pautas, canónico en español) necesita un borrador pt-PT antes de que el informe en portugués aporte algo para ese módulo.
