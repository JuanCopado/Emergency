# C46 · pruebas reproducibles

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

Base exacta: `8d2a23a54e36ff34c5157fe779c6c36d6d1aa9d3`. Los mismos cuatro archivos nuevos de tests se copiaron al checkout separado `c46-pr232-baseline/Emergency`, sin modificar su código de producción. `before-frontend.txt` y `before-backend.txt` son de ese checkout; los `after-*` son de `codex/c46-pr232-audit`.

Desde la raíz de cada checkout:

```powershell
node app/node_modules/vitest/vitest.mjs run src/treatment-plans/episodePlanFacts.c46.test.ts src/treatment-plans/episodePlanFacts.f3.test.ts src/treatment-plans/episodePlanFacts.reconciliation.test.ts src/treatment-plans/evidenceRefs.test.ts src/clinical-note/integration/demographicFill.test.ts src/clinical-note/integration/demographicFill.c46.test.ts src/test/c46-demographics-provenance.test.tsx src/test/f4-demographics-fill.test.tsx src/test/clinical-note-therapy.test.tsx --root app --config c46.audit.config.ts --maxWorkers=2
python -m unittest discover -s clinical/tests -p test_c46_integrity_regressions.py
```

El arnés `app/c46.audit.config.ts` permite únicamente para los tests el destino real de `node_modules` compartido mediante junction; reutiliza la configuración del candidato. No es configuración de producción.

Los demás logs corresponden a `python -m unittest discover -s clinical/tests -p <archivo.py>`: `test_canonical_references.py`, `test_clinical_note_demographics_provenance.py`, `test_therapeutic_plan_workflow.py`, `test_privacy_document_guardrails.py`, `test_clinical_note_provenance.py`.

Typecheck: `node app/node_modules/typescript/bin/tsc -b app --noEmit`, salida vacía, exit 0. `git diff --check`, exit 0.

Resultado dirigido: frontend 76 PASS / 6 FAIL antes, 82 PASS después; backend nuevo 2 PASS / 2 FAIL antes, 4 PASS después. Backend existente después: 6+6+23+12+7=54 PASS. Total después: 140 PASS.

Los intentos `full-frontend.txt` y `full-backend.txt` fueron interrumpidos y NO acreditan una suite completa. El fallo de dermatología `DERM_SCAN_LINK_FORBIDDEN` se repitió en la base exacta: `before-unrelated-dermatology.txt`, 14 PASS / 1 FAIL. No se corrige fuera de alcance. `before-ui.txt` conserva el primer contraejemplo del proveedor de borrador; la comparación final del mismo test está en `before-frontend.txt`.

Solo datos sintéticos. La recarga de fuente se simula sustituyendo el snapshot de `canonical_references.catalog`; no se modifica ninguna guía real ni se usa la fecha del equipo para decidir temporalidad clínica. Las pruebas de revisión usan los recibos reales del workflow y contenido sintético, sin activar un servicio ni desplegar.
