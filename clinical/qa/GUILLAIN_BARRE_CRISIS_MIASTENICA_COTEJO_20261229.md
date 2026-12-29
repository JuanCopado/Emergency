# Guillain-Barré y crisis miasténica · cotejo del décimo cuadro (GM-01 a GM-14)

29/12/2026 · un solo revisor · `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`

## Qué había antes

Ninguna de las dos entidades tenía sección canónica. El inventario `PLAN-INV-01` las listaba juntas
en `without_section`, con «sección nueva» como destino y un perfil candidato de otro agente como único
material. Un perfil candidato no promueve evidencia, de modo que el cuadro partía de cero.

## Fuentes y profundidad de lectura

La procedencia es desigual y así queda declarada en el canon (`4B-GM00`), porque limita lo que puede afirmarse.

| Fuente | Lectura | Uso |
| --- | --- | --- |
| EAN/PNS, guía de Guillain-Barré (2023), DOI 10.1111/jns.12594 | Solo el resumen estructurado, por PubMed; el editor no es alcanzable desde esta red | Pauta de inmunoglobulina y de recambio, lo recomendado en contra, dolor, puntos de buena práctica, escalas |
| Consenso internacional de miastenia (MGFA, 2016), DOI 10.1212/WNL.0000000000002790 | Texto completo, PubMed Central | Definiciones de crisis, destino, secuencia con el corticoide, elección entre recambio e inmunoglobulina, magnesio y embarazo |
| Actualización del consenso (2020), DOI 10.1212/WNL.0000000000011124 | Texto completo, PubMed Central | Miastenia por inhibidores de checkpoint |
| AEMPS/CIMA: Privigen 08446001, Flebogamma DIF 07404006, Mestinon 23524, Neostigmina Braun 36384 | Fichas leídas el 28/12/2026 | Perfil español de producto |

Por la lectura en resumen, las recomendaciones de Guillain-Barré no llevan página ni sección y sus
diagramas no se han visto. No se usó el perfil candidato como evidencia.

## Hallazgos del perfil español

1. **Unidades de velocidad incompatibles entre dos inmunoglobulinas.** Privigen y Flebogamma DIF
   imprimen la misma indicación de síndrome de Guillain-Barré y la misma dosis diaria durante cinco
   días, pero la velocidad de una va en mililitros por kilo y **hora** y la de la otra en mililitros
   por kilo y **minuto**. Leer la cifra de un producto en la escala del otro cambia la velocidad
   sesenta veces. Manda la ficha de la marca dispensada.
2. **Contraindicación propia de formulación.** Privigen añade a las contraindicaciones habituales de
   inmunoglobulina la hiperprolinemia tipo I o II, por su estabilizante, y advierte de hemólisis,
   disfunción renal asociada, coagulación intravascular diseminada y muerte, con la dosis alta como
   factor de riesgo tanto de una vez como repartida en días.
3. **No hay piridostigmina parenteral en el registro español.** El único registro comercializado es
   el comprimido, de modo que el paciente que no puede deglutir se queda sin esa vía. La vía
   antimiasténica impresa de la neostigmina es intramuscular o subcutánea, no intravenosa.
4. **La ficha de Mestinon choca con el consenso.** Obliga a distinguir crisis colinérgica de
   miasténica y dice que la miasténica puede requerir tratamiento anticolinesterásico más intensivo,
   mientras el consenso sitúa el recambio y la inmunoglobulina como pilar y considera el exceso de
   inhibidor causa posible del empeoramiento. La discrepancia se conserva con el aviso de que no es
   motivo para subir la dosis en un paciente cuya ventilación está fallando.

## Lo que queda bloqueado

La **isquemia aguda de extremidad**, inventariada junto a este cuadro, sigue sin sección canónica. La
guía europea de referencia no tiene resumen en PubMed («Abstract not available») y su texto completo
está en un dominio que la red de esta sesión no permite, de modo que no hay fuente primaria con la que
escribir la sección sin inventar. No se escribe a medias ni se promueve el perfil candidato.

## Comprobaciones

- `validate_modules.py`: 133 módulos. `audit_evidence_coverage.py`: sin errores nuevos.
- Catálogos actualizados por la sección nueva: índice de módulos, tabla de estados, router, registro de
  evidencia, reglas diagnósticas de nota clínica, juicios e inventario de planes, títulos de la app y
  las líneas pineadas de los flujos RAG y del lector MCP.
- Batería clínica y las cuatro particiones de la app, además de `gm-01-14.test.tsx` (14 pruebas) y
  `guideLanguage.test.tsx`.

## Pendiente

Plan individual con bloqueos focales, perfil portugués (INFARMED), segundo lector independiente,
traducción de la sección a los trece idiomas y la sección de isquemia aguda de extremidad cuando su
fuente primaria sea accesible.
