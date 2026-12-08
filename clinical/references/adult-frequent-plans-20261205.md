# MED-PLAN-FREQUENT-20261205 · versión1 · doce planes iniciales candidatos

PENDING_OWNER_ACCEPTANCE. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Solo evaluación sintética local, sin despliegue.

## Reutilización y alcance

Base6ffa3649b58cb8b461b978a4ea8de3ff67faf04d: seis planes completos ya aceptados en su alcance. Se añaden doce proyecciones del contenido de módulos existentes: asma, EPOC agudizado, NAC no grave, cistitis, pielonefritis estable oral, cólico renal, lumbalgia aguda, migraña, urticaria, anafilaxia inicial, hipoglucemia diabética y gastroenteritis acuosa. Catálogo total18. Selección de utilidad clínica frecuente y algunas urgencias tiempo-dependientes; no se afirma que sea un ranking epidemiológico ni cobertura de toda urgencia.

Un componente reutilizable representa las doce patologías con tratamientos elegidos, dosis/vía/frecuencia/preparación, cuidados, reevaluación y fuentes. No se crean doce motores ni se alteran módulos,19contratos,45fórmulas, admisiones, evidencia GREEN/YELLOW o sus fechas. El catálogo18 se comparte también con las vistas anteriores; en ellas solo cambia la lista de navegación, manteniendo modelo, dosis, aceptación y revisión por caso.

Procedencia por clave, módulo y hash de sección: `app/src/treatment-plans/frequentCanonicalBindings.json`. Fuentes primarias, versión/localizador y límites de acceso: `frequentEvidence.json`. El componente no interpreta el texto como un diagnóstico ni convierte lo desconocido en negativo. El botón registra revisión del caso ficticio en memoria; no prescribe, autentica, da de alta ni activa uso asistencial. Editar invalida la revisión incluso al restaurar un dato.

## Variantes concretas presentadas

| Cuadro | Contenido conjunto y límite principal |
|---|---|
| Asma | GINA2026 moderada/grave: salbutamol por pMDI/cámara según gravedad, ipratropio inicial, prednisolona40 mg5 días si vía oral segura, oxígeno92–95% si precisa. Fase postestabilización: variante MART budesonida/formoterol160/4,5 emitidos (200/6 dosificados),2 inhalaciones/12 h+1PRN, máximo12 inhalaciones totales/día; debe ser adecuada y no duplicar CI/LABA previo. No alta automática, rescate de UCI al canon. |
| EPOC | SABA/SAMA con dosis de producto; no importar ciclos intensivos de asma. Corticoide40 mg5 días por decisión expresa. Antibiótico solo con criterios/sensibilidad: amoxicilina500/8 h o doxiciclina200 día1→100/día2–5, NG114. Perfil sin ventilación inmediata; gas/NIV si precisa. |
| NAC no grave | Variante ATS/IDSA de paciente sin comorbilidad/riesgo resistente que exija combinación: amoxicilina1 g/8 h o doxiciclina100/12 h, curso elegido5 días con estabilidad/revisión. No mezcla con500 mg NG250 ni doxiciclina100/día de EPOC. No corticoide rutinario. |
| Cistitis | Mujer adulta no gestante y no complicada: fosfomicina3 g única o nitrofurantoína mono/macrocristales/MR100/12 h5 días EAU. No ambas. Diferencia de duración con NICE3 días documentada. eGFR≥45 para nitro ordinaria; no excepción30–44 automatizada. Fosfomicina no recomendada ClCr<10; no combinar con metoclopramida. |
| Pielonefritis oral | Perfil estable, sin sepsis/obstrucción/vómitos, función renal apta y sensibilidad: cefalexina500/8 h7 días, dentro de NG1117–10 días, con cultivo y revisión48 h. No extrapolar a cuadro grave ni usar nitro/fosfomicina oral para infección alta. |
| Cólico renal | Perfil oral AINE apto: ibuprofeno400/8 hPRN máximo1200/día, cuidados e imagen/seguimiento. No antiespasmódico ni hidratación forzada; dolor refractario/obstrucción infectada requiere otra vía/valoración urgente, no rescate inventado. |
| Lumbalgia | No específica sin banderas rojas, perfil AINE de bajo riesgo: mismo ibuprofeno conservador, actividad y revisión. Si requiere gastroprotección o hay riesgo/contraindicación, este perfil simple no permite omitirla validando por defecto. No paracetamol solo, opioide o sedantes rutinarios. |
| Migraña | Triptán, analgésico o combinación elegida. Sumatriptán50 mg: solo repetir si respondió y recurre≥2 h, máximo300/día de este producto; no segunda dosis si no respondió. Producto18–65, CV/ictus/HTA/interacciones revisadas. Metoclopramida opcional10 mg inicial, no repeticiones automáticas; límite menor de30 mg/0,5 mg/kg/día,≥6 h y≤5 días. |
| Urticaria | Sin anafilaxia/edema de vía aérea: cetirizina10/día mientras síntomas, revisión48–72 h y función renal≥60 de la ficha seleccionada. No escalada de dosis ni corticoide rutinario; fuera de ese perfil renal requiere ajuste. |
| Anafilaxia | Reutiliza contrato aceptado: adrenalina500 microgramos IM=0,5 mL1 mg/mL, repetir5 min si ABC persiste. Cristaloide500 mL inicial hacia500–1000 según respuesta si shock. No contraindicaciones absolutas que retrasen adrenalina, ni bolo IV/corticoide/antihistamínico sustitutorios. Tras2 IM: circuito refractario canónico experto. Observación según riesgo, no reloj de alta. |
| Hipoglucemia | Adulto con diabetes, glucosa/unidad explícitas<4 mmol/L. Una vía:15–20 g oral si seguro;20 g IV como200 mL10% o100 mL20%/15 min; glucagón1 mgIM si sin IV y apto. Recontrol10–15 min/causa y recurrencia; no retirar basal DM1 automáticamente. |
| Gastroenteritis | Inmunocompetente leve/moderada acuosa, tolerancia oral: SRO según producto/pérdidas, no litros universales. Loperamida opcional4 mg→2 tras deposición máximo12 mg/24 h para ficha14912, no16 de otras; no fiebre/sangre/invasiva/C.difficile/colitis/íleo. Revisar48 h, sin antibiótico rutinario. |

Paracetamol sintomático solo si elegido en perfiles aptos≥50 kg:1 g/6–8 h, máximo4 g/24 h sumando todos los productos; individualizar en bajo peso/hepatopatía/alcohol/desnutrición/fragilidad. Un plan completo no equivale a dar todos los medicamentos del catálogo ni obliga a fabricar un fármaco para un cuidado no farmacológico.

## Discrepancias, evidencia y controles

Se conservaron GINA2026 y sus cambios reales de dosis/oxígeno. GOLD2027v1.1 es la publicación hallada vigente el05/12; se contrastó su extracto primario indexado (prednisona40 mg5 días/SABA±SAMA), no se declara lectura completa del PDF inaccesible. Dosis de nebulización por SmPC y canon conservados. NG114/NG111 y algunos extractos indexados tienen límites de acceso registrados. No se redistribuyen PDFs restringidos ni se sustituyen originales faltantes por documentos alternativos presentados como originales.

El modelo mantiene datos mínimos por cuadro, alternativas separadas, controles renales cuando la dosis lo exige y comprobación explícita de vía/producto/contraindicaciones. No se exige ingreso o una escala irrelevante en cuadros ambulatorios, ni se fija NO a datos desconocidos. Los controles verifican una propuesta concreta, no toda elegibilidad clínica. Diagnósticos secundarios, poblaciones especiales, alergias que obliguen a otra familia, rescate refractario, ventilación y ajuste renal fuera del perfil permanecen individualizados; no son capacidades nuevas declaradas completas.

QA focal, comparación de fuentes/dosis aceptadas, inventario de reutilización y recorridos de Chrome se entregan fuera Git sobre el SHA exacto. No se afirma auditoría independiente externa, CI/Sonar, instalación firmada, WCAG global ni ensayo prospectivo sin evidencia ejecutada. Aceptaciones anteriores conservadas; no se reabren votos de anafilaxia ni de los seis planes previos.

## Decisión clínica nueva pendiente

¿Acepta el propietario estas doce proyecciones iniciales y las variantes/límites descritos como contenido candidato para evaluación local, sin despliegue? Preparar respuesta SÍ/NO únicamente después de entregar QA y fuentes; no se presume aceptación por la orden de implementación.
