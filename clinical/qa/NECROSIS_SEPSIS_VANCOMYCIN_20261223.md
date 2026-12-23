# Vancomicina en necrosis pancreática infectada con sepsis o shock y alergia grave a betalactámicos · 23/12/2026

ID: NECROSIS-SEPSIS-VANCOMYCIN-20261223 v1 · Decisiones NSV-01 y NSV-02 · Perfiles: `tx-acute-pancreatitis-and-cholangitis-adult` v9 (deriva de v8, SHA-256 `bd9b74e3…`) y `tx-sepsis-septic-shock-adult` v6 (deriva de v5, `41c45dfa…`). v8 y v5 se conservan byte a byte.
Petición del propietario, 23/12/2026: «Preparar la evidencia de necrosis infectada y sepsis». Respuesta literal a «¿Aceptas NSV-01 y NSV-02, SÍ o NO a cada una?», 23/12/2026: «SÍ a NSV-01 y NSV-02». No activa nada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Cuándo chocaban los dos perfiles

Solo si coinciden necrosis pancreática infectada, sepsis o shock, alto riesgo de SARM y reacción inmediata grave o SCAR por betalactámicos (opción C). Sin esa alergia, el perfil de pancreatitis no usa vancomicina y rige solo el de sepsis.

## Decisiones aceptadas

Las dos se aplican a la necrosis infectada con sepsis o shock y alergia grave a betalactámicos.

| ID | Contenido | Base |
| --- | --- | --- |
| NSV-01 | Carga de 25–30 mg/kg de peso real. Alto riesgo de SARM: máximo 3 g, en 300 min. Otro motivo (enterococo u otros grampositivos): máximo 2 g, en 200 min. Se mantienen ≤ 10 mg/min, la carga sin reducir por función renal y el control de niveles | 3 g: ASHP/IDSA 2020, SARM grave (B-II). 2 g: VAN-02 y NEC-11 |
| NSV-02 | Una sola carga: no sumar las de los dos perfiles, ni repetirla o completarla si ya se administró. Las dosis siguientes se guían por niveles y función renal | Inferencia de seguridad, sin estudio propio |

## Evidencia sobre SARM y multirresistentes

- [Serie de 2014](https://doi.org/10.1016/j.pan.2014.10.003) (PubMed, solo resumen), 46 pacientes con pancreatitis grave infectada: multirresistentes en 29 (63 %); el SARM fue el más frecuente (n = 15). Trasladados de otro centro: 72 % frente a 35 %.
- [Revisión de 2026](https://doi.org/10.1186/s13099-026-00883-9) de necrosis encapsulada infectada: *Enterococcus* 20 % (Europa 35 %), *Staphylococcus* spp. 23 % en Europa, multirresistentes 24 %. Cita el SARM entre los más frecuentes, sin porcentaje.
- [SSC 2026](https://doi.org/10.1007/s00134-026-08361-1), recomendaciones 25 y 26 (condicionales; la 25, con certeza muy baja): cubrir el multirresistente concreto si hay alto riesgo de él; no hacerlo si el riesgo es bajo. Factores: colonización o infección previa, antibiótico amplio prolongado y hospitalización prolongada en una unidad con alta prevalencia. No da dosis de vancomicina.
- [Infecciones pancreáticas, 2011](https://doi.org/10.1001/archsurg.2011.85) (PubMed, resumen): uso prolongado de vancomicina asociado a enterococo resistente.

## Evidencia sobre la carga

- [UCI neerlandesa, 2021](https://doi.org/10.1093/jac/dkab278): 25 mg/kg con máximo de 2,5 g frente a 1 g fijo. AUC ≥ 400: 88,0 % frente a 53,8 %. Daño renal: 37,8 % con carga frente a 28,6 % con dosis fija (p = 0,48). Con AUC ≥ 600, 48,6 % frente a 24,6 % (p = 0,017). Ningún SARM.
- [449 críticos con SARM, 2021](https://doi.org/10.1177/20499361211005965): carga ≥ 20 mg/kg sin diferencia de resultado (74,8 % frente a 72,8 %). Solo un paciente recibió más de 2 g.
- ASHP/IDSA 2020, NICE NG250, Payne 2024 y la cohorte de 2026: en el [acta de VAN-01 a VAN-03](VANCOMYCIN_LOADING_CAP_20261223.md).

## Qué cambia

- Perfil de pancreatitis v9: máximo de la carga según el riesgo de SARM, una sola carga, una entrada requerida, cuatro fuentes, una entrada de discrepancias, tres casos nuevos y dos ajustados.
- Perfil de sepsis v6: la misma regla para este paciente, una entrada requerida, una entrada de discrepancias y dos casos nuevos.
- Copia del perfil de sepsis en la app (`app/src/treatment-plans/adultPlanSources.json`). El cálculo no cambia: 25 mg/kg con máximo de 3 g, solo si se marca riesgo de SARM (`verifiedAcutePlan.ts`).
- El resto de v8 y de v5 no cambia; dos pruebas lo comprueban.

## Alcance de la respuesta

- Cubre NSV-01 y NSV-02. No autoriza la activación, la liberación clínica ni la fusión de la PR.
- Fuera de la sepsis o el shock, la opción C mantiene 2 g de carga máxima (NEC-11, VAN-02).

## Límites

- Ningún estudio encontrado compara 2 g con 3 g.
- **No verificado:** proporción de SARM en la necrosis infectada.
- Ningún perfil define «alto riesgo de SARM». Los factores de SSC 2026 se citan aquí; no se han convertido en criterio.
- La app no detecta si el paciente cumple también el perfil de necrosis ni si ya recibió una carga: quien prescribe debe comprobarlo.
- **Inferencias:** la alergia a betalactámicos no cambia la dosis necesaria. Los dos máximos dan resultados distintos por encima de 67 kg (a 30 mg/kg) u 80 kg (a 25 mg/kg). A ≤ 5 mg/mL, 3 g exigen al menos 600 mL.
