# TREATMENT — acceso al panel existente y resumen de alcance

Incremento autorizado por el propietario el28/11/2026, desde receptor
`33a9c0ee63e90bed693550f708350650c83635e0`. Reutiliza la propuesta ya estudiada
en `SIGUIENTE_INCREMENTO_PROPUESTO.md`, commit documental89638, y E3.01–E3.04
del inventario de37requisitos. No crea fases, módulos o una cola nueva.

## Cambio entregado

- Home incorpora un acceso a `/clinical-note#treatment`, el panel terapéutico
  ya conectado a la nota. La pestaña existente se identifica como tratamiento
  y plan; no se monta un segundo panel ni se genera una pauta por navegar.
- El panel resume su ámbito: preparación sin pauta o plan parcial de la
  referencia elegida, limitado al caso y la versión. Una selección o hipótesis
  no se presenta como diagnóstico confirmado.
- Se muestran las secciones con texto y la versión de la fuente. Cinco textos
  no certifican una pauta completa. Se conserva la procedencia y referencia
  íntegra desplegable existente.
- La revisión vigente/pendiente y la necesidad de regeneración siguen leyendo
  el estado existente. El resumen no evalúa interacciones ni autoriza exportar.
  No cambia las confirmaciones, recibos, bloqueos o cálculos de seguridad.
- Etiquetas nuevas en español, portugués, inglés y chino. Son interfaz y límites
  de capacidad, sin traducción ni modificación de recomendaciones clínicas.

No se modifican API, motores, esquema de selección, reglas clínicas, dosis,
45fórmulas,19contratos, `last_checked`, almacenamiento o sincronización.
La nota y la pauta continúan usando el proveedor de borrador en memoria ya
existente. No se añade persistencia tras cierre, diagnóstico automático,
combinación de hipótesis, prescripción universal ni integración hospitalaria.

## Comprobaciones focales observadas

Vitest:28/28 en tres archivos, incluidos siete casos nuevos del incremento y
21controles terapéuticos afectados ya existentes. La nueva cobertura comprueba
entrada desde Home en los cuatro idiomas sin generación automática, retención
del original/propuesta/copia/episodio mediante la aplicación real, distinción
entre textos completos y revisión vigente, invalidación por cambio de contexto
y fallo recuperable del catálogo sin pérdida de nota. TypeScript y ESLint de
los cuatro archivos TSX afectados pasan.

La primera prueba de retención usó un montaje sin el proveedor global de
`App` y falló por remonte del episodio; el arnés se corrigió para usar `App`
real, sin cambiar la lógica del producto. Los intentos de preparación del
entorno y ese fallo se conservan en los recibos externos. No son una prueba
de eficacia clínica ni un dictamen de auditoría independiente.

La CI y la navegación real se registran fuera de esta instantánea por el SHA
exacto de publicación. Este texto no anticipa su resultado ni acredita una
distribución instalada, WCAG completo o medidas de ahorro.

## DISCHARGE y TESTS — siguiente alcance preparado, sin implementación

Se conservan los mismos E4.01–E4.03 y E5.01–E5.05. La preparación reutiliza
las capacidades y brechas ya estudiadas; no inicia un nuevo flujo universal.

| Área existente | Reutilización concreta | Límite del siguiente cambio revisable |
|---|---|---|
| DISCHARGE | Módulo pediátrico, catálogo, alertas, cálculo y exportación existentes; destino/seguimiento de la nota | Si se autoriza después, aclarar el acceso a esas salidas y separar visualmente documentación profesional de instrucciones disponibles. No inventar alta universal, criterios de destino, duración o recomendaciones para edades/patologías no cubiertas. |
| TESTS | Entrada textual PDF/TXT y candidatos revisables de las calculadoras; MCDT y procedencia en nota | Si se autoriza después, acceso contextual explícito a la transcripción textual ya implementada. Conservar unidades, procedencia, incertidumbre y revisión; no anunciar OCR, T05/T06 en el paquete individual, interpretación global de imágenes o integración de laboratorio ausentes. |

La mera presencia de una ruta no acredita que esté empaquetada en cada
distribución. Cualquier incremento posterior debe comprobar ese contrato y
mantener los controles clínicos y de privacidad aplicables, sin imponer
configuración hospitalaria a funciones individuales que no dependen de ella.

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.** Sin fusión o despliegue.
