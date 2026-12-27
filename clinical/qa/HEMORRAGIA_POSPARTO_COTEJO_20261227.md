# Hemorragia posparto · cotejo y decisión HPP-01 a HPP-13

Fecha: 27/12/2026 · Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false
Decisión del propietario: pregunta «¿Acepto HPP-01 a HPP-13 para aplicarlas en canon y app en una PR en borrador, sin fusionar ni activar nada?»; respuesta literal «Si» (27/12/2026).
Informe cotejado: `CLAUDE_hemorragia-posparto-cotejo_20261227_v1.md`, SHA-256 `baa78be9e1a43942aef1524b4e782c6f76ec2aee1adc96bd301ac7c17d7acaf0`.
Alcance: tercer cuadro del orden PLAN-INV-01, gestantes y puérperas adultas. Nada activado, nada desplegado, nada fusionado.

## Punto de partida

La sección `obstetric-emergencies` de `clinical/modules/special-populations.md` tenía 9 líneas y cubría solo hipertensión severa del embarazo, sulfato de magnesio y el circuito obstétrico portugués. No contenía ninguna línea sobre hemorragia posparto: ni criterio diagnóstico, ni uterotónicos, ni ácido tranexámico, ni medidas mecánicas, ni transfusión, ni destino. La app no mostraba ningún algoritmo de este cuadro.

## Fuentes leídas en primaria el 27/12/2026 (un solo lector)

| Fuente | Qué se leyó |
| --- | --- |
| OMS, FIGO e ICM, *Consolidated guidelines for the prevention, diagnosis and treatment of postpartum haemorrhage*, 5 de octubre de 2025, ISBN 978-92-4-011563-7, 116 páginas | Resumen ejecutivo íntegro con la lista completa de las 51 recomendaciones, su categoría y su estado de actualización, más la nota conjunta de publicación |
| RCOG, *Prevention and Management of Postpartum Haemorrhage*, Green-top Guideline n.º 52, 2.ª edición de 2017, revisada en 2023 | Resumen de recomendaciones con sus grados, secuencia de la atonía con dosis (sección 5.6), reanimación y hemoderivados (5.3), monitorización (5.4) y hemorragia secundaria (6) |
| FIGO e ICM, declaración conjunta sobre ácido tranexámico en el tratamiento de la hemorragia posparto, 30/06/2021 | Texto íntegro |
| AEMPS/CIMA 39393 Syntocinon 10 UI/mL y 83282 Oxitocina Grindeks 10 UI/mL | 4.1 y 4.2 |
| AEMPS/CIMA 25658 Methergin 0,2 mg/mL | 4.1 y 4.2, más el estado del comprimido 78949 |
| AEMPS/CIMA 68550 Duratobal (carbetocina) | 4.1 y 4.2 |
| AEMPS/CIMA 53939 Amchafibrin 500 mg solución inyectable | 4.1 y 4.2, con el ajuste por creatinina |
| AEMPS/CIMA 77146 Misoone, 58403 Cytotec, 85394 Angusta | 4.1 |
| AEMPS/CIMA, búsquedas de registro de carboprost, sulprostona, ergometrina y fibrinógeno humano | Estado de autorización y comercialización |

No leído en primaria, y declarado como tal: el metaanálisis de datos individuales de la OMS en *The Lancet* 2025 que sostiene el umbral de 300 mL, el ensayo E-MOTIVE y el ensayo WOMAN. Se citan como la base declarada por las guías, nunca como lectura propia.

## Decisiones aplicadas

| ID | Decisión | Dónde |
| --- | --- | --- |
| HPP-01 | Criterio diagnóstico de 2025 (300 mL con signo hemodinámico anormal, o 500 mL, lo que antes ocurra en 24 h, con vigilancia especial 2 h) junto a la clasificación británica por volumen, ambos con su procedencia y sin fundirlos, con el aviso de que la estimación visual no es fiable | canon y guía de la app |
| HPP-02 | Paquete MOTIVE con sus seis componentes y el objetivo declarado de 15 minutos desde el diagnóstico | canon y guía |
| HPP-03 | Secuencia de la atonía en siete pasos con las dosis de la RCOG 52 en el orden en que la guía las instituye, el límite de 5 UI del bolo intravenoso de oxitocina y la latencia de 1 a 2,5 h del misoprostol | canon y guía |
| HPP-04 | Pauta española de oxitocina en tratamiento (5 UI IV en más de 5 min o 5-10 UI IM; mantenimiento 5-20 UI en 500 mL) frente a las 40 UI en 500 mL a 125 mL/h de la RCOG, sin promediarlas | canon y guía |
| HPP-05 | Metilergometrina según ficha española (0,2 mg IM o 0,1-0,2 mg IV lenta en ≥60 s, hasta cinco dosis en 24 h), su diferencia con los 0,5 mg británicos, la contraindicación en hipertensión y la separación entre prevención y tratamiento de la guía internacional | canon y guía |
| HPP-06 | Carboprost y sulprostona no figuran en el registro español: el sexto paso de la secuencia británica no es ejecutable en España, sin sustituir otro producto por analogía | canon y guía |
| HPP-07 | Misoprostol 800 µg sublinguales: uso fuera de ficha en España, con las indicaciones realmente impresas de cada presentación | canon y guía |
| HPP-08 | Ácido tranexámico 1 g (100 mg/mL) IV a 1 mL/min en 10-20 min dentro de 3 h, segunda dosis a los 30 min o si rebrota en 24 h, sin beneficio más allá de 3 h, no recomendado en prevención, exclusiones, y la discrepancia con la pauta y el ajuste renal de la ficha española | canon y guía |
| HPP-09 | Compresión bimanual, compresión aórtica externa, traje antichoque no neumático y balón intrauterino con sus cinco condiciones; taponamiento con gasa no recomendado | canon y guía |
| HPP-10 | Embolización y cirugía, con histerectomía sin demora en acretismo o rotura y un segundo clínico en la decisión | canon y guía |
| HPP-11 | Reanimación y hemoderivados: cristaloides isotónicos antes que coloides, hasta 3,5 L templados con 2 L iniciales, sin almidón, sangre O RhD negativa y K negativa, plasma 12-15 mL/kg tras 4 concentrados, fibrinógeno por encima de 2 g/L, plaquetas por debajo de 75 × 10⁹/L, factor VIIa no sistemático | canon y guía |
| HPP-12 | Monitorización y destino separados por gravedad, con protocolo formal y vía de derivación | canon y guía |
| HPP-13 | Hemorragia posparto secundaria: microbiología, antibiótico ante sospecha de endometritis, ecografía con su limitación y evacuación por clínico experto; placenta retenida y profilaxis en la extracción manual | canon y guía |

## Discrepancias conservadas sin elegir

| Punto | Fuente A | Fuente B |
| --- | --- | --- |
| Concentración de la perfusión de oxitocina | Fichas españolas: 5-20 UI en 500 mL | RCOG 52: 40 UI en 500 mL a 125 mL/h |
| Dosis de ergometrina | Ficha española de Methergin: 0,2 mg IM o 0,1-0,2 mg IV lenta | RCOG 52: 0,5 mg IV lenta o IM |
| Recuperación celular | OMS 2025 (rec. 40, nueva): solo en investigación rigurosa | RCOG 52: debe considerarse en cesárea y parto vaginal |
| Ácido tranexámico | Guías: 1 g en 10-20 min y segunda dosis a los 30 min, sin ajuste renal | Ficha española: 1 g cada 6-8 h con reducción por creatinina |
| Alcance del tranexámico dentro de la propia declaración FIGO/ICM | «cuando el sangrado se debe total o parcialmente a traumatismo» | «en todos los casos, sea cual sea la causa» |

## Comprobaciones

- Canon: 14 líneas nuevas en `clinical/modules/special-populations.md`, sección `obstetric-emergencies`, sin tocar las existentes salvo su orden relativo respecto del circuito portugués.
- App: `app/src/clinical-guides/PostpartumHaemorrhage.tsx` (guía de consulta siempre visible, español y portugués, sin formulario), enganchada en `GuideReader.tsx` para `obstetric-emergencies`; nueve fuentes nuevas en `evidenceLinks.json` con sus URL verificadas el 27/12/2026.
- Pruebas: `app/src/test/pph-hpp-01-13.test.tsx`, 13 pruebas que comprueban cada decisión, las discrepancias, los huecos nacionales, la ausencia de formulario y el cotejo contra el texto del canon.
- Derivados regenerados con los scripts del proyecto; anclaje de `special-populations.md` repinado.

## Límites

- Un solo lector; falta segundo lector independiente de todo lo anterior.
- No se transcriben la prevención prenatal, la conducta del alumbramiento ni los indicadores de programa y formación.
- La parada cardiaca materna sigue en los módulos de parada y arritmias.
- El perfil portugués (INFARMED) de estos medicamentos no se ha comprobado.
- La actualización británica que dividirá la Green-top 52 en 52a y 52b está en desarrollo y obligará a un nuevo cotejo.
- Queda pendiente la propuesta individual con bloqueos focales: este lote entrega guía, no plan individual.
- No se declara cierre: ni la CI en verde ni un formulario completo equivalen a validación clínica.
