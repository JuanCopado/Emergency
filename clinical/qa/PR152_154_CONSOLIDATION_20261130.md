# PR152–154 · consolidación técnica aislada

Receptor: PR154 `e1cd4d8ab7376fe03188f7377a447980dba22449`. Origen adicional: commit Claude `2c1e2ff4186247e104dab36ca07f31b621abd66a` en PR152, descendiente de `7cf9a0ad2a52bb4d6014f5b97726dc4ae4b43d75`. PR153 `25c6fa52118e05097bd29d367379eb629463ac5f` y PR154 ya contienen las once decisiones aprobadas, once candidatos de revisión y las 21 correcciones enumeradas del cierre INTL-06. Esta rama incorpora del commit Claude sus cuatro resolvedores, pruebas de frontera y las conexiones del evaluador de casos, sin reimportar sus once archivos de perfiles previos a INTL-06.

## Fuente única y versiones

`profile-adjudication-prep-20261130-v6.json` apunta exclusivamente a los once archivos vigentes en `profile-candidates-v5/`; sus hashes siguen correspondiendo a esos archivos. En ese directorio permanecen además cuatro versiones anteriores, en total 15 JSON. El directorio `profile-candidates-v6/` creado por Claude en PR152 no se duplica aquí: su árbol original queda conservado en Git por el SHA `2c1e2ff...`. Los once archivos de ese árbol difieren de los once actuales únicamente en `national_pharmacological_and_regulatory_adapters`; las correcciones INTL-06 de PR154 tienen precedencia. La lista de cuatro decisiones incorporadas y su nota de procedencia se recuperan del índice Claude sin alterar los perfiles.

El índice ahora distingue 21 correcciones enumeradas de la conformidad INTL-06 global: PE/DVT ES y PT, síncope ES/PT/US y SSTI PT conservan seis hallazgos. Tres perfiles llevan `intl06_national_adapters_closed=false`; los otros ocho, `true`. La prueba de integración compara cada fila con `intl03_layers.conformance`; 0/11 candidatos están listos para activación. Continúan los cuatro residuales documentales INTL06-03/05/08/12 y los bloqueos de contenido y validación clínica del [recibo PR154](INTL06_CLOSURE_RECEIPT_20261130.md).

## Código conectado y límites

Los resolvedores aprobados de síncope, asma/magnesio, tamsulosina y absceso están en `clinical/scripts/owner_decision_resolvers_20261130.py`. El evaluador **de revisión** de síncope llama al resolvedor para la bradicardia, pausas y bloqueo AV, aplica las condiciones de telemetría y nunca aplica automáticamente la exención del atleta. El evaluador **de revisión** de absceso reutiliza su resolvedor: sin constancia de drenaje no ofrece decisión antibiótica; con datos incompletos devuelve `not_evaluable`; las cefalosporinas propuestas se bloquean. Asma/magnesio y tamsulosina tienen pruebas de frontera pero no están conectados a runtime. No se importan resolvedores desde rutas de producto; no hay activación clínica ni nueva pauta.

La matriz de alta y el cierre de alertas siguen siendo revisión documental. El trabajo funcional de FAST, TESTS, TREATMENT, ALERTAS y DISCHARGE continúa en sus rutas existentes y requiere incrementos propios; este candidato no lo declara completo. Los controles de exportación, edición y validación de esas rutas no se sustituyen por la mera presencia de perfiles.

Pruebas focales antes de CI: 109 PASS de decisiones, casos, v6 e INTL; `validate_modules.py`: 131 módulos resueltos. Los hashes del índice y los cuatro guardas de runtime permanecen comprobados por las suites de PR154. CI del SHA publicado se registra en la PR candidata. `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE`.
