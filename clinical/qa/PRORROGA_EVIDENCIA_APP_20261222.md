# Prórroga de la revisión de evidencia en la app · 22/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Decisión del propietario (22/12/2026): REN-02, prorrogar en verde hasta el 31/01/2027 los módulos sin revisar; REN-03, la app respeta la prórroga con un aviso visible.

**Esta entrega no concede ninguna prórroga.** `evidence-review-extensions.json`, `evidence-registry.json`, el canon, las dosis y las ventanas de revisión no cambian.

## Problema

- La app y el servidor de exportación calculaban la caducidad de cada guía por su cuenta y no leían las prórrogas registradas. Una guía prorrogada en la auditoría de evidencia seguía bloqueada en la app.
- Las pruebas de `GuideEpisode`, `HdaReference` y las citas exportadas dependían del día real. Con la fecha simulada del 11/01/2027 a las 19:30 (Bogotá) fallaban 438 pruebas de `GuideEpisode`; el 15/01, 532.

## Cambio

| Parte | Comportamiento |
| --- | --- |
| Regla | Una sola para la auditoría y la exportación (`clinical/scripts/evidence_extensions.py`) y su equivalente en la app (`evidenceExtension.ts`). Las dos leen los mismos casos: `clinical/tests/evidence-extension-cases.json` |
| Más estricta | Se rechazan los campos nulos o que no son texto, las fechas imposibles y la concesión con fecha futura. Una prórroga sobre un módulo que no está en verde es un error de la auditoría |
| Topes (desde el 23/12/2026) | Como máximo 30 días desde la concesión y nunca más allá de 30 días tras el vencimiento, sea cual sea la ventana del módulo; `evidence_reviewed` tiene que ser `false` (ver el apartado del 23/12/2026) |
| Con prórroga vigente | La guía se puede consultar y cerrar, con un aviso: última revisión real, fin de la prórroga y que hay que consultar las fuentes |
| Dónde aparece | Guía, propuesta del episodio, nota clínica, referencia impresa, texto vinculado a la nota y al informe, referencias de los PDF y DOCX, y JSON |
| Propuesta cerrada antes de la prórroga | Deja de ser válida para exportar y hay que revisarla de nuevo, ya con el aviso |
| Sin prórroga, o al terminar | Bloqueo, igual que hasta ahora |

El aviso está en los 14 idiomas activos (`clinical/qa/evidence-extension-notice.json`). El español es el original; los otros 13 son borrador automático sin revisión humana.

## Pruebas independientes del día

Las pruebas citadas, de la app y del servidor, usan un reloj fijo, una hora antes de que venza la primera guía, y una lista de prórrogas vacía. El bloqueo al vencer y la prórroga tienen pruebas propias con sus fechas.

## Pruebas por idioma y flujo

No hay una matriz viva por idioma en el repositorio; la de esta entrega es esta tabla. Pruebas ejecutadas en local el 23/12/2026 sobre `bda0073a`. Recorren `LANGUAGES` o `languages.json` (hoy es, en, pt, zh, fr, de, it, ru, ja, ko, hi, tr, id y ar), así que un idioma nuevo entra solo.

| Flujo con prórroga | Idiomas | Resultado | Prueba |
| --- | --- | --- | --- |
| Texto del aviso, fechas, dirección y desaparición al terminar | 14 de 14 | Superada | `evidenceExtension.test.tsx` |
| Propuesta en el episodio: aviso en la guía y en la nota, cambio de idioma, documentos sin reescribir, texto exportado y bloqueo al terminar | 14 de 14 | Superada | `GuideEpisode.test.tsx` (REN-03) |
| Hoja de consulta e impresión: aviso dentro de la hoja y retirada al terminar | 14 de 14 | Superada | `HdaReference.test.tsx` (Prórroga) |
| PDF, DOCX y JSON del servidor: aviso en el idioma de la nota y bloqueo al terminar | 14 de 14 | Superada | `test_manual_plan_catalog_source_refs.py` |

Carencias, que mantienen el estado PARCIAL:

- 13 avisos son borrador automático sin revisión humana.
- El contenido de la propuesta sigue en español, con traducción pendiente rotulada.
- En el PDF se comprueba por idioma que salen las dos fechas; la frase completa, en DOCX y JSON. No se ha revisado cada PDF a la vista.
- La impresión se comprueba en la hoja que se imprime, no en papel.

## Límites

- En el JSON de la nota, el aviso va en `evidence_extension_notices`, en el idioma de la nota y solo durante la prórroga. En el JSON de consulta de hemorragia digestiva va en `evidenceNotice`.
- Una nota cerrada antes de la prórroga y exportada directamente por el servidor sale con el aviso (PDF, DOCX y JSON), pero el servidor no exige revisarla de nuevo; la app sí.
- El documento para el paciente no lleva referencias ni este aviso, como antes.
- El texto de la propuesta es el original español revisado, con el aviso en español; en pantalla y en las referencias exportadas, el aviso va en el idioma activo o de la nota.
- El servidor solo admite como cita canónica ocho guías (`GUIDE_TITLES`) y sus enlaces; las demás no pueden citarse en un plan firmado. Su vigencia la controla la app, como antes.
- `adult-cardiac-arrest` figura revisada el 19/12/2026 en la app y el 15/12/2026 en el registro. Es anterior a esta entrega y no se cambia aquí.
- Auditoría independiente de `8dc7c1c3` (OpenCode, SubQ Savant 1.4, 23/12/2026): FAVORABLE CON SALVEDADES, sin bloqueantes. Lo corregido después necesita su propia auditoría. Quien escribió el cambio no lo audita.

## 23/12/2026 · Topes de la prórroga (OP-03 y OP-04)

Decisión del propietario: [#209, comentario 8018631813](https://github.com/JuanCopado/Emergency/issues/209#issuecomment-8018631813). Sustituye el límite anterior de «una ventana de revisión del propio módulo». No concede ni retira ninguna prórroga; las tres registradas siguen válidas.

| Regla | Detalle |
| --- | --- |
| Tope por concesión (OP-03) | `until - granted_on` ≤ 30 días |
| Tope total (OP-04) | `until` ≤ vencimiento + 30 días, con vencimiento = `last_checked` + ventana. Una segunda prórroga del mismo vencimiento no lo supera |
| Condición retirada | «concedida como máximo una ventana después del vencimiento»: con ventanas de 30 días o más, la implican el tope total y `until` ≥ `granted_on` |
| Día de vencimiento | App, exportación, auditoría y `check_evidence_registry.py`: vencido desde el inicio del día `last_checked` + ventana. Antes la auditoría y el guion lo daban un día después. Con prórroga, `until` es el último día válido |
| Forma inválida | `extensions` nulo, lista, ausente o de otro tipo, o documento que no es un objeto: la app y la exportación no aplican ninguna prórroga; la auditoría da error |
| JSON con sintaxis rota | La app no compila (la importación es estática; falla en cerrado). La exportación no aplica ninguna prórroga; la auditoría da error |
| Textos obligatorios | Al menos una letra o un número |

La app importa el JSON de forma estática y en ejecución solo comprueba su forma.

Casos compartidos por TypeScript y Python: `clinical/tests/evidence-extension-cases.json`.
