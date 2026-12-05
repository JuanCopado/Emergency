# MED-TEP-FONDA-RENAL-20261205 · v1 — Decisión médica del propietario

| Campo | Registro |
| --- | --- |
| ID y versión | `MED-TEP-FONDA-RENAL-20261205` · `v1` |
| Decisión | **SÍ — ACEPTACIÓN MÉDICA EXPLÍCITA SOLO PARA ESTE ALCANCE** |
| Momento | 5 de diciembre de 2026 · mensaje del propietario a las **18:22:17 UTC** |
| Propietario | Médico propietario de Emergency |
| Texto literal aceptado | «SÍ. Apruebo MED-TEP-FONDA-RENAL-20261205 v1: no proponer automáticamente fondaparinux en TEP con peso >100 kg y ClCr de 30 a 50 mL/min inclusive; exigir valoración individual, mantener alternativas apropiadas y conservar las reglas de los demás perfiles. Registra la decisión en Emergency y continúa con la revisión clínica.» |
| Contexto | TEP del adulto; fondaparinux; combinación de **peso superior a 100 kg** y **aclaramiento de creatinina (ClCr) entre 30 y 50 mL/min, incluidos los extremos renales** |
| Candidato histórico señalado | `05595d6df5c90e174684feb9862b276d8b367a3a`, identificado por la ficha de conciliación. Su disponibilidad/implementación no se presupone en esta rama de registro. |
| Fuente de la propuesta | [DECISIONES_CLINICAS_PARA_REVISION.md](https://docs.google.com/document/d/1xKfNxo-sP5MT3tx4WLbpc_LrgUZL0Cf3/edit), MED-TEP-FONDA-RENAL-20261205 |
| Fuente farmacológica consignada | [EMA, Arixtra, ficha técnica UE, secciones 4.2 y 4.4](https://www.ema.europa.eu/en/documents/product-information/arixtra-epar-product-information_en.pdf#page=44). La aprobación no acredita nueva lectura integral en esta entrega. |
| Estado de implementación | **DECISIÓN REGISTRADA; CAMBIO FUNCIONAL Y QA PENDIENTES** |
| Uso asistencial | `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false` |

## Regla aprobada, con límites

**Si y solo si** concurren peso **>100 kg** y ClCr **30–50 mL/min (inclusive)** en el perfil relevante de TEP, no generar **pauta automática de fondaparinux**. Mostrar incertidumbre y necesidad de **valoración individual**; mantener disponibles alternativas anticoagulantes apropiadas al contexto cuando estén respaldadas por el procedimiento y sus requisitos.

**No** etiquetar fondaparinux como contraindicado universalmente en ese subgrupo; la decisión afecta a la automatización de la pauta, no establece una prohibición farmacológica general.

**No modificar** las reglas vigentes para otros pesos/valores renales, las contraindicaciones existentes (incluido ClCr <30 mL/min cuando corresponda al producto), ni otros tratamientos de TEP. No reutilizar esta regla para diagnosticar TEP o alterar fibrinólisis/reperfusión; conservar restricciones del producto y del estado hemodinámico.

Los datos de peso y ClCr obtenidos de una nota clínica libre deben reutilizarse sin formularios duplicados, conservando procedencia, unidad, fecha y conflicto; no inferir ClCr de un valor de eGFR indexado.

## Pruebas sintéticas exigidas a la implementación

| Escenario | Comportamiento |
| --- | --- |
| Adulto estable, 110 kg, ClCr 40 mL/min, fondaparinux seleccionado | Sin pauta automática de fondaparinux; motivo y valoración individual |
| Peso 110 kg, ClCr 30 mL/min | Misma guarda |
| Peso 110 kg, ClCr 50 mL/min | Misma guarda |
| Peso 110 kg, ClCr 55 mL/min | Mantener lógica ya aceptada del perfil, bajo sus demás controles |
| Peso 110 kg, ClCr 29 mL/min | Respetar la exclusión/contraindicación del producto aplicable |
| Peso 100 kg, ClCr 40 mL/min | No aplicar esta guarda por peso >100; mantener otras advertencias y controles renales existentes |
| Peso o ClCr desconocidos, discordantes o eGFR en lugar de ClCr | No afirmar elegibilidad calculada; aclaración focal y salvaguarda de datos esenciales |
| Datos procedentes de texto libre y modificados tras revisión | Misma guarda en el plan; invalidar revisión previa si cambia un dato crítico |

## Delimitación y continuación

La autorización **no** es aprobación clínica de todos los regímenes ni de los 18 planes completos. En una rama aislada, localizar el candidato exacto, implementar únicamente la guarda pertinente y las pruebas de regresión; verificar resultados por SHA y CI. No solicitar de nuevo la misma decisión. No fusionar, desplegar, alterar `main` ni promover estados clínicos por registrar esta aceptación.
