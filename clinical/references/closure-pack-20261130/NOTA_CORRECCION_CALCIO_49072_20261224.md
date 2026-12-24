# Corrección: calcio del cloruro cálcico español (CIMA 49072)

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Fecha: 24/12/2026. Decisión `CA-02` del propietario: «Si».

Cuatro archivos de este paquete atribuyen 6,8 mmol de calcio a 10 mL de CIMA 49072, equivalentes a 30 mL de gluconato. **La cifra es errónea.** La ficha técnica declara cloruro cálcico **hexahidrato** con 9,13 mEq por 10 mL: **4,565 mmol**, unos 20 mL de gluconato cálcico 10 % (CIMA 69465).

| Archivo con la cifra errónea |
|---|
| `MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json` |
| `reusable_national_adapters_p1_batch3_v1.json` |
| `UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json` |
| `p1_batch3_new_clinical_alerts_v1.json` |

Se conservan sin tocar porque son el registro histórico de la entrega. La app no los usa. Los 6,8 mmol por 10 mL sí son correctos para el cloruro cálcico dihidrato, como la jeringa británica de UKKA o el producto de Estados Unidos.

**Versiones corregidas:** perfiles v2 de hiperpotasemia grave (`profile-candidates-p1-batch3/`) y de traumatismo grave (`profile-candidates-p1-batch4/`). Ninguna dosis ni volumen cambia. Evidencia en `clinical/qa/ENDOCRINE_METABOLIC_REFERENCE_REVIEW_20261224.md`.
