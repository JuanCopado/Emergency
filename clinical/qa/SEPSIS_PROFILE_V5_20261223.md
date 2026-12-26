# Perfil de sepsis y shock séptico, versión v5 · 23/12/2026

ID: SEPSIS-PROFILE-V5-20261223 v2 (evidencia completada tras VAN-03; el perfil no cambia) · Perfil: `tx-sepsis-septic-shock-adult` · Deriva de v4 (SHA-256 `9effde7d…`), entrega de Gemini que se conserva byte a byte.
Petición del propietario, 23/12/2026: «Si» a «¿Preparo la corrección del tiempo de vancomicina en el perfil de sepsis?». Respuesta literal a «¿Aceptas SEP-VAN-01 (tiempo de perfusión) y SEP-VAN-02 (carga máxima de 3 g)?», 23/12/2026: «Si». No activada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Decisiones aceptadas

| ID | v4 | v5 | Fuente |
| --- | --- | --- | --- |
| SEP-VAN-01 | ≤ 10 mg/min, con ≥ 60 min para 1 g y ≥ 120–200 min para 2 g | ≤ 10 mg/min y ≥ 60 min, lo que dure más: 100 min para 1 g, 200 min para 2 g | CIMA 85651 y 73785 §4.2; Infomed 54829 §4.2; 43 de 57 etiquetas IV de Estados Unidos |
| SEP-VAN-02 | Máximo 2 g, también en la carga | Máximo 3 g para la carga, por peso real (300 min), y 2 g por dosis de mantenimiento | ASHP/IDSA/PIDS/SIDP 2020, recomendación 11; fichas ES y PT para el mantenimiento |

El problema de v4: 1 g en 60 min son 16,7 mg/min, y 2 g en 120 min, también. Las dos superan los 10 mg/min que fija la misma frase.

## Discrepancia registrada

La guía de 2020 admite 10–15 mg/min (≥ 1 h por 1.000 mg) y añade que ≤ 10 mg/min se asocia a menos reacciones. El perfil aplica el límite de las fichas.

## Evidencia que faltaba, añadida el 23/12/2026 (VAN-03)

Al pedir SEP-VAN-02 solo se citó la guía de 2020. No se presentó al propietario lo siguiente:

- NICE NG250 (02/09/2025), tabla 3, neumonía hospitalaria por SARM en adultos: «maximum 2 g per dose». Por su redacción incluye la carga (inferencia). Discrepa de los 3 g.
- Payne 2024, ensayo aleatorizado de un centro, 67 pacientes de más de 100 kg, 20 mg/kg con tope de 2 g o de 4 g. Primer valle en objetivo: 10 % frente a 43 % (p = 0,03), sin mejora clínica. Nefrotoxicidad: 0/33 frente a 4/34 (p = 0,11); los cuatro tenían sepsis. Los autores consideran segura la dosis alta.
- Cohorte de 2026, 300 adultos: carga ≥ 2 g asociada a daño renal (OR ajustada 2,29; IC 95 % 1,08–4,87). No separa 2 g de 3 g.

Con esa evidencia, el propietario mantiene los 3 g solo con alto riesgo de SARM: «SÍ a VAN-01 a VAN-03», 23/12/2026 ([acta](VANCOMYCIN_LOADING_CAP_20261223.md)). La matriz de discrepancias del perfil v5 todavía no recoge estas tres fuentes.

## Qué cambia

- Régimen de vancomicina, alerta `ALR-VANCOMYCIN-INFUSION-RATE-10MGMIN` y fuente CIMA del perfil.
- Una fuente nueva, una entrada de discrepancias y tres casos: 1 g en 60 min (bloqueo), carga con 130 kg y mantenimiento con 110 kg.
- Copia del perfil en la app (`app/src/treatment-plans/adultPlanSources.json`). El cálculo que se muestra en pantalla ya usaba 3 g y 10 mg/min (`verifiedAcutePlan.ts`): sin cambios.
- Una prueba comprueba que el resto de v4 no cambia.

## Alcance de la respuesta

- Cubre SEP-VAN-01 y SEP-VAN-02.
- No autoriza la activación, la liberación clínica ni la fusión de la PR.

## Límites

- Las fichas ES y PT dan la carga de 25–30 mg/kg sin máximo propio; los 2 g por dosis figuran junto a 15–20 mg/kg. El máximo de 3 g procede solo de la guía (B-II).
- La guía sugiere 20–25 mg/kg en obesidad. El perfil mantiene 25–30 mg/kg para todos: no se ha preguntado.
- El perfil de pancreatitis v8 mantiene 2 g también en la carga (NEC-11). Revisado y mantenido el 23/12/2026 (VAN-02).
- `p1_batch2_new_clinical_alerts_v1.json` y `UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json` conservan el tiempo de v4. Son entregas de Gemini: no se modifican y se devuelven como discrepancia.
- **Inferencias:** 100, 200 y 300 min se calculan a 10 mg/min; con 25 mg/kg el máximo de 3 g limita la carga a partir de 120 kg; a ≤ 5 mg/mL, 3 g exigen un volumen final de al menos 600 mL, a tener en cuenta en el balance de líquidos.

## Fuentes

- Guía: [ASHP/IDSA/PIDS/SIDP 2020](https://doi.org/10.1093/ajhp/zxaa036) (localizada en PubMed, PMID 32191793; texto completo leído en el PDF de ASHP, SHA-256 `72fcccf3…`)
- Añadidas tras VAN-03: [NICE NG250](https://www.nice.org.uk/guidance/ng250/chapter/Recommendations); PubMed: [Payne 2024](https://doi.org/10.7759/cureus.70849), [cohorte de 2026](https://doi.org/10.3390/jcm15239373)
- CIMA: [85651](https://cima.aemps.es/cima/pdfs/ft/85651/FT_85651.pdf), [73785](https://cima.aemps.es/cima/pdfs/ft/73785/FT_73785.pdf)
- Infomed: [buscador oficial](https://extranet.infarmed.pt/INFOMED-fo/), id 54829
- Estados Unidos: openFDA, 57 etiquetas IV de vancomicina consultadas el 23/12/2026
