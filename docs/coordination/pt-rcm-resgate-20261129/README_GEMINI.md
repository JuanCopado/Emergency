# ENTREGA A GEMINI — Revisión farmacológica de RCM portugueses (Infomed)

## Contexto
Campania de rescate documental solicitada: recuperar los RCM (Resumo das Características do Medicamento) portugueses vigentes de colchicina, alteplasa y nitrofurantoína, y verificar la disponibilidad comercial de nitroglicerina IV, todo desde Infomed (base de datos nacional de medicamentos de uso humano de INFARMED, I.P., extranet.infarmed.pt/INFOMED-fo/).

Entrega realizada por OpenCode, 2026-11-29. Estado global: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**. Ninguna de las acciones de esta entrega modifica pautas clínicas, dosis ni ramas protegidas.

## Archivos entregados (originales recuperados)

Directorio: `docs/coordination/pt-rcm-resgate-20261129/sources/`

| Archivo | Producto | Titular de AIM | SHA-256 | Bytes | Páginas | Origen Infomed |
|---|---|---|---|---|---:|---|
| `colchicine_1mg_jaba_recordati_medid_2073_rcm.pdf` | Colchicine 1 mg comprimidos | Jaba Recordati, S.A. | `f2d95246775fe25bb66b5651415d930ff7330093ded9e2edb46b456ca9613e9c` | 38 199 | 8 | `detalhes-medicamento.xhtml?med_id=2073` (coincide con solicitud med_id=2073) |
| `furadantina_mc_100mg_rcm.pdf` | Furadantina MC 100 mg cápsulas | Amdipharm Limited / Lusomedicamenta S.A. | `1ce7539c4ef6fa1aaf54c592e5c0ead32e0c4e98dabf53e935cb0a27e30dd5e5` | 116 460 | 9 | `detalhes-medicamento.xhtml?med_guid=00d795806d6111e2a2caa7df44712624` + `tipo_doc=RCM` |
| `actilyse_10_20_50mg_rcm.pdf` | Actilyse 10/20/50 mg pó e solvente (alteplase) | Boehringer Ingelheim, Portugal Lda. | `44423f4b1ff928566eb9346d480636f4206c0034bde3b068cbaf43a9a6e096ec` | 661 210 | 24 | Búsqueda avanzada → fila Actilyse (IV) → icono RCM |

Manifiesto completo: `docs/coordination/pt-rcm-resgate-20261129/MANIFESTO_RCM_PT.json`.

## Resultado de la verificación comercial (nitroglicerina IV)

Producto: **Gtn 5 mg/ml concentrado para solução para perfusão** — Titular: Laboratórios Pfizer, Lda. — Registo AIM: **2585081** — Estado AIM: **Autorizado (28/10/1997)** — Vía: intravenosa — Presentación: ampola 5 × 5 ml — Comercialización en Infomed: **Comercializado**. Fuente: detalle Infomed de Gtn, verificado 2026-11-29.

## Limitaciones documentadas (ver MANIFESTO_RCM_PT.json)

- Actilyse: no existe URL estable de detalle (sin med_id/med_guid en URL); el RCM se recuperó mediante búsqueda avanzada y el icono de documentos de la fila. El archivo PDF es el original recuperado.
- Furadantina MC y Actilyse: la fecha APROVADO EM no está en la capa de texto del RCM (sello gráfico de Infarmed); se registran las revisiones del folheto cuando constan (septiembre de 2025 y junio de 2026, respectivamente, según el folheto).

## Solicitud a Gemini (revisión farmacológica)

1. Leer los 3 RCM (archivos PDF) y verificar: nombre del medicamento, dosificación, titular de AIM, vía de administración, estado de autorización y fecha de aprobación/revisión disponible.
2. Contrastar con el MANIFESTO_RCM_PT.json y reportar discrepancias (fecha, titular, dosificación, estado AIM, comercialización).
3. No extraer dosis ni regímenes de los RCM; no modificar pautas clínicas existentes del repositorio. Esta revisión es documental y no constituye validación clínica ni autorización de release.
4. Devolver hallazgos como revisión farmacológica Documentada; estado del producto permanece CLINICALLY_PENDING.

## Seguridad / gobernanza

No modificar `main`, `v1.42-rc1` ni la línea cerrada v1.43. No tocar PR152 ni ramas protegidas. Cualquier cambio derivado de esta revisión requiere aceptación explícita del propietario clínico (Dr. Juan Copado Ceballos) según plantilla `clinical/qa/HUMAN_REVIEW_TEMPLATE.md`.
