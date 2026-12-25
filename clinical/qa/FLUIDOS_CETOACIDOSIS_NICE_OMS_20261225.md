# Fluidos, hiponatremia, gastroenteritis y cetoacidosis pediátricas: NICE y OMS · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `pediatric-iv-fluid-therapy`, `pediatric-electrolyte-emergencies`, `pediatric-dehydration-shock` y `pediatric-dka`. Decisiones de alcance 3K-D2, 3K-D3, 3L-D1 y 3L-D5 (24/12/2026, #209/8044923055) y aprobación del texto exacto (25/12/2026, 10:44, Bogotá, #209/8070354373). **Ninguna dosis anterior cambia.**

## Qué cambia

| Línea | Contenido | Por qué |
|---|---|---|
| 3L-EL05 | Hiponatremia durante la fluidoterapia IV: consejo experto inmediato y ascenso máximo de 12 mmol/L en 24 h tras resolverse los síntomas (NG29) | El canon daba el bolo al 2,7 % sin ningún límite de corrección |
| 3K-FL01 | Mantenimiento: rara vez más de 2500 mL en 24 h en varones o 2000 mL en mujeres (NG29) | La fórmula no tiene tope: 80 kg dan 2700 mL/día |
| 3K-FL02 | Hipernatremia: NG29 y CG84 por separado | El canon mezclaba sus límites sin nombrarlos |
| 3K-GE01 | CG84: solución oral de 240-250 mOsm/L, 5 mL/kg por deposición si hay riesgo de recaída, sin antidiarreicos | Faltaba |
| Tres líneas de gastroenteritis | Rótulo «menores de 5 años» | CG84 solo cubre esa edad |
| 3K-GE02 | OMS 2024, hasta 10 años: cinc, antibióticos, probióticos y sales de baja osmolaridad | Faltaba |
| 3L-DK01 a DK05 | NICE NG18: posición británica en cetoacidosis, en actualización y sin elegirla por encima de ISPAD 2026 | Faltaba |

## No ejecutable

- **NG18 1.4.30.** Con potasio alto, el PDF une con «or» sus dos condiciones para añadir potasio (menos de 5,5 mmol/L; haber orinado). Al pie de la letra autorizaría potasio en un niño con hiperpotasemia que orina. Rige la regla de ISPAD, que exige las dos.
- **Antibióticos de la OMS.** Las páginas leídas no imprimen vía ni dosis máxima.

## Diferencias con el texto aprobado

Solo de forma: `2500 mL` y `2000 mL` sin separador de millares (OP-06), y la guía repetida en el rótulo de cada línea de NG18 para que no se lea suelta sin su fuente.

## Lectura de las fuentes

| Archivo | Páginas PDF | Datos | Control | SHA-256 |
|---|---|---|---|---|
| `3K_K01_NICE_NG29.pdf` | 1, 13-21 | 25 de 25 | 6 de 6 | `61e60ebfc4ef0ffd1317453ab538d5d0328862f544ac47bea7973c3ba647d3d3` |
| `3K_K02_NICE_CG84_2009.pdf` | 1, 5, 13-20 | 24 de 24 | 6 de 6 | `80f719e14388e7e5086cbb8af4255838e24e66a0f17722dc5aee32d16f577219` |
| `3L_L02_NICE_NG18.pdf` | 1, 74-80, 83-86 | 27 de 27 | 6 de 6 | `7d6c7f24883fad1b7feaf4bbf459be036d24cd69d086f94262b41c2559b596a1` |
| `3K_K06_OMS_DIARREA_2024.pdf` | 4, 13, 33-36, 39, 40 | 20 de 20 | 6 de 6 | `12876606e78ede37f4744b76b1dbfe0de00d25b12b0d90eca0a0cf0e53d631cf` |
| Complementaria, ocho de esas páginas | | 18 de 18 | 5 de 5 | |

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas. «Control» son cifras alteradas a propósito que debía copiar tal como estaban.

Los matices sin cifra que solo había leído Claude (segundo bolo, «large watery stool», «raise the glucose concentration», excepciones de 1.5.1.2 y fórmula de mantenimiento de NG18) los comprobó en imagen el auditor.

## Pendiente

1. Decisión del propietario sobre los tres menores de 3K-GE01, en la siguiente entrega que toque CG84.
2. Segundo límite de la hiponatremia (RCH): falta el original con su diagrama. Hasta entonces solo consta el de NICE, que puede ser el más alto.
3. Origen del «10» de «10-12 mmol/L/24 h» en hipernatremia. La app enlaza esa línea con RCH; falta leer el original.
4. ISPAD 2026 y RCH de cetoacidosis para unir cada umbral de sodio corregido con su fórmula (3L-D4); AAP 2018, ESPNIC 2022 y ESPGHAN 2014.
5. Tope de mantenimiento en la calculadora: PR aparte (3K-D3).
6. CG84 1.3.3.4 sale en blanco en el PDF oficial; la web de NICE la trae. El canon ya pide cuidados intensivos y no se toca.
7. Licencia de la OMS, CC BY-NC-SA 3.0 IGO: uso no comercial y misma licencia en las adaptaciones. Revisar antes de cualquier uso comercial.
8. Traducciones: borradores automáticos de Claude, sin revisión médica. 3L-EL05 y 3K-GE02, en 13 idiomas; el resto, en español y portugués.
9. `last_checked` no se toca: no es una renovación de evidencia.

## Auditoría independiente

`ee9e6bae`, 25/12/2026, 11:03-11:28 (Bogotá): OpenCode con DeepSeek V4.1 Flash, en solo lectura. Control: 46 de 46 errores puestos a propósito, detectados. **NG29, CG84, NG18 y OMS, FAVORABLE CON SALVEDADES; traducciones, FAVORABLE. Sin bloqueantes ni mayores.** Todas las cifras, plazos, poblaciones y negaciones coinciden con las fuentes.

Correcciones aprobadas por el propietario (25/12/2026, 11:31, #209/8071179829), sin cambiar ninguna cifra:

- C1, 3L-DK02: los signos de mala perfusión no equivalen a shock; consulta precoz en el niño crítico; no reponer la diuresis.
- C2, 3L-DK03: una subida rápida y mantenida del sodio también puede indicar edema cerebral; no retrasar el potasio; sodio corregido al inicio.
- C3, 3L-DK04: condiciones para pasar a insulina subcutánea, e insulina IV 1-2 h después de iniciar los fluidos.
- C4, 3L-DK05: tratar de inmediato el edema cerebral, con sus signos, y pedir consejo especializado.
- C5, 3K-GE01: lista completa de excepciones de antibióticos.
- C6: población de 3K-FL01; páginas, ceftriaxona y volumen de solución oral en 3K-GE02.
- C7: traducciones de lo anterior; se quita «y no antes» en árabe y chino.

Reauditoría de C1 a C7 sobre `8f69085b`, 25/12/2026, 11:37-11:49: OpenCode con DeepSeek V4.1 Flash; control 28 de 28. NG18, FAVORABLE CON SALVEDADES (dos menores, sin cambio); traducciones, FAVORABLE; **CG84, NG29 y OMS, DESFAVORABLE**. Correcciones aprobadas por el propietario (25/12/2026, 12:00, #209/8071742479), sin cambiar ninguna cifra de dosis:

- C8, 3K-FL01: la 1.4.1 es para niños y jóvenes de 29 días a menos de 16 años (definiciones, p. 21); los recién nacidos a término tienen ritmos propios en la 1.4.2, que la línea no da.
- C9, 3K-GE01: «dysenteric» se repite delante de «amoebiasis».

Reauditoría de C8 y C9 sobre `ff606108`, 25/12/2026, 12:03-12:08: OpenCode con DeepSeek V4.1 Flash; control 9 de 9. **FAVORABLE CON SALVEDADES, sin bloqueantes ni mayores**, en el canon y en las dos traducciones. Menores anotados, sin aplicar, todos en 3K-GE01: no recoge CG84 1.5.1.3 (consejo especializado sobre antibióticos si hubo viaje reciente al extranjero); los grupos de riesgo de 1.3.4.1 son ejemplos («these include») y se refieren a las 24 h previas; y la nota de las 48 h no cita la 1.3.3.6.

Riesgo que queda: `pediatric-dka` muestra dos guías con reglas distintas. Los rótulos las separan, pero nada impide combinarlas al leer. Antes de activar el módulo, NG18 debería mostrarse plegada y aparte.

## Efecto en la app

- El comprobador de potasio elige párrafos por posición. 3L-EL05 entra después de los que usa y no los desplaza.
- Se recupera el enlace a la ficha de hameln en hipocalcemia, perdido en la #376 al cambiar el texto de su línea.
