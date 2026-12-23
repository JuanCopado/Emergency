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
| Sin cambios | 30 días como máximo desde la concesión; `evidence_reviewed` tiene que ser `false` |
| Con prórroga vigente | La guía se puede consultar y cerrar, con un aviso: última revisión real, fin de la prórroga y que hay que consultar las fuentes |
| Dónde aparece | Guía, propuesta del episodio, nota clínica, referencia impresa, texto vinculado a la nota y al informe, y referencias de los PDF y DOCX |
| Propuesta cerrada antes de la prórroga | Deja de ser válida para exportar y hay que revisarla de nuevo, ya con el aviso |
| Sin prórroga, o al terminar | Bloqueo, igual que hasta ahora |

El aviso está en los 14 idiomas activos (`clinical/qa/evidence-extension-notice.json`). El español es el original; los otros 13 son borrador automático sin revisión humana.

## Pruebas independientes del día

Las pruebas citadas usan un reloj fijo, una hora antes de que venza la primera guía, y una lista de prórrogas vacía. El bloqueo al vencer y la prórroga tienen pruebas propias con sus fechas.

## Límites

- La exportación JSON lleva el aviso dentro del texto de la nota, no en un campo propio.
- El servidor solo controla la vigencia de las ocho guías con cita canónica admitida (`GUIDE_TITLES`). En las demás la controla la app, como antes.
- `adult-cardiac-arrest` figura revisada el 19/12/2026 en la app y el 15/12/2026 en el registro. Es anterior a esta entrega y no se cambia aquí.
- Falta auditoría independiente. Quien escribió el cambio no lo audita.
