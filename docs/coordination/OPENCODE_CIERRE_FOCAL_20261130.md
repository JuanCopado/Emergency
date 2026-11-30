# Cierre Focal OpenCode (20261130)

Estado clínico: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**
Rama de entrega: `opencode/continuidad-pr152`

## 1. RCM Oficial GTN Portugal (Nitroglicerina IV, Reg. 2585081)
- **Procedencia:** Repositorio oficial de etiquetado / SmPC de titular (Pfizer, ID de etiquetado 6583).
- **Formato y Alcance:** Documento oficial en portugués de 9 páginas. Revisión 11/2022 (sección 10).
- **Discrepancia detectada (Sección 4.2 vs Sección 4.3):** 
  - La sección 4.2 (*Posologia e modo de administração*) indica precauciones y restricciones de uso en población pediátrica y ancianos.
  - La sección 4.3 (*Contraindicações*) lista contraindicaciones absolutas (hipersensibilidad, hipotensión severa, shock, etc.). No existe automatización clínica de resolución para esta discrepancia en el núcleo.

## 2. Manifiesto e Imágenes Clínicas Autorizadas (15 candidatas)
- **Ubicación:** `docs/coordination/imagenes_clinicas_autorizadas_20261129/MANIFESTO_IMAGENES.json` y archivos asociados.
- **Restricciones de Privacidad:** Las 15 figuras conservan procedencia (PMCID/PMID), licencias CC-BY-4.0 verificadas e integridad SHA-256. Se mantiene estrictamente el marcado `PRIVATE_CUSTODY_ONLY_NEVER_PRODUCT` para material identificable (tatuajes en antebrazo en DERMA_PALAV_2026_F1_F2), excluyendo su admisión al producto.

## 3. Cierre Documental IFEM
- **Estado:** Bloqueo documental identificado (`IFEM-TABLE-I`).
- **Diagnóstico Técnico:** 25 símbolos de la Tabla I (p. 41 del *Point-of-Care Ultrasound Curriculum Guidelines*, edición 2014) mapeados a glifos `.notdef` / CID0 por falta de tablas ToUnicode en el PDF original. Se cierra el expediente como impedimento técnico definitivo sin reconstrucción artificial de significados.

## 4. Auditoría A01–A18 y Pruebas
- **Suspensión:** Conforme a la directriz focal, se suspende la auditoría general de A01–A18 y no se declaran 18/18 PASS ni se repiten arneses previos.
- **Pruebas:** Sin nuevas solicitudes funcionales pendientes de Claude Code para este incremento.
