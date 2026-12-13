# Piloto visual conservando la estructura · resultado · 13/12/2026

Encargo UX-PAR-20261213-01 (Work, hilo PR177). CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Propuesta en borrador para la revisión visual de Juan; sin fusión ni despliegue. Solo presentación: sin cambios en motores, cálculos, dosis, extracción/OCR, alergias, conciliación, persistencia, API, i18n ni exportadores.

## 1. Identidad

| Elemento | Valor |
|---|---|
| Rama | `design/ux-preserve-structure-20261213` (nueva, checkout aislado) |
| Base | `cc832aff96f965fffa6488efb310fcafd7c15a83` (PR253), verificada con `rev-parse` |
| Commit del código del piloto | `82875724229c6e736dcf4aa8e4cb800f9ab44438` (el commit posterior solo añade este documento) |
| Pantallas del piloto | Inicio (`/`) y Nota clínica (`/clinical-note`) |
| Fuera del piloto | Resto de rutas, raíces de impresión y exportaciones: sin cambios |

Archivos modificados respecto a la base (10: 5 modificados y 5 nuevos, todos en `app/src/`):

- `components/Layout.tsx`, `components/MoreMenu.tsx`, `components/ValidationStrip.tsx`, `pages/ClinicalNote.tsx`: solo imports de CSS, el atributo `data-ux` y clases-gancho `ux-*` añadidas; ninguna clase, texto, atributo, handler ni condición existente cambia.
- `pages/Home.tsx`: recomposición de presentación; mismos 34 enlaces y destinos, textos, claves i18n, `data-testid`, ids, `aria-*`, handlers del buscador y orden del DOM; un único `h1`.
- Nuevos: `ux-pilot/uxPilot.ts`, `ux-pilot/ux-pilot.css`, `ux-pilot/ux-pilot-shell.css`, `ux-pilot/ux-pilot-home.css`, `ux-pilot/ux-pilot-note.css`.

No se tocan `clinical-note/**` (incluido `draft.tsx`), `treatment-plans/**` (incluidos `episodePlanFacts.ts` y `EpisodeFactsPanel.tsx`), `lib/**`, `index.css`, `tailwind.config.js`, pruebas, `STATE.md` ni `clinical/`. Ningún archivo de PR253 coincide con los de este piloto.

## 2. Cómo se acota

- `useUxPilot()` pone `data-ux="pilot"` en la raíz de `Layout` solo en `/` y `/clinical-note`. Todo el CSS nuevo vive en `@media screen` y bajo `[data-ux='pilot']`. No hay ninguna regla `@media print`.
- `?ux=classic` muestra el aspecto anterior durante la sesión del navegador; `?ux=pilot` vuelve al piloto. No añade textos ni estado clínico.
- Los tokens de alerta (`--c-warn`, `--c-warn-bg`, `--c-danger`, `--c-ok`, `--c-vaso`, `--c-sed`) no se redefinen.

## 3. Dirección visual y decisiones

Dirección: **Clinical Minimal**, registrada como base visual futura por decisión del propietario del 27/11/2026 (`docs/coordination/work-closure-20261126/SEGUIMIENTO_DECISIONES_PROPIETARIO_20261127.md`), con los tokens de `app/src/pages/clinical-minimal.css`. Del comparador de diseños de la nota (Drive, 4/12) se aprovechan solo patrones de estructura; en él no consta preferencia del propietario. La elección estética definitiva sigue pendiente de Juan.

- Superficies claras, tinta azul marino, un único azul primario; tarjetas planas con borde de 1 px y radio 16; controles con radio 10; sin halos, degradados ni sombras.
- **Inicio:** buscador global protagonista; Calculadora y Nota clínica como las dos acciones principales; las otras cinco tareas homogéneas y sin huecos; «Más herramientas» como grupo compacto; bloque del título compactado junto al buscador de fármacos; «Flujo de guardia» como pasos numerados con estado por texto y forma; guías con «Ver guías» discreto.
- **Cabecera:** sección activa con subrayado además del color; franja «Borrador · validación clínica pendiente» siempre visible, con su color de aviso y letra mayor; barra inferior móvil con etiquetas de 12–13 px.
- **Nota clínica:** cabecera ordenada (título, chips de estado, avisos íntegros y sin plegar); pestañas con indicador inferior y señal de desplazamiento en móvil, fijas en escritorio; escala tipográfica única en tarjetas; áreas de texto a 15–16 px; avisos de bloque con borde inicial de 4 px y tinte de su propio color; botones deshabilitados legibles.
- Mínimos: texto ≥ 12 px, objetivos táctiles ≥ 44 px, foco de 3 px, bordes de controles ≥ 3:1.

## 4. Verificación ejecutada

Sobre `82875724` salvo indicación.

| Control | Resultado |
|---|---|
| `npx tsc -b --noEmit` | 0 errores |
| `npx eslint` (5 `.tsx` tocados + `src/ux-pilot`) | 0 errores, 0 avisos |
| `npm run build` | correcto; árbol limpio tras compilar |
| Pruebas focales Inicio/cabecera (`ui`, `clinical-minimal-home`, `ux-asistencial`, `home-reference-groups`, `treatment-entry`) | 5 archivos, 81/81 |
| Suite completa `vitest run` (en `82875724`; también en `167a9d5`) | 238 archivos; 3562 superadas, 1 omitida, 2 todo: mismos recuentos que el recibo de `cc832aff` |
| Pruebas focales de la nota (8 archivos, incl. `c47-abcf`, exportación, privacidad; en el árbol previo a `167a9d5`) | 156/156 |
| Identidad visual fuera del piloto (Chromium, 1280 y 390, claro y oscuro; pie y hashes de episodio ocultos) | `/calculator`, `/drugs`, `/scores`, `/procedures`, `/pediatrics`, `/clinical-note?ux=classic` y `/?ux=classic`: idénticas píxel a píxel a la base. `/acute-medications` móvil: 63 píxeles con diferencia de 1/255. `/settings`: solo cambia el identificador de compilación |
| Capturas del piloto | es, pt, de y ar × 1280 y 390 × claro y oscuro: 0 desbordamiento horizontal, 0 errores de página |
| Anchos estrechos | 320, 360 y 390 px sin desbordamiento (Inicio: es, pt, de, ar; Nota: es, ar en todas las pestañas) |
| Contraste (calculado) | texto atenuado 6,45–10,8; botón primario 6,81 / 8,75; pestaña activa 6,81 / 7,9; franja de validación 6,37 / 9,04 (igual que la base); borde de controles 3,34–3,58 claro y 4,64–5,14 oscuro |
| Teclado | Tab por buscador, tareas, pestañas y primer formulario con foco visible; `/` y Ctrl+K abren la búsqueda; Escape la cierra y devuelve el foco |

Revisión independiente (agente sin acceso al proceso de elaboración, sobre `167a9d5`): alcance del diff, clases-gancho, conservación de enlaces/textos/testids de Inicio y auditoría del CSS confirmados. Texto visible de la nota igual al de la base en las 9 pestañas con caso ficticio con alergia (5 combinaciones de idioma, tema y ancho); todos los `role=alert`/`role=status` y avisos danger/warn visibles, sin recorte y con letra ≥ a la de la base. Señaló dos P2 (bordes < 3:1 e Inicio clásico no idéntico) y varios P3; los P2 y tres P3 están corregidos en `82875724`.

Caso ficticio de las capturas: «Varón de 68 años (caso ficticio). Disnea y fiebre de 3 días. TA 104/62, FC 112, FR 26, SpO2 89 % aire ambiente, Tª 38,6 °C. Peso 80 kg. Sin alergias conocidas. Crepitantes en base derecha.»

## 5. Límites y pendientes

1. No se añadieron pruebas nuevas: el cambio no introduce comportamiento, salvo el conmutador `?ux=classic`, comprobado en navegador y no cubierto por una prueba automática. La CI de la rama no se había consultado al redactar este documento.
2. Sin backend clínico: las pestañas que dependen de él se revisaron en su estado vacío o de error. No se dispararon el STOP de privacidad, la tarjeta de reconciliación `hc-recon` ni las tarjetas MCDT con privacidad; sus reglas son genéricas.
3. Solo Chromium. Sin lector de pantalla real, sin zoom al 200 %, sin dispositivo físico. Idiomas inspeccionados: es, pt, de, ar (zh y en solo en medidas de cabecera). No se atribuye cobertura a los 14.
4. La barra de pestañas fija de la nota supone una cabecera de 102 px (medida en es, pt, en, de, ar, zh a 1024–1440 px). Si la cabecera cambia de altura hay que ajustar `--ux-header-h`.
5. Al enfocar el «Documento final» en escritorio, su borde superior queda bajo las barras fijas (99 px; en la base 79 px). Chrome ignora `scroll-padding` al revelar el cursor.
6. A 360 px la franja de validación ocupa dos líneas en es, pt, en y de (cabecera de 110 px); a 390 px, una.
7. La cabecera cambia de azul y tinta al pasar de una pantalla del piloto a otra que no lo es. Es consecuencia de acotar el piloto a dos rutas.
8. La vista previa es una compilación de producción: no incluye los accesos que solo existen en desarrollo (p. ej. «Planes del adulto · simulación», visible en las capturas, hechas con el servidor de desarrollo en ambas columnas).
9. `STATE.md` (fijado por hash) y `clinical/CHANGELOG.md` no se modifican en esta rama.

## 6. Hallazgo en la base, fuera del alcance del piloto

`text-warning`, `border-warning` y `bg-warning/10` no existen en `tailwind.config.js` (el token es `warn`). Varios avisos se muestran hoy sin color de alerta: en la nota, `hc-stale`, `hc-review-invalid`, el aviso de identificador directo (`ClinicalHistoryWorkspace.tsx:190`) y `hc-conflicts`; también avisos de FastScore, Corticosteroids e InsulinUci. Dentro del piloto la nota les aplica `--c-warn` por CSS; la corrección real (definir `warning` o cambiar esas clases a `warn`) es un cambio funcional aparte para quien lleva esos archivos.

## 7. Conflictos previsibles al incorporar

Si la rama clínica avanza, los archivos compartidos son `pages/ClinicalNote.tsx` (9 líneas con clases añadidas y un import), `pages/Home.tsx`, `components/Layout.tsx`, `components/MoreMenu.tsx` y `components/ValidationStrip.tsx`. La incorporación debe trasladar solo estas clases y la carpeta `ux-pilot/`, sin sobrescribir trabajo clínico.

## 8. Decisiones para el propietario

1. ¿Se acepta esta dirección visual (Clinical Minimal aplicada a Inicio y Nota clínica) como base para extenderla al resto de pantallas? SÍ/NO.
2. ¿Pestañas de la nota con indicador inferior (propuesto) o como cápsula con la activa rellena (como ahora)?
