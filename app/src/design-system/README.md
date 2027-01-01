# EMERGENCY · sistema de diseño (capa de presentación)

Estado: evaluación. `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. No hay estética definitiva
elegida: el diseño por defecto es `classic` (la aplicación tal como estaba).

## Arquitectura

| Capa | Dónde vive | Depende de |
|---|---|---|
| 1 · Motor clínico | `src/lib`, `src/data`, `clinical/` | nada de presentación |
| 2 · Datos y estado funcional | `src/state`, `src/clinical-note`, `src/treatment-plans`, `src/pediatrics` | capa 1 |
| 3 · Componentes de interfaz | `src/components`, `src/pages` y `ui.tsx` de esta carpeta | capas 1-2; clases y ganchos estables |
| 4 · Sistema de diseño y temas | `tokens/`, `themes/`, `components/*.css`, `themes.ts` | solo tokens |
| 5 · Composición visual de pantallas | `compositions/` | tokens y ganchos `.ux-*` |

Reglas (las comprueba `design-system.contract.test.ts`):

- Ningún archivo fuera de esta carpeta importa de ella, salvo `components/Layout.tsx` (activa el tema),
  `pages/Home.tsx` (ranura de portada) y `pages/Settings.tsx` (selector). El motor y el estado no conocen el tema.
- Esta carpeta no importa del motor, de los datos ni del estado (solo la vista previa lo hace, para demostrar).
- Un tema es un conjunto de valores de tokens. No puede redefinir los colores de alerta (`--c-danger`, `--c-warn`,
  `--c-warn-bg`, `--c-ok`, `--c-vaso`, `--c-sed`, `--c-brand`) ni los marcadores y formas de estado (`--ds-mark-*`,
  `--ds-alert-*`, `--ds-state-*`).
- Todo va dentro de `@media screen` y bajo `[data-ds]`. No hay reglas de impresión: PDF, DOCX e impresión no cambian.
- Texto y avisos cumplen WCAG AA en cada tema, claro y oscuro (calculado desde los tokens en la prueba).

Funcionamiento: `useApplyTheme()` (en `Layout`) pone `data-ds="<id>"` en `<html>` para los temas gestionados. Con
`classic` no hay atributo y ninguna regla de esta carpeta se aplica.

## Diseños disponibles

| id | Qué es | Gestionado |
|---|---|---|
| `classic` | Aspecto original (`src/index.css`). Por defecto. | No |
| `minimal` | Clinical Minimal (piloto UX-PAR-20261213-01) | Sí |
| `dense` | Alta densidad: escala rem al 87,5 % con puntero fino y ≥ 1024 px; en táctil o pantallas estrechas, 100 % | Sí |
| `pulso` | Dirección «02 · Pulso» del lienzo de diseño, con portada propia en Inicio | Sí |

Selección para evaluación: Ajustes → «Diseño (evaluación)», o `?ux=<id>` en la URL. Se guarda solo en la sesión del
navegador (`sessionStorage`, clave `emergency.dsTheme`).

## Inventario de componentes

| Familia | Receta (CSS) | Gancho | Pantallas existentes adaptadas sin tocar su marcado |
|---|---|---|---|
| Botones y formularios | `components/base.css` | `.btn` `.btn-primary` `.btn-ghost` `.input` `.label` `.chip` | todas |
| Tarjetas clínicas | `components/base.css`, `data.css` | `.card`, `[data-ds-c='card']` | todas |
| Tablas | `components/data.css` | `<DataTable>` → `[data-ds-c='table']` | tablas de `#main`: solo relleno de celda por defecto |
| Navegación y pestañas | `components/shell.css`, `data.css`, `compositions/note.css` | `.ux-nav-link` `.ux-tab` `.ux-note-tablist`, `<Tabs>` | cabecera, barra inferior, secciones de la nota |
| Alertas | `components/states.css` | `<Alert>` → `[data-ds-alert]`, `[role='alert']` en `#main` | avisos de `#main` |
| Resultados de calculadoras | `components/data.css` | `<ResultPanel>` → `[data-ds-c='result']` | `calc-result`, `news2-result`, `fast-score-result` |
| Algoritmos y procedimientos | `components/data.css`, `clinical.css` | `<Steps>` → `[data-ds-c='steps']` | procedimientos: índice fijo, STOP, contraindicaciones, confirmación, rescate; hoja de guía y nodos del algoritmo (`.clinical-flow`, `.flow-node`, `.guide-path`) con tokens en pantalla, papel intacto al imprimir |
| Planes terapéuticos | `components/data.css`, `states.css`, `clinical.css` | `<PlanBlock>` → `[data-ds-c='plan']` | `plan-current-*`, `plan-baseline-*`; `data-applicability` APLICABLE/REFERENCIA/EXCLUIDO, `data-omitted`, precauciones, vigilancia y destino, pendientes; pauta en dos columnas ≥48rem |
| Alta | `components/clinical.css` | — | `discharge-templates`, `discharge-template-*` |
| Indicadores de revisión y validación | `components/states.css` | `<StateTag>` → `[data-ds-state]` | conflictos, pendiente de revisión, desactualizado, sin clasificar, inferido, alergia |

Estados de un dato (misma forma y marcador en todos los temas, además del color que ya asigna la aplicación):
actual ● barra continua · basal ○ barra discontinua · contradictorio ≠ marco de aviso · pendiente de revisión marco y
anillo discontinuos · desactualizado ↻ subrayado punteado · sin clasificar ? marco discontinuo · inferido contorno
punteado.

## Inventario de tokens

Espaciado y tamaños: la escala es la de Tailwind en rem (`tailwind.config.js`); `--ds-root-font-size` la escala entera
(densidad). Colores en tripletes RGB, como en `src/index.css`.

| Token | minimal claro / oscuro | dense claro / oscuro | pulso claro / oscuro |
|---|---|---|---|
| `--c-bg` | 245 247 250 / 11 20 32 | 243 244 246 / 13 16 20 | 255 255 255 / 14 17 22 |
| `--c-surface` | 255 255 255 / 17 31 45 | 255 255 255 / 21 25 31 | 255 255 255 / 20 24 31 |
| `--c-surface-2` | 240 244 249 / 28 48 66 | 241 244 247 / 34 40 49 | 242 244 247 / 33 39 49 |
| `--c-border` | 203 216 225 / 52 77 97 | 196 202 211 / 62 70 83 | 201 206 214 / 60 68 82 |
| `--c-fg` | 16 40 59 / 240 246 250 | 20 24 31 / 238 241 245 | 17 20 24 / 242 244 247 |
| `--c-muted` | 66 93 112 / 183 200 214 | 70 78 92 / 176 184 196 | 74 82 96 / 178 186 198 |
| `--c-primary` | 20 84 195 / 131 180 255 | 17 94 133 / 112 196 235 | 17 20 24 / 242 244 247 |
| `--c-primary-fg` | 255 255 255 / 11 20 32 | 255 255 255 / 13 16 20 | 255 255 255 / 14 17 22 |
| `--ds-control-border` | 116 138 157 / 112 138 160 | 122 130 143 / 128 138 154 | 122 130 143 / 128 138 154 |
| `--ds-primary-strong` | 14 66 160 / 164 201 255 | 12 73 104 / 160 217 245 | 52 58 68 / 255 255 255 |
| `--ds-primary-tint` | 232 240 253 / 26 49 82 | 225 238 245 / 24 50 64 | 236 239 243 / 38 45 57 |
| `--ds-accent` | · / = | · / = | 217 45 32 / 255 110 96 |

| Token | Valor por defecto (contrato) | minimal | dense | pulso |
|---|---|---|---|---|
| `--ds-ghost-border` | var(--ds-control-border) | · | · | var(--c-fg) |
| `--ds-ghost-border-hover` | var(--c-primary) | · | · | var(--c-fg) |
| `--ds-font-body` | inherit | · | · | 'Atkinson Hyperlegible', 'Inter', ui-s… |
| `--ds-font-display` | inherit | · | · | 'Archivo Variable', 'Arial Narrow', 'R… |
| `--ds-weight-action` | 600 | · | · | 700 |
| `--ds-weight-nav` | 600 | · | · | 700 |
| `--ds-tracking-label` | 0.08em | · | 0.06em | 0.12em |
| `--ds-root-font-size` | 100% | · | · | · |
| `--ds-page-max` | 72rem | · | 96rem | · |
| `--ds-pad-card` | 1rem | · | 0.625rem | · |
| `--ds-pad-cell-y` | 0.5rem | · | 0.25rem | · |
| `--ds-pad-cell-x` | 0.75rem | · | 0.5rem | · |
| `--ds-gap` | 0.75rem | · | 0.5rem | · |
| `--ds-control-h` | 2.75rem | · | 2.25rem | · |
| `--ds-radius-card` | 16px | · | 6px | 4px |
| `--ds-radius-control` | 10px | · | 4px | 3px |
| `--ds-border-w-control` | 1px | · | · | 1.5px |
| `--ds-shadow-card` | none | · | · | · |
| `--ds-icon-stroke` | 1.9 | · | 1.75 | 2.1 |
| `--ds-focus-color` | var(--c-primary) | · | · | var(--c-fg) |
| `--ds-focus-width` | 3px | · | 2px | · |
| `--ds-focus-offset` | 2px | · | · | · |
| `--ds-motion` | 150ms | · | · | · |
| `--ds-header-bg` | rgb(var(--c-surface)) | · | · | rgb(var(--c-bg)) |
| `--ds-header-rule` | rgb(var(--c-border)) | · | · | rgb(var(--c-fg) / 0.16) |
| `--ds-footer-rule` | 1px solid rgb(var(--c-border)) | · | · | 2px solid rgb(var(--c-fg)) |
| `--ds-nav-radius` | var(--ds-radius-control) | · | · | 0px |
| `--ds-nav-active-bg` | rgb(var(--ds-primary-tint)) | · | · | transparent |
| `--ds-nav-indicator` | rgb(var(--c-primary)) | · | · | rgb(var(--c-fg)) |
| `--ds-alert-bar` **(fijo)** | 5px | · | · | · |
| `--ds-state-bar` **(fijo)** | 4px | · | · | · |
| `--ds-mark-current` **(fijo)** | '●' | · | · | · |
| `--ds-mark-baseline` **(fijo)** | '○' | · | · | · |
| `--ds-mark-contradictory` **(fijo)** | '≠' | · | · | · |
| `--ds-mark-stale` **(fijo)** | '↻' | · | · | · |
| `--ds-mark-unclassified` **(fijo)** | '?' | · | · | · |

## Añadir otro diseño

1. Copiar `themes/minimal.css` a `themes/<id>.css` y cambiar el selector a `[data-ds='<id>']` (y su bloque `.dark`).
   Dar valor a los ocho colores temables en claro y oscuro; del resto de tokens, solo los que cambien.
2. Añadir `@import './themes/<id>.css';` en `index.css` y `{ id: '<id>', managed: true }` en `THEMES` (`themes.ts`).
3. Añadir el nombre visible en `locales.json` (es, pt, en, zh).
4. Ejecutar `npx vitest run src/design-system`: comprueba contrato, alcance y contraste AA del tema nuevo.
5. Solo si el diseño necesita otra disposición de una pantalla: un archivo en `compositions/` acotado a
   `[data-ds='<id>']`. No se duplican pantallas ni lógica.

Lo que un tema no debe hacer: tocar tokens fijos, añadir reglas de impresión, ocultar o reordenar contenido clínico.

## Vista previa

`npm run dev` y abrir `/ds-preview.html`: los mismos componentes y datos sintéticos bajo dos diseños a la vez; la
cifra de «Resultado» la calcula una sola vez `doseToRate()` del motor. No forma parte de la compilación.

## Pendiente

- Marcado `<Steps>`/`<PlanBlock>` nativo en procedimientos, algoritmos y planes: hoy las recetas actúan sobre el marcado existente.
- El color de los avisos que usaban `text-warning`/`border-warning` lo restituye el delta de PR #261; aquí no se duplica.
- `--c-ok` sobre `--c-surface-2` se decide sin redondear: minimal 4,541083 y denso 4,543536 (claro) tras ajustar `--c-surface-2`; pulso 4,551966. Clásico no gestionado sigue en 4,430041 en claro: ningún texto «correcto» medido en pantalla cae sobre ese fondo, pero el token clásico no se corrige desde esta rama.
- Clásico oscuro: 5 enlaces `text-sky-800` del selector de urgencias en la calculadora a 2,58:1 (axe). Los temas gestionados lo corrigen; clásico queda pendiente fuera del sistema de diseño.
