# C48 · Seis recorridos de referencia para revisión

**BORRADOR DE QA · Sin uso asistencial ni integración en la aplicación.** Propone rutas de lectura para el adulto. Cada ficha deriva del diagrama correspondiente de [Gemini C48](https://docs.google.com/document/d/1jx1cu0JVdtHgmdsf5qLKqAzqMhN5Ck_5i7rUY5EhUnA/edit) y enlaza al módulo que conserva la autoridad. La información ausente permanece desconocida. No seleccionar ni transferir tratamientos.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

## 1 · Potasio

[Módulo canónico · potassium-emergencies](../modules/renal-metabolic.md#potassium-emergencies) · [Fuente 1](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf#page=97) · [Fuente 2](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf#page=15) · [Fuente 3](https://sps.nhs.uk/articles/hypokalaemia/)

**ECG, muestra y contexto renal.** Distinguir alteración real, posible artefacto y gravedad. Revisar glucemia y magnesio. La confirmación no debe retrasar la respuesta ante inestabilidad.

```mermaid
flowchart TD
  A["ECG, muestra y contexto renal"] --> B{"¿Predomina el exceso o el déficit?"}
  B --> C["Exceso · distinguir toxicidad eléctrica, redistribución y eliminación. Mantener separados el contexto de parada y el de pulso presente."]
  B --> D["Déficit · revisar pérdidas y posibilidad de vía oral. Para vía IV comprobar acceso, producto, concentración, bomba y vigilancia."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Exceso · distinguir toxicidad eléctrica, redistribución y eliminación. Mantener separados el contexto de parada y el de pulso presente.
- Déficit · revisar pérdidas y posibilidad de vía oral. Para vía IV comprobar acceso, producto, concentración, bomba y vigilancia.

**Reevaluación y destino.** Reevaluar ECG, potasio, glucemia y rebote. Si persiste gravedad, activar soporte especializado.

> **Pendiente de revisión** · K · No ofrecer un selector de 5, 8 y 10 UI. La versión y el contexto forman parte del régimen completo.

## 2 · Emergencias hipertensivas

[Módulo canónico · hypertensive-emergencies](../modules/cardiovascular.md#hypertensive-emergencies) · [Fuente 1](https://academic.oup.com/eurheartj/article/45/38/3912/7741010?login=false) · [Fuente 2](https://www.acc.org/Latest-in-Cardiology/ten-points-to-remember/2022/11/01/12/21/2022-guideline-on-aortic-disease-2-gl-ad) · [Fuente 3](https://academic.oup.com/esj/article/10/4/1007/8377192)

**Confirmar la medida y valorar perfusión.** Revisar ambos brazos si procede, síntomas neurológicos, dolor, disnea, embarazo y daño renal. Buscar aorta, evento cerebral o cardiaco antes de elegir objetivo.

```mermaid
flowchart TD
  A["Confirmar la medida y valorar perfusión"] --> B{"¿Hay daño agudo de órgano diana?"}
  B --> C["Sí · derivar al circuito del órgano afectado. Aorta, cerebro, congestión y gestación no comparten un objetivo único."]
  B --> D["Sin evidencia de daño · verificar síntomas y medición. Una lectura alta aislada no selecciona una perfusión."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Sí · derivar al circuito del órgano afectado. Aorta, cerebro, congestión y gestación no comparten un objetivo único.
- Sin evidencia de daño · verificar síntomas y medición. Una lectura alta aislada no selecciona una perfusión.

**Reevaluación y destino.** Registrar respuesta, perfusión y deterioro. Volver a clasificar ante un nuevo déficit o dolor. Escalar a atención monitorizada si hay emergencia.

> **Pendiente de revisión** · HTA · Mantener alternativas por síndrome sin un fármaco territorial predeterminado.

## 3 · Meningitis y encefalitis

[Módulo canónico · cns-infection](../modules/neurologic.md#cns-infection) · [Fuente 1](https://www.nice.org.uk/guidance/NG240/chapter/recommendations) · [Fuente 2](https://iris.who.int/bitstream/handle/10665/381006/9789240108042-eng.pdf?sequence=1#page=18) · [Fuente 3](https://pubmed.ncbi.nlm.nih.gov/42854782/)

**Sospecha de infección del SNC.** Valorar conciencia, sepsis, foco, convulsiones y necesidades de aislamiento. Obtener muestras sin demorar el tratamiento urgente.

```mermaid
flowchart TD
  A["Sospecha de infección del SNC"] --> B{"¿Es segura y oportuna la punción lumbar?"}
  B --> C["Sí · coordinar las muestras y el tratamiento inmediato. Revisar el momento del corticoide cuando esté indicado."]
  B --> D["No · priorizar estabilización y tratamiento. Imagen solo si procede. Reevaluar la punción cuando resulte segura."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Sí · coordinar las muestras y el tratamiento inmediato. Revisar el momento del corticoide cuando esté indicado.
- No · priorizar estabilización y tratamiento. Imagen solo si procede. Reevaluar la punción cuando resulte segura.

**Reevaluación y destino.** Si se sospecha encefalitis, abrir la vía antiviral y revisar función renal. Controlar conciencia y crisis. Escalar ante deterioro.

> **Pendiente de revisión** · SNC · No derivar la cobertura de Listeria de una edad aislada. El perfil y los factores de riesgo requieren conciliación.

## 4 · Hemorragia digestiva alta

[Módulo canónico · upper-gi-bleeding](../modules/trauma-surgical.md#upper-gi-bleeding) · [Fuente 1](https://www.esge.com/assets/downloads/pdfs/guidelines/2026_a-2863-8314.pdf#page=1) · [Fuente 2](https://www.esge.com/assets/downloads/pdfs/guidelines/2021_a_1369_5274.pdf#page=6) · [Fuente 3](https://www.esge.com/assets/downloads/pdfs/guidelines/2022_a-1939-4887.pdf#page=6) · [Fuente 4](https://pubmed.ncbi.nlm.nih.gov/42624290/)

**Estabilizar y estimar riesgo.** Evaluar vía aérea, perfusión, sangrado activo y medicación. Glasgow–Blatchford apoya la valoración y no autoriza por sí solo el alta.

```mermaid
flowchart TD
  A["Estabilizar y estimar riesgo"] --> B{"¿Existe sospecha de origen varicoso?"}
  B --> C["Sí · coordinar soporte, vía específica, profilaxis y endoscopia con el equipo digestivo."]
  B --> D["No · valorar vía no varicosa y endoscopia tras reanimación. La estrategia de IBP depende del hallazgo y de la hemostasia."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Sí · coordinar soporte, vía específica, profilaxis y endoscopia con el equipo digestivo.
- No · valorar vía no varicosa y endoscopia tras reanimación. La estrategia de IBP depende del hallazgo y de la hemostasia.

**Reevaluación y destino.** Ante resangrado, reevaluar control endoscópico y rescate intervencionista o quirúrgico según etiología.

> **Pendiente de revisión** · HDA · Fuera de las 52. Las alternativas de IBP existentes no se transforman en una pauta local por defecto.

## 5 · Taponamiento

[Módulo canónico · cardiac-tamponade-pericardial-emergency](../modules/cardiovascular.md#cardiac-tamponade-pericardial-emergency) · [Fuente 1](https://academic.oup.com/eurheartj/article/46/40/3952/8234483) · [Fuente 2](https://academic.oup.com/eurheartj/article/45/36/3538/7738955)

**Sospecha de choque obstructivo.** Valorar perfusión y contexto. Usar ecografía a pie de cama si está disponible sin retrasar la ayuda. El tamaño del derrame aislado no define taponamiento.

```mermaid
flowchart TD
  A["Sospecha de choque obstructivo"] --> B{"¿Hay compromiso hemodinámico?"}
  B --> C["Sí · activar drenaje experto. Identificar trauma, coágulo, disección, rotura o acceso inseguro que orienten a cirugía."]
  B --> D["Estable · valoración etiológica, ecocardiografía experta y vigilancia. No confundir el triaje de puntuación con un diagnóstico."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Sí · activar drenaje experto. Identificar trauma, coágulo, disección, rotura o acceso inseguro que orienten a cirugía.
- Estable · valoración etiológica, ecocardiografía experta y vigilancia. No confundir el triaje de puntuación con un diagnóstico.

**Reevaluación y destino.** Reevaluar perfusión y derrame. Mantener el circuito quirúrgico y sus excepciones de rescate en manos del equipo experto.

> **Pendiente de revisión** · TAMP · No implementar el comparador de Gemini. ESC 2025 describe más de seis puntos de al menos dos categorías, sin condicionar la atención al inestable a calcularlos.

## 6 · Neumotórax a tensión

[Módulo canónico · tension-pneumothorax](../modules/infection-respiratory.md#tension-pneumothorax) · [Fuente 1](https://www.nice.org.uk/guidance/ng39/chapter/Recommendations) · [Fuente 2](https://www.resus.org.uk/sites/default/files/2025-10/Traumatic%20cardiac%20arrest%20algorithm%202025.pdf#page=1) · [Fuente 3](https://pubmed.ncbi.nlm.nih.gov/40383767/)

**Identificar deterioro con sospecha clínica.** Valorar ventilación y circulación, trauma y ventilación a presión positiva. Considerar otras causas de choque y activar ayuda.

```mermaid
flowchart TD
  A["Identificar deterioro con sospecha clínica"] --> B{"¿Inestabilidad o compromiso respiratorio grave?"}
  B --> C["Sí · priorizar la respuesta inmediata por personal capacitado sin esperar imagen. Distinguir parada traumática de otros contextos."]
  B --> D["Estable · continuar evaluación dirigida. La ecografía complementa la clínica y no excluye por sí sola el problema."]
  C --> E["Reevaluación y destino"]
  D --> E
```

- Sí · priorizar la respuesta inmediata por personal capacitado sin esperar imagen. Distinguir parada traumática de otros contextos.
- Estable · continuar evaluación dirigida. La ecografía complementa la clínica y no excluye por sí sola el problema.

**Reevaluación y destino.** Verificar mejoría, detectar fracaso o recurrencia y coordinar el manejo pleural definitivo y el destino monitorizado.

> **Pendiente de revisión** · NTX · No fijar un sitio o dispositivo universal. Técnica y rescate dependen del contexto, material y capacitación.
