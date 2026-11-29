# Informe UI/UX · Claude Code · 29/11/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin fusión ni despliegue. Sin cambios de motores clínicos, dosis, fórmulas, contratos ni reglas de seguridad. Ninguna alerta obligatoria se ha ocultado ni acortado.

## 1. Estado

| Elemento | Valor |
|---|---|
| Rama | `claude/uiux-design-20261128` |
| PR | [JuanCopado/Emergency#139](https://github.com/JuanCopado/Emergency/pull/139), borrador |
| Base | `codex/v144-international-scope-20261116` fusionada en `246862c` (receptor `33a9c0e`), sin rebase |
| Último commit | `a0969e4` |
| Alcance | 16 commits propios, 30 archivos, +355 / −67 líneas frente al receptor |
| CI del último commit | en curso al redactar este informe |
| Último CI completo verificado | `36303fc`: sin fallos en checks de terceros; Sonar: Quality Gate pasada |

`STATE.md` no se modifica en esta rama: está fijado por hash en `tools/emergency-mcp/source-pins.json` y cualquier cambio rompe la prueba `stdio-contract`. La nota está en `clinical/CHANGELOG.md`.

## 2. Cambios por pantalla

| Pantalla | Cambio | Verificación |
|---|---|---|
| Portada | Accesos rápidos (Nota clínica, Calculadora de perfusiones, Fármacos, Escalas) y fila «Más herramientas»; bloque «Flujo de guardia» con cinco funciones y su estado real (Disponible/Parcial) en es/en/pt/zh; logotipo e iconos PWA nuevos (SVG original, sin imágenes de terceros) | pruebas, axe, 5 tamaños, 4 idiomas |
| Menú superior | Enlaces sin salto de línea ni solapes con el selector de idioma | 4 idiomas × 3 anchos sin solape ni desborde |
| Nota · Texto libre | Original inmutable, propuesta por encabezados, documento final editable; «Aplicar a la nota» solo añade. Una columna hasta 1280 px (tablet) | 11 pruebas propias; la lógica de estructuración es la endurecida por el receptor |
| Nota · Pruebas | La tarjeta «Pruebas» de la portada abre la pestaña MCDT (`?tab=mcdt`, solo pestañas conocidas); la pestaña activa queda visible en la barra desplazable; la tarjeta manual recibe foco; la procedencia se muestra traducida | prueba de enlace profundo; medición en navegador |
| Farmacología aguda | Si el catálogo no carga: tarjeta localizada con alternativas (calculadora y fichas); el mensaje original se conserva como «Detalle técnico» | prueba nueva; una sola alerta |
| Pediatría ambulatoria (Alta) | Si el cálculo falla: aviso localizado, alternativa y detalle original; los bloqueos clínicos del servidor se muestran íntegros | prueba nueva; check contra API real PASS |
| Procedimientos, Patologías, Guías | Rótulos (título, filtros, contadores) en el idioma de la interfaz; filas y fichas canónicas en español con `lang="es"` | prueba por idioma; puerta de idioma PASS |
| Fármacos, ficha, Calculadora | Objetivos táctiles ≥ 44 px, contraste de la insignia «Por defecto», estructura de la lista de fuente, tabla de titulación alcanzable con teclado, etiqueta traducida | axe: 0 violaciones |

No se tocaron `infusion.ts`, `drugs.json`, contratos ni el catálogo clínico.

## 3. Verificación

- `npm test`: 70 archivos, 1246 pruebas, todas correctas. `tsc -b` y `npm run lint` (eslint de todo el repositorio) sin errores.
- axe-core 4.10.2, WCAG A y AA: 0 violaciones en portada, nota (Texto libre, Pruebas, Plan), Farmacología aguda, Fármacos, ficha, Calculadora, Pediatría ambulatoria, Procedimientos, Patologías y Guías, en claro y oscuro, escritorio y móvil, y en es/en/pt/zh donde se indica en cada caso. Una herramienta automática detecta solo una parte de los problemas de accesibilidad.
- Recorrido por teclado de la portada: foco visible en cada acceso; Enter abre la nota.
- Borrador conservado al cambiar de idioma entre es, pt, zh y en.
- Comprobaciones en local que pasan: navegación (`check-route-navigation`), identidad de rutas (7), idioma (`check-locale-safety`, 80), funcional v1.44, PWA sin conexión (16), pediatría contra API real.
- Sin desbordes horizontales ni errores de consola en las capturas realizadas (390, 820, 1024, 1180, 1280 px).

Comprobaciones que fallan **también sin mis cambios**, en mi entorno local (en CI han pasado en los commits anteriores): `guides:print-check` («missing PDF text: Procedure and pharmacology modules») y `check-pharmacology-v144` (se detiene tras phenylephrine). Causa no analizada.

## 4. Cambios en puertas y pruebas (transparencia)

Por decisión del propietario («sí se traduce») se actualizaron a la nueva política (rótulos traducidos; contenido canónico en español marcado `lang="es"`):

- `app/scripts/check-locale-safety.mjs`: exigía el título «Procedimientos» en español en los cuatro idiomas. Ahora exige el título traducido y las filas con `lang="es"`.
- `src/test/t07-accessibility.test.tsx`, `src/test/catalog-consistency.test.tsx`, `src/test/procedure-pilot.test.tsx`.

## 5. Incidentes propios durante el trabajo

1. Añadí una línea a `STATE.md` y rompí el contrato de hashes del MCP. Revertido en `d48dbde`.
2. La tarjeta «Pruebas» duplicó el enlace a `/blood-gas` y rompió la puerta T05 de Windows (localizador estricto). Se mantiene un único enlace y no se tocó la puerta.
3. Usé `document` global en la puerta de idioma y el lint falló en CI; corregido con `node.ownerDocument` y desde entonces ejecuto `npm run lint` completo antes de subir.
4. Sobrescribí por un momento dos traducciones ya revisadas (en y zh); detectado con `git diff` y restauradas antes de confirmar.
5. Tres expresiones regulares de Sonar (S8786) en una versión mía de `textStructuring.ts`; en la fusión prevaleció la versión endurecida del receptor.

## 6. Hallazgos que requieren decisión o traslado

1. **Nombres de módulo en inglés** («Chest Xray», «Pocus Image», «Clinical Image Interpretation») con interfaz en español: parecen derivados del identificador. Es contenido canónico; trasladar a Codex o a la revisión clínica.
2. **Líneas técnicas** (identificador y ruta de archivo) en cada tarjeta de Patologías: ruido para el clínico pero trazabilidad; se mantienen.
3. **Aviso de entrada numérica** repetido bajo cada campo de la tabla de titulación: cada campo lo usa como descripción accesible y hay pruebas y una puerta que lo comprueban; no se reduce sin acuerdo.
4. **Aviso fijo de la nota** (borrador solo en memoria, formato numérico, comprobación limitada) ocupa casi la primera pantalla en móvil; obligatorio, no se acorta.
5. **Orden en Pediatría ambulatoria:** la ficha larga aparece antes que el formulario; los dos accesos directos lo resuelven; invertirlo afecta a la navegación por teclado.
6. **Elección de portada:** se implementó el concepto C (estructura de accesos rápidos) para web, tablet y app instalada sin que el propietario haya confirmado A, B o C. Otros ocho conceptos (A, B, D–I) son maquetas fuera del repositorio.

## 7. No realizado / límites

- FAST como función (petición natural por texto o voz) no existe en la aplicación; la tarjeta «Consulta rápida» enlaza a la búsqueda de fármacos y se marca «Parcial». No se inventó.
- DISCHARGE: solo existe pediatría ambulatoria; no hay instrucciones al paciente, informe profesional separado ni signos de alarma imprimibles. TREATMENT y TESTS figuran como «Parcial».
- Imágenes clínicas: las pantallas de referencias no contienen ninguna imagen (0 elementos de imagen); la app no incluye archivos de imagen salvo iconos. El banco de imágenes está pendiente.
- No se midieron clics ni tiempos «antes» frente a «después» en un formato comparable; solo hay capturas del estado anterior y 5 clics medidos del flujo Texto libre (abrir la nota hasta aplicar a los campos).
- No se usaron Figma MCP, Lighthouse ni Chrome DevTools MCP; Playwright y axe-core sí.
- Los flujos que requieren el servidor local (cálculo real, extracción de archivos de pruebas, OCR) no se revisaron visualmente en la vista previa estática; los cubren las pruebas y el check de pediatría contra API real. La extracción de MCDT solo corre en Windows.
- No se probó en dispositivos reales (iPad, Android, móvil); solo Chromium con emulación táctil. El icono de la app instalada cambia al reinstalar.
- Coherencia de idiomas verificada únicamente en las pantallas tocadas, no en toda la aplicación.
- No se evaluó Tiptap ni Lexical; el editor sigue siendo texto plano.

## 8. Evidencias y reproducción

Capturas antes/después y mediciones: carpeta de trabajo de la sesión (`scratchpad/ui/before`, `after`, `portada`), efímera y fuera del repositorio. Reproducción:

```bash
cd app && npm ci && npm run build && npx vite preview --port 4174
npm test && npm run lint && npx tsc -b
node scripts/check-route-navigation.mjs && node scripts/check-locale-safety.mjs
```

## 9. Próximos pasos propuestos

1. Esperar el CI del commit `a0969e4` y confirmar `ui`, `qa` y `t05` en Windows.
2. Decisión del propietario sobre el concepto de portada y sobre el tratamiento de los nombres de módulo en inglés.
3. Coordinar con Codex los solapes de `Home.tsx` y `Layout.tsx` con otras ramas antes de fusionar.
4. Auditoría independiente (Antigravity) de la rama candidata.
