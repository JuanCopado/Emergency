# C46 · evidencia de auditoría final

SHA auditado: `61bae7d0b47278b9a78ec7d8414c3e1d4a0f1c22`. Solo datos sintéticos. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

Repetición del frontend: mismo comando de nueve archivos descrito en [la evidencia anterior](../c46/README.md), desde el nuevo checkout; resultado `frontend.txt`, 82 PASS.

Backend: carga con unittest de `test_c46_integrity_regressions`, `test_canonical_references`, `test_clinical_note_demographics_provenance`, `test_therapeutic_plan_workflow`, `test_privacy_document_guardrails` y `test_clinical_note_provenance`. Resultado `backend.txt`, 58 PASS.

Pruebas adicionales, desde la raíz:

```powershell
python evidence/c46-final/audit_export_guards.py
node evidence/c46-final/temporal-probe.mjs
node app/node_modules/vitest/vitest.mjs run src/treatment-plans/episodePlanFacts.c46-final.test.ts --root app --config c46.audit.config.ts --maxWorkers=2
```

La primera ejecución pasa seis tests. La última debe fallar tres tests en el SHA auditado: expone el residuo temporal, no es un fallo oculto del arnés. Se copiaron exactamente esas expectativas a la base `8d2a23a` y también fallan allí, sin alterar su producción. El test añadido solo está en la rama de auditoría final, no en el SHA auditado.

`typecheck.txt` vacío corresponde a `node app/node_modules/typescript/bin/tsc -b app --noEmit`, exit 0, ejecutado antes de añadir el test negativo. `static-verification.json` registra la verificación de hashes de los blobs previos y de los archivos protegidos. El manifest final usa hashes de blobs Git (con normalización de saltos de línea) para su comprobación entre sistemas.
