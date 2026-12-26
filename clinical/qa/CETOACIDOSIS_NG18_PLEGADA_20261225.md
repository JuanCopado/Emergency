# Cetoacidosis pediátrica: NICE NG18 plegada y aparte de ISPAD 2026 · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario (25/12/2026, 15:53, Bogotá; #209/8076219436): preparar una PR en borrador, sin cambiar el texto clínico y sin fusionar.

## Motivo

`pediatric-dka` contiene dos guías con reglas distintas. Los rótulos las separaban, pero las líneas de NG18 seguían a las de ISPAD en la misma lista. Riesgo anotado en [el acta de 3K y 3L](FLUIDOS_CETOACIDOSIS_NICE_OMS_20261225.md).

## Cambio

- Las seis líneas de NG18 (encabezado y 3L-DK01 a DK05) salen de la lista y pasan a un recuadro propio, plegado al abrir la guía.
- Con el recuadro plegado se lee siempre: «Otra guía, no elegida: NICE NG18. No mezclar sus pasos con los de ISPAD 2026.» Un botón la muestra o la oculta.
- Al imprimir, NG18 sale siempre desplegada, dentro de su recuadro y con ese aviso.
- Se aplica igual al texto traducido y al original en inglés, en cualquier idioma.
- Al cambiar de idioma o de guía, vuelve a estar plegada.

## Lo que no cambia

El canon, las traducciones y sus huellas. Ninguna línea se borra ni se reescribe. Ninguna otra guía se reagrupa.

## Si algo falla

- Si el canon deja de marcar NG18 como otra guía, o alguna línea 3L-DK queda separada de su encabezado, no se pliega nada: se ve todo.
- Si falta la traducción de una línea de NG18, el recuadro se abre solo para que el hueco se vea.

## Rótulos nuevos

Tres textos de interfaz en 14 idiomas. Salen del encabezado ya aprobado de NG18. Las traducciones son borradores automáticos sin revisión médica (`machine_draft_unreviewed`).

## Comprobado

- Pruebas: `app/src/clinical-guides/otherGuideline.test.tsx`.
- Navegador real, en `/guides/pediatric-dka` y `/clinical/pediatric-dka`: español, portugués, inglés y árabe, móvil y escritorio. Con el recuadro plegado no hay ninguna línea 3L-DK a la vista; en modo de impresión están todas.

## Límites

- La búsqueda del navegador (Ctrl+F) no encuentra el texto de NG18 mientras está plegado.
- El lector de auditoría lingüística, solo de desarrollo, sigue mostrando la lista completa.
- Son pruebas técnicas; no equivalen a una aprobación médica.
- Falta la auditoría independiente.
