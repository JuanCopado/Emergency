# INTL-06 · seis adaptadores residuales · revisión aislada

Base de esta incorporación: PR155 `05eeee41f20c89beb0622319b8a582191d168b64`. Los adjuntos Gemini aportaron seis filas de contrato, un índice con hashes previstos, once expedientes de admisión y un documento P1. Solo las seis filas y los once expedientes de revisión se incorporan aquí. El P1 queda fuera de este delta. El JSON de cierre contiene un `unattached_repo_files_audit` histórico que describe erróneamente `INTL06_CLOSURE_RECEIPT_20261130.md` como ausente; el archivo sí existe en el checkout. El original se conserva sin reinterpretar esa nota como estado actual.

## Cambios y comprobación

Se añadieron `contract_status` y `extrapolation_guard` únicamente a PE/DVT ES/PT, síncope ES/PT/US y SSTI PT. El estado PT preexistente de síncope no se reescribió materialmente. Ninguna otra sección de esos tres perfiles cambió. Los otros ocho perfiles son idénticos byte a byte al SHA base. El índice v6 mantiene sus ocho hashes y usa los SHA-256 calculados de los tres archivos incorporados:

| Perfil | SHA-256 incorporado | SHA-256 del índice adjunto |
| --- | --- | --- |
| PE/DVT | `c608227e24866439024f55ce71929e997458ad73913f3b7cd13c7047995cbf65` | `91c2b5bc0a5a9ca0f59e8466ba5f7a3d4f33e979636d47864f1715c0d89ece2f` |
| Síncope | `4f9743a492d8a726dd61c10070d00c3eea59108140cf1b7fae643214f6b85677` | `b2f1da89ba0646cf2ba15176c5e537334484ec49ceaa09a92c83ee2f7a3583dc` |
| SSTI | `fa0a0dcd83adcc2c92052cf91e34bf848b1789124fe12438b8be36a47762ba4c` | `9b6b406eee4b3c4b40e4dc10b5bace7ef5963559d82104079288799235dc776c` |

Los tres JSON de perfil que generaron los hashes del índice adjunto no se entregaron. Por ello, esos hashes no se atribuyen a archivos que no pudimos cotejar. El índice del candidato se liga a los bytes efectivamente presentes. `assess_v6` y `intl03_layers.conformance`: 11 perfiles; INTL-01–07 **0 hallazgos cada uno**; hashes/estructura **0 problemas**; decisiones **0 problemas**; admisión **0/11**. El cierre estructural no equivale a validación de cada afirmación de producto o ley del dossier ni activa runtime.

## Contraste con OpenCode y regresiones clínicas

El manifiesto de OpenCode `docs/coordination/pt-rcm-resgate-20261129/MANIFESTO_RCM_PT.json` coincide por bytes y SHA-256 con los tres PDF locales de colchicina, nitrofurantoína y Actilyse. La lectura de texto de colchicina confirma el contraste ya documentado en `VERIFICACION_CLAUDE_20261130.md`; el resolvedor PT existente conserva `NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED`, el bloqueo renal aprobado y la alerta de no usar antidiarreicos. Las pruebas de ese resolvedor pasan. El RCM de Gtn PT no está entre los PDF recuperados: permanece pendiente la paridad textual de §10.

El cierre PE/DVT modifica solo adaptadores ES/PT. Siguen visibles en `assess_v6`: falta de instrucción de dosis olvidada de rivaroxabán en alta, subcategoría AHA/ACC sin cotejo y teléfono 112 fijo. CAP no cambió y mantiene el conflicto de estabilidad ATS 2025 Tabla 6 y el 112 fijo. El detector también conserva 112 fijo en croup, asma, COPD, FA y síncope. STEMI mantiene la agrupación de Wellens con equivalentes de reperfusión. Son límites materiales frente a los expedientes Gemini, que declaran vacía la lista de discrepancias de CAP y STEMI. No se retiran los bloqueos para hacer coincidir los expedientes.

## Expedientes y primera revisión individual

Los once expedientes Gemini se almacenan íntegros como **autorrevisión**, sin admisión automática. Sus propuestas de `ADMISION_TOTAL_CANDIDATE` no sustituyen los detectores ni la revisión humana independiente. Para la primera adjudicación individual se preparan estos alcances, sin declararlos admitidos:

- **Cólico/ITU adulto:** revisión del núcleo y productos con los RCM ya recuperados; la frontera exacta de 5,0 mm de tamsulosina sigue `not_evaluable` por discrepancia entre texto aprobado y fuente. Validación clínica independiente obligatoria.
- **SSTI adulto:** revisión del núcleo y adaptadores con exclusión de cotrimoxazol, clindamicina y cefalexina PT sin RCM nacional cerrado. Validación clínica independiente obligatoria.
- **EAP adulto:** revisión del núcleo, sin certificar la paridad §10 del PDF PT de Gtn ni disponibilidad local de torasemida IV/ISDN IV en ES. Validación clínica independiente obligatoria.

Los demás perfiles mantienen sus bloqueos de contenido y producto en `assess_v6`; ningún expediente habilita alta automática, promoción IV a domicilio o runtime. Las once decisiones médicas ya aprobadas permanecen en su registro y no se vuelven a solicitar. `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE`.
