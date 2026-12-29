# IMP-12 3V, tanda de dosis — recomendaciones farmacológicas de NICE NG126 en copia literal · 28/12/2026

**Borrador. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.** No es aprobación clínica.

## Cambio
- `clinical/modules/special-populations.md`, sección `obstetric-emergencies`, cuatro líneas nuevas tras `3V-NG02`, cada una con recomendaciones numeradas copiadas literalmente de NICE NG126 (publicada 17 April 2019, actualizada 17 June 2026):
  - `3V-NG03` metotrexato: 1.15.1, 1.15.3, 1.15.4 y aviso impreso de uso fuera de ficha (April 2019). **La fuente no imprime dosis ni vía concreta** (solo «systemic»); la línea no añade ninguna.
  - `3V-NG04` inmunoglobulina anti-D: 1.18.1 (no ofrecer hasta 11+6 semanas), 1.18.2, 1.18.3, 1.18.5. La fuente no imprime vía.
  - `3V-NG05` mifepristona y misoprostol: 1.11.1 a 1.11.4 y aviso impreso de uso fuera de ficha (August 2023).
  - `3V-NG06` progesterona: 1.9.2 y 1.9.3. En línea propia para poder retirarla entera.
- La prueba de la primera tanda (`test_imp12_3v_embarazo_temprano_nice.py`) pasa a seleccionar `3V-NG01` y `3V-NG02` por identificador en lugar de por posición; conserva todas sus guardas.

## Decisiones del propietario (issue #209)
- 8156151629: dosis del 3V en tanda aparte, copia literal, revisión cifra a cifra; anti-D a esta tanda.
- 8169075322: «Si a todo» a metotrexato y anti-D, mifepristona y misoprostol, y progesterona. La progesterona se incluyó contra la recomendación de la coordinación (roza el límite de 3V-D1, «sin ampliar a seguimiento reproductivo»).
- 8170276922: sí a la PR en borrador con las cuatro líneas; no a añadir la recomendación 1.18.4.

## Controles
- Lectura 1 (Codex; copió del texto extraíble del PDF y declara haber abierto las imágenes a 200 ppp) y lectura 2 ciega (Antigravity, sobre imagen a 200 ppp): 78 de 78 cifras coinciden (cotejo mecánico, solo de cifras). Sin copia de control en la lectura.
- Auditoría del texto (Antigravity, no redactor) con copia de control: 6 de 6 cifras alteradas detectadas. Copia real: FAVORABLE CON OBSERVACIONES; el auditor declara copia literal exacta de las 13 recomendaciones y los 2 avisos. Observaciones de gravedad baja: metadatos de cabecera no impresos en las seis páginas auditadas; recomendaciones contiguas no incluidas (1.15.2, resumida en `3V-NG02`; 1.18.4; 1.11.5 a 1.11.7; 1.9.1).
- Texto copiado del archivo auditado sin reescritura; la prueba `test_imp12_3v_dosis_nice.py` fija su huella (`4c938060192f8ade`).

## Abierto
- Derechos de reproducción: son recomendaciones de NICE copiadas palabra por palabra y la portada imprime «all rights reserved». Sin valorar.
- Uso fuera de ficha y disponibilidad de los productos en Portugal: sin verificar.
- Guía del Reino Unido: no sustituye protocolo local ni ficha técnica nacional.
- Recomendación 1.18.4 (información de que anti-D es un hemoderivado filtrado): no incluida por decisión del propietario.
