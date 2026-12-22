# Perfil de pancreatitis y colangitis, versión v6 · 22/12/2026

ID: PANCREATITIS-PROFILE-V6-20261222 v2 · Perfil: `tx-acute-pancreatitis-and-cholangitis-adult` · Deriva de v5 (SHA-256 `7878a4ae…`), que se conserva byte a byte.
Petición literal del propietario, 22/12/2026: «Añadir el estrato de necrosis pancreática infectada». Respuesta literal, 22/12/2026: «SÍ a NEC-01 a NEC-08». No activada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Decisiones aceptadas: SÍ a las ocho

| ID | Propuesta | Fuente y grado |
| --- | --- | --- |
| NEC-01 | Entrar en el estrato con gas en la colección, cultivo positivo, o deterioro clínico o sepsis sin otro foco. No basta con PCR, leucocitos o procalcitonina elevados. PAAF no sistemática | IAP 2025 Q18 (fuerte/moderada) y Q31 (fuerte/baja); AGA 2020, consejo 2; ACG 2024 R9 (condicional/muy baja) |
| NEC-02 | Sin shock ni riesgo BLEE: piperacilina/tazobactam 4 g/0,5 g IV cada 6 h, en 30 min | Guía noruega (4/0,5 g × 4); IAP 2025 Q33 y WSES 2019 respaldan la clase |
| NEC-03 | Con shock séptico o riesgo BLEE: meropenem 1 g IV cada 8 h, en 15–30 min. Bloqueado con valproato | Guía noruega (1 g × 3); WSES 2019 lo reserva para pacientes muy graves |
| NEC-04 | Con reacción inmediata grave o SCAR por betalactámicos: ciprofloxacino 400 mg IV cada 12 h + metronidazol 500 mg IV cada 8 h | Guía noruega (ciprofloxacino); metronidazol según las fichas ya registradas |
| NEC-05 | Duración sin plazo fijo: 10 días de referencia si la evolución no es complicada; revisar según evolución y cultivos | Guía noruega; IAP, iLATAM y ACG no la fijan |
| NEC-06 | Sin antifúngico sistemático | IAP 2025 Q34 (condicional/baja); iLATAM-AP 2026 3.1.10 (fuerte/baja); ACG 2024, KC17 |
| NEC-07 | Drenaje escalonado, aplazado si es posible hasta unas 4 semanas. Antes, solo si fracasa el tratamiento médico y hay encapsulación al menos parcial. Sin necrosectomía de entrada | IAP 2025 Q37 (fuerte/baja), Q38 (condicional/baja) y Q40 (fuerte/alta); iLATAM-AP 2026 3.1.16 (fuerte/alta) |
| NEC-08 | Ingreso siempre; UCI o intermedios si hay sepsis, fallo orgánico, hemorragia o fístula; traslado si no hay experiencia local | IAP 2025 Q15 y Q6 (buena práctica); AGA 2020, consejo 1 |

## Discrepancia entre guías en NEC-02 y NEC-03

- A favor de piperacilina/tazobactam de entrada: la guía noruega la elige, IAP 2025 incluye las ureidopenicilinas y WSES 2019 reserva los carbapenémicos.
- En contra: iLATAM-AP 2026 y AGA 2020 citan carbapenémicos y no piperacilina/tazobactam. WSES 2019 describe su penetración pancreática como intermedia.
- Las guías leídas no aportan ensayos comparativos entre ambas en esta indicación. La guía noruega es la única de las leídas que da dosis, y es de 2022.

## Otros cambios incluidos

- Los otros dos estratos remiten a este cuando hay sospecha fundada de necrosis infectada. Si coexiste colangitis: un solo antibiótico, el de este estrato, y CPRE en 24 h.
- Bloqueo de meropenem con valproato en todo el perfil. Desde v3 se ofrecía meropenem en colangitis sin ese aviso.
- Alerta contra la necrosectomía de entrada, ocho casos de prueba y los productos de meropenem de España y Estados Unidos, tomados de otro perfil del repositorio.
- Sin cambios: dosis, productos y alertas previas. Una prueba lo comprueba frente a v5.

## Alcance de la respuesta

- Cubre NEC-01 a NEC-08. Los cambios del apartado anterior se comunicaron junto con la pregunta y no tienen línea propia.
- No autoriza la activación, la liberación clínica ni la fusión de la PR.

## Límites

- **No verificado:** producto nacional de ciprofloxacino IV en ES, PT y US. NEC-04 está aceptada, pero sigue bloqueada en el perfil hasta comprobar la ficha.
- **No verificado:** fármaco y dosis de antifúngico; ajuste renal de España y Estados Unidos. El de Portugal procede de los RCM ya registrados.
- Las fichas CIMA de meropenem no se han releído hoy. De AGA 2020 se leyó solo el resumen, que incluye los 15 consejos.
- Imipenem y cefalosporinas de 3.ª–4.ª generación figuran en guías, pero sin dosis verificada para esta indicación. No se incluyen como opción.
- **Inferencias:** reservar meropenem para shock o riesgo BLEE, «sin otro foco» y la regla de un solo estrato con colangitis.

## Fuentes

- IAP/APA/EPC/IPC/JPS 2025: [10.1016/j.pan.2025.04.020](https://doi.org/10.1016/j.pan.2025.04.020)
- iLATAM-AP 2026: [10.1002/ueg2.70190](https://doi.org/10.1002/ueg2.70190)
- ACG 2024: [10.14309/ajg.0000000000002645](https://doi.org/10.14309/ajg.0000000000002645)
- WSES 2019 (PubMed): [10.1186/s13017-019-0247-0](https://doi.org/10.1186/s13017-019-0247-0)
- AGA 2020 (PubMed, resumen): [10.1053/j.gastro.2019.07.064](https://doi.org/10.1053/j.gastro.2019.07.064)
- Helsedirektoratet, último cambio 01/03/2022, leída el 22/12/2026: [Pankreatitt, infiserte nekroser](https://www.helsedirektoratet.no/retningslinjer/antibiotika-i-sykehus/infeksjoner-i-abdomen/pankreatitt-infiserte-nekroser)
