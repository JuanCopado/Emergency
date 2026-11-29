# Candidato consolidado — informe

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Candidato de revisión, no fusionar sin petición expresa.

## Identificación
- PR (borrador): JuanCopado/Emergency#152
- Rama: `claude/consolidated-candidate-20261129`, base `codex/v144-international-scope-20261116`
- SHA verificado en local: `c530903e296b368c97fb97c61a7e6d8422637e8d`; la corrección de CI está en `710a8b1`. Obtener el SHA definitivo con `git rev-parse origin/claude/consolidated-candidate-20261129`.

## Contenido (hechos)
| Origen | Contenido |
|---|---|
| #148 | Candidato unificado: flujo terapéutico, alertas, validación, tests, adaptación de comprobaciones de navegador |
| #149 | FAST por texto: resolvedor único de enrutado (`/fast`) |
| #150 | FAST por voz: dictado local con el mismo resolvedor, confirmación explícita |
| #151 | DISCHARGE: aviso de que tratamiento del episodio e infusiones IV no se trasladan al alta |
| 601f313 (Codex) | Concentración x1/x2/x4 desde base explícita, dosis fija sin cambios |
| Propio | Selector x1/x2/x4 en la propuesta de perfusión; fusión de parches sin campos en conflicto |

Los otros 12 commits de `feat/clinical-treatment-flow-20261129` ya estaban incluidos con otro hash; solo 601f313 era nuevo.

## Contrato de la propuesta de perfusión
Entrada (`facts.infusion_proposal`): `amount_mg`, `base_amount_mg`, `concentration_multiplier` (1, 2 o 4), `final_volume_ml`, `dose_mcg_min`.
- Un multiplicador distinto de 1 exige `base_amount_mg` explícito.
- Si llegan `amount_mg` y `base_amount_mg`, `amount_mg` debe igualar base x multiplicador; si no, el servicio rechaza.
- La interfaz envía base + multiplicador y nunca una cantidad calculada; el servicio recalcula cantidad, concentración y mL/h.
Salida: `base_amount_mg`, `concentration_multiplier`, y por opción `base_concentration_mcg_ml` y `base_rate_ml_h`. Esquema: `clinical/qa/clinical-note-schema.json`.

## Verificación
Local: `tsc -b --noEmit` sin errores; `vitest` 1318 pruebas OK; `npm run lint` 0 errores (9 avisos react-refresh); `validate_modules.py` OK. `unittest discover`: 2009 pruebas, 19 errores por falta de `fitz` en el contenedor (pruebas de PDF/imagen), no comprobado sin el cambio.
CI de #152: primera ejecución falló en `ui` por un fixture sin los campos nuevos (`tsc -b`); corregido en `710a8b1`. Resultado posterior: **pendiente de confirmar**.

## Reproducción
```bash
git fetch origin claude/consolidated-candidate-20261129
git checkout origin/claude/consolidated-candidate-20261129
cd app && npm ci && npx tsc -b --noEmit && npx vitest run && npm run lint
cd ../clinical && python3 scripts/validate_modules.py && python3 -m unittest discover -s tests -q
```

## No hecho / pendiente
- FAST responde solo con datos detectados y enrutado; falta conectar los motores de dosis y perfusión para respuesta directa.
- TREATMENT: exportación exacta y salidas VALIDAR / EDITAR Y VALIDAR sin cierre completo.
- TESTS más allá del anion gap; DISCHARGE: instrucciones individualizadas al paciente e informe profesional separado.
- Alertas de actualización de guías y reconciliación de patologías coexistentes: sin implementar.
- Contenido estructurado de Gemini: no conectado; los borradores científicos siguen fuera del uso operativo.
- Selector x1/x2/x4 sin comprobación en navegador (la hará el CI).
- Sin cambios en dosis, fórmulas, algoritmos ni decisiones clínicas aprobadas.

## Entrega a Gemini
Pendiente de CI en verde. Entregar: SHA definitivo, este informe, `clinical/qa/clinical-note-schema.json` y rutas `/api/clinical-note/therapy/{catalog,suggest,flow,preview,validate,tests/prepare,tests/calculate}`.
