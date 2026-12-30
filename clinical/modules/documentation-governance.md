# Documentation and governance

## clinical-note-diagnostic-support

### Purpose
Structured clinician-facing note workspace for emergency/acute care. It is designed around the patterns present in the supplied clinical-history examples: concise demographics/context, past history, chronic medication, allergy status, history of present illness, examination, complementary tests, problem list, diagnostic synthesis and plan. Uploaded ECG, radiography, CT/MRI, laboratory reports, blood gases and other clinical files are routed to the relevant image/calculator module and their report is inserted into the appropriate section with provenance.

### Core workflow
1. Create a pseudonymous encounter.
2. Enter history using structured fields plus optional free text.
3. Add serial observations/timeline events.
4. Add MCDT results manually or from uploaded files.
5. For uploaded ECG/Rx/CT/PDF/laboratory material:
   - run privacy preflight;
   - route to the appropriate interpretation module;
   - store the original official report separately from any AI interpretation;
   - record provenance, timestamp and limitations;
   - never overwrite the official report.
6. Build problem representation and active problem list.
7. Call the relevant disease modules, central scores/formulas and medication-safety modules.
8. Produce clinician decision support:
   - likely diagnosis/diagnoses ranked qualitatively;
   - differential diagnosis;
   - must-not-miss alternatives;
   - supporting and opposing evidence;
   - suggested complementary tests;
   - treatment options;
   - disposition/reassessment suggestions;
   - explicit uncertainty and data gaps.
9. Require clinician review before export.
10. Export as DOCX and/or PDF in a privacy-appropriate mode.

### Clinical note sections
- Encounter/context
- Baseline functional/cognitive/social status
- Past medical history
- Chronic medication and medication-reconciliation discrepancies
- Allergy status
- History of present illness
- Timeline/evolution
- Examination
- Vital signs
- Complementary tests
  - Laboratory
  - Blood gas
  - ECG
  - Imaging (Rx/CT/MRI/US)
  - Microbiology
  - Other
- Active problems
- Clinical synthesis/problem representation
- Likely diagnoses
- Differential diagnosis
- Must-not-miss diagnoses
- Suggested additional tests
- Treatment suggestions
- Disposition/reassessment/follow-up
- Contradictions/data to clarify
- Limitations
- Clinician validation
- Privacy/export status

### Diagnostic-support rules
- Do not invent missing findings.
- Do not present an unsupported numerical probability as calibrated risk.
- Use qualitative confidence: high / moderate / low.
- Separate confirmed diagnoses from suspected diagnoses.
- Every diagnostic candidate should expose evidence-for, evidence-against and missing discriminating data when relevant.
- Route syndrome-specific recommendations through the existing module registry rather than duplicating management logic.
- Surface red flags and alternative diagnoses before treatment suggestions.
- If instability/sepsis/airway/breathing/circulation/neuro red flags exist, prioritize emergency stabilization over note completion.
- Treatment output must preserve allergy, renal/hepatic, pregnancy, interaction and medication-safety gates.

### Attachment routing
- ECG -> `ecg-image` (+ arrhythmia/ACS modules as indicated)
- Chest radiograph -> `chest-xray`
- CT/MRI screenshot/report -> `ct-mri-screenshot`
- POCUS/ultrasound -> `pocus-image`
- Blood-gas image -> `blood-gas-image`
- Skin/wound -> `skin-wound-image`
- Ophthalmology -> `ophthalmology-image`
- Musculoskeletal X-ray -> `musculoskeletal-xray`
- Other image -> `other-clinical-image`
- Structured laboratory report -> central calculators + syndrome modules as indicated

### Provenance
Each imported datum/report must be labelled as one of:
- clinician_entry
- official_report
- laboratory_system
- device_measurement
- ai_image_interpretation
- ai_document_extraction
- patient_or_family_report
- external_record

AI output must never silently replace a clinician or official-source value.

### Privacy by design
The note workspace is designed for data minimization and pseudonymization. Pseudonymized health data remain personal data under GDPR; do not describe reversible pseudonyms as anonymous. External teaching/research/export mode must remove direct identifiers and block export when direct identifiers or unsafe source attachments remain.

The structured note does not require:
- patient name;
- full address;
- phone/email;
- national health/tax/document numbers;
- exact date of birth.

Use an encounter UUID plus clinically necessary age/sex/context. Exact dates should be retained only when clinically necessary; otherwise prefer relative timing.

### Uploaded-file privacy
- Do not embed original DICOM/PDF/image files into exported notes by default.
- Store/report extracted clinical findings and provenance.
- Before using an image for AI interpretation, remove accessible metadata where possible and require confirmation that burned-in identifiers are absent or masked.
- DICOM private tags and burned-in patient text require dedicated de-identification review; metadata removal alone is insufficient.
- Generated DOCX/PDF metadata must not contain patient identifiers.

### Export
The deterministic exporter supports:
- DOCX
- PDF
- JSON structured note

Exports require privacy validation. The exported report contains the clinical synthesis and reports, not the original attachments by default.

### Status
Yellow. Technical/documentation module; requires final human clinical, legal/privacy and information-governance review before green.
- **Review14/11/2026:** distinguish coverage of92 syndrome rules/60 synthetic scenarios from prospective diagnostic performance. EDPB01/2025 currently retrieved is version1 adopted for public consultation; consultation closure is not evidence of a final version. Privacy review must retain purpose/lawful basis, access, retention and deployment-specific controls; a regex screen or pseudonym alone does not certify anonymity or GDPR compliance. Owner authorization for this review is recorded, but no completed deployment-specific governance/clinical-performance assessment is invented. YELLOW retained with source-version clarification.
- **4E-PT01 | DGS, Norma n.º 001/2017 de 08/02/2017, Comunicação eficaz na transição de cuidados de saúde (Portugal only) | national standard for handover between care teams; it does not mention software or AI-generated notes | PDF p. 1, 8; 4E_DGS_001_2017.pdf:** Handover in transitions of care must use the ISBAR technique (Identify, Situation, Background, Assessment, Recommendation). Those responsible for transmitting the information must be unequivocally identified (name, category and role). Transmission must be written, under Despacho n.º 2784/2013 de 11 de fevereiro, with clarity and legibility guaranteed; when it is oral, as at a change of shift, it must be done without interruptions, using the Annex I model. Annex I lists, under Background: clinical history; levels of dependency; advance directives; known allergies or their absence; relevant habits; outpatient therapy and adherence to it; invasive techniques performed; presence or risk of healthcare-associated colonisation or infection and measures to implement; social situation and caregiver training (capacitação do cuidador). Under Assessment: active problems; drug and non-drug therapy started; significant changes in health status and evaluation of the effectiveness of the measures taken; foci of attention, diagnoses and active interventions. Under Recommendation: continuity-of-care plan; scheduled appointments and complementary diagnostic and therapeutic procedures (MCDT); needs of the informal caregiver. [Notes, not printed: this standard structures a handover written by professionals; it does not validate a generated note. A generated draft that follows ISBAR still needs human review against the original record before use. Pages 4 to 7 (supporting text) were not read.]

- **4E-FD01 | Source: U.S. Food and Drug Administration, Clinical Decision Support Software, January 29, 2026 (United States); summarized in this project's own words, not a reproduction of the document | nonbinding guidance on FDA oversight of clinician-facing decision support; not a determination of this project's regulatory status or performance | PDF p. 1, 4, 6, 13-15; 4E_FDA_CDS_2026.pdf:** For clinician-facing decision support, the FDA describes an exclusion from the device definition that depends on all of its statutory criteria being met. Those criteria include restrictions on medical images and diagnostic or acquisition signals, use of medical information, recommendations for a health care professional, and the professional being able to examine the basis independently rather than rely primarily on the recommendation. FDA explains that eligible recommendations can present options, including prioritized or follow-up options, without directing or replacing professional judgment. To support independent review, FDA recommends identifying the intended use, professional user and patient population, required inputs and their quality, and explaining development and validation in plain language. Its recommendations also address validation results and population-specific limitations, relevant patient information and missing or unexpected inputs, and accessible underlying sources and the logic applied to the patient. FDA considers a critical, time-sensitive task or decision incompatible with the independent review criterion. [Notes, not printed: this guidance does not establish compliance in Portugal or the European Union, validate this project, or replace the project's final human review gate. Classification depends on the function and applicable law.]

## final-human-review-gate

### Purpose
Project-wide end-stage review gate for all modules that remain yellow. This module formalizes the user's decision to defer yellow-to-green promotion until the end of the project rather than repeatedly blocking feature development.

### Final review workflow
For every yellow module:
1. Prepare a versioned dossier with current primary sources, exact locations, applicable population and product, discrepancies, uncertainties and the proposed change.
2. Present one scoped YES/NO question to the project physician-owner, Dr. Juan Copado Ceballos, who makes the final clinical decision.
3. Obtain product-specific information when needed. Pharmacy advice is optional for project sign-off.
4. Nursing/operational review where bedside workflow is involved.
5. Legal/privacy/information-governance review where personal health data are handled.
6. Portugal/local implementation review only where the module depends on local product/protocol/system details.
7. Resolve all critical findings.
8. Re-run Clinical QA.
9. Record reviewer, date, scope and outcome.
10. Promote only the individually reviewed module to green.

### Promotion outcomes
- PASS -> eligible for green after QA.
- PASS_WITH_NONCRITICAL_NOTE -> eligible only if note is documented and does not alter safety.
- CHANGE_REQUIRED -> remain yellow until corrected/retested.
- BLOCKED_PENDING_SOURCE -> remain yellow.
- NOT_REVIEWED -> remain yellow.

### Important
Automated QA, synthetic cases, AI-assisted clinical/pharmacy audit and source review are preparation for human review, not substitutes for it.
- **4E-EM01 | Statement of Principles, emergency medicine organizations, approved July 2026 (United States, per the download site; no country is printed on the page) | consensus statement of principles; not evidence of performance of any tool | single page; 4E_EM_AI_v2_2026.pdf:** AI integration must be human-centered, with emergency physicians retaining authority for patient care decisions (human-in-the-loop); AI must enhance, not replace, clinical judgment. Implementation must occur under a physician-led governance framework, with emergency physicians keeping primary input in the selection, design, validation and use of AI tools. Training emergency physicians on the safe and effective use of AI is a prerequisite to deployment. Evidence-based deployment requires independent validation, real-world performance monitoring and continuous quality improvement. The statement endorses shared accountability among clinicians, vendors and institutions for patient outcomes influenced by AI. [Notes, not printed: the page read names no signing organization and prints no accuracy or performance figure; it does not validate this project.]
- **4E-WM01 | World Medical Association, Declaration on Artificial and Augmented Intelligence in Medical Care (Spanish version, Porto, October 2025) | professional ethics | D305, §3 third bullet (PITL, reading copy 3·3, B10), §18 (B38), §29 (B52), Appendix (IA Generativa, B80).** The WMA lists drafts of clinical documents as an example of generative AI output. A licensed physician must review every AI-generated input and retain final authority over it before it shapes clinical care. In multidisciplinary care, implementation of the physician-in-the-loop principle must ensure that all relevant authorized professionals are appropriately consulted. The physician retains final clinical responsibility. Mechanisms must be established to track AI recommendations and how they relate to final clinical decisions. Health organizations must support continuity of care when AI systems are unavailable or unreliable. This includes ongoing training, simulation-based refresher courses, regular skills maintenance and documented failover procedures that enable clinicians to critically assess and override AI outputs and, when necessary, perform essential tasks independently.
