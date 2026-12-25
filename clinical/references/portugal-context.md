# Portugal clinical and medication context

This is an optional jurisdiction profile within the [international clinical context](international-context.md) and the [canonical project scope](../../docs/INTERNATIONAL_SCOPE.md). The Azores are a regional context; Hospital da Horta is an organizational context when explicitly selected. Neither defines the shared clinical core or a universal deployment requirement. Language alone does not select this profile.

Use for care in Portugal, including the Azores, or when the user requests Portuguese alignment. Preserve the user's response language; use Portuguese generic/product terminology where it prevents confusion.

Unresolved Portuguese or institutional operational checks limit only the dependent recommendation, action or profile-specific output. They do not block unrelated core development, general evidence review or education. Preserve clinical safety gates and label unverified operational facts explicitly.

## Sources to check
- DGS clinical norms: https://normas.dgs.min-saude.pt/category/normas-clinicas/
- DGS alternate official index: https://www.dgs.pt/normas-orientacoes-e-informacoes/normas-e-circulares-normativas.aspx
- INFARMED medication search/Infomed: https://www.infarmed.pt/web/infarmed/servicos-on-line/pesquisa-do-medicamento
- INFARMED safety and availability information: https://www.infarmed.pt/
- Relevant regional health authority and receiving hospital protocols for referral, transfer, local formulary and antimicrobial resistance. Do not assume mainland pathways or resources are identical in the Azores.

## National rules kept outside the international core
- Driving after transient loss of consciousness or syncope (`syncope-falls-frailty`): in Portugal, check the current medical-fitness rules for driving licences at the official source. Text and intervals not verified in this integration; do not state a restriction interval from memory.
- Compulsory psychiatric assessment or treatment (`psychiatric-emergencies`): in Portugal, apply the current mental-health law (Lei 35/2023) and the local urgent psychiatric/legal pathway, including its necessity, proportionality, physician oversight and documentation requirements; diagnosis or a family request alone does not establish compulsory treatment. Moved from the core on 2026-12-23 with its previous wording; the text of the law was not re-read in this integration, so check the current version at the official source.
- Pediatric fever and sepsis pathway (`pediatric-sepsis`), moved from the core on 2026-12-23 with its previous wording: DGS 014/2018 (PAI fever, 03/08/2018, hospital risk pathway) describes a 20 mL/kg saline bolus and immediate third-generation cephalosporin 100 mg/kg/dose, plus ampicillin in infants <3 months. This differs from the NICE 80 mg/kg/day general-sepsis reference in `pediatric-sepsis` and must not be silently substituted, averaged or repeated as an open-ended 100 mg/kg schedule. The updated international reference uses SSC 2026 reassessment/resource limits and explicitly attributed antibiotic regimens; apply the service-approved age/source regimen. The official index still lists DGS 014/2018 without a revocation marker in the retrieved entry; this review does not certify exhaustive national supersession or local adoption. The norm was not re-read in this integration; its 20 mL/kg bolus also differs from the 10 mL/kg of ERC and RCUK 2025.

## Reconciliation workflow
1. Identify the relevant DGS Norma or Orientação and inspect its actual text. Record number, title, original date, revision date, scope, source URL and any supersession/revocation notice. Do not treat an old indexed PDF as proof of current status.
2. Compare it with current specialty guidance and the local service protocol. Explain clinically material differences, evidence dates and applicability; do not silently replace either source or assume a document is legally mandatory from its title alone.
3. For drugs, verify the exact Portuguese product RCM, strength, route, dilution, compatibility, stability and safety alerts. Distinguish authorization, marketing/supply status and actual hospital stock. Do not infer availability of nicardipine, clevidipine, urapidil or any alternative from foreign labels.
4. Give an appropriate available alternative when confirmed; otherwise label availability unknown. Continue to show dose, final volume (100/200 mL when compatible), concentration, mL/h, titration and monitoring. Never invent a locally approved concentration.
5. If Portuguese sources are inaccessible, state that limitation and use identified international evidence provisionally. Do not label the result DGS-compliant, nationally validated or locally adopted without verification. Do not delay immediate stabilization for document retrieval.
6. Place unresolved recommendation conflicts in the existing pending-update queue, linked to the affected module. Source access failure is not a completed guideline audit.

## Access record
2026-09-27: supplied DGS norms portal returned HTTP 403 through web retrieval. Alternate DGS index and INFARMED search were located; no individual Portuguese clinical norm was verified in this integration. This file defines a localization workflow, not completed national conformity.
