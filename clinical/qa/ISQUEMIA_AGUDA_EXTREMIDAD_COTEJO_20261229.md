# Isquemia aguda de extremidad del adulto · cotejo de fuentes

29/12/2026 · `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false` · un solo lector

## Por qué cambia la fuente base

La guía europea de isquemia aguda de extremidad **no es legible desde este entorno**: no publica resumen en PubMed y su texto completo está en un dominio cuyo servidor responde con un reto antirrobots, que no se sortea. Con el host ya permitido en la red de la sesión, la respuesta siguió siendo del editor, no del proxy. El propietario aceptó el 29/12/2026 escribir la sección con la guía multisociedad americana de 2024 de enfermedad arterial periférica, que dedica su sección 11 entera a este cuadro e incluye a las sociedades de cirugía vascular y de radiología intervencionista. No se universaliza: sus clases y niveles se reproducen como propios de esa guía y no se atribuye aquí ningún grado, figura ni umbral europeo.

## Profundidad de lectura por fuente

| Fuente | Qué se leyó | Qué no |
| --- | --- | --- |
| Guía multisociedad 2024, sección 11 | Texto completo por PubMed Central, con clases y niveles | El resto de la guía; la figura 8 no se inspeccionó como imagen |
| Corrección publicada de 2025 | Nada: no tiene resumen ni texto accesible | Si la copia leída ya la incorpora, se desconoce |
| Guía europea de isquemia aguda de extremidad | Nada | Toda ella |
| Cuatro fichas técnicas españolas | Indicaciones, posología y contraindicaciones | El resto de las secciones |

## Lo que aporta el perfil español, y lo que choca

1. **La indicación existe.** La etiqueta española de la heparina sódica recoge el tratamiento y la prevención del tromboembolismo arterial periférico, de modo que la rama de anticoagulación de este cuadro es dentro de ficha en España. La guía, en cambio, **no imprime ninguna dosis de heparina** en su sección 11: todas las cifras vienen de la ficha.
2. **Mantenimiento sin unidad de tiempo.** La ficha imprime el bolo inicial por peso y después una perfusión intravenosa continua de una cantidad por peso **sin poner por hora ni por día**. Una cantidad por peso leída como dosis única no es la misma instrucción que una velocidad horaria. No se completa el denominador que falta, no se deriva ningún mL/h y se pide confirmar la velocidad con el protocolo local y con la etiqueta dispensada.
3. **La contraindicación choca con la causa.** La ficha contraindica la heparina en la endocarditis bacteriana aguda, que es a la vez una de las causas embólicas que la propia guía manda buscar, vegetación valvular incluida: la etiqueta retira la anticoagulación de clase 1 justo en parte de la población a la que la guía se la indica. La discrepancia se conserva sin resolver. La misma sección prohíbe además la anestesia regional en cirugía programada a dosis de tratamiento, lo que afecta de lleno a un cuadro cuyo tratamiento definitivo es muchas veces quirúrgico, y contraindica la presentación en prematuros y recién nacidos por el alcohol bencílico.
4. **La trombólisis no tiene cobertura de ficha.** La alteplasa es el único trombolítico de su clase comercializado en España y sus indicaciones son infarto de miocardio, embolia pulmonar masiva con inestabilidad e ictus isquémico dentro de su ventana: **ninguna arterial periférica**. La urocinasa no tiene ningún medicamento autorizado en el registro, ni comercializado ni sin comercializar. La trombólisis dirigida por catéter que la guía gradúa en clase 1 nivel A junto a la cirugía es por tanto fuera de ficha por el agente en España: asunto regulatorio y de consentimiento para los equipos de vascular e intervencionismo, no motivo para no revascularizar. No se escribe ningún agente, dosis ni pauta de catéter.
5. **La rama de trombocitopenia tiene un solo fármaco indicado.** El argatrobán está indicado en la trombocitopenia inducida por heparina de tipo II que necesite antitrombótico parenteral, con su dosis inicial, su objetivo de tiempo de tromboplastina y su control impresos. La bivalirudina, el otro inhibidor directo de trombina comercializado, solo está indicada para intervención coronaria percutánea y para síndrome coronario sin elevación del ST que va a intervención: **no cubre esta rama**, y las dos no son intercambiables para ella.

## Lo que no se inventa

No hay umbral de presión compartimental en mmHg, ni agente, dosis, concentración o velocidad de trombólisis, ni denominador para el mantenimiento de la heparina, ni pauta pediátrica, ni plan antitrombótico de prevención secundaria, ni ningún dato europeo. Las cifras epidemiológicas de la guía se presentan como propias de sus series y no como probabilidades pretest.

## Comprobaciones

Catorce pruebas nuevas, una por decisión (`app/src/test/ali-01-14.test.tsx`), en verde a la primera. Validación de módulos, auditoría de cobertura de evidencia, inventario de planes, grafo, campos por módulo, reglas diagnósticas, flujos RAG y lector MCP, actualizados y en verde. Batería clínica completa y las cuatro particiones de la app, en verde.

## Pendiente

Segundo lector independiente, la corrección de 2025, la guía europea, el perfil portugués, el plan individual con bloqueos focales y la traducción de la sección a los trece idiomas restantes.
