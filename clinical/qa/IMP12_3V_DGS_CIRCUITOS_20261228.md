# IMP-12 3V — criterios de circuito de la DGS (Norma 001/2023, anexos II y III) · 28/12/2026

**Borrador. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE.** No es aprobación clínica.

## Cambio
- `clinical/modules/special-populations.md`, sección `obstetric-emergencies`, tres líneas nuevas tras `3V-NG06`, resumen en inglés de los anexos II y III (PDF pp. 12 a 14) de la Norma 001/2023 de la Direção-Geral da Saúde (27/01/2023, actualizada 23/03/2026):
  - `3V-PT01` emergente, vía Centros de Orientação de Doentes Urgentes (CODU).
  - `3V-PT02` urgente, vía Linha SNS24 - Grávida.
  - `3V-PT03` consulta aberta hospitalar de obstetrícia e ginecologia.
- Son criterios nacionales de circuito de Portugal, no el protocolo de un hospital. Sin dosis. Anexos I y IV no incluidos.

## Solapamientos e igualdades no definidos en la fuente (conservados sin resolver, por decisión del propietario)
- β-hCG sérica «<1500 UI/L» (anexo II) frente a «> 1500 UI/L» (anexo III): el valor 1500 no está asignado.
- Gestación no evolutiva «≤ de 13 semanas» (II) frente a «mais de 10 semanas» (III).
- Presión arterial en el embarazo y en el posparto «140-149 / 90-99 mm Hg» (II) frente a «> 150 / > 100 mm Hg» (III): 150 y 100 exactos sin asignar.
- Anexo II, 1.g: se imprime «com idade gestacional, sem febre» sin valor de edad gestacional.
Cada rama figura en la línea de su nivel, con la otra condición entre paréntesis y la nota «equality or overlap not defined in the source».

## Decisiones del propietario (issue #209)
- 8156151629: DGS fuera de la primera tanda; relectura completa de las tablas; solapamientos sin resolver.
- 8169049698: redactar citando ambos anexos sin resolver.
- 8170276922: partir en tres líneas por nivel, corregir cabecera, vómitos y «com metotrexato», y re-auditar.
- 8171294222: PR en borrador con las tres líneas tal como salieron de la re-auditoría.

## Controles
- Transcripción literal de las tablas (Codex, 200 ppp) y lectura 2 ciega (Antigravity): 150 de 150 cifras (cotejo mecánico). Sin copia de control en la lectura.
- Primera redacción (una sola línea): auditoría con control 6 de 6; copia real favorable con dos fallos de redacción (alcance de «sin» en el criterio de vómitos; omisión de «com metotrexato»), corregidos.
- Segunda redacción (tres líneas): auditoría con control 6 de 6; copia real FAVORABLE CON OBSERVACIONES, sin discrepancias altas ni medias; los 59 criterios coinciden en anexo, servicio, urgencia, cifras, unidades, edades gestacionales y comparadores.
- Texto copiado del archivo auditado sin reescritura; la prueba `test_imp12_3v_dgs_circuitos.py` fija su huella (`6661fc77e77c807a`).

## Observaciones abiertas
- Anexo III, 3.a: el inglés añade una coma («…first day of menstruation, with continuous flow») que fija una lectura que el portugués deja abierta.
- Anexo III, 4.a: la fuente imprime «sem sensação de desmaio, ou a dor moderada ou intensa…», ambiguo en el original; el inglés conserva la ambigüedad. Requiere lectura clínica.
- Se omite el marcador de nota «(32)» junto a 1500 UI/L; «grávida» se traduce como «pregnant person».
- Es prácticamente una traducción íntegra de los anexos II y III; los derechos de reproducción de la DGS no están impresos y no se han verificado.
- Vigencia no verificada más allá de la fecha impresa.
