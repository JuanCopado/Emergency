# Calcio intravenoso en pediatría: producto, ritmo y ceftriaxona · 24/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulo: `pediatric-electrolyte-emergencies`. Decisiones del propietario 3L-D2 (15:03) y 3L-D7 (17:09), y aprobación del texto (17:14), 24/12/2026, Bogotá; issue #209, comentarios 8044923055 y 8047872838. **Ninguna dosis anterior cambia.**

## Qué cambia

| Línea | Cambio | Motivo |
|---|---|---|
| Hipocalcemia (editada) | La pauta 0,3–0,6 mL/kg en 5–10 min se rotula con su producto: hameln, Reino Unido, eMC 6264, de 28 días a <18 años | El texto decía «licensed pediatric range» sin nombrar el producto |
| 3L-EL02 (nueva) | Ficha española de B. Braun, CIMA 69465: 2–5 mL de 5,5 a 10 kg; 5–10 mL de 14 a 38 kg; solo diluido; máximo 5 mL/min de una dilución 1:10; nunca IM | Otro producto al 10 %, con ritmo más lento |
| 3L-EL03 (nueva) | Calcio y ceftriaxona: contraindicados juntos hasta los 28 días; a ninguna edad a la vez, ni por vías distintas; después, uso secuencial con condiciones | Sustituye a «no por la misma vía cuando haya riesgo de precipitación», más débil que la ficha |
| 3L-EL04 (nueva) | Cloruro cálcico Braun, CIMA 49072: 0,2 mL/kg aportan 0,091 mmol/kg, no 0,14; contraindicado en prematuros, menores de un mes y pacientes con digitálicos | Es hexahidrato: 9,13 mEq = 4,565 mmol por 10 mL, no 6,8 |

«Máximo de 1 a 10 ml» se cita tal como está impreso y queda como no ejecutable.

## Lectura de las fuentes

- Páginas leídas en imagen: CIMA 69465, 2, 3 y 9 (`3L_L10_CIMA_69465_GLUCONATO.pdf`, SHA-256 `f79baa6af9675439bdc9a1620f3d72fd26a21bb454232d8b66eb60ef597a989a`); CIMA 49072, 1 a 3 (`3L_L11_CIMA_49072_CLORURO.pdf`, SHA-256 `d85860788d32fa41c70d80da73aef11f14cb844908a161054bba070e28e44970`).
- Lector 1: Claude. Lector 2: Antigravity (`gemini-4-hydrogen-high`), aislado, a ciegas, solo con las imágenes. Coinciden 26 de 26 datos. En una copia de control con cifras alteradas a propósito detectó 6 de 6.
- Un primer intento quedó cortado por el filtro de contenido del modelo al transcribir párrafos; se repitió pidiendo solo datos cortos.

## Pendiente

1. **Ritmo máximo de hameln (0,22 mmol de calcio por minuto):** visto solo en extracción automática. No se escribe hasta leer el original; la línea 3L-EL01 queda reservada. Hasta entonces, «5–10 min» no muestra ese límite.
2. Hipocalcemia de RCH, julio de 2026 (3L-D3): falta la página original.
3. Hecho: reauditoría de las precauciones de administración de 3L-EL04 (F-02, ver abajo).
4. Las 13 traducciones son borradores automáticos sin revisión médica.
5. El registro de evidencia no se toca: `last_checked` sigue en 15/12/2026. No es una renovación del módulo.
6. Las fichas españolas no se aplican a otros países. No verificado si ambos productos se comercializan hoy.

## Efecto en la app

El comprobador de potasio elige los párrafos de la guía **por posición**. Al insertar 3L-EL04, la rama de hipopotasemia pediátrica habría mostrado «redistribuir el potasio al interior celular», que baja más el potasio. Se corrigen los índices (`potassiumCheck.ts`: hiperpotasemia 1–4, hipopotasemia 5 y 6) y la prueba fija ahora el contenido exacto de cada rama.

## Auditoría independiente

`786b8e72`, 24/12/2026, 18:33–18:38 (Bogotá): OpenCode con Muse Ember 1.1, en solo lectura. Control: 15 de 15 defectos puestos a propósito, detectados. **Canon y código, FAVORABLE CON SALVEDADES; 13 traducciones, FAVORABLE. Sin bloqueantes.**

Correcciones aprobadas por el propietario (24/12/2026, 19:02), sin cambiar ninguna dosis:

- Hipocalcemia: se aclara que la ficha imprime de 28 días a <18 años y que la línea se aplica por encima de 28 días.
- 3L-EL02: la tabla tampoco cubre por debajo de 3 meses o 5,5 kg; la equivalencia sin diluir es solo de cantidad por minuto y no autoriza a administrar sin diluir.
- 3L-EL04: aviso de extravasación y remisión a 2Q-CM45 por la vía intracardiaca, no ejecutable.
- Fechas de revisión vistas en imagen por Claude: 69465, página 10, enero de 2019; 49072, página 7, junio de 2015.

`fdb580e3`, solo lo corregido, 24/12/2026, 19:10–19:20 (Bogotá): OpenCode con DeepSeek V4.1 Flash, en solo lectura. Control: 14 de 14. **Canon, FAVORABLE CON SALVEDADES; 13 traducciones, FAVORABLE. Sin bloqueantes.** Una salvedad mayor, F-01: 3L-EL04 no decía que la suspensión por extravasación es inmediata ni recogía el tratamiento local que imprime la ficha 49072, página 3.

Texto de F-01 aprobado por el propietario (24/12/2026, 22:44), sin cambiar ninguna dosis: suspensión inmediata de la administración IV en ese punto; procaína al 1 %, a la que se puede añadir hialuronidasa, y calor local, como cita de la ficha, sin dosis impresa y no ejecutable. Aplicado también a las 13 traducciones.

`5f92b03f`, solo la frase de F-01, 24/12/2026, 22:57–23:04 (Bogotá): OpenCode con DeepSeek V4.1 Flash. Control: 13 de 13. **Canon, FAVORABLE CON SALVEDADES (cuatro menores); 13 traducciones, FAVORABLE. Sin bloqueantes ni mayores.**

F-02, vista por Claude al releer la ficha 49072, páginas 2 y 3: la línea, pediátrica, no recogía que en niños nunca se inyecte a través del cuero cabelludo ni se dé por vía oral, ni que se inyecte despacio con aguja pequeña en un vaso grande. Texto aprobado por el propietario (24/12/2026, 23:33), sin cambiar ninguna dosis; añade también la prohibición de inyectar en tejidos, el esfacelo, la infiltración perivascular como desencadenante y que solo está impresa la concentración de la procaína. Aplicado a las 13 traducciones.

`e6602c7d`, línea 3L-EL04 completa, 24/12/2026, 23:37–23:48 (Bogotá): OpenCode con DeepSeek V4.1 Flash, en solo lectura. Control: 14 de 14. **Canon, FAVORABLE sin hallazgos; 13 traducciones, FAVORABLE sin hallazgos.** El auditor revisó el apartado 4.4 entero y no halló otra precaución específica de niños omitida. Observación, no defecto: la ficha recomienda además calentar la solución a la temperatura corporal; es una medida general y no se añade.
