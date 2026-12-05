# Guardas aprobadas de sepsis, EAP, TEP y asma

Candidato base c7577d15649c3c09f5776e3004986c5b15d7b6c3. Solo evaluación sintética. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

| Decisión | Comportamiento del motor |
| --- | --- |
| [PR211](https://github.com/JuanCopado/Emergency/pull/211) | PAS ≤90 mmHg y perfil sepsis sin choque suspenden la revisión ordinaria hasta reevaluar perfusión y conciliar el perfil. Continúan las actuaciones urgentes. |
| [PR212](https://github.com/JuanCopado/Emergency/pull/212) | El candidato de EAP hipertensivo exige PAS compatible, conciliación explícita con la perfusión y exclusión de contraindicaciones. PAS >110 mmHg es una condición de la propuesta según ESC 2026, no un diagnóstico de hipertensión grave ni una exclusión universal del nitrato. Las indicaciones expertas siguen su circuito propio. |
| [PR213](https://github.com/JuanCopado/Emergency/pull/213) | Con peso >100 kg y ClCr 30–50 mL/min inclusive, la dosis automática de fondaparinux se retira y se pide valoración individual. Se conservan las alternativas canónicas. |
| [PR214 v2](https://github.com/JuanCopado/Emergency/pull/214) | En urgencias, ipratropio con SABA se identifica como tratamiento inicial recomendado en asma moderada/grave. La pauta requiere confirmar disponibilidad y adecuación. En atención primaria, la adición depende de necesidad y disponibilidad. |

La primera ejecución focal registró 129 aprobadas y un fallo en el arnés React de asma al construir el selector sin ámbito. Tras ajustar el arnés al nuevo contexto, 130/130 pruebas focales pasaron.
